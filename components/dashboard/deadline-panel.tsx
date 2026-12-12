import Link from 'next/link';
import { format } from 'date-fns';
import type { DeadlineSummary } from '@/lib/supabase/types';

interface DeadlinePanelProps {
  accountId: string;
  deadlines: DeadlineSummary | null;
  statusNames: Record<number, string>;
}

const dateLabel = (iso: string) => format(new Date(`${iso}T00:00:00Z`), 'MMM d, yyyy');

function Stat({ label, value, tone }: { label: string; value: number | string; tone?: 'bad' | 'warn' }) {
  return (
    <div className="rounded-xl border border-app-border bg-app-inset p-4">
      <div className={`text-2xl font-bold leading-tight ${tone === 'bad' ? 'text-app-bad' : tone === 'warn' ? 'text-app-warn' : 'text-app-text'}`}>{value}</div>
      <div className="mt-1 text-xs text-app-muted">{label}</div>
    </div>
  );
}

/** Will we hit the filing deadlines? Open returns measured against the original / extended dates. */
export default function DeadlinePanel({ accountId, deadlines, statusNames }: DeadlinePanelProps) {
  return (
    <section className="app-card p-5 print:break-inside-avoid" aria-labelledby="deadlines-title">
      <h2 id="deadlines-title" className="m-0 text-lg font-semibold text-app-text">Will we hit the deadlines?</h2>
      {!deadlines ? (
        <p className="mb-0 mt-3 text-sm text-app-muted">Deadline figures aren&apos;t available right now.</p>
      ) : (
        <>
          <p className="mb-4 mt-1 text-sm text-app-muted">
            Open returns against the filing date ({deadlines.settings.original_deadline.replace('-', '/')}, or {deadlines.settings.extended_deadline.replace('-', '/')} on extension).
            “At risk” means due within {deadlines.settings.at_risk_days} days or already late.
          </p>

          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat
              label={deadlines.next ? `Next deadline · ${dateLabel(deadlines.next.date)}${deadlines.next.extended ? ' (extended)' : ''}` : 'Next deadline'}
              value={deadlines.next ? `${deadlines.next.daysLeft} days` : '—'}
            />
            <Stat label="Past their deadline" value={deadlines.overdue} tone={deadlines.overdue > 0 ? 'bad' : undefined} />
            <Stat label={`Due within ${deadlines.settings.at_risk_days} days`} value={deadlines.dueSoon} />
            <Stat label="Open and on extension" value={deadlines.onExtensionOpen} />
          </div>

          {deadlines.atRisk.length === 0 ? (
            <p className="m-0 rounded-xl border border-app-border bg-app-inset p-4 text-sm text-app-muted">
              Nothing is at risk right now.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <caption className="sr-only">Most urgent open returns</caption>
                <thead>
                  <tr className="border-b border-app-border text-left text-xs text-app-muted">
                    <th scope="col" className="py-2 pr-3 font-medium">Return</th>
                    <th scope="col" className="px-3 py-2 font-medium">Status</th>
                    <th scope="col" className="px-3 py-2 font-medium">Deadline</th>
                    <th scope="col" className="py-2 pl-3 text-right font-medium">Days left</th>
                  </tr>
                </thead>
                <tbody>
                  {deadlines.atRisk.map((r) => (
                    <tr key={r.id} className="border-b border-app-border">
                      <td className="py-2 pr-3">
                        <Link href={`/account/${accountId}/workqueue?item=${r.id}`} className="font-medium text-app-info no-underline hover:underline">
                          {r.identifier ?? 'Unknown'}
                        </Link>
                      </td>
                      <td className="px-3 py-2 text-app-text">{statusNames[r.statusId] ?? '—'}</td>
                      <td className="px-3 py-2 text-app-muted">
                        {dateLabel(r.deadline)}
                        {r.onExtension ? ' · extended' : ''}
                      </td>
                      <td className={`py-2 pl-3 text-right tabular-nums ${r.daysLeft < 0 ? 'font-semibold text-app-bad' : 'text-app-text'}`}>
                        {r.daysLeft < 0 ? `${Math.abs(r.daysLeft)} late` : r.daysLeft}
                      </td>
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
