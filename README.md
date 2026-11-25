# nepse-admin

The portfolio admin portal for [nepse-api](../nepse-api). Group admins and leaders use it to run a portfolio: members, deposits, contributions, holdings, transactions, cash, exits, reports and the audit log. Members use the member area in [nepse-summary-frontend](../nepse-summary-frontend); platform admins use its `/platform-admin`.

**Stack:** React 19, TypeScript (strict), Vite 7, Tailwind CSS 4, TanStack Query 5, React Router 7. Same look and theme tokens as the frontend.

## Run it

```powershell
cd "D:\Saksham full stack\Nepse-summary\nepse-admin"
npm install
Copy-Item .env.example .env      # optional: the defaults work with a local backend on port 3000
npm run dev                      # http://localhost:5174
```

Start nepse-api first, and apply its migrations (`npm run db:deploy`). Sign up on the member site, then create a portfolio here. You become its admin.

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on port 5174 with the `/api` proxy |
| `npm run build` | Typecheck, then build static files to `dist/` |
| `npm run preview` | Serve the build locally (port 4174, proxy included) |
| `npm run typecheck` / `npm test` | TypeScript only / unit tests |

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api/v1` | Where the browser sends API calls. Keep the default to use the proxy. |
| `VITE_API_PROXY_TARGET` | `http://localhost:3000` | Backend address for the dev/preview proxy |
| `VITE_MEMBER_APP_URL` | `http://localhost:5173` | The member site, for sign-up and "Open member view" links |

## What's in it

| Page | What the admin does there |
| --- | --- |
| Portfolio picker | Lists the portfolios you admin or lead. Create a new one (group, solo or managed, monthly amount, due day, starting unit price). |
| Dashboard | Total invested, current value, P/L, cash, NAV, pending approvals, late payers and recent activity at a glance. |
| Members | Invite by email, remove, change roles (admin, leader, member). Each member's contributed amount, units, share, value, returns and payment status. A member page has their contribution calendar, payment history with screenshots, unit ledger and exits. |
| Deposits | Review queue with screenshots: approve (units issued automatically at the current NAV) or reject with a reason. Add a cash deposit manually, with the date it was received. |
| Contribution tracker | Members × months grid showing paid, pending, due and late, with one-tap reminders per member or for everyone who owes. |
| Holdings | Add or edit assets of any type (stock, mutual fund, bond, FD, gold, real estate, crypto, other). Set prices manually, or sync NEPSE prices (from stored quotes, or refetched from NEPSE). Each asset page has notes and document uploads. |
| Transactions | Record buys, sells, cash dividends, bonus and right shares, fees, withdrawals and cash adjustments. Edit or reverse with a required note. |
| Cash | Bank, broker and eSewa account balances against book cash. Reconcile, optionally posting an adjustment. |
| Exits | Approve a request (payout fixed at the current NAV), mark it paid (units removed, membership closed), or reject it. |
| Reports | Monthly statements per member, or for everyone, as PDF or Excel. |
| Settings | Name, type, contribution amount, due day, grace days, late fee, first month, payment details shown to members, and privacy (group tracker, members' shares). |
| Audit log | Every action with who, what and when. The database rejects edits and deletes of these rows. |

Leaders see everything except Cash, Exits and the audit log. They can review deposits, record cash deposits, send reminders and update prices; everything else is read-only for them. A platform admin who opens a portfolio from *Platform admin → Portfolios → View as admin* gets the same pages in read-only support mode.

## Project structure

```
src/
  app/            App (routes, auth guard), ErrorBoundary
  components/ui/  Card, Form controls, StatusBadge, Spinner, States, kit (tables, stat tiles, modal, badges)
  features/api.ts every query and mutation against /portfolios/:id/admin
  lib/            api client, formatting, theme, error text
  pages/          one file per section; AdminLayout holds the sidebar and role context
  types.ts        response shapes (mirrors nepse-api)
```
