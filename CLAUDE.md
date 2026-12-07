# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Pink Carbon is a multi-tenant work-queue tracker (e.g. tax-return processing) built with Next.js 16 (App Router, Turbopack), React 19, TypeScript, Supabase (auth + Postgres), PrimeReact UI and Tailwind. Each customer organization is an "account"; users belong to accounts via the `account_users` table with a `role` (`admin` or `staff`).

## Commands

- `npm run dev` / `npm run build` / `npm start` — the only scripts. Node 24.x required.
- There is no test runner and no lint script. Type-check with `npx tsc --noEmit`.
- Requires `.env.local` with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Inviting users (Admin > Users) also needs `SUPABASE_SERVICE_ROLE_KEY` (server-only, never `NEXT_PUBLIC_`); only [lib/supabase/admin.ts](lib/supabase/admin.ts) uses it.
- Path alias: `@/*` maps to the repo root.

## Architecture

**Auth and session.** [proxy.ts](proxy.ts) (the Next 16 `proxy` convention, which replaced `middleware.ts`; do not add a `middleware.ts`) runs [lib/supabase/proxy.ts](lib/supabase/proxy.ts) `updateSession` on nearly every request. It refreshes the Supabase session via `getClaims()` and redirects unauthenticated users to `/sign-in` (only `/sign-in` and `/auth` are exempt). Do not insert code between creating the client and `getClaims()`. It also sets permissive CORS headers. Three Supabase clients: `lib/supabase/server.ts` (server components/actions/routes, create per request), `client.ts` (browser), and the proxy one.

**Authorization is layered in server layouts/components, backed by Supabase RLS:**
- [app/account/layout.tsx](app/account/layout.tsx) checks the user has a row in `account_users` for `[id]`, else redirects to `/account`.
- [app/account/[id]/admin/layout.tsx](app/account/[id]/admin/layout.tsx) additionally requires `role === 'admin'` (staff get redirected to the workqueue). It guards all `admin/*` sub-pages, so new admin pages go under it.
- [components/navigation_shell/authenticated-shell.tsx](components/navigation_shell/authenticated-shell.tsx) is the server wrapper pages use around `shell.tsx`; it loads the user's accounts/roles for the nav.

**Routes.** `app/(auth-pages)/*` sign-in/up/reset; `app/account` (account picker; auto-redirects if the user has one account); `app/account/[id]/{dashboard,workqueue,admin,admin/exports}`; `app/admin` global admin account list; `app/actions.ts` server actions for auth. API routes: `api/v1/get_status_by_identifier` is a public, CORS-open endpoint (used from an external customer site) that calls the `get_status_by_identifier` Postgres RPC; `api/v1/internal/account` is authenticated.

**Data access.** There is no ORM or API layer: client components call Supabase directly (tables `workqueue`, `statuses`, `extension_date_options`, `accounts`, `account_users`; RPCs `get_max_position_by_account`, `get_max_external_queue_position_by_account`, `is_identifier_available`, `get_status_by_identifier`). [lib/supabase/fetch-data.ts](lib/supabase/fetch-data.ts) holds shared lookups (status id→name/color/category maps, internal vs. external names). Row-level security is the real access boundary; always scope queries by `account_id`. The "Completed" status is identified by its internal name, not a hardcoded id. Types in [lib/supabase/types.ts](lib/supabase/types.ts) are hand-written, not generated.

**Workqueue.** [components/workqueue/table.tsx](components/workqueue/table.tsx) (~1.5k lines) is the core: a PrimeReact DataTable with inline editing, drag-reorder of `position`/`external_queue_position`, status changes, and notes (Quill rich text, HTML stored). `toolbar.tsx` holds its controls.

**Exports.** [lib/workqueue-export.ts](lib/workqueue-export.ts) defines the canonical export columns and value getters (ids → names, formatted dates, HTML stripped); [utils/csv-export.ts](utils/csv-export.ts) and [utils/xlsx-export.ts](utils/xlsx-export.ts) build/download files client-side; UI is [components/admin/exports-page.tsx](components/admin/exports-page.tsx). Add new export columns in `WORKQUEUE_EXPORT_COLUMNS` and `valueGetters` together.

**Styling and theming.** The signed-in app (`/account/*`, `/admin`) supports light and dark; the landing and auth pages are always dark. PrimeReact's component colors are hard-coded hex per theme file, so light/dark means loading a different file: `public/themes/lara-{dark,light}-pink/` are copies of PrimeReact's themes (re-copy from `node_modules/primereact/resources/themes/` if PrimeReact is upgraded). An inline script in [app/layout.tsx](app/layout.tsx) runs before first paint, sets `html.pc-app` (app routes only) and `html.light` (saved preference), and `document.write`s `<link id="prime-theme">`; it is not a React-rendered `<link>` because that causes hydration errors. [lib/theme.ts](lib/theme.ts) (`useTheme`) swaps it at runtime and persists to `localStorage.theme`; [components/theme-sync.tsx](components/theme-sync.tsx), mounted by the app shell, applies the preference and restores dark on unmount. `proxy.ts`'s matcher must keep excluding `themes/` and css/font files, or logged-out pages lose the theme (it redirects them to `/sign-in`).

Design tokens are CSS variables (`--app-bg`, `--app-panel`, `--app-border`, `--app-text`, `--app-muted`, `--app-accent`, ...) defined in [app/globals.css](app/globals.css) (dark default, `html.light` overrides) and exposed to Tailwind as `bg-app-panel`, `text-app-muted`, `border-app-border`, etc. Use these in app components, not hard-coded grays or `bg-white/10`, or light mode breaks. Reusable pieces, each defined once: solid pink buttons are the `brand` variant of [components/ui/button.tsx](components/ui/button.tsx) (`buttonVariants()` also works on `<a>`/`<Link>`; don't hand-write pink button classes); `.app-card`, `.auth-input` and `.auth-link` are named classes in globals.css (`@layer components`). Canvas-based charts (Chart.js) cannot read CSS variables; the dashboard picks colors from `useTheme()`. PrimeReact brand overrides (pink-700 pill buttons, inputs, table, dialogs) live at the bottom of globals.css and are scoped to `html.pc-app` so the marketing/auth pages, which style `p-button` with Tailwind, are unaffected; they are on `<html>` rather than a wrapper because PrimeReact portals dialogs/menus into `<body>`. Buttons using PrimeReact `severity` or `text`/`outlined` are deliberately excluded from the pink override. The rest of [tailwind.config.ts](tailwind.config.ts) also maps PrimeReact's `--surface-*` variables (`surface-a`, `surface-border`) and `text-secondary`. `components/home-page/*` is the public marketing landing page.

**Dates.** Use helpers in [utils/utils.ts](utils/utils.ts) (`formatLocalizedDate`, `formatLocalizedDateTime`, UTC conversion) for display/input rather than ad hoc formatting.
