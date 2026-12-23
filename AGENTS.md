# AGENTS.md — DSEO FieldLens (CDF Physical Verification Monitoring System)

Project instructions and persistent context for AI assistants working on this repository.

## Overview & Architecture
- **Frontend:** Static vanilla HTML/CSS/JS app hosted on GitHub Pages (`origin/main`). No bundler, no framework, no ES modules.
  - Entry shell: `index.html` dynamically fetches HTML partials from `pages/*.html` into `#app-content`.
  - Backend proxy: `js/api.js` shims `window.google.script.run` to `POST` (`text/plain;charset=utf-8` to avoid CORS preflight) to `GAS_WEB_APP_URL`.
- **Backend:** Google Apps Script (`backend/` — **gitignored** via `.gitignore`, deployed via `clasp` using `backend/.clasp.json`).
  - `backend/Code.js`: Main router (`doPost`), Works CRUD, Drive uploads/lookups, PV Reports, `Components` & sanction fields.
  - `backend/Auth.js`: `loginUser`, `verifyToken` (`CacheService`, 6h TTL), `logoutUser`, `updateMyProfile`.
  - `backend/Admin.js`: `adminGetUsers`, `adminCreateUser`, `adminUpdateUser`, `adminDeleteUser`.
- **Storage:**
  - Google Sheets: `Works-<year>` (e.g., `Works-2025-26`, `Works-2026-27`), `Master`, `Users`.
  - Google Drive: Year-organized folders for Work Documents (`{workcode}_Document`), Verification Photos (`Photo_1_{workcode}`, `Photo_2_{workcode}`), and Signed PV Reports (`{workcode}_SignedDocument`).

## Deployment Rules (Critical)
- **Backend (`backend/`):** Run commands from `backend/`.
  - `clasp push` updates **`@HEAD` only** — it does **NOT** update the live Web App URL.
  - Always redeploy the **existing** deployment ID matching `GAS_WEB_APP_URL` in `js/api.js`:
    ```powershell
    clasp deployments
    clasp deploy -i <deploymentId> -d "Description"
    ```
  - Current live deployment version: **`@7`** (`Verification V2 Components`).
- **Frontend:** Commit and push to `origin/main` (GitHub Pages). `backend/` is excluded by `.gitignore`.

## Google Sheet Schema (`Works-<year>`)
- All `Works-<year>` backend access is **by header name** (case-insensitive, trimmed), NOT column position. (Only `Users` uses fixed column indices `0..4`.)
- `ensureHeaders(sheet)` in `backend/Code.js` appends missing required headers without modifying or deleting existing columns.
- Columns added for **Verification V2** (stored in `Works-<year>`, read via `getWorkEntry`, saved via `updateUnifiedRecord`):
  - `Position A/A` (existing) — `Accorded` / `Not Accorded`
  - `A/A No. & Date` — e.g. `54-DDCG of 2026 dated: 09-05-2026`
  - `Mode of Tendering` — e.g. `E-Tender` / `GeM` / `Others`
  - `Position of Technical Sanction` — `Accorded` / `Not Accorded`
  - `Technical Sanction No. & Date` — e.g. `32/TS/GBL of 2026-27 dated: 23-07-2026`
  - `Components` (**Plain text `@` format**, JSON array):
    ```json
    [{"component":"R-Wall","target":"1","unit":"No","achieved":""}]
    ```
  - `Assisting Officer` — optional (Name & Designation of Executing Agency officer assisting in verification)
  - Optional: `Scheme` (defaults to `CDF, Ganderbal` if omitted)
- `updateUnifiedRecord` only writes `components` and `assistingOfficer` when `!== undefined` in `payload`, so legacy pages never overwrite them.

## Codebase Conventions & Gotchas
- **Global JS scope:** All `js/*.js` scripts load globally in `index.html`. Always use unique function names across files (e.g., `verificationV2.js` uses `V2` / `vf2` prefixes to avoid colliding with `verification.js`).
- **API caching:** `js/api.js` caches `CACHEABLE_ACTIONS` (`getMasterData`, `getWorksData`). Always call `window.clearApiCache()` after mutations.
- **Role visibility (`js/auth.js`):**
  - Roles: `Admin`, `Data Administrator`, `Data Entry`, `Verifier`, `Viewer`.
  - `Admin`: sees User Management + all pages.
  - `Verifier`: sees Dashboard, Verification, Verification (New), Utilities; hidden: Work Entry, Works List, PV Reports.
  - `Viewer`: read-only (Dashboard, Works List, PV Reports); hidden: Work Entry, Verification, Verification (New), Utilities.
- **Sidebar menu wiring:** Adding a new page requires edits in `index.html` (menu item + `<script>`), `js/ui.js` (`showPage` active-menu check), and `js/auth.js` (`applyRoleRestrictions`).
- **Verification vs. VerificationV2 (both currently live):**
  - `pages/Verification.html` + `js/verification.js`: Original verification page (kept untouched for fallback).
  - `pages/VerificationV2.html` + `js/verificationV2.js`: New format with split A/A & TS fields, Mode of Tendering, Scheme, read-only Component targets (HTML S.No. `1, 2, 3...`, PDF `4.1.1, 4.1.2...`) with editable `Achieved`, optional `Assisting Officer`.
  - **PDF preferences in VerificationV2:**
    - 4-column A4 table (`8% | 42% | 25% | 25%`) generated via `html2pdf.js`.
    - Photos stretched/cropped to 4:3 (`processV2To43`, `1920x1440`, `width: 100%; height: 220px; object-fit: cover;`) matching original `Verification.html`.
    - Left-out items show `Nil` when empty/Completed.
    - **No horizontal underline** under Assisting Officer in the PDF footer.
    - Treat 1×1 transparent placeholder GIF (`data:image/gif;base64,R0lGODlhAQAB...`) as empty when submitting/generating PDFs.
- **Syntax check:** Validate JS edits with `node --check <file>` before committing.

## Known Backlog / Existing Bugs
- **Planned upgrades:**
  - Upgrade `pages/WorkEntry.html` / `js/workEntry.js` to capture `Mode of Tendering`, split `A/A` & `TS` fields, and `Components` targets (currently entered directly in Google Sheets).
  - Display/edit `Components` in Work Details (`#wdModal`) and Unified Edit (`#ueModal`).
  - Retire original `Verification` page once `VerificationV2` is fully adopted.
- **Pre-existing bugs noted (not yet fixed):**
  - `backend/Code.js` `allowedActions` lists `getAllUsers`, `addUser`, `updateUser`, `deleteUser`, `updateProfile`, whereas `Admin.js`/`Auth.js` define `adminGetUsers`, `adminCreateUser`, `adminUpdateUser`, `adminDeleteUser`, `updateMyProfile`.
  - `js/workEntry.js` `submitWeEntry()` calls `updateWorkEntry(...)` when `currentEditWorkcode` is set, which does not exist in `backend/Code.js` (editing goes through `openUnifiedEdit` → `updateUnifiedRecord`).
  - `js/workEntry.js` `_doOpenUnifiedEdit()` reads short keys (`'completion status'`, `'left out items'`, `'signboard installed'`, `'verifying officer remarks'`, `'general remarks'`) without fallbacks for the longer header names written by `ensureHeaders()`.
  - `submitWeEntry`, `submitUnifiedEdit`, `submitVerification`, and `deleteWork` do not call `window.clearApiCache()` before refreshing.
