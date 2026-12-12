import Link from 'next/link';
import type { DashboardData } from '@/lib/supabase/types';

interface StuckPanelProps {
  data: DashboardData;
}

const days = (n: number | null) => (n === null ? '—' : n < 10 ? n.toFixed(1) : Math.round(n).toString());

/** Where are returns stuck? Open returns per status, and those waiting longer than is usual for that status. */
export default function StuckPanel({ data }: StuckPanelProps) {
  const { stuck, statuses, statusCounts, completedStatusId, accountId } = data;
  const nameOf = Object.fromEntries(statuses.map((s) => [s.id, s.name])) as Record<number, string>;

  const rows = statuses
    .filter((s) => s.id !== completedStatusId)
    .map((s) => {
      const counts = statusCounts.find((c) => c.statusId === s.id);
      const inStatus = (stuck ?? []).filter((r) => r.statusId === s.id);
      return {
        id: s.id,
        name: s.name,
        now: counts?.now ?? 0,
        lastYear: counts?.lastYear ?? 0,
        typical: inStatus.find((r) => r.typicalDays !== null)?.typicalDays ?? null,
        slow: inStatus.filter((r) => r.isSlow).length,
      };
    })
    .filter((r) => r.now > 0 || r.lastYear > 0);

  const slowest = (stuck ?? []).filter((r) => r.isSlow).slice(0, 10);
  const totalSlow = rows.reduce((n, r) => n + r.slow, 0);

  return (
    <section className="app-card p-5 print:break-inside-avoid" aria-labelledby="stuck-title">
      <h2 id="stuck-title" className="m-0 text-lg font-semibold text-app-text">Where are returns stuck?</h2>
      <p className="mb-4 mt-1 text-sm text-app-muted">
        Open returns by status. A return is flagged when it has waited longer than is usual for that status, judged from your own history.
      </p>

      {stuck === null ? (
        <p className="m-0 text-sm text-app-muted">Aging figures aren&apos;t available right now.</p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <caption className="sr-only">Open returns by status</caption>
              <thead>
                <tr className="border-b border-app-border text-left text-xs text-app-muted">
                  <th scope="col" className="py-2 pr-3 font-medium">Status</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">Open now</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">This time last year</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">Usual wait (days)</th>
                  <th scope="col" className="py-2 pl-3 text-right font-medium">Waiting longer</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-app-border">
                    <td className="py-2 pr-3 text-app-text">{r.name}</td>
                    <td className="px-3 py-2 text-right tabular-nums font-medium text-app-text">{r.now}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-app-muted">{r.lastYear}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-app-muted">{days(r.typical)}</td>
                    <td className={`py-2 pl-3 text-right tabular-nums ${r.slow > 0 ? 'font-semibold text-app-warn' : 'text-app-muted'}`}>{r.slow}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3 className="mb-2 mt-5 text-sm font-semibold text-app-text">
            Longest waits {totalSlow > slowest.length ? `(showing ${slowest.length} of ${totalSlow})` : ''}
          </h3>
          {slowest.length === 0 ? (
            <p className="m-0 rounded-xl border border-app-border bg-app-inset p-4 text-sm text-app-muted">
              Nothing is waiting longer than usual. (Needs a few finished examples per status to judge.)
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <caption className="sr-only">Returns waiting longer than usual</caption>
                <thead>
                  <tr className="border-b border-app-border text-left text-xs text-app-muted">
                    <th scope="col" className="py-2 pr-3 font-medium">Return</th>
                    <th scope="col" className="px-3 py-2 font-medium">Status</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Waiting (days)</th>
                    <th scope="col" className="py-2 pl-3 text-right font-medium">Usual (days)</th>
                  </tr>
                </thead>
                <tbody>
                  {slowest.map((r) => (
                    <tr key={r.workqueueId} className="border-b border-app-border">
                      <td className="py-2 pr-3">
                        <Link href={`/account/${accountId}/workqueue?item=${r.workqueueId}`} className="font-medium text-app-info no-underline hover:underline">
                          {r.identifier ?? 'Unknown'}
                        </Link>
                      </td>
                      <td className="px-3 py-2 text-app-text">{nameOf[r.statusId] ?? '—'}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums text-app-warn">{Math.round(r.daysInStatus)}</td>
                      <td className="py-2 pl-3 text-right tabular-nums text-app-muted">{days(r.typicalDays)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
