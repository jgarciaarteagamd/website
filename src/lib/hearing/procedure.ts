// Automated threshold search for the online hearing check (modified Hughson-Westlake, the
// ascending method of ISO 8253-1). Pure logic, no audio: the page asks next() what to play and
// reports the listener's answer with record().
//
// Per frequency:
//   1. Initial run from the start level: while the listener responds, down 10 dB; while they do
//      not, up 10 dB. The first change of answer starts the bracketing.
//   2. Bracketing: after a response −10 dB, after no response +5 dB. A presentation that follows
//      a "no response" is ASCENDING.
//   3. Threshold = lowest level with 2 responses on ascending presentations.
//   4. Limits: no response twice at the maximum → "no response"; responses at −10 dB twice →
//      −10 dB; more than MAX_PRESENTATIONS → best estimate, flagged as unreliable.
// Frequencies are tested in the given order, ear by ear. The next frequency starts 10 dB above
// the threshold found nearest to it. Silent catch trials are slipped in at random to spot
// presses without a beep.
import type { EarSide } from './tone';

export const HL_MIN = -10;
const MAX_PRESENTATIONS = 40;

export type Threshold = { level: number; unreliable?: boolean } | { noResponse: true };

export interface Step {
  ear: EarSide;
  frequency: number;
  level: number;
  /** Nothing is played: a press is a false positive. */
  catchTrial: boolean;
}

export interface ProcedureOptions {
  ears: EarSide[];
  sequence: number[];
  /** Highest level that may be played at a frequency. */
  maxLevel: (frequency: number) => number;
  /** Chance of a silent catch trial before a real beep (0 = none). */
  catchRate?: number;
  random?: () => number;
  startLevel?: number;
}

export interface ProcedureResults {
  thresholds: Record<EarSide, Partial<Record<number, Threshold>>>;
  presentations: number;
  catchTrials: number;
  falsePositives: number;
  warnings: string[];
}

interface Search {
  ear: EarSide;
  frequency: number;
  max: number;
  level: number;
  bracketing: boolean;
  lastResponse: boolean | null;
  firstAnswer: boolean | null;
  asc: Map<number, { trials: number; responses: number }>;
  presentations: number;
  noResponseAtMax: number;
  responsesAtMin: number;
}

export class ThresholdProcedure {
  private queue: { ear: EarSide; frequency: number }[] = [];
  private search: Search | null = null;
  private pendingCatch = false;
  private lastWasCatch = false;
  private random: () => number;
  private catchRate: number;
  private startLevel: number;
  private maxLevel: (frequency: number) => number;
  readonly results: ProcedureResults = {
    thresholds: { right: {}, left: {} },
    presentations: 0,
    catchTrials: 0,
    falsePositives: 0,
    warnings: [],
  };

  constructor(o: ProcedureOptions) {
    this.random = o.random ?? Math.random;
    this.catchRate = o.catchRate ?? 0.1;
    this.startLevel = o.startLevel ?? 40;
    this.maxLevel = o.maxLevel;
    for (const ear of o.ears) for (const frequency of o.sequence) this.queue.push({ ear, frequency });
    this.startNext();
  }

  get done(): boolean {
    return this.search === null;
  }

  /** Tones finished so far. */
  get finished(): number {
    return Object.keys(this.results.thresholds.right).length + Object.keys(this.results.thresholds.left).length;
  }

  /** Beeps played so far for the tone being searched (catch trials not counted). */
  get currentPresentations(): number {
    return this.search?.presentations ?? 0;
  }

  /** What to play now (null when the procedure has finished). */
  next(): Step | null {
    const s = this.search;
    if (!s) return null;
    if (!this.pendingCatch && !this.lastWasCatch && this.catchRate > 0 && this.random() < this.catchRate) {
      this.pendingCatch = true;
    }
    return { ear: s.ear, frequency: s.frequency, level: s.level, catchTrial: this.pendingCatch };
  }

  /** Reports whether the listener pressed for the step returned by next(). */
  record(responded: boolean): void {
    const s = this.search;
    if (!s) return;
    this.results.presentations += 1;
    if (this.pendingCatch) {
      this.pendingCatch = false;
      this.lastWasCatch = true;
      this.results.catchTrials += 1;
      if (responded) this.results.falsePositives += 1;
      return;
    }
    this.lastWasCatch = false;
    s.presentations += 1;
    const ascending = s.bracketing && s.lastResponse === false;

    if (ascending || (s.bracketing && s.level === HL_MIN && s.lastResponse === true)) {
      const a = s.asc.get(s.level) ?? { trials: 0, responses: 0 };
      a.trials += 1;
      if (responded) a.responses += 1;
      s.asc.set(s.level, a);
      if (responded && a.responses >= 2) return this.finish({ level: s.level });
    }

    if (!responded && s.level >= s.max) {
      s.noResponseAtMax += 1;
      if (s.noResponseAtMax >= 2) return this.finish({ noResponse: true });
    }
    if (responded && s.level <= HL_MIN) {
      s.responsesAtMin += 1;
      if (s.responsesAtMin >= 2) return this.finish({ level: HL_MIN });
    }
    if (s.presentations >= MAX_PRESENTATIONS) return this.finish(this.bestEstimate(s));

    if (!s.bracketing) {
      if (s.firstAnswer === null) s.firstAnswer = responded;
      if (responded !== s.firstAnswer) s.bracketing = true;
    }
    if (s.bracketing) s.level += responded ? -10 : 5;
    else s.level += responded ? -10 : 10;
    s.level = Math.max(HL_MIN, Math.min(s.max, s.level));
    s.lastResponse = responded;
  }

  private bestEstimate(s: Search): Threshold {
    const levels = [...s.asc.entries()].filter(([, a]) => a.responses * 2 >= a.trials && a.responses > 0).map(([l]) => l);
    if (!levels.length) return { noResponse: true };
    return { level: Math.min(...levels), unreliable: true };
  }

  private finish(t: Threshold): void {
    const s = this.search!;
    this.results.thresholds[s.ear][s.frequency] = t;
    if ('level' in t && t.unreliable) this.results.warnings.push(`unreliable_${s.ear}_${s.frequency}`);
    this.startNext();
  }

  /** Threshold already found at the nearest frequency (log scale) of the same ear. */
  private nearestThreshold(ear: EarSide, frequency: number): number | undefined {
    let best: { d: number; level: number } | undefined;
    for (const [f, t] of Object.entries(this.results.thresholds[ear])) {
      if (!t || !('level' in t)) continue;
      const d = Math.abs(Math.log2(Number(f) / frequency));
      if (!best || d < best.d) best = { d, level: t.level };
    }
    return best?.level;
  }

  private startNext(): void {
    const item = this.queue.shift();
    if (!item) {
      this.search = null;
      if (this.results.catchTrials >= 3 && this.results.falsePositives / this.results.catchTrials > 0.3) {
        this.results.warnings.push('false_positives_high');
      }
      return;
    }
    const max = this.maxLevel(item.frequency);
    const prev = this.nearestThreshold(item.ear, item.frequency);
    const start = prev === undefined ? this.startLevel : prev + 10;
    this.search = {
      ...item,
      max,
      level: Math.max(HL_MIN + 10, Math.min(max, start)),
      bracketing: false,
      lastResponse: null,
      firstAnswer: null,
      asc: new Map(),
      presentations: 0,
      noResponseAtMax: 0,
      responsesAtMin: 0,
    };
  }
}
