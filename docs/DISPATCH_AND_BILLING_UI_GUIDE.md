# Dispatch & Billing Role — Frontend UI Functionality & Status Guide

This document explains the currently implemented UI functionality, role permissions, statuses, workflows, and business rules for the **Dispatch / Billing (`dispatch`)** role in `precision-works-erp`.

---

## 1. Role Overview & Permissions (RBAC)

In the ERP system, **Dispatch / Billing** is **Role 6** (`id: "dispatch"`, short code `DSP`, demo user: **Vikram Shetty**).

### Access Matrix for Commercial Features

| Capability | Dispatch / Billing (`dispatch`) | Owner (`owner`) & Admin (`admin`) | QC (`qc`), Planner (`planner`), Shop Floor (`shopfloor`) |
| :--- | :--- | :--- | :--- |
| View Invoices (`/invoices`, `/invoices/$invoiceId`) | **Full Read** | **Read-only Monitor** | Unauthorized |
| Create, Generate, Cancel Invoices (`/invoices/new`, actions) | **Allowed** | Blocked (Read-only banner shown) | Unauthorized |
| View Dispatches (`/dispatch`, `/dispatch/$dispatchId`) | **Full Read** | **Read-only Monitor** | Unauthorized |
| Create Dispatch & Advance Dispatch Status | **Allowed** | Blocked (Read-only banner shown) | Unauthorized |
| View QC Module (`/qc`) | Unauthorized | **Read-only Monitor** | `qc`: Full Inspect; others: Unauthorized |

> Source: [qc-dispatch-permissions.ts](file:///c:/single-window-erp/precision-works-erp/src/services/qc-dispatch-permissions.ts), [qc-dispatch.ts](file:///c:/single-window-erp/precision-works-erp/src/types/qc-dispatch.ts#L336-L341)

### Sidebar Navigation Visible to Dispatch / Billing

From [navigation.ts](file:///c:/single-window-erp/precision-works-erp/src/config/navigation.ts):

- **Workspace**: `Dashboard` (`/dashboard`), `Operations Calendar` (`/calendar`), `My Tasks` (`/modules/tasks` *placeholder*), `Notifications` (`/modules/notifications` *placeholder*)
- **Manufacturing**: `Work Orders` (`/work-orders`)
- **Master Data**: `Customers` (`/customers`)
- **Commercial**:
  - `Invoices` (`/invoices`) — **Interactive V1 Module**
  - `Dispatch` (`/dispatch`) — **Interactive V1 Module**
  - `Payments` (`/modules/payments` *placeholder*)
- **Management**: `Reports` (`/modules/reports` *placeholder*)
- **Administration**: `Security` (`/security`), `Active Sessions` (`/sessions`)

---

## 2. Implemented Screens & UI Controls

### A. Commercial Role Dashboard (`/dashboard`)
- Implemented in [dispatch-dashboard.tsx](file:///c:/single-window-erp/precision-works-erp/src/components/dashboard/dispatch-dashboard.tsx).
- Displays a weekly calendar wrapper, static commercial KPI preview cards, a revenue chart, an `Invoice-eligible batches` summary card, and a static `Invoices` preview table.
- Shows the commercial separation-of-duties notice (*"Invoices and dispatches you raise are approved by an Admin. Commercial self-approval is not permitted."*).
- **Note**: The live interactive workflows live under **`/invoices`** and **`/dispatch`**.

---

### B. Invoices & Billing Register (`/invoices`)
- Implemented in [_erp.invoices.index.tsx](file:///c:/single-window-erp/precision-works-erp/src/routes/_erp.invoices.index.tsx).
- **Header Action**: **Create invoice** button (`/invoices/new`) visible only to Dispatch / Billing; Owner & Admin see a `Read-only monitor` badge.
- **5 Summary KPI Cards**:
  1. **Total Invoices**: Count of all invoices (`DRAFT` + `GENERATED` + `CANCELLED`).
  2. **Draft Invoices**: Invoices in `DRAFT` status.
  3. **Generated Invoices**: Finalized `GENERATED` invoices.
  4. **Pending Dispatch**: `GENERATED` invoices whose dispatch status is `NOT_CREATED`, `PENDING`, or `READY_FOR_DISPATCH`.
  5. **Dispatched Invoices**: `GENERATED` invoices whose dispatch status is `DISPATCHED` or `DELIVERED`.
- **Search, Filters, Sorting & Pagination**:
  - **Search box**: Matches `Invoice #`, `Work Order #`, `Customer Name`, `Customer Code`, or linked `Dispatch #`.
  - **Invoice Status filter**: `All invoice statuses`, `Draft`, `Generated`, `Cancelled`.
  - **Dispatch Status filter**: `All dispatch statuses`, `Not dispatched` (`NOT_CREATED`), `Pending`, `Ready for dispatch`, `Dispatched`, `Delivered`.
  - **Sort dropdown**: `Newest first` (`createdAt:desc`), `Invoice date (latest)`, `Amount (highest)`, `Invoice # (A–Z)`.
  - **Pagination**: `5` rows per page with **Previous** / **Next** controls.
- **Table Columns**: `Invoice #` (clickable link), `Work Order #`, `Customer` (name + code), `Invoice Date`, `Parts` (count of part lines), `Total Qty`, `Invoice Amount` (formatted in INR `₹`), `Invoice Status`, `Dispatch Status`, and `View` button.

---

### C. Create Invoice Workflow (`/invoices/new`)
- Implemented in [_erp.invoices.new.tsx](file:///c:/single-window-erp/precision-works-erp/src/routes/_erp.invoices.new.tsx) and [invoice-create-flow.tsx](file:///c:/single-window-erp/precision-works-erp/src/components/invoices/invoice-create-flow.tsx).
- **Step 1 — Creation Mode Selection**:
  - **Part-wise Invoice (`PART_WISE`)**: Manually check individual eligible parts and specify partial or full remaining quantities.
  - **Full Work Order Invoice (`FULL_WORK_ORDER`)**: Auto-selects all parts on the Work Order that have remaining QC-accepted un-invoiced pieces, prefilling full eligible quantities (still editable if needed; includes a **Use full eligible quantities** reset button).
- **Step 2 — Work Order & Header Details**:
  - **Work Order selector**: Shows each Work Order with total remaining eligible pieces and eligible part count.
  - **Invoice date** (defaults to today `YYYY-MM-DD`, required).
  - **Invoice remarks** (optional).
- **Step 3 — Eligible Parts Selection Table**:
  - Displays only parts with `remainingEligibleQuantity > 0`.
  - Columns: `Include` checkbox, `Part` (number + description), `QC Status` badge, `Accepted`, `Already Invoiced`, `Remaining Eligible` (with exact available piece codes listed underneath, e.g., `KPM-BUS-04-005, KPM-BUS-04-006`), editable `Invoice Qty` (positive integer `1..remainingEligibleQuantity`), editable `Unit Price (₹)`, and calculated `Line Total`.
  - **Excluded Parts Alert**: Any part on the selected Work Order with `0` remaining eligible quantity appears in a warning banner underneath explaining why (`Accepted`, `Already Invoiced`, `Rework`, `Rejected`, `Pending QC`).
- **Footer Actions**:
  - Live summary of **Selected parts**, **Total qty**, and **Invoice total (₹)**.
  - **Cancel**: Returns to `/invoices`.
  - **Save as Draft**: Creates the invoice with `status: "DRAFT"` and reserves the selected QC-accepted pieces.
  - **Generate Invoice**: Opens a confirmation dialog showing part count, unit count, and total amount, then creates the invoice as `GENERATED` and locks those pieces for billing/dispatch.

---

### D. Invoice Detail Page (`/invoices/$invoiceId`)
- Implemented in [_erp.invoices.$invoiceId.tsx](file:///c:/single-window-erp/precision-works-erp/src/routes/_erp.invoices.$invoiceId.tsx).
- **Header Actions**:
  - Status badges for **Invoice Status** and **Dispatch Status** (shows `NOT DISPATCHED` if no dispatch exists).
  - **Print preview**: Triggers `window.print()`.
  - **Generate invoice** *(Dispatch role only, when `status === "DRAFT"`)*: Confirmation dialog to promote `DRAFT` → `GENERATED`, making the invoice dispatch-eligible.
  - **Create dispatch** *(Dispatch role only, when `status === "GENERATED"` and no dispatch exists yet)*: Opens `CreateDispatchDialog` pre-locked to this invoice.
  - **Cancel invoice** *(Dispatch role only, when `status !== "CANCELLED"` and no dispatch exists)*: Confirmation dialog to cancel the invoice and **release its claimed pieces back** to the invoice-eligible QC pool.
- **Information Sections**:
  - **Invoice Summary**: Invoice Number, Work Order (links to `/work-orders/$workOrderId`), Customer (`code — name`), Creation Mode, Invoice Date, Total Quantity, Total Amount, Notes.
  - **Status & Dispatch Tracking**: Invoice Status, Dispatch Status, Dispatch Record link (or helper text if not created / awaiting generation), Created By, Created At.
  - **Invoice Line Items Table**: Part #, Part Description, Work Order Part ID + exact **claimed piece codes** (`Pieces: ...`), Invoiced Qty, Unit Price, Line Total.

---

### E. Dispatch Dashboard (`/dispatch`)
- Implemented in [_erp.dispatch.index.tsx](file:///c:/single-window-erp/precision-works-erp/src/routes/_erp.dispatch.index.tsx) and [dispatch-dialogs.tsx](file:///c:/single-window-erp/precision-works-erp/src/components/dispatch/dispatch-dialogs.tsx).
- **Header Action**: **Create dispatch (`N` ready)** button (enabled when at least one `GENERATED` invoice has no dispatch record yet). Clicking opens `CreateDispatchDialog` with:
  - `Generated Invoice *` dropdown (lists only eligible un-dispatched `GENERATED` invoices)
  - `Dispatch date *`
  - `Dispatch reference #` (optional, e.g. `LR-KL07-88412 / DC-104`)
  - `Transport details` (optional, carrier/vehicle/docket)
  - `Remarks` (optional)
- **4 Summary KPI Cards**:
  1. **Pending Dispatch** (`PENDING`)
  2. **Ready for Dispatch** (`READY_FOR_DISPATCH`)
  3. **Dispatched** (`DISPATCHED`)
  4. **Delivered** (`DELIVERED`)
- **Search, Filter & Pagination**:
  - **Search box**: Matches `Dispatch #`, `Invoice #`, `Work Order #`, `Customer Name`, `Dispatch Reference #`, or `Transport Details`.
  - **Dispatch Status filter**: `All statuses`, `Pending`, `Ready for dispatch`, `Dispatched`, `Delivered`.
  - **Pagination**: `5` rows per page (`Previous` / `Next`).

---

### F. Dispatch Detail Page (`/dispatch/$dispatchId`)
- Implemented in [_erp.dispatch.$dispatchId.tsx](file:///c:/single-window-erp/precision-works-erp/src/routes/_erp.dispatch.$dispatchId.tsx).
- **Header Status Action** *(Dispatch role only, hidden once `DELIVERED`)*:
  - When `PENDING` → **Mark Ready for Dispatch**
  - When `READY_FOR_DISPATCH` → **Mark Dispatched**
  - When `DISPATCHED` → **Mark Delivered**
  - Clicking opens `UpdateDispatchStatusDialog`, allowing you to update/enter `Dispatch reference #`, `Transport details`, and `Transition remarks`, and appends an audit entry to Dispatch History.
- **Information Sections**:
  - **Dispatch & Logistics Information**: Dispatch ID, Dispatch Number, Dispatch Status badge, Dispatch Date, Reference Number, Transport Details, Remarks.
  - **Invoice, Work Order & Customer**: Links to Invoice (`/invoices/$invoiceId`) and Work Order (`/work-orders/$workOrderId`), Invoice ID, Work Order ID, Customer (`code — name`), Created By.
  - **Dispatched Parts & Quantities**: Lists all line items from the linked invoice along with exact **piece codes** (`Pieces: ...`).
  - **Dispatch Status History**: Chronological audit table (newest first) showing `fromStatus → toStatus` (or `Created as PENDING`), `Updated By`, `Timestamp`, and `Remarks`.

---

## 3. Meaning of Every Status in the UI

All status badges are styled centrally in [status-badge.tsx](file:///c:/single-window-erp/precision-works-erp/src/components/common/status-badge.tsx).

### A. Invoice Statuses (`InvoiceStatus`)

| Status Key | UI Label & Color | Meaning | Allowed Actions / Behaviour |
| :--- | :--- | :--- | :--- |
| `DRAFT` | **DRAFT** (Neutral / Grey) | Invoice is saved for review before commercial release. Pieces included on the draft are **temporarily reserved** so another invoice cannot claim them simultaneously. | Can be **Generated** (`→ GENERATED`) or **Cancelled** (`→ CANCELLED`). **Cannot** be dispatched yet. |
| `GENERATED` | **GENERATED** (Info / Blue) | Official invoice issued to the customer. Claimed pieces are locked as billed. | Eligible for **Create dispatch** (if no dispatch exists yet). Can still be **Cancelled** *only if* no dispatch record is linked. |
| `CANCELLED` | **CANCELLED** (Neutral / Grey) | Invoice voided prior to dispatch. All individual QC-accepted pieces claimed by its line items are **automatically released** back into `remainingEligibleQuantity`. | Read-only terminal state. Cannot be generated or dispatched. |

### B. Invoice Creation Modes (`InvoiceCreationMode`)

| Mode Key | UI Label | Meaning |
| :--- | :--- | :--- |
| `PART_WISE` | **Part-wise Invoice** | Bill selected parts (or partial quantities of accepted pieces) from a Work Order. Supports staggered/partial shipments on the same Work Order. |
| `FULL_WORK_ORDER` | **Full Work Order Invoice** | Auto-loads all parts in the Work Order that currently have un-invoiced QC-accepted pieces into a single multi-part invoice. |

### C. Dispatch Statuses (`DispatchStatus` & Unlinked State)

| Status Key | UI Label & Color | Meaning | Next Valid Transition |
| :--- | :--- | :--- | :--- |
| `NOT_CREATED` | **NOT DISPATCHED** (Neutral / Grey) | Shown on Invoice rows/details when an invoice does not yet have a linked dispatch record. | Create Dispatch (only when Invoice is `GENERATED`) → creates dispatch as `PENDING` |
| `PENDING` | **PENDING** (Warning / Amber) | Dispatch record has been created against a `GENERATED` invoice; packing/staging or carrier assignment is in progress. | **Mark Ready for Dispatch** → `READY_FOR_DISPATCH` |
| `READY_FOR_DISPATCH` | **READY FOR DISPATCH** (Teal) | Goods are packed, labelled, inspection documents/crates are sealed, and the shipment is staged at the bay for pickup. | **Mark Dispatched** → `DISPATCHED` |
| `DISPATCHED` | **DISPATCHED** (Info / Blue) | Shipment has left the facility and been handed over to the carrier/logistics partner (typically with LR / AWB / DC reference). | **Mark Delivered** → `DELIVERED` |
| `DELIVERED` | **DELIVERED** (Success / Green) | Customer delivery confirmed / POD received. | Terminal state (no further transitions) |

```
[GENERATED Invoice]
        │  (Create Dispatch)
        ▼
    PENDING ──▶ READY_FOR_DISPATCH ──▶ DISPATCHED ──▶ DELIVERED
```

### D. Upstream QC Statuses (Visible When Creating Invoices at `/invoices/new`)

During invoice creation, each Work Order Part displays its QC status to explain why quantities are eligible or excluded:

| QC Status Key | UI Label & Color | Meaning for Dispatch & Billing |
| :--- | :--- | :--- |
| `PENDING_QC` | **PENDING QC** (Warning / Amber) | Pieces are awaiting initial QC inspection. `0` pieces are invoice-eligible. |
| `PARTIALLY_ACCEPTED` | **PARTIALLY ACCEPTED** (Teal) | At least one piece is `ACCEPTED`, while other pieces in the batch remain `PENDING`, `REWORK`, or `REJECTED`. **Only the un-invoiced `ACCEPTED` pieces can be billed.** |
| `ACCEPTED` | **ACCEPTED** (Success / Green) | All submitted pieces in the batch passed QC (`0` pending/rework/rejected). Eligible for billing up to remaining un-invoiced count. |
| `REWORK_PENDING` | **REWORK PENDING** (Warning / Amber) | No accepted pieces yet; reworkable pieces remain in QC rework queue. `0` pieces eligible until reinspected and `ACCEPTED`. |
| `REJECTED` | **REJECTED** (Danger / Red) | All pieces rejected in QC. Permanently excluded (`0` eligible). |

---

## 4. Core Business Rules Enforced by the Frontend Services

Implemented in [invoice-service.ts](file:///c:/single-window-erp/precision-works-erp/src/services/invoice-service.ts) and [dispatch-service.ts](file:///c:/single-window-erp/precision-works-erp/src/services/dispatch-service.ts):

1. **QC Acceptance Gate**: Only physical pieces with `currentStatus === "ACCEPTED"` can be invoiced. `PENDING`, `REWORK`, and `REJECTED` pieces are automatically excluded.
2. **Piece-Level Double-Billing Lock**: Each active (`DRAFT` or `GENERATED`) invoice claims specific `claimedPieceIds` / `claimedPieceCodes`. Attempting to invoice more than `remainingEligibleQuantity` or re-claim an already billed piece fails validation.
3. **Cancellation Releases Pieces**: Cancelling an un-dispatched `DRAFT` or `GENERATED` invoice marks it `CANCELLED` and releases its claimed pieces back to `remainingEligibleQuantity`.
4. **No Invoice Cancellation After Dispatch**: If a dispatch record exists for an invoice, `cancelInvoice` blocks cancellation with an error naming the linked dispatch.
5. **Single Dispatch per Generated Invoice (V1)**:
   - Dispatches can **only** be created from `GENERATED` invoices (`DRAFT` and `CANCELLED` invoices are rejected).
   - Creating a second dispatch for an already-dispatched invoice is blocked.
6. **Strict Linear Dispatch Progression**: Transitions must follow `PENDING → READY_FOR_DISPATCH → DISPATCHED → DELIVERED` in order; skipping states or moving backward is rejected.
7. **Immutable Status Audit Trail**: Creation and every status transition append a `DispatchStatusHistoryRecord` with actor, timestamp, reference/transport changes, and remarks.

---

## 5. Preloaded Demo Records for Testing

Demo mode data lives in [invoices.ts](file:///c:/single-window-erp/precision-works-erp/src/data/invoices.ts), [dispatch.ts](file:///c:/single-window-erp/precision-works-erp/src/data/dispatch.ts), and [qc.ts](file:///c:/single-window-erp/precision-works-erp/src/data/qc.ts) (reset automatically on browser refresh).

### Preloaded Invoices (`inv-demo-1` .. `inv-demo-9`)

| Invoice # | Work Order | Customer | Mode & Parts | Qty / Amount | Invoice Status | Linked Dispatch | Test Purpose |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `INV-2026-0001` | `WO-000001` | Bharat Auto | `PART_WISE` (1 part: `GBH-420-MAIN-001..002`) | `2` / ₹8,400 | `GENERATED` | `DSP-000002` (`READY_FOR_DISPATCH`) | Standard partial invoice + linked dispatch |
| `INV-2026-0002` | `WO-000003` | Southern Aero | `PART_WISE` (1 part: `SAS-SPN-12-001..002`) | `2` / ₹6,300 | `DRAFT` | `NOT_CREATED` | Test **Generate invoice** or **Cancel invoice** (releases pieces `001..002`) |
| `INV-2026-0003` | `WO-000005` | Bharat Auto | `FULL_WORK_ORDER` (1 part: `BAC-VAL-09-001..004`) | `4` / ₹7,400 | `GENERATED` | `DSP-000001` (`DELIVERED`) | Completed & delivered invoice |
| `INV-2026-0004` | `WO-000004` | Kerala Polymers | `PART_WISE` (1 part: `KPM-BUS-04-001..002`) | `2` / ₹1,900 | `GENERATED` | `DSP-000004` (`DISPATCHED`) | In-transit invoice |
| `INV-2026-0005` | `WO-000005` | Bharat Auto | `PART_WISE` (1 part: `BAC-VAL-09-005..006`) | `2` / ₹3,700 | `GENERATED` | `DSP-000003` (`PENDING`) | Second partial invoice on same WO |
| `INV-2026-0006` | `WO-000004` | Kerala Polymers | `PART_WISE` (1 part: `KPM-BUS-04-003..004`) | `2` / ₹1,900 | `GENERATED` | **`NOT_CREATED`** | **Ready for Create Dispatch** on `/dispatch` or `/invoices/inv-demo-6` |
| `INV-2026-0007` | `WO-000006` | Bharat Auto | `FULL_WORK_ORDER` (**2 parts**: `BAC-FLG-21` x5 + `BAC-SHF-14` x2) | `7` / ₹19,850 | `GENERATED` | `DSP-000005` (`READY_FOR_DISPATCH`) | **Multi-part** Full Work Order invoice |
| `INV-2026-0008` | `WO-000006` | Bharat Auto | `PART_WISE` (1 part: `BAC-FLG-21-006..007`) | `2` / ₹4,900 | **`CANCELLED`** | `NOT_CREATED` | Cancelled invoice demonstration (pieces released) |
| `INV-2026-0009` | `WO-000006` | Bharat Auto | `PART_WISE` (1 part: `BAC-FLG-21-006`) | `1` / ₹2,450 | `GENERATED` | `DSP-000006` (`DISPATCHED`) | Urgent single-piece dispatch |

### Preloaded Dispatches (`dsp-demo-1` .. `dsp-demo-6`)

| Dispatch # | Invoice # | Customer | Status | Audit History Count | Next Action in UI |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `DSP-000001` | `INV-2026-0003` | Bharat Auto | `DELIVERED` | 4 entries | None (terminal) |
| `DSP-000002` | `INV-2026-0001` | Bharat Auto | `READY_FOR_DISPATCH` | 2 entries | **Mark Dispatched** |
| `DSP-000003` | `INV-2026-0005` | Bharat Auto | `PENDING` | 1 entry | **Mark Ready for Dispatch** |
| `DSP-000004` | `INV-2026-0004` | Kerala Polymers | `DISPATCHED` | 3 entries | **Mark Delivered** |
| `DSP-000005` | `INV-2026-0007` | Bharat Auto | `READY_FOR_DISPATCH` | 2 entries | **Mark Dispatched** (multi-part) |
| `DSP-000006` | `INV-2026-0009` | Bharat Auto | `DISPATCHED` | 3 entries | **Mark Delivered** |
