import { createClient } from "@/lib/supabase/client";

async function getWorkqueueData() {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("workqueue")
    .select("*")
    .order("position", { ascending: true });

  if (error) {
    console.error("Error fetching workqueue data:", error);
    return null;
  }

  return data;
}

type Severity = "success" | "info" | "secondary" | "contrast" | "warning" | "danger" | null;

/** An organization's edits on top of the global status defaults (accounts.status_overrides). */
export interface StatusOverride {
  name_internal?: string;
  name_external?: string;
  description?: string; // customer-facing
  description_internal?: string; // staff-facing; no global default
  severity_color?: Exclude<Severity, null>;
}
export type StatusOverrides = Record<string, StatusOverride>;

async function getStatusOverrides(accountId?: number): Promise<StatusOverrides> {
  if (accountId == null) return {};
  const supabase = createClient();
  const { data, error } = await supabase
    .from("accounts")
    .select("status_overrides")
    .eq("id", accountId)
    .maybeSingle();
  if (error) {
    console.error("Error fetching status overrides:", error);
    return {};
  }
  return (data?.status_overrides as StatusOverrides) ?? {};
}

// Non-empty override text wins over the default.
const pick = (override: string | undefined, fallback: string) =>
  override && override.trim() !== "" ? override : fallback;

/**
 * Status data for the internal (staff) view. `nameMap` is what to display
 * (org overrides applied); `keyMap` is the stable global name, which is what
 * logic like "is this Completed?" must compare against so renames can't break it.
 */
async function getStatusInternalData(accountId?: number): Promise<{
  colorMap: Record<number, Severity>;
  nameMap: Record<number, string>;
  keyMap: Record<number, string>;
  categoryMap: Record<number, number>;
  descriptionMap: Record<number, string>;
}> {
  const supabase = createClient();

  const [{ data, error }, overrides] = await Promise.all([
    supabase
      .from("statuses")
      .select("id, severity_color, name_internal, status_category")
      .order("id", { ascending: true }),
    getStatusOverrides(accountId),
  ]);

  if (error) {
    console.error("Error fetching statuses:", error);
    return { colorMap: {}, nameMap: {}, keyMap: {}, categoryMap: {}, descriptionMap: {} };
  }

  const colorMap: Record<number, Severity> = {};
  const nameMap: Record<number, string> = {};
  const keyMap: Record<number, string> = {};
  const categoryMap: Record<number, number> = {};
  const descriptionMap: Record<number, string> = {};

  data?.forEach(({ id, severity_color, name_internal, status_category }) => {
    const o = overrides[String(id)];
    colorMap[id] = o?.severity_color ?? severity_color;
    nameMap[id] = pick(o?.name_internal, name_internal);
    keyMap[id] = name_internal;
    categoryMap[id] = status_category;
    if (o?.description_internal?.trim()) descriptionMap[id] = o.description_internal;
  });

  return { colorMap, nameMap, keyMap, categoryMap, descriptionMap };
}

/** Status data for the customer-facing view (external name, description, color). */
async function getStatusExternalData(accountId?: number): Promise<{
  colorMap: Record<number, Severity>;
  nameMap: Record<number, string>;
  descriptionMap: Record<number, string>;
}> {
  const supabase = createClient();

  const [{ data, error }, overrides] = await Promise.all([
    supabase
      .from("statuses")
      .select("id, severity_color, name_external, description_external")
      .order("id", { ascending: true }),
    getStatusOverrides(accountId),
  ]);

  if (error) {
    console.error("Error fetching statuses:", error);
    return { colorMap: {}, nameMap: {}, descriptionMap: {} };
  }

  const colorMap: Record<number, Severity> = {};
  const nameMap: Record<number, string> = {};
  const descriptionMap: Record<number, string> = {};

  data?.forEach(({ id, severity_color, name_external, description_external }) => {
    const o = overrides[String(id)];
    colorMap[id] = o?.severity_color ?? severity_color;
    nameMap[id] = pick(o?.name_external, name_external);
    descriptionMap[id] = pick(o?.description, description_external ?? "");
  });

  return { colorMap, nameMap, descriptionMap };
}

/** Workflow order of statuses (statuses.sort_order): status id -> position. */
async function getStatusSortOrder(): Promise<Record<number, number>> {
  const supabase = createClient();
  const { data, error } = await supabase.from("statuses").select("id, sort_order");
  if (error) {
    console.error("Error fetching status order:", error);
    return {};
  }
  const map: Record<number, number> = {};
  data?.forEach(({ id, sort_order }) => {
    map[id] = sort_order;
  });
  return map;
}

async function getExtensionData(): Promise<Record<number, string>> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("extension_date_options")
    .select("id, name")
    .order("id", { ascending: true });

  if (error) {
    console.error("Error fetching extension data:", error);
    return {};
  }

  const extensionMap: Record<number, string> = {};
  data?.forEach(({ id, name }) => {
    extensionMap[id] = name;
  });

  return extensionMap;
}


async function getMaxItemPosition(accountId: number) {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("get_max_position_by_account", {accountId});

  if (error) {
    console.error("Error fetching position:", error);
    return;
  }

  return data;
}

async function getMaxExternalQueuePosition(accountId: number) {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("get_max_external_queue_position_by_account", {accountId});

  if (error) {
    console.error("Error fetching queue position:", error);
    return;
  }

  return data;
}

export {
  getWorkqueueData,
  getStatusInternalData,
  getStatusExternalData,
  getStatusSortOrder,
  getExtensionData,
  getMaxItemPosition,
  getMaxExternalQueuePosition
};
