"use client";

import React, { useEffect, useState } from "react";
import { Tag } from "primereact/tag";
import { createClient } from "@/lib/supabase/client";
import { formatLocalizedDate, formatLocalizedDateTime } from "@/utils/utils";
import type { HistoryEntry, HistoryField } from "@/lib/supabase/types";

interface HistoryPanelProps {
  accountId: number;
  workqueueId: string;
  statusNames: Record<number, string>;
  statusColors: Record<number, any>;
  extensionNames: Record<number, string>;
  memberNames: Record<string, string>;
  /** Changes whenever the item is saved, so the list refetches. */
  refreshKey?: string;
}

const FIELD_LABELS: Record<HistoryField, string> = {
  status_id: "Status",
  identifier: "Identifier",
  return_year: "Return year",
  received_at: "Received date",
  extension_date_id: "Extension",
  notes: "Notes",
};

// Notes are stored as HTML; show plain text.
const stripHtml = (html: string) =>
  html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();

/** Audit trail of an item's tracked fields, newest first, as a side card next to the Client View. */
export default function HistoryPanel({
  accountId, workqueueId, statusNames, statusColors, extensionNames, memberNames, refreshKey,
}: HistoryPanelProps) {
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setError(false); // keep showing the current list while a refresh loads
    createClient()
      .from("workqueue_history")
      .select("*")
      .eq("account_id", accountId)
      .eq("workqueue_id", workqueueId)
      .order("changed_at", { ascending: false })
      .order("id", { ascending: false })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) { console.error("Error fetching history:", error); setError(true); return; }
        setEntries(data as HistoryEntry[]);
      });
    return () => { cancelled = true; };
  }, [accountId, workqueueId, refreshKey]);

  const value = (field: HistoryField, v: string | null) => {
    if (v === null || v === "") return <span className="italic text-app-muted">empty</span>;
    if (field === "status_id") {
      const id = Number(v);
      return <Tag value={statusNames[id] ?? `Status ${id}`} severity={statusColors[id]} />;
    }
    if (field === "extension_date_id") return <Tag value={extensionNames[Number(v)] ?? `Extension ${v}`} severity="danger" />;
    if (field === "received_at") return <span>{formatLocalizedDate(v, "long")}</span>;
    if (field === "notes") {
      const text = stripHtml(v);
      return text ? <span className="line-clamp-4 break-words">{text}</span> : <span className="italic text-app-muted">empty</span>;
    }
    return <span className="break-words">{v}</span>;
  };

  return (
    <div className="bg-app-panel rounded-xl px-4 pb-4 pt-2 border border-app-border min-w-0 lg:h-full">
      <div className="flex min-h-7 items-center mb-3">
        <i className="pi pi-history mr-2 text-app-muted"></i>
        <h3 className="text-sm font-semibold text-app-text">History</h3>
      </div>
      <div className="max-h-[28rem] overflow-y-auto pr-1">
        {error ? (
          <p className="text-sm text-app-muted">Couldn&apos;t load the history.</p>
        ) : entries === null ? (
          <p className="text-sm text-app-muted">Loading…</p>
        ) : entries.length === 0 ? (
          <p className="text-sm text-app-muted">No changes recorded yet.</p>
        ) : (
          <ol className="m-0 list-none space-y-3 p-0">
            {entries.map((e) => {
              const created = e.field_name === "status_id" && e.old_value === null;
              return (
                <li key={e.id} className="rounded-lg border border-app-border bg-app-inset p-3">
                  <div className="mb-1 text-xs font-medium uppercase tracking-wide text-app-muted">
                    {created ? "Created" : FIELD_LABELS[e.field_name] ?? e.field_name}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-sm text-app-text">
                    {created ? (
                      <><span className="text-xs text-app-muted">Created as</span>{value(e.field_name, e.new_value)}</>
                    ) : (
                      <>{value(e.field_name, e.old_value)}<i className="pi pi-arrow-right text-xs text-app-muted" />{value(e.field_name, e.new_value)}</>
                    )}
                  </div>
                  <div className="mt-1 text-xs text-app-muted">
                    {formatLocalizedDateTime(e.changed_at)}
                    {e.changed_by && memberNames[e.changed_by] ? ` · ${memberNames[e.changed_by]}` : ""}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}
