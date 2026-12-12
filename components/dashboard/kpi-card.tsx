import { compare, type Comparison } from "@/lib/dashboard-format";

interface KpiCardProps {
  label: string;
  value: string;
  /** Small line under the value, e.g. "of 300 returns" */
  detail?: string;
  now: number | null;
  before: number | null;
  /** Last year's value, formatted the same way as `value` */
  beforeText: string;
  goodWhen: "up" | "down";
  decimals?: number;
  unit?: string;
}

const toneClass: Record<Comparison["tone"], string> = {
  good: "text-app-good",
  bad: "text-app-bad",
  neutral: "text-app-muted",
};

/** A headline number with how it compares to the same time last year. */
export default function KpiCard({ label, value, detail, now, before, beforeText, goodWhen, decimals = 0, unit = "" }: KpiCardProps) {
  const cmp = compare(now, before, goodWhen, decimals);
  return (
    <div className="app-card flex flex-col gap-1 p-5 print:break-inside-avoid">
      <div className="text-sm font-medium text-app-muted">{label}</div>
      <div className="text-3xl font-bold leading-tight text-app-text">{value}</div>
      {detail && <div className="text-xs text-app-muted">{detail}</div>}
      <div className="mt-2 border-t border-app-border pt-2 text-sm">
        {cmp ? (
          <span className={toneClass[cmp.tone]}>
            <span aria-hidden="true">{cmp.arrow} </span>
            <span className="sr-only">{cmp.spoken}, </span>
            <span className="font-semibold">
              {cmp.change}
              {cmp.change !== "no change" ? unit : ""}
              {cmp.pct ? ` (${cmp.pct})` : ""}
            </span>
            <span className="text-app-muted"> vs {beforeText} at this time last year</span>
          </span>
        ) : (
          <span className="text-app-muted">No data from last year to compare</span>
        )}
      </div>
    </div>
  );
}
