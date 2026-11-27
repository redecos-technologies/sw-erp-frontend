# Precision Works ERP

# SINGLE WINDOW ERP — ENTERPRISE FRONTEND IMPLEMENTATION

## 1. Objective

Act as a Senior Enterprise UI/UX Designer, React Frontend Architect and Manufacturing ERP Specialist.

Build a professional frontend application called **Single Window ERP**, designed for CNC machine shops, mould manufacturers and precision manufacturing companies.

Build an actual enterprise ERP application, not a landing page or generic admin template.

The application must look like a mature industrial SaaS product suitable for client demonstrations.

## 2. Development scope

This is a frontend-only implementation.

Use realistic dummy data throughout this generation.

Do not create a backend, database, Supabase integration, Firebase integration, serverless functions or Lovable Cloud backend.

An existing Node.js, Express, PostgreSQL and Prisma backend has already implemented company management, authentication, user management, RBAC, WebAuthn and secure session management.

Actual API integration will be completed in a separate prompt.

Do not implement real authentication during this generation.

## 3. Product overview

Single Window ERP manages the complete manufacturing lifecycle:

Customer → Work Order → Parts → Production Planning → Machine and Tool Allocation → Production Batches → Shop Floor Execution → Quality Control → Invoices → Dispatch → Payments → Work Order Closure.

Each company has isolated users, employees, customers, suppliers, machines, tools, work orders and financial records.

There are six permanent operational roles:

1. Owner — Executive oversight and company governance.
2. Admin — Daily operations, master data and approvals.
3. Programmer / Planner — Technical production planning.
4. Shop Floor IC — Assigned manufacturing operations.
5. Quality Control — Inspections, acceptance, rework and rejection.
6. Dispatch / Billing — Invoices, dispatch and payments.

Create a clearly labeled demonstration role selector so all six workspaces can be reviewed without authentication.

## 4. Technology and architecture

Use:

- React with TypeScript.
- Vite.
- Tailwind CSS.
- shadcn/ui.
- React Router.
- Lucide React.
- Recharts.
- date-fns.
- React Hook Form.
- Zod.
- Sonner.

Maintain a modular frontend architecture.

Separate pages, feature components, reusable UI components, layouts, services, hooks, constants, types and dummy data.

Keep components below approximately 300 lines wherever practical.

Avoid duplicated components and oversized page files.

## 5. Enterprise design system

Create a refined industrial ERP interface.

Use:

- Dark navy sidebar: #14263E.
- Primary blue: #2563EB.
- Secondary teal: #087F8C.
- Application background: #F5F7FA.
- White content surfaces: #FFFFFF.
- Primary text: #172033.
- Secondary text: #64748B.
- Borders: #E2E8F0.
- Success: #16A34A.
- Warning: #D97706.
- Error: #DC2626.
- Professional Inter typography.

Design requirements:

- Compact enterprise tables.
- Consistent typography.
- Clear information hierarchy.
- Subtle borders and shadows.
- Moderate corner radius.
- Professional charts.
- Meaningful status indicators.
- Consistent spacing.
- Desktop-first design.
- Excellent tablet responsiveness.
- Mobile-friendly layouts.
- Accessible controls.

Avoid decorative gradients, glassmorphism, excessive whitespace, oversized headings, excessive animations and generic dashboard designs.

Use a consistent industrial design language across all roles.

## 6. Global application layout

Create a reusable application shell.

### Sidebar

Include:

- Single Window ERP logo and identity.
- Company name.
- Expandable navigation groups.
- Active route highlighting.
- Collapsible sidebar.
- Icon-only mode.
- Tooltips.
- Notification counters.
- Approval counters.
- User profile.
- Logout.

Navigation must change according to the active role.

Navigation groups:

WORKSPACE
- Dashboard
- Operations Calendar
- My Tasks
- Notifications

MANUFACTURING
- Work Orders
- Production Planning
- Production Batches
- Shop Floor
- Machine Schedule
- Quality Control

MASTER DATA
- Customers
- Suppliers
- Employees
- Machines
- Tools

COMMERCIAL
- Invoices
- Dispatch
- Payments

MANAGEMENT
- Approvals
- Reports
- Audit Logs
- Intelligent Scheduling

ADMINISTRATION
- Company Settings
- User Management
- Device Management
- Security
- Active Sessions

Only show relevant navigation items for each role.

### Top bar

Include breadcrumbs, global search, company identity, current date, notifications, profile dropdown and theme controls.

## 7. Calendar-driven dashboard — highest priority

The weekly operations calendar must be a central feature of every role dashboard.

The dashboard must answer:

- What is happening today?
- What happened previously?
- What is scheduled next?
- Which activities are completed?
- Which activities are delayed?
- What requires immediate attention?

### Calendar behavior

- Select today's date automatically.
- Display the current week.
- Highlight today independently from the selected date.
- Update the daily operations board when another date is selected.
- Use Asia/Kolkata as the default company timezone.
- Make the timezone configurable.

### International week numbering

Use ISO 8601 week numbering.

- Monday to Sunday.
- Weeks 1–52 or 53.
- Correct ISO week-numbering year.
- Correct handling of month and year boundaries.
- No hardcoded dates or week numbers.

Example:

Week 48 · 2026

23 November – 29 November

### Calendar controls

Include:

- Previous week.
- Next week.
- Today button.
- Month selector.
- Year selector.
- Week number selector.
- Date picker.

Keep all controls synchronized.

### Weekly date cards

Each day card should display:

- Weekday.
- Date.
- Activity count.
- Completed activity indicator.
- Delayed activity indicator.

Selecting a date must update the operational information below.

Use date-relative dummy data so the current week always contains meaningful activities.

### Daily operational board

Below the calendar, display:

- Selected date heading.
- Role-specific daily KPI cards.
- Scheduled activities.
- In-progress activities.
- Completed activities.
- Delayed activities.
- Pending approvals.
- Upcoming deadlines.

Use activity tables with relevant columns:

- Time.
- Activity.
- Work order.
- Part.
- Batch.
- Machine.
- Assigned employee.
- Priority.
- Duration.
- Status.
- Actions.

Clicking an activity opens a detailed contextual drawer.

The drawer contains relevant work order, batch, machine, employee, schedule, instructions, status and activity history information.

### Dedicated operations calendar page

Create a full-screen Operations Calendar page containing:

- Day view.
- Week view.
- Month view.
- Machine schedule.
- Employee schedule.
- Activity filters.
- Status filters.
- Priority filters.

Create a Gantt-style machine schedule preview with machines as rows and scheduled operations as time blocks.

## 8. Six role-specific dashboards

### Owner dashboard

Include:

- Weekly calendar.
- Active and completed work orders.
- Delayed work orders.
- Production output.
- Machine utilization.
- Machine idle time.
- Weekly capacity.
- QC acceptance, rejection and rework rates.
- Revenue trends.
- Invoice totals.
- Payments received.
- Outstanding receivables.
- Upcoming deliveries.
- Pending device approvals.
- Urgent work order requests.

Owner has executive read-only visibility over normal manufacturing operations.

Owner manages Admin accounts, device approvals and company governance.

Owner does not approve ordinary invoices or dispatches.

### Admin dashboard

Include:

- Weekly operations calendar.
- Today's manufacturing activities.
- Active work orders.
- Orders awaiting planning.
- Machine availability.
- Employee assignments.
- Pending quality inspections.
- Rejected batches.
- Delayed operations.
- Invoice approvals.
- Dispatch approvals.
- Upcoming deliveries.
- Outstanding payments.

Include relevant quick actions.

Admin manages employees and daily operations but cannot perform Owner-only device governance.

### Programmer / Planner dashboard

Include:

- Weekly planning calendar.
- Assigned work orders.
- Parts awaiting planning.
- Production plans.
- Machine allocations.
- Tool allocations.
- Operator assignments.
- Scheduling conflicts.
- Production progress.
- Delayed operations.
- Rework queue.

Do not expose customer identity, commercial pricing, invoices or payments.

### Shop Floor IC dashboard

Include:

- Weekly assigned-work calendar.
- Today's operations.
- Current operation.
- Next operation.
- Assigned machine.
- Required tools.
- Estimated and actual production time.
- Completed quantity.
- Remaining quantity.
- Pending QC submissions.
- Rework assignments.

Create a touchscreen-friendly operation execution preview.

Include START, PAUSE, RESUME, COMPLETE, SUBMIT TO QC and REPORT ISSUE controls.

Operators record completed quantities only.

### Quality Control dashboard

Include:

- Weekly inspection calendar.
- Today's inspection queue.
- Intermediate inspections.
- Final inspections.
- Accepted batches.
- Rework batches.
- Rejected batches.
- Overdue inspections.
- Acceptance rate.
- Quality trends.

Inspection outcomes are ACCEPTED, REWORK and REJECTED.

Historical inspections cannot be edited or deleted.

Only final QC acceptance unlocks invoicing.

### Dispatch / Billing dashboard

Include:

- Weekly commercial calendar.
- Invoice-eligible batches.
- Draft invoices.
- Pending invoice approvals.
- Approved invoices.
- Pending dispatches.
- Dispatch approvals.
- Today's deliveries.
- Payments received.
- Outstanding payments.
- Overdue invoices.

Dispatch/Billing cannot approve its own commercial requests.

## 9. Authentication and security page designs

Create complete frontend designs for:

- Login.
- Company Registration.
- Initial Owner Registration.
- First Device Setup.
- WebAuthn Authentication.
- Additional Device Enrollment.
- Device Pending Approval.
- Device Rejected.
- Device Revoked.
- Session Expired.
- My Profile.
- Change Password.
- Active Sessions.
- Session Details.
- Logout All Sessions.
- Security Overview.
- Unauthorized Access.
- 404 Not Found.

Owner/Admin login uses email and password.

Employee login uses company slug, username and password.

Create a login mode selector.

Design clear loading, error, validation and security states.

Do not implement actual authentication yet.

### Future security previews

Create clearly labeled frontend previews for:

- Forgot Password.
- Reset Password.
- Recovery Codes.
- Owner Device Recovery.

These features belong to future backend development.

## 10. Company management

Create:

- Company Profile.
- Edit Company.
- Company Settings.

Display:

- Company name.
- Company slug.
- Industry.
- Address.
- Phone.
- Email.
- Account status.

Use professional detail layouts and edit forms.

## 11. User management

Create:

- User List.
- User Details.
- Create Admin.
- Create Employee User.
- Change User Role.
- Deactivate User.
- Delete User.
- Transfer Ownership.

User table fields:

- Full name.
- Email or username.
- Role.
- Account status.
- Created date.
- Last login.
- Actions.

Owner creates Admin accounts.

Admin creates employee accounts with roles 3–6.

Ownership transfer is Owner-only and targets an eligible active employee.

Provide confirmation dialogs for sensitive actions.

Use dummy data for now.

## 12. Device management

Create a professional Owner-only device management workspace.

Include:

- Device overview.
- All Devices.
- Pending Devices.
- Approved Devices.
- Rejected Devices.
- Revoked Devices.
- Device Details.
- Approve Device dialog.
- Reject Device dialog.
- Revoke Device dialog.

Display:

- Device name.
- Associated user.
- Role.
- Registration date.
- Last-used date.
- Approval status.
- Trusted onboarding indicator.

Device statuses:

- PENDING.
- APPROVED.
- REJECTED.
- REVOKED.

The first Owner credential may be automatically approved by the backend during initial onboarding.

Subsequent credentials require Owner approval.

Do not describe WebAuthn as guaranteeing access from one unique physical computer.

## 13. Active session management

Create a security page displaying the current user's sessions.

Display:

- Device information.
- Current session indicator.
- Browser/user agent.
- IP address where available.
- Session creation time where available.
- Last activity.
- Expiration.
- Session status.

Provide:

- Revoke individual session.
- Logout current session.
- Logout all sessions.

Include confirmation dialogs.

Create a Change Password form containing current password, new password and confirm password.

These features have already been implemented in the existing backend, but actual integration will happen separately.

## 14. Future manufacturing modules

Prepare role-specific navigation and clearly labeled placeholder routes for:

- Customers.
- Suppliers.
- Employee profiles.
- Machines.
- Tools.
- Work orders.
- Work order parts.
- Production plans.
- Production operations.
- Machine allocations.
- Tool allocations.
- Operator assignments.
- Production batches.
- Shop floor execution.
- Intermediate QC.
- Final QC.
- Rework.
- Rejected production.
- Invoices.
- Invoice approvals.
- Dispatches.
- Dispatch approvals.
- Payments.
- Outstanding receivables.
- Reports.
- Notifications.
- APRE intelligent scheduling.

These complete module designs will be implemented incrementally in subsequent prompts.

Do not build all manufacturing workflows in this generation.

Important future business rules:

- One production plan per work order part.
- Multiple sequenced operations.
- One responsible active operator per operation.
- Batch-based partial quantity production.
- Independent batch lifecycle.
- Only final-QC-accepted quantities can be invoiced.
- Admin approves invoices and dispatches.
- No commercial self-approval.
- One dispatch per invoice in V1.
- Multiple payments per invoice.
- Operational completion and financial settlement are separate.

## 15. Dummy data

Create one realistic manufacturing company:

Precision CNC & Mould Works Pvt. Ltd.

Use consistent sample users, customers, machines, tools, work orders, production plans, batches, quality inspections, invoices, dispatches and payments.

Use meaningful identifiers:

- WO-2026-001.
- PART-001.
- BATCH-001.
- CNC-01.
- TOOL-001.
- INV-2026-001.

Use interconnected dummy records across dashboards.

Make calendar activities relative to the current date.

## 16. Reusable components

Create reusable:

- Application shell.
- Sidebar.
- Top bar.
- Weekly calendar.
- Month/year selectors.
- Daily operational board.
- Activity detail drawer.
- KPI cards.
- Status badges.
- Priority badges.
- Data tables.
- Filters.
- Charts.
- Detail page headers.
- Detail tabs.
- Confirmation dialogs.
- Form sections.
- Loading states.
- Empty states.
- Error states.

## 17. Acceptance criteria

Complete this generation with:

- A professional enterprise design system.
- Six distinct role dashboards.
- A reusable calendar on every dashboard.
- Correct ISO week numbering.
- Working month/year/date navigation.
- A dynamic selected-day operations board.
- Role-specific sidebar navigation.
- Complete authentication page designs.
- Complete company management designs.
- Complete user management designs.
- Complete device management designs.
- Complete active session management designs.
- Change password interface.
- Responsive layouts.
- Working navigation.
- Realistic dummy data.
- Modular frontend code.
- No backend or database creation.

Prioritize visual quality and reusable architecture.

Do not perform actual API integration in this generation.

Preserve the design system for all subsequent development.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/02e8b8d6-aa30-44ba-a0af-6472d0b320b9).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
