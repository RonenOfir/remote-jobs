# Remote Job Hunter (Next.js + Google Sheets)

A professional job search tool that:
- Queries Remotive, Greenhouse, and Lever public APIs
- Normalizes & saves results into a Google Sheet
- Provides a clean UI with keyword filters, time-zone preferences, and email notifications

## Features

- 🔍 Search across multiple job boards with a single click
- 📊 Store and track all job listings in Google Sheets 
- 🌎 Filter by time zone to find jobs that match your working hours
- 📧 Save searches and get email notifications for new matches
- 🔄 Sync jobs with a single click and see immediate results
- 💼 Focus on remote-friendly positions

## Setup Instructions

### 1. Google Sheets Setup

1. Create a new Google Sheet with two tabs:
   - **jobs** - This will store all job listings
   - **saved_searches** - This will store user search preferences

2. Create a Google Cloud Service Account:
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Create a new project (or use an existing one)
   - Enable the **Google Sheets API**
   - Go to "APIs & Services" > "Credentials"
   - Click "Create Credentials" > "Service Account"
   - Fill in the details and grant it the "Editor" role
   - Create a new JSON key and download it

3. Share your Google Sheet:
   - Open your Google Sheet and click the "Share" button
   - Add the service account email address with "Editor" access

### 2. Environment Setup

1. Copy the `.env.local.example` file to `.env.local`:
   ```bash
   cp .env.local.example .env.local
   ```

2. Fill in the environment variables:
   - `SHEETS_SPREADSHEET_ID` - The ID from your Google Sheet URL
   - `GOOGLE_CLIENT_EMAIL` - From your service account JSON
   - `GOOGLE_PRIVATE_KEY` - From your service account JSON (with newlines as `
`)
   - Optional: Add Resend API key for email notifications

### 3. Installation & Running

```bash
# Install dependencies
npm install

# Run the development server
npm run dev

# Or build for production
npm run build
npm start
```

Visit http://localhost:3000 to access the application.

## Usage Guide

1. **Search for Jobs**:
   - Enter keywords in the search box (e.g., "typescript react")
   - Select your preferred time zone bucket
   - Click "Sync now & save to Sheet" to fetch matching jobs

2. **View Results**:
   - All matching jobs will be displayed in the table
   - Jobs are filtered based on your keywords and time zone preferences
   - Click "Refresh" to reload jobs from the Google Sheet

3. **Save Searches**:
   - Enter your email address
   - Click "Save search" to store your search preferences
   - If email is configured, you'll receive a confirmation

## Troubleshooting

If you're getting 0 results when clicking "Sync now":

1. Check your browser console for error messages
2. Verify your Google Sheets API credentials are correct
3. Ensure your spreadsheet has the correct structure and permissions
4. Try using more general keywords to start with
5. Check if the API endpoints are accessible from your network

## Extending the Application

- Add more job sources by implementing new API clients in `lib/sources.ts`
- Customize the filtering logic in `app/page.tsx`
- Add additional fields to track in your Google Sheet
- Set up a cron job to periodically sync jobs and send notifications

## Notes
- We only use public APIs here. Always respect site TOS and required attributions (e.g., Remotive).
- `remote_policy` is inferred heuristically from text (remote/hybrid/onsite/unspecified).

## License

MIT
