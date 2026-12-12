import type { PaceMetrics } from "@/lib/supabase/types";

export type Tone = "good" | "bad" | "neutral";

export interface Comparison {
  arrow: "▲" | "▼" | "●";
  change: string; // "+12", "−0.8", "no change"
  pct: string | null; // "+21%" (null when last year was zero)
  tone: Tone;
  /** Screen-reader wording */
  spoken: string;
}

/**
 * How `now` compares with the same point last year. goodWhen says which direction is an improvement
 * (more completions is good; longer turnaround is not), which only affects the color.
 */
export function compare(
  now: number | null,
  before: number | null,
  goodWhen: "up" | "down",
  decimals = 0
): Comparison | null {
  if (now === null || before === null) return null;
  const diff = Number((now - before).toFixed(decimals));
  if (diff === 0) return { arrow: "●", change: "no change", pct: null, tone: "neutral", spoken: "no change" };
  const up = diff > 0;
  const sign = up ? "+" : "−";
  const change = `${sign}${Math.abs(diff).toFixed(decimals)}`;
  const pct = before !== 0 ? `${sign}${Math.round((Math.abs(now - before) / Math.abs(before)) * 100)}%` : null;
  const good = goodWhen === "up" ? up : !up;
  return {
    arrow: up ? "▲" : "▼",
    change,
    pct,
    tone: good ? "good" : "bad",
    spoken: `${up ? "up" : "down"} ${Math.abs(diff).toFixed(decimals)}`,
  };
}

/** At the last four weeks' completion pace, how many weeks would the open returns take to finish? */
export function weeksToClear(m: PaceMetrics | null): number | null {
  if (!m || m.completions28d <= 0) return null;
  return m.active / (m.completions28d / 4);
}

export function extensionRate(m: PaceMetrics | null): number | null {
  if (!m || m.total === 0) return null;
  return (m.onExtension / m.total) * 100;
}
