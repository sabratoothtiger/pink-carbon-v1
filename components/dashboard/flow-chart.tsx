'use client';

import { Chart } from 'primereact/chart';
import { format } from 'date-fns';
import type { FlowWeek, PaceMetrics } from '@/lib/supabase/types';
import { weeksToClear } from '@/lib/dashboard-format';

interface FlowChartProps {
  flow: FlowWeek[] | null;
  now: PaceMetrics | null;
  lastYear: PaceMetrics | null;
  textColor: string;
  gridColor: string;
}

/** Capacity: returns arriving vs. finished each week, with the open backlog. */
export default function FlowChart({ flow, now, lastYear, textColor, gridColor }: FlowChartProps) {
  const clearNow = weeksToClear(now);
  const clearLast = weeksToClear(lastYear);
  const perWeek = now ? now.completions28d / 4 : null;

  const axis = { ticks: { color: textColor, font: { size: 11 } }, grid: { color: gridColor, borderColor: gridColor } };

  return (
    <section className="app-card p-5 print:break-inside-avoid" aria-labelledby="capacity-title">
      <h2 id="capacity-title" className="m-0 text-lg font-semibold text-app-text">Do we have the capacity?</h2>
      <p className="mb-4 mt-1 text-sm text-app-muted">
        Returns arriving and finished each week, and how many are still open at the end of it.
      </p>

      <p className="mb-4 mt-0 rounded-xl border border-app-border bg-app-inset p-3 text-sm text-app-text">
        {clearNow === null || perWeek === null ? (
          <>Nothing has been completed in the last four weeks, so the time to clear the backlog can&apos;t be estimated.</>
        ) : (
          <>
            At the recent pace of <b>{perWeek.toFixed(1)} returns a week</b>, the <b>{now?.active}</b> open returns would take about{' '}
            <b>{clearNow.toFixed(1)} weeks</b> to finish
            {clearLast !== null ? <> (this time last year: {clearLast.toFixed(1)} weeks).</> : <>.</>}
          </>
        )}
      </p>

      {!flow || flow.length === 0 ? (
        <p className="m-0 text-sm text-app-muted">Weekly figures aren&apos;t available yet.</p>
      ) : (
        <Chart
            style={{ position: 'relative', height: '300px' }}
            type="bar"
            data={{
              labels: flow.map((w) => format(new Date(w.weekEnd), 'MMM d')),
              datasets: [
                { type: 'bar', label: 'Received', data: flow.map((w) => w.received), backgroundColor: '#94a3b8', borderRadius: 4, yAxisID: 'y', order: 2 },
                { type: 'bar', label: 'Completed', data: flow.map((w) => w.completed), backgroundColor: '#16a34a', borderRadius: 4, yAxisID: 'y', order: 2 },
                { type: 'line', label: 'Open at week end', data: flow.map((w) => w.activeEnd), borderColor: '#2563eb', backgroundColor: '#2563eb', borderWidth: 2, tension: 0.3, pointRadius: 3, yAxisID: 'y1', order: 1 },
              ],
            }}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              interaction: { mode: 'index', intersect: false },
              plugins: {
                legend: { position: 'bottom', labels: { color: textColor, usePointStyle: true, pointStyle: 'circle', padding: 20, font: { size: 12 } } },
                tooltip: { callbacks: { title: (items: Array<{ label: string }>) => `Week ending ${items[0]?.label ?? ''}` } },
              },
              scales: {
                x: axis,
                y: { ...axis, beginAtZero: true, position: 'left', title: { display: true, text: 'Returns per week', color: textColor } },
                y1: { ...axis, position: 'right', grid: { drawOnChartArea: false, color: gridColor }, title: { display: true, text: 'Open returns', color: textColor } },
              },
            }}
          />
      )}
    </section>
  );
}
