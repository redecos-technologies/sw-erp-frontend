## Single Window ERP architecture
- Frontend-only for now: all data comes from `src/data/*` dummy modules; no cloud BaaS/Supabase. Why: a separate Node/Express/Prisma backend (`sw-erp-backend`) is integrated via REST API.
- Calendar dates are generated relative to "today" in the company timezone (`buildActivities(today)` in `src/data/activities.ts`), never hardcoded. Why: the current week must always show meaningful activity.
- Week logic lives only in `src/utils/iso-week.ts` (ISO 8601, Monday start, ISO week-numbering year) and is covered by `src/test/iso-week.test.ts`. Why: correctness across year boundaries.
- Role, timezone and theme live in `ErpProvider` (`src/context/erp-context.tsx`), persisted to localStorage in effects. Why: demo role selector without real authentication.
- Role navigation is declared once in `src/config/navigation.ts`; future modules are entries in `src/config/modules.ts` rendered by `/modules/$module`. Why: add modules without new placeholder files.
- `/` is the public futuristic landing; the demo role selector lives at `/workspaces`. Why: landing page requested in front of the demo.
- App pages are flat dot-named files under the pathless `_erp` layout (sidebar + top bar); auth screens sit outside it (`login`, `register`, `auth.$screen`). Why: one routing convention.
- User-management permission rules live in `src/components/users/permissions.ts` with tests. Why: Owner/Admin boundaries are business rules.
- Colors are semantic tokens in `src/styles.css` (navy sidebar, blue primary, teal, success/warning/destructive); never raw color utilities.
