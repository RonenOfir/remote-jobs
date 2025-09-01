import { google } from 'googleapis';
import 'server-only';

const {
  SHEETS_JOBS_RANGE = 'jobs!A:I',
  SHEETS_SAVED_SEARCHES_RANGE = 'saved_searches!A:C',
} = process.env;

function getSheetsClient() {
  const {
    SHEETS_SPREADSHEET_ID,
    GOOGLE_CLIENT_EMAIL,
    GOOGLE_PRIVATE_KEY,
  } = process.env;

  if (!SHEETS_SPREADSHEET_ID || !GOOGLE_CLIENT_EMAIL || !GOOGLE_PRIVATE_KEY) {
    // Not configured — return null so callers can fallback gracefully in dev
    return null;
  }

  const auth = new google.auth.JWT({
    email: GOOGLE_CLIENT_EMAIL,
    key: (GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });

  const sheets = google.sheets({ version: 'v4', auth });
  return { sheets, spreadsheetId: SHEETS_SPREADSHEET_ID };
}

export async function appendJobs(rows: (string | null)[][]) {
  const client = getSheetsClient();
  if (!client) {
    console.warn('appendJobs skipped: Sheets client not configured');
    return;
  }
  const { sheets, spreadsheetId } = client;
  try {
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: SHEETS_JOBS_RANGE,
      valueInputOption: 'RAW',
      requestBody: { values: rows },
    });
  } catch (e: any) {
    console.error('appendJobs error:', e?.message || e);
    throw e;
  }
}

export async function readJobs() {
  const client = getSheetsClient();
  if (!client) {
    // If not configured, return an empty list so the app can function in dev
    return [];
  }
  const { sheets, spreadsheetId } = client;
  try {
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: SHEETS_JOBS_RANGE,
    });
    const values = res.data.values || [];
    const [header, ...rows] = values;
    const col = (name: string) => (header || []).indexOf(name);
    const c = {
      title: col('title'),
      company: col('company'),
      location: col('location'),
      remote_policy: col('remote_policy'),
      salary: col('salary'),
      tags: col('tags'),
      url: col('url'),
      posted_at: col('posted_at'),
      source: col('source'),
    };
    const jobs = rows.map((r) => ({
      title: r[c.title] || '',
      company: r[c.company] || '',
      location: r[c.location] || '',
      remote_policy: (r[c.remote_policy] || 'unspecified') as any,
      salary: r[c.salary] || null,
      tags: (r[c.tags] ? String(r[c.tags]).split(',').map(s => s.trim()).filter(Boolean) : []),
      url: r[c.url] || '',
      posted_at: r[c.posted_at] || null,
      source: r[c.source] || '',
    }));
    return jobs;
  } catch (e: any) {
    console.error('readJobs error:', e?.message || e);
    return [];
  }
}

export async function appendSavedSearch(email: string, keywords: string, tzBucket: string) {
  const client = getSheetsClient();
  if (!client) {
    console.warn('appendSavedSearch skipped: Sheets client not configured');
    return;
  }
  const { sheets, spreadsheetId } = client;
  try {
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: SHEETS_SAVED_SEARCHES_RANGE,
      valueInputOption: 'RAW',
      requestBody: { values: [[email, keywords, tzBucket, new Date().toISOString()]] },
    });
  } catch (e: any) {
    console.error('appendSavedSearch error:', e?.message || e);
    throw e;
  }
}
