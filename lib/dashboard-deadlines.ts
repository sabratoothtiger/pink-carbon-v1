import type { DashboardSettings, DeadlineItem, DeadlineSummary } from "@/lib/supabase/types";

export interface OpenReturn {
  id: string;
  identifier: string | null;
  status_id: number;
  extension_date_id: number | null;
  return_year: number;
}

const DAY_MS = 86400000;

/** A return's filing deadline: the original date, or the extended one if it is on extension, in the year after its return year. */
export function deadlineFor(returnYear: number, onExtension: boolean, settings: DashboardSettings): Date {
  const [mm, dd] = (onExtension ? settings.extended_deadline : settings.original_deadline).split("-").map(Number);
  return new Date(Date.UTC(returnYear + 1, mm - 1, dd));
}

/**
 * Deadline risk for the returns that are still open (not completed).
 * "On extension" = in the Extended status or has an extension date set.
 */
export function summarizeDeadlines(
  open: OpenReturn[],
  settings: DashboardSettings,
  today: Date,
  extendedStatusId: number | null,
  maxListed = 10
): DeadlineSummary {
  const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());

  const items: DeadlineItem[] = open.map((r) => {
    const onExtension = r.status_id === extendedStatusId || r.extension_date_id !== null;
    const deadline = deadlineFor(r.return_year, onExtension, settings);
    return {
      id: r.id,
      identifier: r.identifier,
      statusId: r.status_id,
      deadline: deadline.toISOString().slice(0, 10),
      daysLeft: Math.round((deadline.getTime() - todayUtc) / DAY_MS),
      onExtension,
    };
  });

  const overdue = items.filter((i) => i.daysLeft < 0).length;
  const dueSoon = items.filter((i) => i.daysLeft >= 0 && i.daysLeft <= settings.at_risk_days).length;

  // The soonest deadline that hasn't passed, and how many open returns share it.
  const upcoming = items.filter((i) => i.daysLeft >= 0);
  let next: DeadlineSummary["next"] = null;
  if (upcoming.length > 0) {
    const soonest = Math.min(...upcoming.map((i) => i.daysLeft));
    const group = upcoming.filter((i) => i.daysLeft === soonest);
    next = { date: group[0].deadline, daysLeft: soonest, openReturns: group.length, extended: group[0].onExtension };
  }

  return {
    settings,
    next,
    overdue,
    dueSoon,
    onExtensionOpen: items.filter((i) => i.onExtension).length,
    atRisk: items
      .filter((i) => i.daysLeft <= settings.at_risk_days)
      .sort((a, b) => a.daysLeft - b.daysLeft || (a.identifier ?? "").localeCompare(b.identifier ?? ""))
      .slice(0, maxListed),
  };
}
