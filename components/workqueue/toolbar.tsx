import React, { MouseEventHandler, useEffect, useRef, useState } from "react";
import { Button } from "primereact/button";
import { SearchInput } from "@/components/ui/search-input";

interface WorkqueueToolbarProps {
  showCompleted: boolean;
  handleShowCompleted:() => void;
  openNew: MouseEventHandler;
  globalFilterValue: string;
  onGlobalFilterChange: any;
  returnYears: number[];
  onReturnYearsChange: (years: number[]) => void;
  items: any[];
  /** True when the shown rows matched an earlier identifier rather than the current one. */
  matchedHistory?: boolean;
  /** Rows currently shown (after filters/search). */
  shownCount: number;
}

export default function WorkqueueToolbar({
  showCompleted,
  handleShowCompleted,
  openNew,
  globalFilterValue,
  onGlobalFilterChange,
  returnYears,
  onReturnYearsChange,
  items,
  shownCount,
  matchedHistory,
}: WorkqueueToolbarProps) {
  // The filter popover is plain Tailwind (no PrimeReact overlay/switch/dropdown)
  // so it looks right regardless of PrimeReact's theme CSS.
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!filterOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!filterRef.current?.contains(e.target as Node)) setFilterOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFilterOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [filterOpen]);

  // Get unique years from the actual data
  const uniqueYears = [...new Set(items.map(item => item.return_year))].sort((a, b) => b - a);

  const activeFilters =
    (showCompleted ? 1 : 0) + (returnYears.length > 0 ? 1 : 0);

  // Searching bypasses the filters (see the table), so say so when that matters.
  const filtersPaused = globalFilterValue.trim() !== "" && (!showCompleted || returnYears.length > 0);

  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <SearchInput
          value={globalFilterValue}
          onChange={onGlobalFilterChange}
          className="min-w-0 flex-1 sm:max-w-sm"
        />
        {matchedHistory && (
          <span className="hidden items-center gap-1.5 whitespace-nowrap text-sm text-app-muted md:inline-flex">
            <i className="pi pi-history text-xs" aria-hidden="true" />
            No current match. Showing previous identifiers
          </span>
        )}
        {!matchedHistory && filtersPaused && (
          <span className="hidden items-center gap-1.5 whitespace-nowrap text-sm text-app-muted md:inline-flex">
            <i className="pi pi-info-circle text-xs" aria-hidden="true" />
            Showing all matches, filters ignored
          </span>
        )}
      </div>
      <div className="flex items-center gap-3">
        <span className="whitespace-nowrap text-sm text-app-muted" aria-live="polite">
          Showing {shownCount.toLocaleString()} of {items.length.toLocaleString()}
        </span>
        <div className="relative" ref={filterRef}>
          <Button
            icon="pi pi-filter"
            rounded
            onClick={() => setFilterOpen((o) => !o)}
            aria-label="Filter"
            aria-haspopup="dialog"
            aria-expanded={filterOpen}
            tooltip="Filter"
            tooltipOptions={{ position: "bottom" }}
          />
          {activeFilters > 0 && (
            <span
              className="pointer-events-none absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-app-accent-strong px-1 text-xs font-semibold leading-none text-white"
              aria-label={`${activeFilters} active filters`}
            >
              {activeFilters}
            </span>
          )}
          {filterOpen && (
            <div
              role="dialog"
              aria-label="Filters"
              className="absolute right-0 top-full z-30 mt-3 flex w-72 flex-col gap-5 rounded-xl border border-app-border bg-app-panel p-4 text-app-text shadow-xl"
            >
              <div className="flex items-center justify-between gap-4">
                <span id="show-completed-label" className="text-sm font-medium">Show completed</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showCompleted}
                  aria-labelledby="show-completed-label"
                  onClick={handleShowCompleted}
                  className={`relative h-6 w-11 flex-shrink-0 rounded-full border p-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent ${
                    showCompleted ? "border-app-accent bg-app-accent-soft" : "border-app-border bg-app-inset"
                  }`}
                >
                  <span
                    className={`absolute top-[3px] h-4 w-4 rounded-full transition-all ${
                      showCompleted ? "left-6 bg-app-accent" : "left-0.5 bg-app-muted"
                    }`}
                  />
                </button>
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span id="year-filter-label" className="text-sm font-medium">Return year</span>
                  {returnYears.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onReturnYearsChange([])}
                      className="border-0 bg-transparent p-0 text-xs font-medium text-app-accent hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div role="group" aria-labelledby="year-filter-label" className="flex flex-wrap gap-2">
                  {uniqueYears.map((year) => {
                    const selected = returnYears.includes(year);
                    return (
                      <button
                        key={year}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          onReturnYearsChange(
                            selected ? returnYears.filter((y) => y !== year) : [...returnYears, year]
                          )
                        }
                        className={`rounded-full border px-3 py-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent ${
                          selected
                            ? "border-app-accent bg-app-accent-soft text-app-accent"
                            : "border-app-border bg-app-inset text-app-muted hover:border-app-accent hover:text-app-text"
                        }`}
                      >
                        {year}
                      </button>
                    );
                  })}
                </div>
                {returnYears.length === 0 && <span className="text-xs text-app-muted">All years shown</span>}
              </div>
            </div>
          )}
        </div>
        <Button icon="pi pi-plus" rounded onClick={openNew} aria-label="Add" tooltip="Add" tooltipOptions={{ position: "bottom" }} />
      </div>
    </div>
  );
}
