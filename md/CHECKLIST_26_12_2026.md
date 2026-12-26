# Testing & Change Checklist — 26 Dec 2026

> Scope: Track all 6 requested changes across `POS_Web_Application React V2` and `VS_mart_Backend` before making code edits.

---

## 1. Overview Top 6 KPI Cards — Re-enable Tab Redirects
- [x] Restore tab-switching behavior in [OverviewSection.jsx](../src/pages/Dashboard/sections/OverviewSection.jsx#L292-L296) so clicking any of the top 6 `StatCard`s triggers `onJumpToSection(sectionKey)` (L129).
- [x] Verify all 6 KPI card mappings (`kpiCards` in [OverviewSection.jsx](../src/pages/Dashboard/sections/OverviewSection.jsx#L330-L465)) navigate to their respective dashboard tabs (`live_stock`, `sale`, `store_validation`, `void`/`return`, `dc_encoding`/`dc_validation`).
- [x] Confirm scorecard table rows/cells continue opening hover tooltips and detail modals *without* switching tabs (`noopJump` kept for scorecard, desktop cells only call `openCellModal` / `setWhyModalRow`).

---

## 2. Overview Scorecard — Hide Score & Show Processed Instead of Unprocessed
- [x] Updated [OverviewSection.jsx](../src/pages/Dashboard/sections/OverviewSection.jsx), [MobileScorecard.jsx](../src/pages/Dashboard/sections/MobileScorecard.jsx), and [overviewHelpers.js](../src/pages/Dashboard/sections/overviewHelpers.js):
  - [x] Hid the `SCORE` column, score formula `(i)` button/popover (`showScoreInfo`), and single-store score pill while keeping `calculateStoreScore` intact behind the scenes for `Healthy` / `Needs Attention` sorting and fallback status calculation.
  - [x] Replaced `DC UNPROC.` (`dcUnprocessed`) with `DC PROCESSED` (`dcProcessed`) in desktop, mobile, and Excel export.
  - **Logic note:** `statusTier` (`Critical` / `Warning` / `Healthy`) relies primarily on `coveragePct` (`coverageTier`: `< 50%` Red, `50–90%` Amber, `> 90%` Green) when Live Stock is available, and falls back to `score` only if coverage is unavailable (or `dcUnprocessed` in warehouse-only mode).

---

## 3. Tag Management — Prevent `0` Values from Caching for 1 Hour
- [x] Audited & hardened Tag Management and Tag Cycle Count caching across [BaseDashboardService.cs](../../VS_mart_Backend/VS%20Mart%20Backend/VS%20Mart%20Backend/Features/Dashboard/Base/BaseDashboardService.cs), [MainDashboardService.cs](../../VS_mart_Backend/VS%20Mart%20Backend/VS%20Mart%20Backend/Features/Dashboard/MainDashboard/MainDashboardService.cs), [DashboardDiffEngine.cs](../../VS_mart_Backend/VS%20Mart%20Backend/VS%20Mart%20Backend/Features/Dashboard/DiffEngine/DashboardDiffEngine.cs), and [CacheWarmerService.cs](../../VS_mart_Backend/VS%20Mart%20Backend/VS%20Mart%20Backend/Services/CacheWarmerService.cs):
  - [x] Extended `BaseDashboardService.GetOrCreateWithSWRAsync` so when `forceRefresh` gets an empty/`0` result while valid non-empty data exists in cache, the valid entry is kept and its TTL is refreshed (instead of expiring right at the 60-min mark).
  - [x] Made cached empty entries immediately stale on read (`isEmptyCached`) so `60-min` `customStaleDuration` cannot block background recovery, and reduced `emptyRetryTtl` from `2 min` to `30 sec`.
  - [x] Set `GetTagCycleCountDataAsync` `customTtl` to `GetSlowMovingRefreshInterval() + 15 min` (keeping 60-min stale duration) and required `RecordCount > 0 || Qty > 0` in `shouldCache` (matching `CacheWarmerService` 1-min retry checks).
  - [x] Guarded `DashboardDiffEngine.ProcessTagManagementDiffAsync` to skip transient `(0, 0)` snapshots during `tbl_TAGMANAGEMENT_HISTORY` refresh so SignalR does not wipe live browsers to `0`.

---

## 4. Warehouse Encoding Report — Show `SELECTED USER` Instead of `SELECTED STORE`
- [x] Updated [WHEncodingSummaryPage.jsx](../src/pages/Report/WHEncodingSummaryPage.jsx#L386-L392) and [ReportStatsHeader.jsx](../src/components/common/ReportStatsHeader.jsx#L40-L55) to pass `leftLabel="SELECTED USER"`, `leftValue={appliedFilters.selectedUser ? selectedUserLabel : 'ALL USERS'}`, and `leftIcon={<Icons.User size={16} />}` instead of `storeName={...}`.
- [x] Derived `selectedUserLabel` from `appliedFilters.selectedUser` so the sub-header stays synced with the applied search filter.

---

## 5. Vendor Discrepancy — Do Not Default `fromDate` on Bar Click
- [x] Inspected [VendorDiscrepancySection.jsx](../src/pages/Dashboard/sections/VendorDiscrepancySection.jsx#L167-L173), [VendorDiscrepancySummaryPage.jsx](../src/pages/Report/VendorDiscrepancySummaryPage.jsx#L21-L24), and backend `HUDiscrepancyService.cs` (which already falls back to `"2000-01-01"` when `FromDate` is blank).
- [x] Updated [VendorDiscrepancySummaryPage.jsx](../src/pages/Report/VendorDiscrepancySummaryPage.jsx) so `fromDate` defaults to `''` on arrival and Clear (keeping `toDate` as today so all available records up to the current date load), and updated [ReportStatsHeader.jsx](../src/components/common/ReportStatsHeader.jsx) to show `TO DATE` when `fromDate` is blank.

---

## 6. Live Stock — 3rd KPI Card Title Update
- [x] Verified across the entire frontend (`src/`) that `"Total RFID Stock"` does not appear anywhere: [LiveStockSection.jsx](../src/pages/Dashboard/sections/LiveStockSection.jsx#L402-L409) card #3 already displays `title="Total RFID Scanned"` (`totals?.RFID_STOCK || 0`, `subtext="Actual scanned items"`), matched in [KpiCard2.jsx](../src/components/charts/KpiCard2.jsx#L24).
- [x] Checked report views ([LiveStockTableView.jsx](../src/components/tables/LiveStockTableView.jsx#L300) uses `"RFID STOCK COUNT"` and [StockTakeReportPage.jsx](../src/pages/Report/StockTakeReportPage.jsx#L452) uses `"SCANNED STOCK"`); no additional changes required.

---

---

## 7. Remove Forced First-Time Password Change (Pending Confirmation)
> **Status:** Added to checklist only — awaiting confirmation before removing.
- [ ] **Backend ([AuthService.cs](../../VS_mart_Backend/VS%20Mart%20Backend/VS%20Mart%20Backend/Features/Auth/AuthService.cs#L286-L315)):** Stop forcing `RequirePasswordChange = true` / `IsLoginStatus = "0"` based on `Is_Created_By_Admin_Flag` (`1`/`0`), and verify user-creation endpoints/SPs don't block login until password reset.
- [ ] **Frontend ([AuthContext.jsx](../src/context/AuthContext.jsx#L145-L225) & [ProtectedRoute.jsx](../src/components/common/ProtectedRoute.jsx#L17-L18)):** Stop gating the dashboard with `<MandatoryPasswordChange />` ([MandatoryPasswordChange.jsx](../src/components/auth/MandatoryPasswordChange.jsx)) so newly created users go straight to the dashboard on login.
- [ ] Confirm whether optional user-initiated password change in [Header.jsx](../src/components/layout/Header.jsx) ([ChangePasswordModal.jsx](../src/components/modals/ChangePasswordModal.jsx)) should remain available.

---

## 8. Remove 1-Hour Auto-Logout Session Timeout (Pending Confirmation)
> **Status:** Added to checklist only — awaiting confirmation before removing.
- [ ] **Frontend ([AuthContext.jsx](../src/context/AuthContext.jsx#L6-L7)):** Remove the `SESSION_DURATION_MS = 60 * 60 * 1000` (1-hour) expiry checks on initial load (`useEffect` L127–156) and in the 30-second background timer (`useEffect` L162–176) so active sessions stay logged in until manual logout (or tab close if `sessionStorage` is kept).
- [ ] Confirmed `VS_mart_Backend` has no 1-hour JWT/cookie timeout enforcing auto-logout; expiry is handled solely in `AuthContext.jsx`.

---

## Pre-Delivery Verification (After Fixes Are Applied)
- [x] Frontend build verification (`npm run build`) in `POS_Web_Application React V2`.
- [x] Backend build verification (`dotnet build`) in `VS_mart_Backend`.
- [ ] Publish latest backend + frontend (`/publish` to `C:\VS Mart Backend`) and test all 6 checklist items live.
