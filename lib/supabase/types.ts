export interface SupabaseUser {
  id: string;
  email: string;
  aud: string;
  role: string;
  app_metadata: any;
  user_metadata: any;
  created_at: string;
  updated_at: string;
}

export interface WorkqueueItem {
  id: string | null;
  position: number | null;
  received_at: Date;
  last_updated_at: Date;
  identifier: string | null;
  status_id: number | 1;
  extension_date_id: number | null;
  [key: string]: any; // Allow extra properties
}

export interface StatusItem {
  id: number;
  name_internal: string;
  name_external: string;
  description_external: string;
}

export interface ExtensionItem {
  id: number;
  name: string;
}
export type HistoryField = "status_id" | "identifier" | "return_year" | "received_at" | "extension_date_id" | "notes";

export interface HistoryEntry {
  id: number;
  workqueue_id: string;
  account_id: number;
  identifier: string | null; // snapshot at the time of the change
  field_name: HistoryField;
  old_value: string | null; // null = no previous value (status: item created)
  new_value: string | null;
  changed_by: string | null;
  changed_at: string;
}

// ---- Executive dashboard ----------------------------------------------------

/** Per-account dashboard settings (accounts.dashboard_settings). Deadlines are "MM-DD". */
export interface DashboardSettings {
  original_deadline: string;
  extended_deadline: string;
  at_risk_days: number;
}

export const DEFAULT_DASHBOARD_SETTINGS: DashboardSettings = {
  original_deadline: "04-15",
  extended_deadline: "10-15",
  at_risk_days: 14,
};

/** Headline numbers as of one moment (get_pace_metrics). */
export interface PaceMetrics {
  total: number;
  completed: number;
  active: number;
  onExtension: number;
  avgTurnaroundDays: number | null;
  turnaroundN: number;
  completions28d: number;
}

/** One week of flow (get_weekly_flow), oldest to newest in DashboardData.flow. */
export interface FlowWeek {
  weekEnd: string;
  received: number;
  completed: number;
  activeEnd: number;
}

/** An open return and how long it has sat in its status (get_stuck_returns). */
export interface StuckReturn {
  workqueueId: string;
  identifier: string | null;
  statusId: number;
  enteredAt: string;
  daysInStatus: number;
  typicalDays: number | null;
  p75Days: number | null;
  samples: number;
  isSlow: boolean;
}

export interface DeadlineItem {
  id: string;
  identifier: string | null;
  statusId: number;
  deadline: string; // ISO date
  daysLeft: number; // negative = overdue
  onExtension: boolean;
}

export interface DeadlineSummary {
  settings: DashboardSettings;
  next: { date: string; daysLeft: number; openReturns: number; extended: boolean } | null;
  overdue: number;
  dueSoon: number; // within settings.at_risk_days, not overdue
  onExtensionOpen: number;
  atRisk: DeadlineItem[]; // most urgent first, capped
}

export interface DashboardData {
  accountId: string;
  /** null = all return years */
  returnYear: number | null;
  availableYears: number[];
  asOfNow: string;
  asOfLastYear: string;
  /** This season now vs. the previous season at this time last year. Null if the data couldn't be loaded. */
  now: PaceMetrics | null;
  lastYear: PaceMetrics | null;
  flow: FlowWeek[] | null;
  stuck: StuckReturn[] | null;
  statuses: Array<{ id: number; name: string; key: string }>; // workflow order; key = stable global name
  completedStatusId: number | null;
  /** Returns per status now and at this time last year */
  statusCounts: Array<{ statusId: number; now: number; lastYear: number }>;
  deadlines: DeadlineSummary | null;
  historyStart: string | null;
}
