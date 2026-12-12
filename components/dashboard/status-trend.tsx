'use client';

import { useEffect, useMemo, useState } from 'react';
import { Chart } from 'primereact/chart';
import { Card } from 'primereact/card';
import { Dropdown } from 'primereact/dropdown';
import { MultiSelect } from 'primereact/multiselect';
import { createClient } from '@/lib/supabase/client';

type Granularity = 'day' | 'week' | 'month' | 'quarter' | 'year';

interface StatusTrendProps {
  accountId: string;
  statuses: Array<{ id: number; name: string }>;
  completedStatusId: number | null;
  /** Season being viewed: line k compares return year (returnYear - k) k years back. null = all returns. */
  returnYear: number | null;
  textColor: string;
  gridColor: string;
}

// This year is blue and bold, last year gray; any older years get quieter colors and thinner lines.
const YEAR_COLORS = ['#2563eb', '#94a3b8', '#f59e0b', '#16a34a', '#7c3aed', '#0891b2'];
const THIS_YEAR_COLOR = YEAR_COLORS[0];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_MS = 86400000;

/** A bucket on the chart's x axis; `sampleAt` is when to count (null = in the future for the current year). */
interface Bucket {
  label: string;
  sampleAt: Date | null;
}

/** Buckets for one calendar year. Week k is days 7(k-1)+1..7k of the year; day d is the d-th day (1..365). All UTC. */
function bucketsFor(granularity: Exclude<Granularity, 'year'>, year: number, now: Date): Bucket[] {
  const jan1 = Date.UTC(year, 0, 1);
  const spec: Array<{ label: string; start: number; end: number }> = [];
  if (granularity === 'month') {
    for (let m = 0; m < 12; m++) spec.push({ label: MONTHS[m], start: Date.UTC(year, m, 1), end: Date.UTC(year, m + 1, 1) - 1 });
  } else if (granularity === 'quarter') {
    for (let q = 0; q < 4; q++) spec.push({ label: `Q${q + 1}`, start: Date.UTC(year, 3 * q, 1), end: Date.UTC(year, 3 * (q + 1), 1) - 1 });
  } else if (granularity === 'week') {
    for (let k = 1; k <= 52; k++) spec.push({ label: `Wk ${k}`, start: jan1 + (k - 1) * 7 * DAY_MS, end: jan1 + k * 7 * DAY_MS - 1 });
  } else {
    for (let d = 1; d <= 365; d++) {
      const label = `${MONTHS[new Date(Date.UTC(2023, 0, d)).getUTCMonth()]} ${new Date(Date.UTC(2023, 0, d)).getUTCDate()}`;
      spec.push({ label, start: jan1 + (d - 1) * DAY_MS, end: jan1 + d * DAY_MS - 1 });
    }
  }
  const nowMs = now.getTime();
  return spec.map(({ label, start, end }) => ({
    label,
    // Finished buckets are counted at their end; the one in progress, as of now; later ones aren't drawn.
    sampleAt: end <= nowMs ? new Date(end) : start <= nowMs ? now : null,
  }));
}

export default function StatusTrend({ accountId, statuses, completedStatusId, returnYear, textColor, gridColor }: StatusTrendProps) {
  const [granularity, setGranularity] = useState<Granularity>('month');
  const [lookback, setLookback] = useState(1); // earlier years shown alongside this year
  const [seriesKeys, setSeriesKeys] = useState<string[]>(['active']); // one or more: 'active', 'all', or a status id
  const [rows, setRows] = useState<Array<{ point_index: number; status_id: number | string; item_count: number | string }> | null>(null);
  const [error, setError] = useState(false);

  const now = useMemo(() => new Date(), []);
  const thisYear = now.getUTCFullYear();
  const years = useMemo(() => Array.from({ length: lookback + 1 }, (_, i) => thisYear - i), [lookback, thisYear]);

  // What to sample: one moment per bucket per year (or, for "year", the same calendar moment in each year).
  // Samples are grouped by year because, when a season is chosen, each year is a different return-year cohort.
  const plan = useMemo(() => {
    const cohort = (yearsBack: number) => (returnYear === null ? null : returnYear - yearsBack);
    if (granularity === 'year') {
      const ordered = [...years].reverse(); // oldest first
      const groups = ordered.map((y) => {
        const d = new Date(now);
        d.setUTCFullYear(y);
        const at = d.getUTCMonth() === now.getUTCMonth() ? d : new Date(Date.UTC(y, now.getUTCMonth() + 1, 0, 23, 59, 59, 999)); // Feb 29 -> Feb 28
        return { rr: cohort(thisYear - y), samples: [at] as Array<Date | null> };
      });
      return { labels: ordered.map(String), groups };
    }
    const perYear = years.map((y) => bucketsFor(granularity, y, now));
    return {
      labels: perYear[0].map((b) => b.label),
      groups: perYear.map((bs, yi) => ({ rr: cohort(yi), samples: bs.map((b) => b.sampleAt) })),
    };
  }, [granularity, years, now, thisYear, returnYear]);
  const samples = useMemo(() => plan.groups.flatMap((g) => g.samples), [plan]);

  // One request per year/cohort when the granularity or lookback changes; switching status re-reads the same rows.
  useEffect(() => {
    let cancelled = false;
    setRows(null);
    setError(false);
    let offset = 0;
    const calls = plan.groups.map((g) => {
      const points = g.samples.filter((d): d is Date => d !== null).map((d) => d.toISOString());
      const start = offset;
      offset += points.length;
      if (points.length === 0) return Promise.resolve({ data: [], error: null, start });
      return createClient()
        .rpc('get_status_counts_series', { p_account_id: Number(accountId), p_points: points, p_return_year: g.rr })
        .then((res) => ({ data: res.data, error: res.error, start }));
    });
    Promise.all(calls).then((results) => {
      if (cancelled) return;
      const failed = results.find((r) => r.error);
      if (failed) { console.error('Error loading trend:', failed.error); setError(true); return; }
      setRows(results.flatMap((r) => (r.data ?? []).map((row: { point_index: number; status_id: number | string; item_count: number | string }) => ({ ...row, point_index: row.point_index + r.start }))));
    });
    return () => { cancelled = true; };
  }, [plan, accountId]);

  const seriesOptions = [
    { label: 'Active (not completed)', value: 'active' },
    { label: 'All returns', value: 'all' },
    ...statuses.map((s) => ({ label: s.name, value: String(s.id) })),
  ];

  // value of each chosen series at each sampled point (null = no history / not yet happened)
  const valuesByKey = useMemo(() => {
    const sampleIdx: Array<number | null> = [];
    let next = 0;
    samples.forEach((d) => sampleIdx.push(d ? ++next : null)); // point_index is 1-based over the non-null samples
    const byPoint = new Map<number, Map<number, number>>();
    (rows ?? []).forEach((r) => {
      const m = byPoint.get(r.point_index) ?? new Map<number, number>();
      m.set(Number(r.status_id), Number(r.item_count));
      byPoint.set(r.point_index, m);
    });
    const valueOf = (key: string, m: Map<number, number>) => {
      const all = [...m.values()].reduce((a, b) => a + b, 0);
      if (key === 'all') return all;
      if (key === 'active') return all - (completedStatusId != null ? m.get(completedStatusId) ?? 0 : 0);
      return m.get(Number(key)) ?? 0;
    };
    const out: Record<string, Array<number | null>> = {};
    seriesKeys.forEach((key) => {
      out[key] = sampleIdx.map((idx) => {
        const m = idx === null ? undefined : byPoint.get(idx);
        return m ? valueOf(key, m) : null;
      });
    });
    return out;
  }, [rows, samples, seriesKeys, completedStatusId]);
  const allValues = Object.values(valuesByKey).flat();

  const isYearView = granularity === 'year';
  const labelOf = (key: string) => seriesOptions.find((o) => o.value === key)?.label ?? key;
  const n = plan.labels.length;

  const axis = { ticks: { color: textColor, font: { size: 11 } }, grid: { color: gridColor, borderColor: gridColor } };
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index' as const, intersect: false },
    plugins: {
      legend: { display: false }, // one shared legend above the charts
      tooltip: { callbacks: { title: (items: Array<{ dataIndex: number }>) => plan.labels[items[0]?.dataIndex ?? 0] } },
    },
    scales: {
      x: { ...axis, ticks: { ...axis.ticks, autoSkip: true, maxTicksLimit: granularity === 'day' ? 8 : granularity === 'week' ? 9 : 12 } },
      // Lines: fit the axis to the data (a little headroom, never below 0) so the lines use the full height.
      // Bars (the by-year view) must start at 0 to stay honest.
      y: isYearView
        ? { ...axis, beginAtZero: true }
        : {
            ...axis,
            beginAtZero: false,
            grace: '10%',
            afterDataLimits: (scale: { min: number }) => {
              if (scale.min < 0) scale.min = 0;
            },
          },
    },
  };

  // The answer in words: now vs. the same point last year.
  const headline = (key: string) => {
    const v = valuesByKey[key];
    let now: number | null;
    let before: number | null;
    if (isYearView) {
      now = v[v.length - 1] ?? null; // oldest -> newest
      before = v[v.length - 2] ?? null;
    } else {
      const thisYear = v.slice(0, n); // newest year first
      let idx = thisYear.length - 1;
      while (idx >= 0 && thisYear[idx] === null) idx--;
      now = idx >= 0 ? thisYear[idx] : null;
      before = idx >= 0 ? v[n + idx] ?? null : null; // the same bucket, one year earlier
    }
    if (now === null) return { text: 'No history yet', diff: null as string | null };
    if (before === null) return { text: `${now} now`, diff: 'no history from last year to compare' };
    const d = now - before;
    const pct = before > 0 ? ` (${d > 0 ? '+' : '−'}${Math.round((Math.abs(d) / before) * 100)}%)` : '';
    return {
      text: `${now} now`,
      diff: d === 0 ? `${before} at this time last year, no change` : `${before} at this time last year, ${d > 0 ? '+' : '−'}${Math.abs(d)}${pct}`,
    };
  };

  const chartFor = (key: string) => {
    if (isYearView) {
      return {
        type: 'bar' as const,
        data: {
          labels: plan.labels,
          datasets: [{
            label: labelOf(key),
            data: valuesByKey[key],
            backgroundColor: plan.labels.map((_, i) => (i === plan.labels.length - 1 ? THIS_YEAR_COLOR : YEAR_COLORS[1])),
            borderRadius: 6,
            borderWidth: 0,
          }],
        },
      };
    }
    return {
      type: 'line' as const,
      data: {
        labels: plan.labels,
        datasets: years.map((y, yi) => ({
          label: String(y),
          data: valuesByKey[key].slice(yi * n, (yi + 1) * n),
          borderColor: YEAR_COLORS[yi % YEAR_COLORS.length],
          backgroundColor: YEAR_COLORS[yi % YEAR_COLORS.length],
          borderWidth: yi === 0 ? 3 : yi === 1 ? 2 : 1.5,
          tension: 0.3,
          pointRadius: granularity === 'day' || granularity === 'week' ? 0 : 3,
          spanGaps: false,
          order: years.length - yi, // this year draws on top
        })),
      },
    };
  };

  const noHistory = rows !== null && allValues.every((v) => v === null);

  return (
    <Card>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-semibold text-app-text">Trend by Year</h3>
        <div className="flex flex-wrap items-center gap-3">
          <MultiSelect
            value={seriesKeys}
            options={seriesOptions}
            onChange={(e) => e.value.length > 0 && setSeriesKeys(e.value)}
            display="comma"
            maxSelectedLabels={1}
            selectedItemsLabel="{0} statuses"
            showSelectAll={false}
            className="w-64"
            aria-label="Statuses to chart"
          />
          <Dropdown
            value={granularity}
            options={[
              { label: 'By day', value: 'day' },
              { label: 'By week', value: 'week' },
              { label: 'By month', value: 'month' },
              { label: 'By quarter', value: 'quarter' },
              { label: 'By year', value: 'year' },
            ]}
            onChange={(e) => setGranularity(e.value)}
            className="w-36"
            aria-label="Group by"
          />
          <Dropdown
            value={lookback}
            options={[1, 2, 3, 5].map((c) => ({ label: `${c} ${c === 1 ? 'year' : 'years'} back`, value: c }))}
            onChange={(e) => setLookback(e.value)}
            className="w-40"
            aria-label="Years back"
          />
        </div>
      </div>
      <p className="mb-3 text-sm text-app-muted">
        {isYearView
          ? 'Returns on this date in each year.'
          : 'Returns at the end of each period. Each year is a line, so the same time of year lines up.'}
        {returnYear !== null && ` Each line is its own season: ${returnYear} returns this year, ${returnYear - 1} returns last year, and so on.`}
      </p>

      {!isYearView && (
        <ul className="mb-4 flex list-none flex-wrap items-center gap-4 p-0 text-xs text-app-muted">
          {years.map((y, yi) => (
            <li key={y} className="flex items-center gap-1.5">
              <span aria-hidden="true" className="inline-block h-0.5 w-5 rounded" style={{ background: YEAR_COLORS[yi % YEAR_COLORS.length], height: yi === 0 ? 3 : 2 }} />
              <span className={yi === 0 ? 'font-semibold text-app-text' : ''}>{y}</span>
            </li>
          ))}
        </ul>
      )}

      {error ? (
        <p className="m-0 rounded-xl border border-app-border bg-app-inset p-4 text-sm text-app-muted">Couldn&apos;t load the trend.</p>
      ) : rows === null ? (
        <p className="m-0 text-sm text-app-muted">Loading…</p>
      ) : noHistory ? (
        <p className="m-0 rounded-xl border border-app-border bg-app-inset p-4 text-sm text-app-muted">
          No status history for these years yet, so there is nothing to chart.
        </p>
      ) : (
        <div className={seriesKeys.length > 1 ? 'grid grid-cols-1 gap-4 lg:grid-cols-2' : 'grid grid-cols-1 gap-4'}>
          {seriesKeys.map((key) => {
            const h = headline(key);
            const chart = chartFor(key);
            return (
              <div key={key} className="rounded-xl border border-app-border bg-app-inset p-4">
                <div className="mb-3">
                  <div className="text-sm font-semibold text-app-text">{labelOf(key)}</div>
                  <div className="mt-0.5 text-sm text-app-muted">
                    <span className="font-semibold text-app-text">{h.text}</span>
                    {h.diff ? <> · {h.diff}</> : null}
                  </div>
                </div>
                <Chart type={chart.type} data={chart.data} options={options} style={{ position: 'relative', height: seriesKeys.length > 1 ? '220px' : '320px' }} />
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
