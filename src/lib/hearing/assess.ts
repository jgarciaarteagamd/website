// Online hearing check on the visitor's own phone or computer — NOT calibrated.
//
// Nothing is known about the device, the headphones or the volume, so the levels cannot be true
// dB HL. The visitor sets the volume so a 1 kHz reference tone (REF_DBFS, both ears) sounds
// clear and comfortable, like a normal conversation (~60 dB SPL ≈ 55 dB HL). From that
// assumption the check works on an ESTIMATED hearing-level scale:
//
//   dBFS = estimatedHL − (ASSUMED_REF_HL − REF_DBFS) + FREQ_OFFSET[f]
//
// FREQ_OFFSET is a generic headphone correction (RETSPL differences relative to 1 kHz). The
// estimate carries ±15–20 dB of uncertainty. What it shows reasonably well: differences between
// the ears, the shape of the curve (e.g. a high-frequency drop) and inconsistent answers. It
// cannot rule out a loss that is the same in both ears. Visitors see plain categories; the
// estimated values only appear on the printed sheet, for the doctor.
import type { ProcedureResults } from './procedure';
import type { EarSide } from './tone';

export const REF_DBFS = -25;
export const REF_FREQUENCY = 1000;
export const ASSUMED_REF_HL = 55;
export const MAX_DBFS = -6;
/** Order per ear (about 4–5 minutes for both ears). */
export const SEQUENCE = [1000, 2000, 4000, 500];
/** Frequencies of the estimated pure-tone average. */
export const PTA_FREQUENCIES = [500, 1000, 2000, 4000];
export const FREQ_OFFSET: Record<number, number> = { 250: 18.5, 500: 4.5, 1000: 0, 2000: 2, 4000: 2.5, 6000: 8.5, 8000: 6 };
/** Estimated level of the left/right check beeps. */
export const CHANNEL_LEVEL = 40;

const K = ASSUMED_REF_HL - REF_DBFS;

export function estToDbfs(estHl: number, frequency: number): number {
  return estHl - K + (FREQ_OFFSET[frequency] ?? 0);
}

/** Highest estimated level playable without going over MAX_DBFS (5-dB steps). */
export function maxLevel(frequency: number): number {
  return Math.floor((MAX_DBFS + K - (FREQ_OFFSET[frequency] ?? 0)) / 5) * 5;
}

// ---------------------------------------------------------------------------------------------
// Questionnaire

export type ScaleAnswer = 0 | 1 | 2 | 3 | 4;
export interface Answers {
  /** Self-rated hearing: 0 very good … 4 a lot of difficulty. */
  selfRating?: ScaleAnswer;
  /** Frequency scales: 0 never … 4 always. */
  quiet?: ScaleAnswer;
  noise?: ScaleAnswer;
  phone?: ScaleAnswer;
  tv?: ScaleAnswer;
  worseEar?: 'none' | 'right' | 'left';
  tinnitus?: 'no' | 'sometimes' | 'constant';
}

export const SCALE_QUESTIONS = ['selfRating', 'quiet', 'noise', 'phone', 'tv'] as const;
export const RED_FLAGS = ['sudden', 'pain_discharge', 'vertigo', 'pulsatile', 'trauma'] as const;
export type RedFlag = (typeof RED_FLAGS)[number];

/** 0–20: higher = more everyday difficulty. */
export function questionnaireScore(a: Answers): number {
  return SCALE_QUESTIONS.reduce((s, k) => s + (a[k] ?? 0), 0);
}
export const QUESTIONNAIRE_REVIEW_SCORE = 8;

// ---------------------------------------------------------------------------------------------
// Results

export type EstThreshold = number | 'nr' | undefined;
export type EstThresholds = Record<EarSide, Partial<Record<number, EstThreshold>>>;

export function thresholdsFromRun(results: ProcedureResults): EstThresholds {
  const out: EstThresholds = { right: {}, left: {} };
  for (const ear of ['right', 'left'] as const) {
    for (const [f, t] of Object.entries(results.thresholds[ear])) {
      if (!t) continue;
      out[ear][Number(f)] = 'level' in t ? t.level : 'nr';
    }
  }
  return out;
}

/** Estimated average over PTA_FREQUENCIES ("no response" counts as max + 5). Null if < 3 values. */
export function estimatedPta(th: Partial<Record<number, EstThreshold>>): number | null {
  const vals: number[] = [];
  for (const f of PTA_FREQUENCIES) {
    const v = th[f];
    if (typeof v === 'number') vals.push(v);
    else if (v === 'nr') vals.push(maxLevel(f) + 5);
  }
  if (vals.length < 3) return null;
  return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
}

export type EarCategory = 'good' | 'possible_loss' | 'probable_loss' | 'incomplete';
export const GOOD_MAX = 30;
export const POSSIBLE_MAX = 50;

export function earCategory(pta: number | null): EarCategory {
  if (pta === null) return 'incomplete';
  if (pta <= GOOD_MAX) return 'good';
  if (pta <= POSSIBLE_MAX) return 'possible_loss';
  return 'probable_loss';
}

export const ASYMMETRY_PTA_DB = 15;
export const ASYMMETRY_SINGLE_DB = 25;

export function isAsymmetric(th: EstThresholds, ptaR: number | null, ptaL: number | null): boolean {
  if (ptaR !== null && ptaL !== null && Math.abs(ptaR - ptaL) >= ASYMMETRY_PTA_DB) return true;
  for (const f of PTA_FREQUENCIES) {
    const r = th.right[f];
    const l = th.left[f];
    const rv = r === 'nr' ? maxLevel(f) + 5 : r;
    const lv = l === 'nr' ? maxLevel(f) + 5 : l;
    if (typeof rv === 'number' && typeof lv === 'number' && Math.abs(rv - lv) >= ASYMMETRY_SINGLE_DB) return true;
  }
  return false;
}

export type Recommendation = 'urgent' | 'review' | 'repeat' | 'ok';

export interface Assessment {
  pta: Record<EarSide, number | null>;
  category: Record<EarSide, EarCategory>;
  asymmetric: boolean;
  unreliable: boolean;
  score: number;
  recommendation: Recommendation;
  reasons: string[];
}

export function assess(input: {
  thresholds: EstThresholds;
  answers: Answers;
  redFlags: RedFlag[];
  falsePositiveRate: number;
  warnings: string[];
}): Assessment {
  const { thresholds, answers, redFlags } = input;
  const pta = { right: estimatedPta(thresholds.right), left: estimatedPta(thresholds.left) };
  const category = { right: earCategory(pta.right), left: earCategory(pta.left) };
  const asymmetric = isAsymmetric(thresholds, pta.right, pta.left);
  const unreliable =
    input.falsePositiveRate > 0.3 ||
    input.warnings.some((w) => w.startsWith('unreliable_')) ||
    category.right === 'incomplete' ||
    category.left === 'incomplete';
  const score = questionnaireScore(answers);

  const reasons: string[] = [];
  if (redFlags.length) reasons.push('red_flags');
  if (category.right === 'possible_loss' || category.left === 'possible_loss') reasons.push('possible_loss');
  if (category.right === 'probable_loss' || category.left === 'probable_loss') reasons.push('probable_loss');
  if (asymmetric) reasons.push('asymmetry');
  if (score >= QUESTIONNAIRE_REVIEW_SCORE) reasons.push('complaints');
  if (answers.worseEar && answers.worseEar !== 'none') reasons.push('reported_worse_ear');
  if (answers.tinnitus === 'constant') reasons.push('constant_tinnitus');
  if (unreliable) reasons.push('unreliable');

  let recommendation: Recommendation = 'ok';
  if (redFlags.length) recommendation = 'urgent';
  else if (reasons.some((r) => r !== 'unreliable')) recommendation = 'review';
  else if (unreliable) recommendation = 'repeat';

  return { pta, category, asymmetric, unreliable, score, recommendation, reasons };
}
