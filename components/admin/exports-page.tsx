"use client";

import React, { useEffect, useRef, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Dropdown } from "primereact/dropdown";
import { Toast } from "primereact/toast";
import { format } from "date-fns";
import {
  ALL_EXPORT_COLUMN_KEYS,
  DEFAULT_EXPORT_COLUMN_KEYS,
  WORKQUEUE_EXPORT_COLUMNS,
  buildExportRows,
  fetchWorkqueueExportData,
  fetchWorkqueueReturnYears,
} from "@/lib/workqueue-export";
import { buildCsv, downloadCsv } from "@/utils/csv-export";
import { downloadXlsx } from "@/utils/xlsx-export";

interface ExportsPageProps {
  accountId: number;
  accountName: string;
}

type ExportFormat = "csv" | "xlsx";

const FORMAT_OPTIONS: { label: string; value: ExportFormat }[] = [
  { label: "CSV", value: "csv" },
  { label: "Excel (.xlsx)", value: "xlsx" },
];

export default function ExportsPage({ accountId, accountName }: ExportsPageProps) {
  const [years, setYears] = useState<number[]>([]);
  const [loadingYears, setLoadingYears] = useState(true);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [includeCompleted, setIncludeCompleted] = useState<boolean>(true);
  const [selectedColumns, setSelectedColumns] = useState<string[]>(DEFAULT_EXPORT_COLUMN_KEYS);
  const [exportFormat, setExportFormat] = useState<ExportFormat>("csv");
  const [exporting, setExporting] = useState(false);
  const toast = useRef<Toast>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadYears() {
      try {
        const uniqueYears = await fetchWorkqueueReturnYears(accountId);
        if (!cancelled) {
          setYears(uniqueYears);
          // Default to the current year when this account has items for it; otherwise stay on All Years.
          const thisYear = new Date().getFullYear();
          if (uniqueYears.includes(thisYear)) setSelectedYear(thisYear);
        }
      } catch (error) {
        console.error("Error fetching return years:", error);
        if (!cancelled) {
          toast.current?.show({
            severity: "error",
            summary: "Error",
            detail: "Failed to load available return years.",
            life: 3000,
          });
        }
      } finally {
        if (!cancelled) setLoadingYears(false);
      }
    }

    loadYears();
    return () => {
      cancelled = true;
    };
  }, [accountId]);

  const yearOptions = [
    { label: "All Years", value: null },
    ...years.map((year) => ({ label: `${year}`, value: year })),
  ];

  const toggleColumn = (key: string) => {
    setSelectedColumns((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const selectAllColumns = () => setSelectedColumns(ALL_EXPORT_COLUMN_KEYS);
  const selectNoColumns = () => setSelectedColumns([]);

  const handleExport = async () => {
    if (selectedColumns.length === 0) {
      toast.current?.show({
        severity: "warn",
        summary: "No columns selected",
        detail: "Select at least one column to export.",
        life: 3000,
      });
      return;
    }

    setExporting(true);
    try {
      const { items, valueGetters } = await fetchWorkqueueExportData({
        accountId,
        returnYear: selectedYear,
        includeCompleted,
      });

      if (items.length === 0) {
        toast.current?.show({
          severity: "warn",
          summary: "Nothing to export",
          detail: "There are no items matching the selected options.",
          life: 3000,
        });
        return;
      }

      // Preserve the canonical column order, restricted to what's selected.
      const orderedColumns = WORKQUEUE_EXPORT_COLUMNS.filter((col) =>
        selectedColumns.includes(col.key)
      );
      const headers = orderedColumns.map((col) => col.label);
      const rows = buildExportRows(items, valueGetters, orderedColumns.map((col) => col.key));

      const accountSlug =
        accountName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "") || "account";
      const yearLabel = selectedYear ?? "all-years";
      const dateStamp = format(new Date(), "yyyy-MM-dd");
      const baseFilename = `${accountSlug}-workqueue-${yearLabel}-${dateStamp}`;

      if (exportFormat === "csv") {
        downloadCsv(`${baseFilename}.csv`, buildCsv(headers, rows));
      } else {
        downloadXlsx(`${baseFilename}.xlsx`, headers, rows);
      }

      toast.current?.show({
        severity: "success",
        summary: "Export complete",
        detail: `Exported ${items.length} item${items.length === 1 ? "" : "s"} to ${exportFormat.toUpperCase()}.`,
        life: 3000,
      });
    } catch (error) {
      console.error("Error exporting workqueue:", error);
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: "Failed to export workqueue data.",
        life: 3000,
      });
    } finally {
      setExporting(false);
    }
  };

  const pill = (selected: boolean) =>
    `rounded-full border px-3 py-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent ${
      selected
        ? "border-app-accent bg-app-accent-soft text-app-accent"
        : "border-app-border bg-app-inset text-app-muted hover:border-app-accent hover:text-app-text"
    }`;

  return (
    <div>
      <Toast ref={toast} position="bottom-left" />
      <h1 className="mb-1 mt-0 text-2xl font-semibold text-app-text">Exports</h1>
      <p className="mb-6 mt-0 text-sm text-app-muted">Download this account&apos;s workqueue as a spreadsheet.</p>

      <section className="app-card overflow-hidden">
        <div className="border-b border-app-border px-6 py-4">
          <h2 className="m-0 text-base font-semibold text-app-text">Export workqueue</h2>
          <p className="mb-0 mt-1 text-sm text-app-muted">Choose what to include, then download.</p>
        </div>

        <div className="grid gap-6 px-6 py-6">
          <div className="grid gap-2">
            <label htmlFor="export-year" className="text-sm font-medium text-app-text">
              Return year
            </label>
            <Dropdown
              id="export-year"
              value={selectedYear}
              options={yearOptions}
              onChange={(e) => setSelectedYear(e.value)}
              optionLabel="label"
              optionValue="value"
              placeholder="Select Year"
              className="w-full md:w-64"
              disabled={loadingYears}
            />
          </div>

          <label htmlFor="export-include-completed" className="flex cursor-pointer items-center gap-3 text-sm font-medium text-app-text">
            <input
              id="export-include-completed"
              type="checkbox"
              className="h-4 w-4 cursor-pointer accent-pink-600"
              checked={includeCompleted}
              onChange={(e) => setIncludeCompleted(e.target.checked)}
            />
            Include completed items
          </label>

          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <span id="export-columns-label" className="text-sm font-medium text-app-text">
                Columns
              </span>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={selectAllColumns}
                  className="cursor-pointer border-0 bg-transparent p-0 text-xs font-medium text-app-accent hover:underline"
                >
                  Select all
                </button>
                <button
                  type="button"
                  onClick={selectNoColumns}
                  className="cursor-pointer border-0 bg-transparent p-0 text-xs font-medium text-app-accent hover:underline"
                >
                  Select none
                </button>
              </div>
            </div>
            <div role="group" aria-labelledby="export-columns-label" className="flex flex-wrap gap-2">
              {WORKQUEUE_EXPORT_COLUMNS.map((col) => {
                const selected = selectedColumns.includes(col.key);
                return (
                  <button
                    key={col.key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleColumn(col.key)}
                    className={pill(selected)}
                  >
                    {col.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-2">
            <span id="export-format-label" className="text-sm font-medium text-app-text">
              Format
            </span>
            <div role="group" aria-labelledby="export-format-label" className="flex flex-wrap gap-2">
              {FORMAT_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={exportFormat === o.value}
                  onClick={() => setExportFormat(o.value)}
                  className={pill(exportFormat === o.value)}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-4 border-t border-app-border px-6 py-4">
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting || selectedColumns.length === 0}
            className={buttonVariants({ variant: "brand", size: "default" })}
          >
            {exporting ? "Exporting…" : "Export"}
          </button>
        </div>
      </section>
    </div>
  );
}
