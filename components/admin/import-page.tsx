"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Toast } from "primereact/toast";
import { buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { buildCsv, downloadCsv } from "@/utils/csv-export";
import { getExtensionData, getStatusExternalData, getStatusInternalData } from "@/lib/supabase/fetch-data";
import {
  IMPORT_FIELDS,
  type ImportField,
  type NamedStatus,
  type ParsedFile,
  assignQueuePositions,
  autoMatchStatus,
  cellText,
  guessMapping,
  notesToHtml,
  parseImportFile,
  planImport,
  rowKey,
} from "@/lib/workqueue-import";

const selectClass = "p-inputtext p-component block h-11 w-full !px-4";
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

type DuplicateMode = "skip" | "update";

interface Result {
  inserted: number;
  updated: number;
  skipped: number;
}

function Section({ step, title, hint, children }: { step: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="app-card overflow-hidden">
      <div className="border-b border-app-border px-6 py-4">
        <h2 className="m-0 text-base font-semibold text-app-text">
          <span className="mr-2 text-app-accent">{step}.</span>
          {title}
        </h2>
        {hint && <p className="mb-0 mt-1 text-sm text-app-muted">{hint}</p>}
      </div>
      <div className="grid gap-6 px-6 py-6">{children}</div>
    </section>
  );
}

export default function ImportPage({ accountId }: { accountId: number }) {
  const toast = useRef<Toast>(null);
  const supabase = useMemo(() => createClient(), []);

  // Account lookups
  const [statuses, setStatuses] = useState<NamedStatus[]>([]);
  const [statusLabels, setStatusLabels] = useState<Record<number, string>>({});
  const [statusKeys, setStatusKeys] = useState<Record<number, string>>({});
  const [extensions, setExtensions] = useState<Record<number, string>>({});
  const [existingKeys, setExistingKeys] = useState<Map<string, string>>(new Map());

  // Wizard state
  const [fileName, setFileName] = useState("");
  const [file, setFile] = useState<ParsedFile | null>(null);
  const [mapping, setMapping] = useState<Record<ImportField, number | null>>({} as Record<ImportField, number | null>);
  const [defaultYear, setDefaultYear] = useState<number>(new Date().getFullYear() - 1);
  const [statusMap, setStatusMap] = useState<Record<string, number | null>>({});
  const [defaultStatusId, setDefaultStatusId] = useState<number | null>(null);
  const [duplicateMode, setDuplicateMode] = useState<DuplicateMode>("skip");
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  const loadLookups = async () => {
    const [internal, external, ext, existing] = await Promise.all([
      getStatusInternalData(accountId),
      getStatusExternalData(accountId),
      getExtensionData(),
      supabase.from("workqueue").select("id, identifier, return_year").eq("account_id", accountId),
    ]);
    const ids = Object.keys(internal.nameMap).map(Number);
    setStatusLabels(internal.nameMap);
    setStatusKeys(internal.keyMap);
    setStatuses(ids.map((id) => ({ id, names: [internal.nameMap[id], internal.keyMap[id], external.nameMap[id]] })));
    setExtensions(ext);
    setExistingKeys(new Map((existing.data ?? []).map((r: any) => [rowKey(String(r.identifier ?? ""), r.return_year), r.id])));
    const received = ids.find((id) => internal.keyMap[id] === "Received") ?? ids[0] ?? null;
    setDefaultStatusId(received);
  };

  useEffect(() => {
    loadLookups().catch((e) => console.error("Error loading import lookups:", e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId]);

  const completedStatusId = Number(Object.entries(statusKeys).find(([, k]) => k === "Completed")?.[0]) || null;
  const receivedStatusId = Number(Object.entries(statusKeys).find(([, k]) => k === "Received")?.[0]) || null;
  const extendedStatusId = Number(Object.entries(statusKeys).find(([, k]) => k === "Extended")?.[0]) || null;

  const onFile = async (f: File | undefined) => {
    setResult(null);
    if (!f) return;
    try {
      const parsed = await parseImportFile(f);
      setFile(parsed);
      setFileName(f.name);
      setMapping(guessMapping(parsed.headers));
    } catch (e: any) {
      setFile(null);
      setFileName("");
      toast.current?.show({ severity: "error", summary: "Couldn't read file", detail: e?.message ?? "Unknown error", life: 5000 });
    }
  };

  // Distinct status values found in the mapped status column, auto-matched to statuses.
  const statusValues = useMemo(() => {
    if (!file || mapping.status == null) return [];
    return [...new Set(file.rows.map((r) => cellText(r[mapping.status as number])).filter(Boolean))];
  }, [file, mapping.status]);

  useEffect(() => {
    setStatusMap((prev) => {
      const next: Record<string, number | null> = {};
      for (const v of statusValues) next[v] = v in prev ? prev[v] : autoMatchStatus(v, statuses);
      return next;
    });
  }, [statusValues, statuses]);

  const plan = useMemo(() => {
    if (!file) return [];
    return planImport(file, {
      mapping,
      defaultYear,
      statusMap,
      defaultStatusId,
      extensionIdsByName: Object.fromEntries(Object.entries(extensions).map(([id, name]) => [norm(name), Number(id)])),
      extendedStatusId,
      existingKeys,
    });
  }, [file, mapping, defaultYear, statusMap, defaultStatusId, extensions, extendedStatusId, existingKeys]);

  const invalid = plan.filter((r) => r.problems.length > 0);
  const valid = plan.filter((r) => r.problems.length === 0);
  const inFileDupes = valid.filter((r) => r.duplicateInFile);
  const matchesExisting = valid.filter((r) => !r.duplicateInFile && r.duplicateOf);
  const fresh = valid.filter((r) => !r.duplicateInFile && !r.duplicateOf);
  const willUpdate = duplicateMode === "update" ? matchesExisting.length : 0;
  const canImport = !!file && mapping.identifier != null && fresh.length + willUpdate > 0 && !importing;

  const runImport = async () => {
    setImporting(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const userId = auth.user?.id;
      const now = new Date().toISOString();

      // 1. Update matching items (only when chosen).
      if (duplicateMode === "update") {
        for (const r of matchesExisting) {
          const patch: Record<string, unknown> = {
            status_id: r.status_id,
            extension_date_id: r.extension_date_id,
            last_updated_at: now,
            last_updated_by: userId,
          };
          if (r.received_at) patch.received_at = r.received_at.toISOString();
          if (r.notes) patch.notes = notesToHtml(r.notes);
          const { error } = await supabase.from("workqueue").update(patch).eq("id", r.duplicateOf as string);
          if (error) throw error;
        }
      }

      // 2. Insert new items, unpositioned, in file order.
      const newIds: string[] = [];
      for (let i = 0; i < fresh.length; i += 200) {
        const batch = fresh.slice(i, i + 200).map((r) => ({
          account_id: accountId,
          identifier: r.identifier,
          return_year: r.return_year,
          received_at: (r.received_at ?? new Date()).toISOString(),
          status_id: r.status_id,
          extension_date_id: r.extension_date_id,
          notes: r.notes ? notesToHtml(r.notes) : "",
          position: null,
          external_queue_position: null,
          last_updated_at: now,
          last_updated_by: userId,
        }));
        const { data, error } = await supabase.from("workqueue").insert(batch).select("id");
        if (error) throw error;
        newIds.push(...(data ?? []).map((d: any) => d.id));
      }

      // 3. Smart position: existing queue keeps its order, imported items append in file order.
      const { data: all, error: allError } = await supabase
        .from("workqueue")
        .select("*")
        .eq("account_id", accountId)
        .order("position", { ascending: true, nullsFirst: false });
      if (allError) throw allError;
      const newSet = new Set(newIds);
      const existingRows = (all ?? []).filter((x: any) => !newSet.has(x.id));
      const byId = new Map((all ?? []).map((x: any) => [x.id, x]));
      const appended = newIds.map((id) => byId.get(id)).filter(Boolean) as any[];
      const queue = assignQueuePositions([...existingRows, ...appended], completedStatusId, receivedStatusId);
      for (let i = 0; i < queue.length; i += 500) {
        const { error } = await supabase.from("workqueue").upsert(queue.slice(i, i + 500));
        if (error) throw error;
      }

      setResult({ inserted: newIds.length, updated: willUpdate, skipped: plan.length - newIds.length - willUpdate });
      setFile(null);
      setFileName("");
      await loadLookups();
    } catch (e: any) {
      console.error("Import failed:", e);
      toast.current?.show({
        severity: "error",
        summary: "Import failed",
        detail: `${e?.message ?? "Unknown error"}. Some rows may already have been added; check the workqueue before retrying.`,
        life: 8000,
      });
    } finally {
      setImporting(false);
    }
  };

  const pill = (selected: boolean) =>
    `rounded-full border px-3 py-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent ${
      selected
        ? "border-app-accent bg-app-accent-soft text-app-accent"
        : "border-app-border bg-app-inset text-app-muted hover:border-app-accent hover:text-app-text"
    }`;

  const columnOptions = (
    <>
      <option value="">— Not in file —</option>
      {file?.headers.map((h, i) => (
        <option key={i} value={i}>
          {h}
        </option>
      ))}
    </>
  );

  // Headings match the field names the column matcher recognizes, so the sample maps automatically.
  const downloadSample = () => {
    const year = new Date().getFullYear();
    const example: Record<ImportField, string> = {
      identifier: "1001",
      return_year: String(year),
      received_at: `1/6/${year}`,
      status: Object.values(statusLabels)[0] ?? "Received",
      extension: "",
      notes: "Dropped off W-2s",
    };
    downloadCsv(
      "workqueue-import-sample.csv",
      buildCsv(
        IMPORT_FIELDS.map((f) => f.label),
        [IMPORT_FIELDS.map((f) => example[f.key])]
      )
    );
  };

  return (
    <div className="grid gap-6">
      <Toast ref={toast} position="bottom-left" />
      <div>
        <h1 className="mb-1 mt-0 text-2xl font-semibold text-app-text">Imports</h1>
        <p className="m-0 text-sm text-app-muted">Add workqueue items from a CSV or Excel file.</p>
      </div>

      {result && (
        <div role="status" className="app-card flex items-center justify-between gap-4 px-6 py-4">
          <span className="text-sm text-app-text">
            Imported {result.inserted} new item{result.inserted === 1 ? "" : "s"}
            {result.updated > 0 && `, updated ${result.updated}`}
            {result.skipped > 0 && `, skipped ${result.skipped}`}.
          </span>
          <Link href={`/account/${accountId}/workqueue`} className="text-sm font-medium text-app-accent hover:underline">
            View workqueue
          </Link>
        </div>
      )}

      <Section step={1} title="Choose a file" hint="CSV, XLSX or XLS. The first row must be column headings.">
        <div className="flex flex-wrap items-center gap-4">
          <label className={`${buttonVariants({ variant: "brand", size: "default" })} cursor-pointer`}>
            {file ? "Choose a different file" : "Choose file"}
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              className="sr-only"
              onChange={(e) => {
                onFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          <button
            type="button"
            onClick={downloadSample}
            className="cursor-pointer border-0 bg-transparent p-0 text-sm font-medium text-app-accent hover:underline"
          >
            Download sample CSV
          </button>
          {file && (
            <span className="text-sm text-app-muted">
              {fileName} · {file.rows.length} row{file.rows.length === 1 ? "" : "s"}
            </span>
          )}
        </div>
      </Section>

      {file && (
        <>
          <Section step={2} title="Match columns" hint="Tell us which column holds what. We guessed from the headings.">
            <div className="grid gap-5 md:grid-cols-2">
              {IMPORT_FIELDS.map((f) => (
                <div key={f.key} className="grid gap-2">
                  <label htmlFor={`map-${f.key}`} className="text-sm font-medium text-app-text">
                    {f.label}
                    {f.required && <span className="text-app-accent"> *</span>}
                  </label>
                  <select
                    id={`map-${f.key}`}
                    className={selectClass}
                    value={mapping[f.key] ?? ""}
                    onChange={(e) => setMapping((m) => ({ ...m, [f.key]: e.target.value === "" ? null : Number(e.target.value) }))}
                  >
                    {columnOptions}
                  </select>
                </div>
              ))}
            </div>

            <div className="grid gap-5 border-t border-app-border pt-6 md:grid-cols-2">
              {mapping.return_year == null && (
                <div className="grid gap-2">
                  <label htmlFor="default-year" className="text-sm font-medium text-app-text">
                    Return year for every row
                  </label>
                  <input
                    id="default-year"
                    type="number"
                    className={selectClass}
                    value={defaultYear}
                    onChange={(e) => setDefaultYear(Number(e.target.value))}
                  />
                </div>
              )}
              {(mapping.status == null || statusValues.length > 0) && (
                <div className="grid gap-2">
                  <label htmlFor="default-status" className="text-sm font-medium text-app-text">
                    {mapping.status == null ? "Status for every row" : "Status when a row's status is blank"}
                  </label>
                  <select
                    id="default-status"
                    className={selectClass}
                    value={defaultStatusId ?? ""}
                    onChange={(e) => setDefaultStatusId(e.target.value === "" ? null : Number(e.target.value))}
                  >
                    {mapping.status != null && <option value="">— Skip those rows —</option>}
                    {statuses.map((s) => (
                      <option key={s.id} value={s.id}>
                        {statusLabels[s.id]}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </Section>

          {statusValues.length > 0 && (
            <Section step={3} title="Match statuses" hint="Map each status in your file to one of your statuses. Rows with a skipped status aren't imported.">
              <ul className="m-0 grid list-none gap-3 p-0">
                {statusValues.map((v) => (
                  <li key={v} className="grid items-center gap-2 md:grid-cols-[1fr_auto_1fr] md:gap-4">
                    <span className="truncate text-sm font-medium text-app-text">
                      {v}
                      <span className="ml-2 font-normal text-app-muted">
                        {file.rows.filter((r) => cellText(r[mapping.status as number]) === v).length} rows
                      </span>
                    </span>
                    <i className="pi pi-arrow-right hidden text-xs text-app-muted md:block" aria-hidden="true" />
                    <select
                      aria-label={`Status for “${v}”`}
                      className={selectClass}
                      value={statusMap[v] ?? ""}
                      onChange={(e) => setStatusMap((m) => ({ ...m, [v]: e.target.value === "" ? null : Number(e.target.value) }))}
                    >
                      <option value="">— Skip these rows —</option>
                      {statuses.map((s) => (
                        <option key={s.id} value={s.id}>
                          {statusLabels[s.id]}
                        </option>
                      ))}
                    </select>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <section className="app-card overflow-hidden">
            <div className="border-b border-app-border px-6 py-4">
              <h2 className="m-0 text-base font-semibold text-app-text">
                <span className="mr-2 text-app-accent">{statusValues.length > 0 ? 4 : 3}.</span>
                Review and import
              </h2>
            </div>
            <div className="grid gap-6 px-6 py-6">
              <div className="grid gap-2">
                <span id="dup-label" className="text-sm font-medium text-app-text">
                  If an item already exists (same identifier and return year)
                </span>
                <div role="group" aria-labelledby="dup-label" className="flex flex-wrap gap-2">
                  <button type="button" aria-pressed={duplicateMode === "skip"} onClick={() => setDuplicateMode("skip")} className={pill(duplicateMode === "skip")}>
                    Skip it
                  </button>
                  <button type="button" aria-pressed={duplicateMode === "update"} onClick={() => setDuplicateMode("update")} className={pill(duplicateMode === "update")}>
                    Update it
                  </button>
                </div>
              </div>

              <dl className="m-0 grid grid-cols-2 gap-3 md:grid-cols-4">
                {[
                  ["New items", fresh.length],
                  [duplicateMode === "update" ? "Will update" : "Existing (skipped)", matchesExisting.length],
                  ["Repeated in file", inFileDupes.length],
                  ["Can't import", invalid.length],
                ].map(([label, n]) => (
                  <div key={label as string} className="rounded-xl border border-app-border bg-app-inset px-4 py-3">
                    <dd className="m-0 text-2xl font-semibold text-app-text">{n}</dd>
                    <dt className="text-xs text-app-muted">{label}</dt>
                  </div>
                ))}
              </dl>

              <p className="m-0 text-sm text-app-muted">
                New items are added to the end of the queue in the order they appear in your file. The current queue order stays as it is, and positions are recalculated the same way the workqueue does it.
              </p>

              {invalid.length > 0 && (
                <div className="grid gap-2">
                  <span className="text-sm font-medium text-app-text">Rows that can&apos;t be imported</span>
                  <ul className="m-0 max-h-48 list-none overflow-auto rounded-xl border border-app-border p-0 text-sm">
                    {invalid.slice(0, 50).map((r) => (
                      <li key={r.line} className="flex gap-3 border-b border-app-border px-4 py-2 last:border-b-0">
                        <span className="w-16 flex-shrink-0 text-app-muted">Line {r.line}</span>
                        <span className="min-w-0 truncate text-app-text">{r.identifier || "(no identifier)"}</span>
                        <span className="ml-auto text-right text-app-muted">{r.problems.join("; ")}</span>
                      </li>
                    ))}
                  </ul>
                  {invalid.length > 50 && <span className="text-xs text-app-muted">…and {invalid.length - 50} more.</span>}
                </div>
              )}
            </div>
            <div className="flex items-center justify-end gap-4 border-t border-app-border px-6 py-4">
              {mapping.identifier == null && <span className="text-sm text-app-muted">Choose the Identifier column to continue.</span>}
              <button type="button" onClick={runImport} disabled={!canImport} className={buttonVariants({ variant: "brand", size: "default" })}>
                {importing ? "Importing…" : `Import ${fresh.length + willUpdate} item${fresh.length + willUpdate === 1 ? "" : "s"}`}
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
