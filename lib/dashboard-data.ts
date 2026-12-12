import { subYears } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import { summarizeDeadlines, type OpenReturn } from "@/lib/dashboard-deadlines";
import {
  DEFAULT_DASHBOARD_SETTINGS,
  type DashboardData,
  type DashboardSettings,
  type PaceMetrics,
} from "@/lib/supabase/types";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const num = (v: unknown) => Number(v ?? 0);

function toPace(row: Record<string, unknown> | undefined): PaceMetrics | null {
  if (!row) return null;
  return {
    total: num(row.total),
    completed: num(row.completed),
    active: num(row.active),
    onExtension: num(row.on_extension),
    avgTurnaroundDays: row.avg_turnaround_days === null || row.avg_turnaround_days === undefined ? null : Number(row.avg_turnaround_days),
    turnaroundN: num(row.turnaround_n),
    completions28d: num(row.completions_28d),
  };
}

/** Pages through the account's open returns (the API returns at most 1000 rows per request). */
async function fetchOpenReturns(supabase: Supabase, accountId: string, completedId: number | null, returnYear: number | null) {
  const out: OpenReturn[] = [];
  for (let from = 0; ; from += 1000) {
    let q = supabase
      .from("workqueue")
      .select("id, identifier, status_id, extension_date_id, return_year")
      .eq("account_id", accountId)
      .order("id", { ascending: true })
      .range(from, from + 999);
    if (completedId !== null) q = q.neq("status_id", completedId);
    if (returnYear !== null) q = q.eq("return_year", returnYear);
    const { data, error } = await q;
    if (error) throw error;
    out.push(...((data ?? []) as OpenReturn[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

/**
 * Everything the executive dashboard shows, for one season (return year) or all returns.
 * Each piece degrades to null if its query fails (for example, a migration hasn't been applied),
 * so one problem doesn't blank the page.
 */
export async function loadDashboard(accountId: string, requestedYear: string | undefined): Promise<DashboardData> {
  const supabase = await createClient();
  const accountNum = Number(accountId);
  const now = new Date();
  const lastYear = subYears(now, 1);

  const { data: yearRows } = await supabase.rpc("get_return_years", { p_account_id: accountNum });
  const availableYears = ((yearRows ?? []) as number[]).map(Number).sort((a, b) => b - a);

  // Default to the current season: the latest return year. "all" = every return year.
  let returnYear: number | null;
  if (requestedYear === "all") returnYear = null;
  else if (requestedYear && availableYears.includes(Number(requestedYear))) returnYear = Number(requestedYear);
  else returnYear = availableYears[0] ?? null;
  const previousYear = returnYear === null ? null : returnYear - 1;

  const [statusesRes, accountRes, nowRes, lastRes, flowRes, stuckRes, countsNowRes, countsLastRes, firstRes] = await Promise.all([
    supabase.from("statuses").select("id, name_internal, sort_order").order("sort_order", { ascending: true }),
    supabase.from("accounts").select("status_overrides, dashboard_settings").eq("id", accountId).maybeSingle(),
    supabase.rpc("get_pace_metrics", { p_account_id: accountNum, p_as_of: now.toISOString(), p_return_year: returnYear }),
    supabase.rpc("get_pace_metrics", { p_account_id: accountNum, p_as_of: lastYear.toISOString(), p_return_year: previousYear }),
    supabase.rpc("get_weekly_flow", { p_account_id: accountNum, p_end: now.toISOString(), p_weeks: 12, p_return_year: returnYear }),
    supabase.rpc("get_stuck_returns", { p_account_id: accountNum, p_return_year: returnYear }),
    supabase.rpc("get_status_counts_as_of", { p_account_id: accountNum, p_as_of: now.toISOString(), p_return_year: returnYear }),
    supabase.rpc("get_status_counts_as_of", { p_account_id: accountNum, p_as_of: lastYear.toISOString(), p_return_year: previousYear }),
    supabase.from("workqueue_history").select("changed_at").eq("account_id", accountId).order("changed_at", { ascending: true }).limit(1),
  ]);

  const log = (what: string, error: unknown) => error && console.error(`Dashboard: ${what} unavailable:`, error);
  log("statuses", statusesRes.error);
  log("current metrics", nowRes.error);
  log("last-year metrics", lastRes.error);
  log("weekly flow", flowRes.error);
  log("stuck returns", stuckRes.error);

  const overrides = (accountRes.data?.status_overrides ?? {}) as Record<string, { name_internal?: string }>;
  const statusRows = (statusesRes.data ?? []) as Array<{ id: number; name_internal: string }>;
  const statuses = statusRows.map((st) => ({
    id: st.id,
    name: overrides[String(st.id)]?.name_internal?.trim() || st.name_internal,
    key: st.name_internal,
  }));
  const idOf = (name: string) => statusRows.find((st) => st.name_internal.toLowerCase() === name)?.id ?? null;
  const completedStatusId = idOf("completed");
  const extendedStatusId = idOf("extended");

  const settings: DashboardSettings = { ...DEFAULT_DASHBOARD_SETTINGS, ...((accountRes.data?.dashboard_settings ?? {}) as Partial<DashboardSettings>) };

  let deadlines: DashboardData["deadlines"] = null;
  try {
    const open = await fetchOpenReturns(supabase, accountId, completedStatusId, returnYear);
    deadlines = summarizeDeadlines(open, settings, now, extendedStatusId);
  } catch (error) {
    log("deadlines", error);
  }

  const counts = (res: { data: unknown }) =>
    new Map(((res.data ?? []) as Array<{ status_id: number | string; item_count: number | string }>).map((r) => [Number(r.status_id), Number(r.item_count)]));
  const nowCounts = counts(countsNowRes);
  const lastCounts = counts(countsLastRes);

  const weeks = (flowRes.data ?? []) as Array<Record<string, unknown>>;

  return {
    accountId,
    returnYear,
    availableYears,
    asOfNow: now.toISOString(),
    asOfLastYear: lastYear.toISOString(),
    now: nowRes.error ? null : toPace((nowRes.data ?? [])[0]),
    lastYear: lastRes.error ? null : toPace((lastRes.data ?? [])[0]),
    flow: flowRes.error
      ? null
      : [...weeks]
          .sort((a, b) => num(b.weeks_ago) - num(a.weeks_ago)) // oldest first
          .map((w) => ({ weekEnd: String(w.week_end), received: num(w.received), completed: num(w.completed), activeEnd: num(w.active_end) })),
    stuck: stuckRes.error
      ? null
      : ((stuckRes.data ?? []) as Array<Record<string, unknown>>).map((r) => ({
          workqueueId: String(r.workqueue_id),
          identifier: (r.identifier as string | null) ?? null,
          statusId: num(r.status_id),
          enteredAt: String(r.entered_at),
          daysInStatus: num(r.days_in_status),
          typicalDays: r.typical_days === null ? null : Number(r.typical_days),
          p75Days: r.p75_days === null ? null : Number(r.p75_days),
          samples: num(r.samples),
          isSlow: Boolean(r.is_slow),
        })),
    statuses,
    completedStatusId,
    statusCounts: statuses.map((st) => ({ statusId: st.id, now: nowCounts.get(st.id) ?? 0, lastYear: lastCounts.get(st.id) ?? 0 })),
    deadlines,
    historyStart: firstRes.data?.[0]?.changed_at ?? null,
  };
}
