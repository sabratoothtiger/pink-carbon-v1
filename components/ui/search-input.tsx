import type React from "react"
import type { ChangeEventHandler } from "react"
import { cn } from "@/utils/cn"

interface SearchInputProps {
  value: string
  onChange: ChangeEventHandler<HTMLInputElement>
  placeholder?: string
  loading?: boolean
  className?: string
  onFocus?: () => void
  onBlur?: () => void
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>
  autoFocus?: boolean
}

/** Text input with the search icon inside its left edge (styled by the shared PrimeReact input rules). */
export function SearchInput({ value, onChange, placeholder = "Search...", loading, className, onFocus, onBlur, onKeyDown, autoFocus }: SearchInputProps) {
  return (
    <div className={cn("relative w-full", className)}>
      <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm text-app-muted" aria-hidden="true">
        <i className={loading ? "pi pi-spin pi-spinner" : "pi pi-search"} />
      </span>
      <input
        type="search"
        value={value}
        onChange={onChange}
        onFocus={onFocus}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
        autoFocus={autoFocus}
        placeholder={placeholder}
        aria-label={placeholder.replace(/\.+$/, "")}
        className="p-inputtext p-component block h-11 w-full !pl-10"
      />
    </div>
  )
}
