# Remote Job Hunter (Next.js + Google Sheets)

A tiny job hunter that:
- Queries Remotive + (optionally) Greenhouse/Lever public APIs
- Normalizes & **saves results into a Google Sheet**
- Ships a minimal UI with keyword filters, time-zone chips, and “Save search → email me”

## 1) One-time setup
1. **Create a Service Account** in Google Cloud (enable the *Google Sheets API*).
2. In your Sheet, click **Share** and add the service account email (Editor).
3. Copy `.env.example` to `.env.local` and fill values:
   - `SHEETS_SPREADSHEET_ID` — from your Sheet URL.
   - `GOOGLE_CLIENT_EMAIL` and `GOOGLE_PRIVATE_KEY` — from your service account (escape newlines as `\n`).
   - Optional `RESEND_API_KEY` + `EMAIL_FROM` to send confirmation emails when saving a search.

4. In Google Sheets, add two tabs:
   - **jobs** (A1:I1 header row):
     `title | company | location | remote_policy | salary | tags | url | posted_at | source`
   - **saved_searches** (A1:D1 header row):
     `email | keywords | tz_bucket | created_at`

## 2) Run
```bash
npm i
npm run dev
# open http://localhost:3000
```

## 3) Use
- Type keywords → **Sync now & save to Sheet** (runs `/api/sync`, writes rows).
- **Refresh** reads from the Sheet and displays in the table.
- Pick a time-zone bucket and/or **Save search → email me** (stores in `saved_searches`; optional email via Resend).

## 4) Extend
- Add company tokens in `fetchAllJobs()` options (Greenhouse/Lever), or wire a simple UI to manage them.
- Add more sources (API-first, TOS-compliant). If you add Remote OK, remember they require attribution & link-back.
- Deploy behind PM2/NGINX on your Hetzner box; set cron/PM2 to hit `/api/sync` for saved searches.

## Notes
- We only use public APIs here. Always respect site TOS and required attributions (e.g., Remotive).
- `remote_policy` is inferred heuristically from text (remote/hybrid/onsite/unspecified).
