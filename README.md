# dseo-fieldlens

**CDF Physical Verification Monitoring System — DSEO Ganderbal**

A web application for tracking Constituency Development Fund (CDF) works, field physical verifications, verification photographs, PDF reports, and signed PV report submissions.

## Tech Stack
- **Frontend:** Vanilla HTML, CSS, JavaScript (Chart.js, SheetJS, html2pdf.js, PDF.js, jsPDF) hosted via GitHub Pages.
- **Backend:** Google Apps Script web app (`backend/`, gitignored) managed with `clasp`.
- **Storage:** Google Sheets (`Works-<year>`, `Master`, `Users`) and Google Drive (documents, photos, signed PV reports).

## Project Structure
- `index.html` — App shell, sidebar navigation, shared modals (Work Details, Unified Edit, alerts, theme picker).
- `pages/` — Dynamically loaded page partials (`Dashboard`, `WorkEntry`, `WorksList`, `Verification`, `VerificationV2`, `PVReports`, `UserManagement`, `Profile`, `Login`, `ImageCompressor`, `PdfCompressor`).
- `js/` — Global page modules (`api.js`, `auth.js`, `core.js`, `ui.js`, `dashboard.js`, `workEntry.js`, `worksList.js`, `verification.js`, `verificationV2.js`, `pvReports.js`, `users.js`, `compressors.js`).
- `css/style.css` — Theme-aware styles (Light, Dark, Greenish, Bluish, Purplish).
- `backend/` *(gitignored)* — Apps Script source (`Code.js`, `Auth.js`, `Admin.js`, `appsscript.json`, `.clasp.json`).

## Deployment

### Backend (Google Apps Script)
From inside `backend/`:
```powershell
clasp push
clasp deployments
clasp deploy -i <deploymentId> -d "Description"
```
> Always update the existing deployment ID configured in `js/api.js` (`GAS_WEB_APP_URL`) so the live endpoint URL does not change. `clasp push` alone only updates `@HEAD`.

### Frontend (GitHub Pages)
```powershell
git add .
git commit -m "Describe change"
git push origin main
```

## Notes
See [AGENTS.md](AGENTS.md) for Google Sheet schema details, role rules, conventions, and pending upgrades.
