// Online hearing check (HearingCheck.astro): moves between the steps, plays the tones, runs the
// threshold search and shows the result. Everything stays in this page: nothing is stored or
// sent, and a reload starts again from the beginning.
import { ToneEngine, type EarSide } from '../lib/hearing/tone';
import { ThresholdProcedure, type ProcedureResults } from '../lib/hearing/procedure';
import {
  CHANNEL_LEVEL,
  MAX_DBFS,
  PTA_FREQUENCIES,
  REF_DBFS,
  REF_FREQUENCY,
  SEQUENCE,
  assess,
  estToDbfs,
  maxLevel,
  thresholdsFromRun,
  type Answers,
  type Assessment,
  type EarCategory,
  type RedFlag,
} from '../lib/hearing/assess';
import type { HearingText } from '../i18n/hearing';

type StepName = 'intro' | 'q' | 'flags' | 'quiet' | 'hp' | 'volume' | 'channels' | 'instructions' | 'test' | 'result';
type QuestionKey = keyof Answers;

/** Listening window after each beep. */
const WINDOW_MS = 1500;
/** A beep never takes this long: past it the run goes on (audio blocked by the browser). */
const PRESENT_TIMEOUT_MS = 4000;
/**
 * Progress inside the tone being searched: it creeps towards the end of that tone's share of the
 * bar (never past it), so the bar matches "Tone 3 of 8" however many beeps a tone takes.
 */
const toneFraction = (beeps: number) => 0.9 * (1 - Math.exp(-beeps / 7));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const fill = (s: string, ...v: (string | number)[]) => s.replace(/\{(\d)\}/g, (_, i) => String(v[Number(i)]));

const root = document.querySelector<HTMLElement>('[data-hc]');
if (root) init(root);

function init(root: HTMLElement) {
  const t: HearingText = JSON.parse(root.querySelector('[data-hc-text]')!.textContent!);
  const lang = document.documentElement.lang;
  const $ = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const $$ = <T extends HTMLElement = HTMLElement>(sel: string) => [...root.querySelectorAll<T>(sel)];
  const steps = $$('[data-step]');
  const engine = new ToneEngine();

  const QUESTIONS: { key: QuestionKey; options: { value: Answers[QuestionKey]; label: string }[] }[] = [
    { key: 'selfRating', options: t.options.rating.map((label, v) => ({ value: v as 0, label })) },
    ...(['quiet', 'noise', 'phone', 'tv'] as const).map((key) => ({ key, options: t.options.freq.map((label, v) => ({ value: v as 0, label })) })),
    { key: 'worseEar', options: (['none', 'right', 'left'] as const).map((v) => ({ value: v, label: t.options.worseEar[v] })) },
    { key: 'tinnitus', options: (['no', 'sometimes', 'constant'] as const).map((v) => ({ value: v, label: t.options.tinnitus[v] })) },
  ];

  const state = {
    step: 'intro' as StepName,
    qIndex: 0,
    answers: {} as Answers,
    flags: [] as RedFlag[],
    transducer: null as 'circumaural' | 'earbuds' | null,
    connection: null as 'wired' | 'wireless' | null,
    chOrder: shuffleEars(),
    chIndex: 0,
    run: null as ProcedureResults | null,
    assessment: null as Assessment | null,
    /** Bumped to stop a running test. */
    testId: 0,
  };

  function shuffleEars(): EarSide[] {
    return Math.random() < 0.5 ? ['right', 'left'] : ['left', 'right'];
  }

  function show(step: StepName) {
    if (state.step === 'test' && step !== 'test') state.testId++;
    state.step = step;
    engine.stop();
    setPlaying(false);
    for (const s of steps) s.hidden = s.dataset.step !== step;
    if (step === 'q') renderQuestion();
    if (step === 'channels') renderChannels();
    const header = document.querySelector<HTMLElement>('header.site')?.offsetHeight ?? 0;
    const top = root.getBoundingClientRect().top + window.scrollY - header - 16;
    if (window.scrollY > top) window.scrollTo({ top });
    root.querySelector<HTMLElement>(`[data-step="${step}"] h2`)?.focus({ preventScroll: true });
  }

  // ------------------------------------------------------------------- intro

  const accept = $<HTMLInputElement>('[data-accept]');
  accept.addEventListener('change', () => ($<HTMLButtonElement>('[data-action="start"]').disabled = !accept.checked));

  // --------------------------------------------------------------- questions

  function renderQuestion() {
    const q = QUESTIONS[state.qIndex];
    $('[data-q-counter]').textContent = fill(t.qCounter, state.qIndex + 1, QUESTIONS.length);
    $('[data-q-bar]').style.width = `${((state.qIndex + 1) / QUESTIONS.length) * 100}%`;
    const title = $('[data-q-title]');
    title.textContent = t.questions[q.key];
    const box = $('[data-q-options]');
    box.replaceChildren(
      ...q.options.map((o) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'hc-choice';
        b.textContent = o.label;
        b.setAttribute('aria-pressed', String(state.answers[q.key] === o.value));
        b.addEventListener('click', () => {
          (state.answers as Record<string, unknown>)[q.key] = o.value;
          if (state.qIndex + 1 < QUESTIONS.length) {
            state.qIndex++;
            renderQuestion();
            title.focus({ preventScroll: true });
          } else {
            resetFlagsView();
            show('flags');
          }
        });
        return b;
      }),
    );
  }

  // ------------------------------------------------------------------- flags

  const flagBoxes = $$<HTMLInputElement>('[data-flag]');
  const syncFlags = () => {
    state.flags = flagBoxes.filter((b) => b.checked).map((b) => b.value as RedFlag);
    $<HTMLButtonElement>('[data-action="flags-confirm"]').disabled = state.flags.length === 0;
  };
  flagBoxes.forEach((b) => b.addEventListener('change', syncFlags));
  function resetFlagsView() {
    $('[data-flags-list]').hidden = false;
    $('[data-flags-urgent]').hidden = true;
  }

  // ------------------------------------------------------------- headphones

  function pick(attr: 'transducer' | 'connection', value: string) {
    for (const b of $$(`[data-${attr}]`)) b.setAttribute('aria-pressed', String(b.dataset[attr] === value));
    (state as Record<string, unknown>)[attr] = value;
    $<HTMLButtonElement>('[data-action="hp-next"]').disabled = !state.transducer || !state.connection;
  }

  // ----------------------------------------------------------------- volume

  const volBtn = $<HTMLButtonElement>('[data-action="volume-toggle"]');
  function setPlaying(on: boolean) {
    volBtn.classList.toggle('on', on);
    volBtn.querySelector('[data-label]')!.textContent = on ? volBtn.dataset.stop! : volBtn.dataset.play!;
  }
  async function toggleReference() {
    if (engine.playing) {
      engine.stop();
      setPlaying(false);
      return;
    }
    await engine.startReference({ frequency: REF_FREQUENCY, ear: 'both', dbfs: REF_DBFS, maxDbfs: MAX_DBFS });
    setPlaying(true);
    $<HTMLButtonElement>('[data-action="volume-done"]').disabled = false;
  }

  // --------------------------------------------------------------- channels

  function renderChannels() {
    $('[data-ch-counter]').textContent = fill(t.chCounter, state.chIndex + 1, state.chOrder.length);
    $('[data-ch-question]').hidden = true;
  }
  function resetChannels() {
    state.chOrder = shuffleEars();
    state.chIndex = 0;
    $('[data-ch-wrong]').hidden = true;
    $('[data-ch-play-area]').hidden = false;
    renderChannels();
  }
  async function playChannel() {
    $('[data-ch-question]').hidden = true;
    await engine.present({ frequency: REF_FREQUENCY, ear: state.chOrder[state.chIndex], dbfs: estToDbfs(CHANNEL_LEVEL, REF_FREQUENCY), maxDbfs: MAX_DBFS });
    if (state.step === 'channels') $('[data-ch-question]').hidden = false;
  }
  function answerChannel(a: string) {
    if (a !== state.chOrder[state.chIndex]) {
      $('[data-ch-play-area]').hidden = true;
      $('[data-ch-wrong]').hidden = false;
      return;
    }
    if (state.chIndex + 1 >= state.chOrder.length) show('instructions');
    else {
      state.chIndex++;
      renderChannels();
    }
  }

  // ------------------------------------------------------------------- test

  const hear = $<HTMLButtonElement>('[data-hear]');
  let windowOpen = false;
  let responded = false;
  function respond() {
    engine.wake();
    if (windowOpen) responded = true;
    hear.classList.add('pressed');
    setTimeout(() => hear.classList.remove('pressed'), 150);
  }
  hear.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    respond();
  });
  // Keyboard users: Enter or Space on the focused button arrive as a click with no pointer.
  hear.addEventListener('click', (e) => {
    if (e.detail === 0) respond();
  });
  window.addEventListener('keydown', (e) => {
    if (state.step !== 'test' || e.code !== 'Space' || e.repeat) return;
    if (document.activeElement === hear) return; // the click above handles it
    e.preventDefault();
    respond();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') engine.wake();
  });

  async function runTest() {
    const id = ++state.testId;
    const alive = () => state.testId === id;
    const ears: EarSide[] = ['right', 'left'];
    const total = SEQUENCE.length * ears.length;
    const proc = new ThresholdProcedure({ ears, sequence: SEQUENCE, maxLevel, catchRate: 0.1 });
    const progress = () => {
      const done = proc.finished;
      const pct = done >= total ? 100 : ((done + toneFraction(proc.currentPresentations)) / total) * 100;
      $('[data-test-bar]').style.width = `${pct.toFixed(1)}%`;
      $('[data-test-progress]').textContent = fill(t.testProgress, Math.min(done + 1, total), total);
    };
    progress();
    await sleep(600);
    while (!proc.done && alive()) {
      const s = proc.next()!;
      responded = false;
      windowOpen = true;
      if (s.catchTrial) await sleep(1350);
      else
        await Promise.race([
          engine.present({ frequency: s.frequency, ear: s.ear, dbfs: estToDbfs(s.level, s.frequency), maxDbfs: MAX_DBFS }),
          sleep(PRESENT_TIMEOUT_MS),
        ]);
      if (!alive()) return;
      await sleep(WINDOW_MS);
      windowOpen = false;
      if (!alive()) return;
      proc.record(responded);
      progress();
      await sleep(800 + Math.random() * 1000);
    }
    if (!alive()) return;
    engine.stop();
    finish(proc.results);
  }

  function finish(results: ProcedureResults) {
    const fpr = results.catchTrials ? results.falsePositives / results.catchTrials : 0;
    state.run = results;
    state.assessment = assess({ thresholds: thresholdsFromRun(results), answers: state.answers, redFlags: state.flags, falsePositiveRate: fpr, warnings: results.warnings });
    renderResult();
    renderSheet();
    show('result');
  }

  // ----------------------------------------------------------------- result

  function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, ...children: (Node | string | null)[]) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    n.append(...children.filter((c): c is Node | string => c !== null));
    return n;
  }

  function gauge(category: EarCategory) {
    const pos = { good: 16, possible_loss: 50, probable_loss: 84, incomplete: -1 }[category];
    return el(
      'div',
      { class: 'hc-gauge', 'aria-hidden': 'true' },
      pos >= 0 ? el('span', { class: 'hc-gauge-mark', style: `left:${pos}%` }) : null,
      el('div', { class: 'hc-gauge-bands' }, el('span'), el('span'), el('span')),
      el('div', { class: 'hc-gauge-labels' }, ...t.gauge.map((g) => el('span', {}, g))),
    );
  }

  function urgentBox() {
    return el('div', { class: 'hc-urgent', role: 'alert' }, el('p', { class: 'hc-urgent-title' }, t.urgentTitle), el('p', {}, t.urgentBody));
  }

  function renderResult() {
    const a = state.assessment!;
    const rec = a.recommendation;
    const head =
      rec === 'urgent'
        ? urgentBox()
        : el('div', { class: 'hc-rec' }, el('h2', { tabindex: '-1' }, t.recommendations[rec].title), el('p', {}, t.recommendations[rec].body));
    const ears = el(
      'div',
      { class: 'hc-ears' },
      ...(['right', 'left'] as const).map((ear) =>
        el(
          'div',
          { class: 'hc-ear' },
          el('div', { class: 'hc-ear-head' }, el('h3', { class: ear }, t.ears[ear]), el('span', { class: 'hc-ear-cat' }, t.categories[a.category[ear]])),
          gauge(a.category[ear]),
        ),
      ),
    );
    const shown = a.reasons.filter((r): r is keyof HearingText['reasons'] => r in t.reasons);
    const reasons = shown.length ? el('ul', { class: 'hc-reasons' }, ...shown.map((r) => el('li', {}, t.reasons[r]))) : null;
    $('[data-result]').replaceChildren(head, ears, ...(reasons ? [reasons] : []));
  }

  /**
   * Estimated audiogram for the printed sheet: right ear red circles, left ear blue crosses,
   * "not heard" as the symbol with an arrow at the top level played. The coloured bands are the
   * same as the gauge: up to 30 dB good, 30–50 possible loss, over 50 probable loss.
   */
  function audiogram(th: ReturnType<typeof thresholdsFromRun>): string {
    const freqs = [...PTA_FREQUENCIES].sort((x, y) => x - y);
    const W = 360, H = 230, L = 38, R = 16, T = 22, B = 14;
    const MIN = -10, MAX = 100;
    const x = (i: number) => L + ((i + 0.5) * (W - L - R)) / freqs.length;
    const y = (db: number) => T + ((db - MIN) * (H - T - B)) / (MAX - MIN);
    const band = (from: number, to: number, color: string) =>
      `<rect x="${L}" y="${y(from)}" width="${W - L - R}" height="${y(to) - y(from)}" fill="${color}" fill-opacity="0.16"/>`;
    let svg = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="Instrument Sans, sans-serif" font-size="9">`;
    svg += band(MIN, 30, '#2fbf8f') + band(30, 50, '#f5b83d') + band(50, MAX, '#ef5a6f');
    for (let db = MIN; db <= MAX; db += 10) {
      svg += `<line x1="${L}" x2="${W - R}" y1="${y(db)}" y2="${y(db)}" stroke="#000" stroke-opacity="${db % 20 === 0 ? 0.25 : 0.1}"/>`;
      if (db % 20 === 0) svg += `<text x="${L - 6}" y="${y(db) + 3}" text-anchor="end" fill="#444">${db}</text>`;
    }
    freqs.forEach((f, i) => {
      svg += `<line x1="${x(i)}" x2="${x(i)}" y1="${T}" y2="${H - B}" stroke="#000" stroke-opacity="0.1"/>`;
      svg += `<text x="${x(i)}" y="${T - 8}" text-anchor="middle" fill="#444">${f >= 1000 ? `${f / 1000}k` : f} Hz</text>`;
    });
    svg += `<text x="10" y="${(T + H - B) / 2}" transform="rotate(-90 10 ${(T + H - B) / 2})" text-anchor="middle" fill="#444">dB HL est.</text>`;
    const ears = [
      { ear: 'right' as const, color: '#c8102e', dx: -3 },
      { ear: 'left' as const, color: '#1d4ed8', dx: 3 },
    ];
    for (const { ear, color, dx } of ears) {
      const pts = freqs.flatMap((f, i) => {
        const v = th[ear][f];
        if (v === undefined) return [];
        return [{ cx: x(i) + dx, cy: y(v === 'nr' ? maxLevel(f) : v), nr: v === 'nr' }];
      });
      const line = pts.filter((p) => !p.nr);
      if (line.length > 1) svg += `<polyline points="${line.map((p) => `${p.cx},${p.cy}`).join(' ')}" fill="none" stroke="${color}" stroke-width="1.6"/>`;
      for (const p of pts) {
        svg +=
          ear === 'right'
            ? `<circle cx="${p.cx}" cy="${p.cy}" r="5" fill="#fff" stroke="${color}" stroke-width="1.8"/>`
            : `<path d="M${p.cx - 4.5} ${p.cy - 4.5}L${p.cx + 4.5} ${p.cy + 4.5}M${p.cx + 4.5} ${p.cy - 4.5}L${p.cx - 4.5} ${p.cy + 4.5}" stroke="${color}" stroke-width="2"/>`;
        if (p.nr) svg += `<path d="M${p.cx} ${p.cy + 6}v9m-3.5 -3.5l3.5 3.5l3.5 -3.5" fill="none" stroke="${color}" stroke-width="1.5"/>`;
      }
    }
    return svg + '</svg>';
  }

  /** Printed sheet: the result as the visitor saw it, then the estimated values for the doctor. */
  function renderSheet() {
    const a = state.assessment!;
    const run = state.run!;
    const th = thresholdsFromRun(run);
    const rec = a.recommendation;
    const date = new Date().toLocaleDateString(lang === 'es' ? 'es-ES' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    const cell = (v: number | 'nr' | undefined) => (v === undefined ? '—' : v === 'nr' ? t.sheetNr : String(v));
    const freqs = [...PTA_FREQUENCIES].sort((x, y) => x - y);
    const table = el(
      'table',
      {},
      el('tr', {}, el('th', {}, t.sheetFreq), ...freqs.map((f) => el('th', {}, `${f} Hz`)), el('th', {}, t.sheetPta)),
      ...(['right', 'left'] as const).map((ear) =>
        el(
          'tr',
          {},
          el('td', { class: `ear-${ear}` }, t.ears[ear]),
          ...freqs.map((f) => el('td', {}, cell(th[ear][f]))),
          el('td', {}, a.pta[ear] === null ? '—' : String(a.pta[ear])),
        ),
      ),
    );
    const device = [
      state.transducer === 'circumaural' ? t.hpOver : state.transducer === 'earbuds' ? t.hpIn : null,
      state.connection === 'wired' ? t.connWired : state.connection === 'wireless' ? t.connWireless : null,
    ]
      .filter(Boolean)
      .join(' · ');
    const answers = el(
      'table',
      { class: 'answers' },
      ...QUESTIONS.map((q) => {
        const o = q.options.find((x) => x.value === state.answers[q.key]);
        return el('tr', {}, el('td', {}, t.questions[q.key]), el('td', {}, el('strong', {}, o?.label ?? '—')));
      }),
    );
    const shown = a.reasons.filter((r): r is keyof HearingText['reasons'] => r in t.reasons);
    const recBox = el(
      'div',
      { class: `sheet-rec rec-${rec}` },
      el('h2', {}, rec === 'urgent' ? t.urgentTitle : t.recommendations[rec].title),
      el('p', {}, rec === 'urgent' ? t.urgentBody : t.recommendations[rec].body),
      shown.length ? el('ul', {}, ...shown.map((r) => el('li', {}, t.reasons[r]))) : null,
    );
    const ears = el(
      'div',
      { class: 'sheet-ears' },
      ...(['right', 'left'] as const).map((ear) =>
        el(
          'div',
          { class: 'sheet-ear' },
          el('p', {}, el('span', { class: `ear-${ear}` }, t.ears[ear]), el('strong', {}, t.categories[a.category[ear]])),
          gauge(a.category[ear]),
        ),
      ),
    );
    const chart = el('div', { class: 'sheet-chart' });
    chart.innerHTML = audiogram(th); // built here from numbers only
    const legend = el(
      'p',
      { class: 'sheet-legend' },
      el('span', { class: 'ear-right' }, `○ ${t.ears.right}`),
      el('span', { class: 'ear-left' }, `✕ ${t.ears.left}`),
      el('span', {}, `↓ ${t.sheetNr}`),
    );
    $('[data-sheet]').replaceChildren(
      el('h1', {}, t.sheetTitle),
      el('p', { class: 'sheet-lede' }, t.sheetLede),
      el('p', { class: 'label' }, `${t.sheetDate}: ${date}`),
      recBox,
      ears,
      el('h2', {}, t.sheetForDoctor),
      el('p', { class: 'sheet-note' }, t.sheetNote),
      el('div', { class: 'sheet-doctor' }, el('div', {}, chart, legend), el('div', {}, table, el('p', {}, fill(t.sheetQuality, run.falsePositives, run.catchTrials)), el('p', {}, `${t.sheetDevice}: ${device || '—'}`), el('p', {}, `${t.sheetFlags}: ${state.flags.length ? state.flags.map((f) => t.flags[f]).join('; ') : t.sheetNone}`))),
      el('h2', {}, fill(t.sheetQuestionnaire, a.score)),
      answers,
      el('blockquote', {}, t.disclaimer),
    );
  }

  function repeat() {
    state.run = null;
    state.assessment = null;
    resetChannels();
    show('volume');
  }

  // ---------------------------------------------------------------- wiring

  root.addEventListener('click', async (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('button, a');
    if (!target || !root.contains(target)) return;
    const d = target.dataset;
    if (d.go) return show(d.go as StepName);
    if (d.transducer) return pick('transducer', d.transducer);
    if (d.connection) return pick('connection', d.connection);
    if (d.channel) return answerChannel(d.channel);
    switch (d.action) {
      case 'start':
        state.qIndex = 0;
        return show('q');
      case 'q-back':
        if (state.qIndex === 0) return show('intro');
        state.qIndex--;
        return renderQuestion();
      case 'flags-back':
        state.qIndex = QUESTIONS.length - 1;
        return show('q');
      case 'flags-none':
        flagBoxes.forEach((b) => (b.checked = false));
        syncFlags();
        return show('quiet');
      case 'flags-confirm':
        $('[data-flags-list]').hidden = true;
        $('[data-flags-urgent]').hidden = false;
        return;
      case 'hp-next':
        $<HTMLButtonElement>('[data-action="volume-done"]').disabled = true;
        return show('volume');
      case 'volume-toggle':
        return toggleReference();
      case 'volume-done':
        resetChannels();
        return show('channels');
      case 'channel-play':
        return playChannel();
      case 'channel-reset':
        return resetChannels();
      case 'test-start':
        await engine.context(); // unlock audio within the tap (iOS)
        show('test');
        return runTest();
      case 'test-cancel':
        return show('instructions');
      case 'print':
        return window.print();
      case 'repeat':
        return repeat();
    }
  });

  // Leaving the page mid-test (back button, closing the tab) stops the sound.
  window.addEventListener('pagehide', () => {
    state.testId++;
    engine.stop();
  });
}
