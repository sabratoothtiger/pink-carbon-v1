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
