import * as XLSX from "xlsx";

/** Fields an uploaded file's columns can be mapped to. */
export type ImportField = "identifier" | "return_year" | "received_at" | "status" | "extension" | "notes";

export const IMPORT_FIELDS: { key: ImportField; label: string; required: boolean; hints: string[] }[] = [
  { key: "identifier", label: "Identifier", required: true, hints: ["identifier", "id", "client", "number", "name"] },
  { key: "return_year", label: "Return year", required: false, hints: ["returnyear", "year", "taxyear"] },
  { key: "received_at", label: "Received date", required: false, hints: ["receiveddate", "received", "datereceived", "date"] },
  { key: "status", label: "Status", required: false, hints: ["internalstatus", "status", "stage", "state"] },
  { key: "extension", label: "Extension date", required: false, hints: ["extensiondate", "extension"] },
  { key: "notes", label: "Notes", required: false, hints: ["notes", "note", "comments", "comment"] },
];

export interface ParsedFile {
  headers: string[];
  rows: unknown[][];
}

export const MAX_IMPORT_ROWS = 5000;

const norm = (s: unknown) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
export const cellText = (v: unknown) => (v == null ? "" : String(v).trim());

/** Reads the first sheet of a CSV/XLSX/XLS file into headers + rows (raw cell values). */
export async function parseImportFile(file: File): Promise<ParsedFile> {
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  if (!sheet) throw new Error("The file has no sheets.");
  const aoa = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: "" });
  if (aoa.length < 2) throw new Error("The file needs a header row and at least one data row.");
  const headers = (aoa[0] as unknown[]).map((h, i) => cellText(h) || `Column ${i + 1}`);
  const rows = aoa.slice(1).filter((r) => (r as unknown[]).some((c) => cellText(c) !== ""));
  if (rows.length > MAX_IMPORT_ROWS) throw new Error(`Imports are limited to ${MAX_IMPORT_ROWS} rows at a time.`);
  return { headers, rows: rows as unknown[][] };
}

/** Guesses which column feeds each field from header names (exact match first, then contains). */
export function guessMapping(headers: string[]): Record<ImportField, number | null> {
  const normalized = headers.map(norm);
  const taken = new Set<number>();
  const result = {} as Record<ImportField, number | null>;
  for (const field of IMPORT_FIELDS) {
    let idx = normalized.findIndex((h, i) => !taken.has(i) && field.hints.includes(h));
    if (idx < 0) idx = normalized.findIndex((h, i) => !taken.has(i) && h !== "" && field.hints.some((hint) => hint.length > 3 && h.includes(hint)));
    result[field.key] = idx >= 0 ? idx : null;
    if (idx >= 0) taken.add(idx);
  }
  return result;
}

/** Local-midnight date, which is how the workqueue stores a picked date. */
const localDate = (y: number, m: number, d: number) => {
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d ? date : null;
};

export function parseDate(v: unknown): Date | null {
  if (v instanceof Date) return isNaN(v.getTime()) ? null : localDate(v.getFullYear(), v.getMonth() + 1, v.getDate());
  if (typeof v === "number") {
    const p = XLSX.SSF.parse_date_code(v); // Excel serial date
    return p ? localDate(p.y, p.m, p.d) : null;
  }
  const s = cellText(v);
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return localDate(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/); // US order, as the app displays
  if (m) return localDate(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[1], +m[2]);
  const t = new Date(s);
  return isNaN(t.getTime()) ? null : localDate(t.getFullYear(), t.getMonth() + 1, t.getDate());
}

export function parseYear(v: unknown): number | null {
  const m = cellText(v).match(/(19|20)\d{2}/);
  return m ? Number(m[0]) : null;
}

export interface NamedStatus {
  id: number;
  names: string[]; // display, default and customer-facing names, for auto-matching
}

export function autoMatchStatus(value: string, statuses: NamedStatus[]): number | null {
  const n = norm(value);
  if (!n) return null;
  return statuses.find((s) => s.names.some((name) => norm(name) === n))?.id ?? null;
}

export interface ImportContext {
  mapping: Record<ImportField, number | null>;
  defaultYear: number | null;
  /** file status text -> status id (null = skip those rows) */
  statusMap: Record<string, number | null>;
  /** used when no status column is mapped */
  defaultStatusId: number | null;
  extensionIdsByName: Record<string, number>;
  extendedStatusId: number | null;
  /** "identifier|year" keys already in the workqueue */
  existingKeys: Map<string, string>;
}

export interface PlannedRow {
  line: number; // 1-based file line (header is line 1)
  identifier: string;
  return_year: number;
  received_at: Date | null;
  status_id: number;
  extension_date_id: number | null;
  notes: string | null;
  duplicateOf: string | null; // existing item id
  duplicateInFile: boolean;
  problems: string[];
}

export const rowKey = (identifier: string, year: number) => `${identifier.toLowerCase()}|${year}`;

export function planImport(file: ParsedFile, ctx: ImportContext): PlannedRow[] {
  const { mapping: m } = ctx;
  const seen = new Set<string>();
  return file.rows.map((r, i) => {
    const get = (f: ImportField) => (m[f] == null ? "" : r[m[f] as number]);
    const problems: string[] = [];

    const identifier = cellText(get("identifier"));
    if (!identifier) problems.push("Missing identifier");

    const year = m.return_year == null ? ctx.defaultYear : parseYear(get("return_year"));
    if (year == null) problems.push("Missing or invalid return year");

    const rawReceived = get("received_at");
    const received_at = cellText(rawReceived) === "" ? null : parseDate(rawReceived);
    if (cellText(rawReceived) !== "" && !received_at) problems.push("Unreadable received date");

    let status_id: number | null = null;
    if (m.status == null) status_id = ctx.defaultStatusId;
    else {
      const text = cellText(get("status"));
      status_id = text === "" ? ctx.defaultStatusId : ctx.statusMap[text] ?? null;
    }
    if (status_id == null) problems.push("No status to import as");

    let extension_date_id: number | null = null;
    const ext = cellText(get("extension"));
    if (ext) {
      extension_date_id = ctx.extensionIdsByName[norm(ext)] ?? null;
      if (!extension_date_id) problems.push(`Unknown extension "${ext}"`);
    }
    if (status_id != null && status_id === ctx.extendedStatusId && !extension_date_id) {
      problems.push("Extended status needs an extension date");
    }

    const key = identifier && year != null ? rowKey(identifier, year) : "";
    const duplicateInFile = !!key && seen.has(key);
    if (key) seen.add(key);

    return {
      line: i + 2,
      identifier,
      return_year: year ?? 0,
      received_at,
      status_id: status_id ?? 0,
      extension_date_id,
      notes: cellText(get("notes")) || null,
      duplicateOf: key ? ctx.existingKeys.get(key) ?? null : null,
      duplicateInFile,
      problems,
    };
  });
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** Notes are stored as HTML (Quill), so wrap imported plain text. */
export const notesToHtml = (text: string) => `<p>${escapeHtml(text).replace(/\r?\n/g, "<br>")}</p>`;

/**
 * Recomputes queue positions exactly as the workqueue table does, from list order:
 * completed items get none; received items count in the customer-facing queue too.
 */
export function assignQueuePositions<T extends { status_id: number }>(
  ordered: T[],
  completedStatusId: number | null,
  receivedStatusId: number | null
): (T & { position: number | null; external_queue_position: number | null })[] {
  let position = 0;
  let external = 0;
  return ordered.map((item) => {
    if (item.status_id === completedStatusId) return { ...item, position: null, external_queue_position: null };
    position++;
    if (item.status_id === receivedStatusId) {
      external++;
      return { ...item, position, external_queue_position: external };
    }
    return { ...item, position, external_queue_position: null };
  });
}
