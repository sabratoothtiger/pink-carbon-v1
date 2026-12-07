"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/utils/cn";

interface AdminNavProps {
  accountId: string;
}

// Add a tab here when a new admin section is built.
const TABS = [
  { label: "Settings", icon: "pi pi-cog", path: "settings" },
  { label: "Users", icon: "pi pi-users", path: "users" },
  { label: "Imports", icon: "pi pi-download", path: "imports" },
  { label: "Exports", icon: "pi pi-upload", path: "exports" },
  { label: "Widget", icon: "pi pi-code", path: "widget" },
];

export default function AdminNav({ accountId }: AdminNavProps) {
  const pathname = usePathname();
  const basePath = `/account/${accountId}/admin`;

  return (
    <nav aria-label="Admin sections" className="mb-6 border-b border-app-border">
      <ul className="m-0 flex list-none flex-wrap gap-1 p-0">
        {TABS.map((tab) => {
          const href = `${basePath}/${tab.path}`;
          const isActive = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={tab.path}>
              <Link
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium no-underline transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-accent",
                  isActive
                    ? "border-app-accent text-app-accent"
                    : "border-transparent text-app-muted hover:border-app-border hover:text-app-text"
                )}
              >
                <i className={tab.icon} aria-hidden="true" />
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
