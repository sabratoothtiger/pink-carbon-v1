'use client';

import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { Button } from 'primereact/button';
import { Dropdown } from 'primereact/dropdown';
import { applyTheme, useTheme } from '@/lib/theme';
import { buildCsv, csvEscape, downloadCsv } from '@/utils/csv-export';
import { extensionRate, weeksToClear } from '@/lib/dashboard-format';
import type { DashboardData } from '@/lib/supabase/types';
import KpiCard from './kpi-card';
import FlowChart from './flow-chart';
import DeadlinePanel from './deadline-panel';
import StuckPanel from './stuck-panel';
import StatusTrend from './status-trend';

const fmt1 = (n: number | null, suffix = '') => (n === null ? '—' : `${n.toFixed(1)}${suffix}`);

export default function DashboardClient({ data }: { data: DashboardData }) {
  const router = useRouter();
  const { theme } = useTheme();
  // Chart.js draws to a canvas, so it can't read CSS variables; pick colors per theme.
  const textColor = theme === 'light' ? '#475569' : '#94a3b8';
  const gridColor = theme === 'light' ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.15)';

  const { now, lastYear, returnYear } = data;
  const scopeLabel = returnYear === null ? 'All return years' : `${returnYear} returns`;
  const lastScopeLabel = returnYear === null ? 'a year ago' : `${returnYear - 1} returns`;
  const statusNames = Object.fromEntries(data.statuses.map((s) => [s.id, s.name])) as Record<number, string>;

  const nowExt = extensionRate(now);
  const lastExt = extensionRate(lastYear);
  const nowWeeks = weeksToClear(now);
  const lastWeeks = weeksToClear(lastYear);

  const scopeOptions = [
    ...data.availableYears.map((y) => ({ label: `${y} returns`, value: String(y) })),
    { label: 'All return years', value: 'all' },
  ];

  // ---- Export: one CSV with the headline numbers and each section below them.
  const exportCsv = () => {
    const lines: string[] = [];
    const section = (title: string, headers: string[], rows: (string | number | null)[][]) => {
      lines.push(csvEscape(title), buildCsv(headers, rows), '');
    };
    const asOf = format(new Date(data.asOfNow), 'yyyy-MM-dd');
    section(`Headline numbers (${scopeLabel}, as of ${asOf})`, ['Metric', 'Now', `At this time last year (${lastScopeLabel})`], [
      ['Returns', now?.total ?? '', lastYear?.total ?? ''],
      ['Completed', now?.completed ?? '', lastYear?.completed ?? ''],
      ['Open', now?.active ?? '', lastYear?.active ?? ''],
      ['Average turnaround (days)', now?.avgTurnaroundDays ?? '', lastYear?.avgTurnaroundDays ?? ''],
      ['Extension rate (%)', nowExt === null ? '' : nowExt.toFixed(1), lastExt === null ? '' : lastExt.toFixed(1)],
      ['Weeks to clear backlog', nowWeeks === null ? '' : nowWeeks.toFixed(1), lastWeeks === null ? '' : lastWeeks.toFixed(1)],
      ['Completed in the last 28 days', now?.completions28d ?? '', lastYear?.completions28d ?? ''],
    ]);
    section('Open returns by status', ['Status', 'Open now', 'Open at this time last year'],
      data.statuses.filter((s) => s.id !== data.completedStatusId).map((s) => {
        const c = data.statusCounts.find((x) => x.statusId === s.id);
        return [s.name, c?.now ?? 0, c?.lastYear ?? 0];
      }));
    if (data.flow) {
      section('Weekly flow', ['Week ending', 'Received', 'Completed', 'Open at week end'],
        data.flow.map((w) => [format(new Date(w.weekEnd), 'yyyy-MM-dd'), w.received, w.completed, w.activeEnd]));
    }
    if (data.deadlines) {
      section('Returns at risk of missing a deadline', ['Return', 'Status', 'Deadline', 'Days left', 'On extension'],
        data.deadlines.atRisk.map((r) => [r.identifier, statusNames[r.statusId] ?? '', r.deadline, r.daysLeft, r.onExtension ? 'yes' : 'no']));
    }
    if (data.stuck) {
      section('Waiting longer than usual', ['Return', 'Status', 'Days in status', 'Usual wait (days)'],
        data.stuck.filter((r) => r.isSlow).map((r) => [r.identifier, statusNames[r.statusId] ?? '', Math.round(r.daysInStatus), r.typicalDays ?? '']));
    }
    downloadCsv(`dashboard-${returnYear ?? 'all'}-${asOf}.csv`, lines.join('\r\n'));
  };

  // ---- Print: always on the light theme (dark backgrounds don't print), then restore.
  const printPage = () => {
    const restore = theme;
    if (restore === 'dark') applyTheme('light');
    const done = () => {
      window.removeEventListener('afterprint', done);
      if (restore === 'dark') applyTheme('dark');
    };
    window.addEventListener('afterprint', done);
    setTimeout(() => window.print(), restore === 'dark' ? 600 : 0); // let the charts redraw in light colors
  };

  const noMetrics = !now && !lastYear;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header: what you're looking at, and the controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="m-0 text-2xl font-semibold text-app-text">Dashboard</h1>
          <p className="mb-0 mt-1 text-sm text-app-muted">
            {scopeLabel} · as of {format(new Date(data.asOfNow), 'MMM d, yyyy')}, compared with {format(new Date(data.asOfLastYear), 'MMM d, yyyy')}
            {returnYear !== null && ` (${lastScopeLabel})`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 print:hidden">
          <Dropdown
            value={returnYear === null ? 'all' : String(returnYear)}
            options={scopeOptions}
            onChange={(e) => router.push(`?year=${e.value}`)}
            className="w-48"
            aria-label="Season"
          />
          <Button icon="pi pi-download" label="Export CSV" outlined onClick={exportCsv} />
          <Button icon="pi pi-print" label="Print" outlined onClick={printPage} />
        </div>
      </div>

      {noMetrics && (
        <p className="m-0 rounded-xl border border-app-border bg-app-panel p-4 text-sm text-app-muted">
          The headline figures couldn&apos;t be loaded. If this is a new setup, the latest database migration may not have been applied yet.
        </p>
      )}

      {/* Scorecard */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Completed so far"
          value={now ? String(now.completed) : '—'}
          detail={now ? `of ${now.total} returns` : undefined}
          now={now?.completed ?? null}
          before={lastYear?.completed ?? null}
          beforeText={lastYear ? String(lastYear.completed) : '—'}
          goodWhen="up"
        />
        <KpiCard
          label="Average turnaround"
          value={fmt1(now?.avgTurnaroundDays ?? null, ' days')}
          detail={now ? `${now.turnaroundN} completed returns` : undefined}
          now={now?.avgTurnaroundDays ?? null}
          before={lastYear?.avgTurnaroundDays ?? null}
          beforeText={fmt1(lastYear?.avgTurnaroundDays ?? null, ' days')}
          goodWhen="down"
          decimals={1}
          unit=" days"
        />
        <KpiCard
          label="Filed on extension"
          value={nowExt === null ? '—' : `${nowExt.toFixed(0)}%`}
          detail={now ? `${now.onExtension} of ${now.total} returns` : undefined}
          now={nowExt === null ? null : Math.round(nowExt)}
          before={lastExt === null ? null : Math.round(lastExt)}
          beforeText={lastExt === null ? '—' : `${lastExt.toFixed(0)}%`}
          goodWhen="down"
          unit=" pts"
        />
        <KpiCard
          label="Weeks to clear backlog"
          value={nowWeeks === null ? '—' : `${nowWeeks.toFixed(1)} wks`}
          detail={now ? `${now.active} open · ${(now.completions28d / 4).toFixed(1)} finished a week lately` : undefined}
          now={nowWeeks}
          before={lastWeeks}
          beforeText={lastWeeks === null ? '—' : `${lastWeeks.toFixed(1)} wks`}
          goodWhen="down"
          decimals={1}
          unit=" wks"
        />
      </div>

      {/* Are we on pace? */}
      <div className="print:break-inside-avoid">
        <StatusTrend
          accountId={data.accountId}
          statuses={data.statuses.map((s) => ({ id: s.id, name: s.name }))}
          completedStatusId={data.completedStatusId}
          returnYear={returnYear}
          textColor={textColor}
          gridColor={gridColor}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <FlowChart flow={data.flow} now={now} lastYear={lastYear} textColor={textColor} gridColor={gridColor} />
        <DeadlinePanel accountId={data.accountId} deadlines={data.deadlines} statusNames={statusNames} />
      </div>

      <StuckPanel data={data} />
    </div>
  );
}
