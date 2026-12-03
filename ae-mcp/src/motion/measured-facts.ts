/**
 * Delivery facts, each with the measurement or convention behind it.
 *
 * Why this file exists. A number that lives in prose gets copied, and copies
 * drift. The classic case is the black before an outro / end card: different
 * projects wrote "0.5 s", "0.3 s" and "0.43 s" into their gates, because the prose
 * conflated three different quantities (see OUTRO below). A rule in code cannot be
 * half-copied.
 *
 * The contract: a threshold enters this file with where it comes from and how to
 * re-measure it. The OUTRO numbers are EXAMPLES from one delivered piece - measure
 * your own outro asset and pass its values to the functions below; the rule is
 * what transfers, not the numbers. The loudness targets are common streaming /
 * social delivery specs; change them here if your platform asks for others.
 */

export interface MeasuredFact<T> {
  value: T;
  /** Where the value comes from (a delivery, a spec, or "example"). */
  project: string;
  /** ISO date of the measurement, when there is one. */
  measured: string;
  /** How, in enough detail to repeat it. */
  method: string;
}

const fact = <T>(value: T, project: string, measured: string, method: string): MeasuredFact<T> => ({ value, project, measured, method });

// ---------------------------------------------------------------------------
// The outro
// ---------------------------------------------------------------------------

/**
 * Three quantities that are easy to confuse, which is how gates diverge:
 *
 *  1. `crossfadeSec` - how long the outro takes to cross in. The picture must
 *     already be black for all of it, or the last frame of the piece is still
 *     visible under the logo.
 *  2. `ownHeadBlackSec` - black already baked into the outro asset itself. It is
 *     a property of the file, not of the piece, and it differs per asset.
 *  3. `fillerBlackSec` - black the piece adds before the outro. This is the only
 *     one the editor controls, and the only one a gate should assert directly.
 *
 * The rule is (2) + (3) >= (1). A bare "black >= 0.5 s" in a gate hides which
 * asset it assumed: it passes with an asset carrying 0.43 s of its own black and
 * fails with one carrying 0.133 s. Gates must assert the rule, not the number.
 */
export const OUTRO = {
  crossfadeSec: fact(0.6, "example", "", "Example value: an outro that crosses in over 0.6 s. Measure yours by stepping the outro file frame by frame (or ae_render action=verify on it)."),
  ownHeadBlackSec: {
    /** Example: black carried by one outro master, read off its frames. */
    example: fact(0.133, "example", "", "Example value: frames read off the outro MP4 (ffmpeg blackdetect / ae_render action=verify reports headBlackSec)."),
  },
} as const;

/**
 * Filler black a piece must add before the outro, given the outro's crossfade and
 * the black the outro asset already carries. This is what a gate should assert -
 * it survives a change of outro asset, and a bare number does not.
 */
export function requiredFillerBlackSec(outroOwnHeadBlackSec: number = OUTRO.ownHeadBlackSec.example.value, crossfadeSec: number = OUTRO.crossfadeSec.value): number {
  return Math.max(0, Math.round((crossfadeSec - outroOwnHeadBlackSec) * 1000) / 1000);
}

export interface OutroBlackCheck {
  ok: boolean;
  totalSec: number;
  requiredSec: number;
  shortfallSec: number;
  explain: string;
}

/** Judges a measured filler against the rule, and says why in the same breath. */
export function checkOutroBlack(fillerSec: number, outroOwnHeadBlackSec: number = OUTRO.ownHeadBlackSec.example.value, crossfadeSec: number = OUTRO.crossfadeSec.value): OutroBlackCheck {
  const total = Math.round((fillerSec + outroOwnHeadBlackSec) * 1000) / 1000;
  const required = crossfadeSec;
  const ok = total >= required;
  const shortfall = ok ? 0 : Math.round((required - total) * 1000) / 1000;
  return {
    ok,
    totalSec: total,
    requiredSec: required,
    shortfallSec: shortfall,
    explain: `${fillerSec} s of filler + ${outroOwnHeadBlackSec} s of the outro's own black = ${total} s against a ${required} s crossfade${ok ? "" : `: ${shortfall} s short, so the last frame of the piece shows under the outro`}`,
  };
}

// ---------------------------------------------------------------------------
// Delivery
// ---------------------------------------------------------------------------

/**
 * The loudness target, and the reason it is here rather than in a gate template:
 * an audio gate that only checks alignment (e.g. "voice above -40 dB") passes a
 * mix that is inaudible on a phone. An audio gate that does not assert these two
 * numbers is not an audio gate.
 */
export const DELIVERY_AUDIO = {
  integratedLufs: fact({ target: -14.0, toleranceDb: 0.5 }, "common streaming / social delivery spec", "", "Measure with ffmpeg ebur128 (or ae_audio); correct with ffmpeg loudnorm. Change the target here if your platform asks for another (e.g. -16 or -23 LUFS)."),
  truePeakDbtp: fact(-1.0, "common streaming / social delivery spec", "", "True peak at or below -1.0 dBTP, measured with ffmpeg ebur128."),
  /** What an audio gate must assert. */
  gateMustAssert: ["level (LUFS integrated)", "true peak", "not only alignment"],
} as const;

export interface AudioCheck {
  ok: boolean;
  problems: string[];
}

export function checkDeliveryAudio(lufs: number, truePeakDbtp: number): AudioCheck {
  const { target, toleranceDb } = DELIVERY_AUDIO.integratedLufs.value;
  const tp = DELIVERY_AUDIO.truePeakDbtp.value;
  const problems: string[] = [];
  if (Math.abs(lufs - target) > toleranceDb) problems.push(`${lufs} LUFS outside ${target} ±${toleranceDb}`);
  if (truePeakDbtp > tp) problems.push(`true peak ${truePeakDbtp} dBTP above ${tp}`);
  return { ok: problems.length === 0, problems };
}

/** Everything in one shape, for the motion://measured-facts resource. */
export const MEASURED_FACTS = { OUTRO, DELIVERY_AUDIO } as const;
