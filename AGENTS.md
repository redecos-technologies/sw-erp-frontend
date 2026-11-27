<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Single Window ERP architecture
- Frontend-only for now: all data comes from `src/data/*` dummy modules; no Lovable Cloud/Supabase. Why: a separate Node/Express/Prisma backend will be integrated later.
- Calendar dates are generated relative to "today" in the company timezone (`buildActivities(today)` in `src/data/activities.ts`), never hardcoded. Why: the current week must always show meaningful activity.
- Week logic lives only in `src/utils/iso-week.ts` (ISO 8601, Monday start, ISO week-numbering year) and is covered by `src/test/iso-week.test.ts`. Why: correctness across year boundaries.
- Role, timezone and theme live in `ErpProvider` (`src/context/erp-context.tsx`), persisted to localStorage in effects. Why: demo role selector without real authentication.
- Role navigation is declared once in `src/config/navigation.ts`; future modules are entries in `src/config/modules.ts` rendered by `/modules/$module`. Why: add modules without new placeholder files.
- `/` is the public futuristic landing; the demo role selector lives at `/workspaces`. Why: landing page requested in front of the demo.
- App pages are flat dot-named files under the pathless `_erp` layout (sidebar + top bar); auth screens sit outside it (`login`, `register`, `auth.$screen`). Why: one routing convention.
- User-management permission rules live in `src/components/users/permissions.ts` with tests. Why: Owner/Admin boundaries are business rules.
- Colors are semantic tokens in `src/styles.css` (navy sidebar, blue primary, teal, success/warning/destructive); never raw color utilities.
