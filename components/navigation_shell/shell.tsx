"use client"

import type React from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useState, useRef, useEffect, useSyncExternalStore } from "react"
import { Sidebar } from "primereact/sidebar"
import { Button } from "primereact/button"
import { Menu } from "primereact/menu"
import { Tooltip } from "primereact/tooltip"
import { createClient } from "@/lib/supabase/client"
import { useTheme } from "@/lib/theme"
import Search from "./search"
import ThemeSync from "@/components/theme-sync"
import { cn } from "@/utils/cn"
import type { SupabaseUser } from "@/lib/supabase/types"

interface ShellProps {
  children: React.ReactNode
  user?: SupabaseUser
  hasMultipleAccounts?: boolean
  currentAccount?: { id: string; display_name: string } | null
  userAccountIds?: number[]
  currentAccountRole?: string | null
}

interface NavItem {
  label: string
  icon: string
  href: string
  /** Pinned to the bottom of the sidebar, below a divider. */
  pinned?: boolean
}

function getCollapsed() {
  try {
    return localStorage.getItem("sidebar-collapsed") === "1"
  } catch {
    return false
  }
}
function subscribeCollapsed(cb: () => void) {
  window.addEventListener("pc-sidebar-change", cb)
  window.addEventListener("storage", cb)
  return () => {
    window.removeEventListener("pc-sidebar-change", cb)
    window.removeEventListener("storage", cb)
  }
}

export default function Shell({
  children,
  user,
  hasMultipleAccounts = false,
  currentAccount = null,
  currentAccountRole = null,
}: ShellProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [drawerVisible, setDrawerVisible] = useState(false)
  const userMenuRef = useRef<Menu>(null)
  const supabase = createClient()
  const { theme, toggleTheme } = useTheme()

  // Sidebar collapse is a per-browser preference. Each page mounts its own shell,
  // so read it synchronously on the client (no expanded -> collapsed flash when
  // navigating); the server snapshot keeps hydration consistent.
  const collapsed = useSyncExternalStore(subscribeCollapsed, getCollapsed, () => false)
  // Only animate the width after the user toggles it, never on page load.
  const [animate, setAnimate] = useState(false)
  const toggleCollapsed = () => {
    setAnimate(true)
    try {
      localStorage.setItem("sidebar-collapsed", collapsed ? "0" : "1")
    } catch {}
    window.dispatchEvent(new Event("pc-sidebar-change"))
  }

  // The account id comes from the URL (/account/[id]/...), not props, so the
  // nav also works on pages rendered without an account context.
  const accountId = pathname.match(/\/account\/([^/]+)/)?.[1] ?? null

  const navItems: NavItem[] = accountId
    ? [
        { label: "Dashboard", icon: "pi pi-chart-bar", href: `/account/${accountId}/dashboard` },
        { label: "Workqueue", icon: "pi pi-list", href: `/account/${accountId}/workqueue` },
        // Only admins can see/reach the account's Admin page.
        ...(currentAccountRole === "admin"
          ? [{ label: "Admin", icon: "pi pi-cog", href: `/account/${accountId}/admin`, pinned: true }]
          : []),
      ]
    : [{ label: "Admin", icon: "pi pi-cog", href: "/admin", pinned: true }]

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push("/sign-in")
    router.refresh()
  }

  const userMenuItems: any[] = [
    ...(accountId
      ? [
          {
            label: "Settings",
            icon: "pi pi-user-edit",
            command: () => router.push(`/account/${accountId}/settings`),
          },
        ]
      : []),
    ...(hasMultipleAccounts
      ? [
          {
            label: "Switch Account",
            icon: "pi pi-building",
            command: () => router.push("/account"),
          },
          { separator: true },
        ]
      : []),
    {
      label: theme === "light" ? "Dark mode" : "Light mode",
      icon: theme === "light" ? "pi pi-moon" : "pi pi-sun",
      command: toggleTheme,
    },
    { separator: true },
    { label: "Logout", icon: "pi pi-sign-out", command: handleLogout },
  ]

  const displayName = user?.user_metadata?.first_name || user?.email?.split("@")[0] || "User"
  const initial = displayName.charAt(0).toUpperCase()
  const homeHref = accountId ? `/account/${accountId}/dashboard` : "/account"

  const isActive = (href: string) =>
    // Admin has sub-pages (/admin/exports); everything else is an exact page.
    pathname === href || (href.endsWith("/admin") && pathname.startsWith(`${href}/`))

  // Themed tooltips (not native `title`) for the icon-only collapsed sidebar.
  const tip = (text: string, showLabel: boolean) =>
    showLabel ? {} : { "data-pr-tooltip": text, "data-pr-position": "right" as const }

  const renderNavItem = (item: NavItem, { showLabel }: { showLabel: boolean }) => {
    const active = isActive(item.href)
    return (
      <Link
        key={item.href}
        href={item.href}
        {...tip(item.label, showLabel)}
        aria-label={showLabel ? undefined : item.label}
        aria-current={active ? "page" : undefined}
        onClick={() => setDrawerVisible(false)}
        className={cn(
          "flex items-center gap-3 rounded-md border-l-2 px-3 py-2 text-sm font-medium no-underline transition-colors",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent",
          showLabel ? "px-4" : "justify-center",
          active
            ? "border-app-accent bg-app-accent-soft text-app-accent"
            : "border-transparent text-app-muted hover:bg-app-accent-soft hover:text-app-text"
        )}
      >
        <i className={cn(item.icon, "text-base")} aria-hidden="true" />
        {showLabel && <span>{item.label}</span>}
      </Link>
    )
  }

  const renderUser = ({ showLabel }: { showLabel: boolean }) => (
    <button
      type="button"
      onClick={(e) => userMenuRef.current?.toggle(e)}
      aria-label="User menu"
      aria-haspopup
      {...tip(displayName, showLabel)}
      className={cn(
        "flex w-full items-center gap-3 rounded-md border-l-2 border-transparent bg-transparent px-3 py-2 text-left text-sm font-medium text-app-text transition-colors",
        "hover:bg-app-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent",
        showLabel ? "px-4" : "justify-center"
      )}
    >
      <span
        className="-mx-1 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border border-app-accent bg-app-accent-soft text-xs font-semibold text-app-accent"
        aria-hidden="true"
      >
        {initial}
      </span>
      {showLabel && (
        <>
          <span className="min-w-0 flex-1 truncate">{displayName}</span>
          <span className="text-app-muted" aria-hidden="true">
            <i className="pi pi-angle-up text-xs" />
          </span>
        </>
      )}
    </button>
  )

  const renderNav = (opts: { showLabel: boolean }) => (
    <nav className="flex h-full flex-col" aria-label="Main">
      <div className="flex flex-col gap-1">
        {navItems.filter((i) => !i.pinned).map((i) => renderNavItem(i, opts))}
      </div>
      <div className="mt-auto flex flex-col gap-1">
        {navItems.filter((i) => i.pinned).map((i) => renderNavItem(i, opts))}
        <div className="mt-2 border-t border-app-border pt-3">{renderUser(opts)}</div>
      </div>
    </nav>
  )

  const logo = (
    <Link href={homeHref} className="flex items-baseline no-underline" aria-label="Pink Carbon home">
      <span className="text-2xl font-bold text-app-accent">PINK</span>
      <span className="text-2xl font-bold text-app-text">CARBON</span>
    </Link>
  )

  return (
    <div className="flex h-screen flex-col bg-app-bg text-app-text print:block print:h-auto">
      <ThemeSync />
      <Tooltip key={collapsed ? "collapsed" : "expanded"} target="[data-pr-tooltip]" showDelay={150} />

      {/* Top bar */}
      <header className="flex h-16 flex-shrink-0 print:hidden items-center justify-between border-b border-app-border bg-app-bg px-4 md:px-6">
        <div className="flex items-center gap-3">
          <Button
            icon="pi pi-bars"
            text
            rounded
            className="md:!hidden"
            onClick={() => setDrawerVisible(true)}
            aria-label="Open menu"
          />
          {logo}
        </div>

        <div className="ml-auto flex items-center gap-3">
          {currentAccount &&
            (hasMultipleAccounts ? (
              <Link
                href="/account"
                title="Switch account"
                className="hidden items-center gap-2 rounded-full border border-app-border px-3 py-1.5 text-sm text-app-muted no-underline transition-colors hover:border-app-accent hover:text-app-text sm:inline-flex"
              >
                <i className="pi pi-building text-xs" aria-hidden="true" />
                {currentAccount.display_name}
                <i className="pi pi-angle-down text-xs" aria-hidden="true" />
              </Link>
            ) : (
              <span className="hidden items-center gap-2 rounded-full border border-app-border px-3 py-1.5 text-sm text-app-muted sm:inline-flex">
                <i className="pi pi-building text-xs" aria-hidden="true" />
                {currentAccount.display_name}
              </span>
            ))}
          {/* Global search (account-scoped; renders nothing outside an account). Last, so its button stays put. */}
          <div className="hidden md:block">
            <Search accountId={accountId} />
          </div>
        </div>
        <Menu model={userMenuItems} popup ref={userMenuRef} className="mb-2" />
      </header>

      {/* Mobile drawer */}
      <Sidebar visible={drawerVisible} onHide={() => setDrawerVisible(false)} className="w-64 md:!hidden">
        <div className="flex h-full flex-col gap-6 p-2">
          {logo}
          {renderNav({ showLabel: true })}
        </div>
      </Sidebar>

      <div className="flex flex-1 overflow-hidden print:block print:overflow-visible">
        {/* Desktop sidebar: icons only at md, labeled at lg */}
        <aside
          className={cn(
            "relative hidden flex-shrink-0 border-r border-app-border bg-app-bg p-3 md:block print:hidden",
            animate && "transition-[width] duration-200",
            collapsed ? "w-16" : "w-60"
          )}
        >
          {renderNav({ showLabel: !collapsed })}
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            className="absolute -right-3 top-5 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-app-border bg-app-panel p-0 text-app-muted transition-colors hover:border-app-accent hover:text-app-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent"
          >
            <i className={cn("pi text-[10px]", collapsed ? "pi-angle-right" : "pi-angle-left")} aria-hidden="true" />
          </button>
        </aside>

        <main className="flex-1 overflow-auto p-4 md:p-6 print:overflow-visible print:p-0">{children}</main>
      </div>
    </div>
  )
}
