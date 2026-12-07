"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Tag } from "primereact/tag";
import { SearchInput } from "@/components/ui/search-input";
import { createClient } from "@/lib/supabase/client";
import { buttonVariants } from "@/components/ui/button";
import type { StatusOverride, StatusOverrides } from "@/lib/supabase/fetch-data";

export interface StatusRow {
  id: number;
  name_internal: string;
  name_external: string;
  description_external: string | null;
  sort_order: number | null;
  severity_color: Exclude<StatusOverride["severity_color"], undefined> | null;
}

type Color = Exclude<StatusOverride["severity_color"], undefined>;

const COLORS: { value: Color; label: string; swatch: string }[] = [
  { value: "info", label: "Blue", swatch: "#0ea5e9" },
  { value: "success", label: "Green", swatch: "#22c55e" },
  { value: "warning", label: "Orange", swatch: "#f97316" },
  { value: "danger", label: "Red", swatch: "#ef4444" },
  { value: "secondary", label: "Pink", swatch: "#ec4899" },
  { value: "contrast", label: "Slate", swatch: "#94a3b8" },
];

const FIELDS = ["name_internal", "name_external", "description", "description_internal", "severity_color"] as const;

const defaultsOf = (s: StatusRow): Required<StatusOverride> => ({
  name_internal: s.name_internal,
  name_external: s.name_external,
  description: s.description_external ?? "",
  description_internal: "",
  severity_color: (s.severity_color ?? "contrast") as Color,
});

const inputClass = "p-inputtext p-component block h-11 w-full !px-4";

export default function StatusSettings({
  accountId,
  statuses,
  initialOverrides,
}: {
  accountId: number;
  statuses: StatusRow[];
  initialOverrides: StatusOverrides;
}) {
  const router = useRouter();
  const [overrides, setOverrides] = useState<StatusOverrides>(initialOverrides);
  const [saved, setSaved] = useState<StatusOverrides>(initialOverrides);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(statuses[0]?.id);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const dirty = useMemo(() => JSON.stringify(overrides) !== JSON.stringify(saved), [overrides, saved]);

  const valueOf = (s: StatusRow, field: (typeof FIELDS)[number]) =>
    (overrides[String(s.id)]?.[field] ?? defaultsOf(s)[field]) as string;

  const setField = (s: StatusRow, field: (typeof FIELDS)[number], value: string) => {
    setMessage(null);
    setOverrides((prev) => {
      const next = { ...(prev[String(s.id)] ?? {}) } as Record<string, string>;
      // Drop the key when it matches the default so only real customizations are stored.
      if (value === defaultsOf(s)[field]) delete next[field];
      else next[field] = value;
      const all = { ...prev };
      if (Object.keys(next).length === 0) delete all[String(s.id)];
      else all[String(s.id)] = next as StatusOverride;
      return all;
    });
  };

  const reset = (s: StatusRow) => {
    setMessage(null);
    setOverrides((prev) => {
      const all = { ...prev };
      delete all[String(s.id)];
      return all;
    });
  };

  const save = async () => {
    // Blank text would hide the default; treat it as "use the default".
    const clean: StatusOverrides = {};
    for (const [id, o] of Object.entries(overrides)) {
      const kept = Object.fromEntries(
        Object.entries(o).filter(([, v]) => typeof v === "string" && v.trim() !== "")
      ) as StatusOverride;
      if (Object.keys(kept).length) clean[id] = kept;
    }
    setSaving(true);
    setMessage(null);
    const { error } = await createClient().rpc("update_account_status_overrides", {
      p_account_id: accountId,
      p_overrides: clean,
    });
    setSaving(false);
    if (error) {
      setMessage({ ok: false, text: error.message });
      return;
    }
    setOverrides(clean);
    setSaved(clean);
    setMessage({ ok: true, text: "Saved." });
    router.refresh();
  };

  // Workflow order (statuses.sort_order), then id.
  const ordered = useMemo(
    () => [...statuses].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.id - b.id),
    [statuses]
  );
  const q = query.trim().toLowerCase();
  const visible = q
    ? ordered.filter((x) => `${valueOf(x, "name_internal")} ${x.name_internal}`.toLowerCase().includes(q))
    : ordered;

  const s = statuses.find((x) => x.id === selectedId) ?? statuses[0];

  return (
    <section className="app-card overflow-hidden">
      <div className="border-b border-app-border px-6 py-4">
        <h2 className="m-0 text-base font-semibold text-app-text">Statuses</h2>
        <p className="mb-0 mt-1 text-sm text-app-muted">
          Pick a status, then rename it, change its color, and set what staff and customers see. Leave a field as is to keep the default.
        </p>
      </div>

      <div className="flex flex-col md:flex-row">
        {/* Status list */}
        <div className="flex flex-shrink-0 flex-col gap-3 border-b border-app-border p-3 md:w-60 md:border-b-0 md:border-r">
        <SearchInput value={query} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)} placeholder="Search statuses" />
        <nav aria-label="Statuses" className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
          {visible.length === 0 && <span className="px-3 py-2 text-sm text-app-muted">No matching statuses</span>}
          {visible.map((x) => {
            const active = x.id === s?.id;
            const edited = !!overrides[String(x.id)];
            return (
              <button
                key={x.id}
                type="button"
                onClick={() => setSelectedId(x.id)}
                aria-current={active ? "true" : undefined}
                className={`flex flex-shrink-0 items-center justify-between gap-3 rounded-md border-0 border-l-2 px-3 py-2 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent ${
                  active
                    ? "border-app-accent bg-app-accent-soft text-app-accent"
                    : "border-transparent bg-transparent text-app-text hover:bg-app-accent-soft"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
                    style={{ background: COLORS.find((c) => c.value === valueOf(x, "severity_color"))?.swatch }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{valueOf(x, "name_internal") || x.name_internal}</span>
                </span>
                {edited && <span className="flex-shrink-0 text-xs font-normal text-app-muted">Edited</span>}
              </button>
            );
          })}
        </nav>
        </div>

        {/* Editor for the selected status */}
        {s && (
          <div className="grid min-w-0 flex-1 content-start gap-6 px-6 py-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Tag value={valueOf(s, "name_internal") || s.name_internal} severity={valueOf(s, "severity_color") as Color} />
                <span className="text-xs text-app-muted">Default: {s.name_internal}</span>
              </div>
              {overrides[String(s.id)] && (
                <button
                  type="button"
                  onClick={() => reset(s)}
                  className="border-0 bg-transparent p-0 text-xs font-medium text-app-accent hover:underline"
                >
                  Reset to default
                </button>
              )}
            </div>

            <div className="grid gap-2">
              <label htmlFor="st-name" className="text-sm font-medium text-app-text">
                Name
              </label>
              <input
                id="st-name"
                className={inputClass}
                value={valueOf(s, "name_internal")}
                placeholder={s.name_internal}
                onChange={(e) => setField(s, "name_internal", e.target.value)}
                maxLength={60}
              />
            </div>

            <div className="grid gap-2">
              <label htmlFor="st-desc-int" className="text-sm font-medium text-app-text">
                Description <span className="font-normal text-app-muted">(staff only)</span>
              </label>
              <textarea
                id="st-desc-int"
                className="p-inputtext p-component block min-h-24 w-full !px-4 !py-3"
                value={valueOf(s, "description_internal")}
                placeholder="Shown to your team under this status in the workqueue details."
                onChange={(e) => setField(s, "description_internal", e.target.value)}
                maxLength={500}
              />
            </div>

            <div className="grid gap-2">
              <span id="st-color" className="text-sm font-medium text-app-text">
                Color
              </span>
              <div role="group" aria-labelledby="st-color" className="flex flex-wrap gap-2">
                {COLORS.map((c) => {
                  const selected = c.value === valueOf(s, "severity_color");
                  return (
                    <button
                      key={c.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setField(s, "severity_color", c.value)}
                      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent ${
                        selected
                          ? "border-app-accent bg-app-accent-soft text-app-accent"
                          : "border-app-border bg-app-inset text-app-muted hover:border-app-accent hover:text-app-text"
                      }`}
                    >
                      <span className="h-3 w-3 rounded-full" style={{ background: c.swatch }} aria-hidden="true" />
                      {c.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-5 border-t border-app-border pt-6">
              <h3 className="m-0 text-sm font-semibold text-app-text">What customers see</h3>
              <div className="grid gap-2">
                <label htmlFor="st-name-ext" className="text-sm font-medium text-app-text">
                  Customer-facing name
                </label>
                <input
                  id="st-name-ext"
                  className={inputClass}
                  value={valueOf(s, "name_external")}
                  placeholder={s.name_external}
                  onChange={(e) => setField(s, "name_external", e.target.value)}
                  maxLength={60}
                />
              </div>
              <div className="grid gap-2">
                <label htmlFor="st-desc-ext" className="text-sm font-medium text-app-text">
                  Customer-facing description
                </label>
                <textarea
                  id="st-desc-ext"
                  className="p-inputtext p-component block min-h-24 w-full !px-4 !py-3"
                  value={valueOf(s, "description")}
                  placeholder={s.description_external ?? ""}
                  onChange={(e) => setField(s, "description", e.target.value)}
                  maxLength={500}
                />
                <p className="text-xs text-app-muted">
                  The first line is the headline customers see. Add a line break for a smaller secondary message below it.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-4 border-t border-app-border px-6 py-4">
        {message && (
          <span role="status" className={`text-sm ${message.ok ? "text-app-muted" : "text-red-500"}`}>
            {message.text}
          </span>
        )}
        {dirty && !message && <span className="text-sm text-app-muted">Unsaved changes</span>}
        <button
          type="button"
          onClick={save}
          disabled={!dirty || saving}
          className={buttonVariants({ variant: "brand", size: "default" })}
        >
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </section>
  );
}
