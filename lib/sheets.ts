import { google } from 'googleapis';
import 'server-only';

const {
  SHEETS_JOBS_RANGE = 'jobs!A:I',
  SHEETS_SAVED_SEARCHES_RANGE = 'saved_searches!A:C',
} = process.env;

let sheetsClientCache: { 
  sheets: any; 
  spreadsheetId: string; 
  expiresAt: number;
} | null = null;

function getSheetsClient() {
  const {
    SHEETS_SPREADSHEET_ID,
    GOOGLE_CLIENT_EMAIL,
    GOOGLE_PRIVATE_KEY,
  } = process.env;

  // Check for cached client that's still valid (cache for 55 minutes)
  if (sheetsClientCache && Date.now() < sheetsClientCache.expiresAt) {
    return sheetsClientCache;
  }

  // Check if we have the required env vars
  if (!SHEETS_SPREADSHEET_ID) {
    console.error('Missing SHEETS_SPREADSHEET_ID environment variable');
    return null;
  }

  if (!GOOGLE_CLIENT_EMAIL || !GOOGLE_PRIVATE_KEY) {
    console.error('Missing Google API credentials (GOOGLE_CLIENT_EMAIL and/or GOOGLE_PRIVATE_KEY)');
    // Create a fallback local storage for development
    if (process.env.NODE_ENV === 'development') {
      console.warn('Using in-memory storage for development');
      return {
        sheets: {
          spreadsheets: {
            values: {
              append: async () => ({ data: { updates: { updatedRows: 0 } } }),
              get: async () => ({ data: { values: [
                ['title', 'company', 'location', 'remote_policy', 'salary', 'tags', 'url', 'posted_at', 'source'],
                // Sample data for development
                ['Frontend Developer', 'Acme Inc', 'Remote, US', 'remote', '$100k-$150k', 'react,typescript', 'https://example.com/job1', '2023-09-01', 'test'],
              ] } }),
            }
          }
        },
        spreadsheetId: 'development',
        expiresAt: Date.now() + (60 * 60 * 1000) // 1 hour
      };
    }
    return null;
  }

  try {
    // Parse the private key correctly, handling escaped newlines
    const privateKey = GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n');
    
    const auth = new google.auth.JWT({
      email: GOOGLE_CLIENT_EMAIL,
      key: privateKey,
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });

    const sheets = google.sheets({ version: 'v4', auth });
    
    // Cache the client for 55 minutes (JWT tokens typically expire after 1 hour)
    sheetsClientCache = { 
      sheets, 
      spreadsheetId: SHEETS_SPREADSHEET_ID,
      expiresAt: Date.now() + (55 * 60 * 1000)
    };
    
    return sheetsClientCache;
  } catch (error) {
    console.error('Error creating Google Sheets client:', error);
    return null;
  }
}

export async function appendJobs(rows: (string | null)[][]) {
  if (!rows || rows.length === 0) {
    console.warn('appendJobs: No rows to append');
    return { inserted: 0 };
  }

  const client = getSheetsClient();
  if (!client) {
    console.warn('appendJobs skipped: Sheets client not configured');
    if (process.env.NODE_ENV === 'development') {
      console.log('Would have appended these rows in production:', rows.length);
      return { inserted: rows.length };
    }
    return { inserted: 0 };
  }

  const { sheets, spreadsheetId } = client;
  try {
    console.log(`Appending ${rows.length} rows to Google Sheet`);
    const response = await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: SHEETS_JOBS_RANGE,
      valueInputOption: 'RAW',
      requestBody: { values: rows },
    });
    
    const inserted = response.data.updates?.updatedRows || 0;
    console.log(`Successfully appended ${inserted} rows to sheet`);
    return { inserted };
  } catch (e: any) {
    console.error('Google Sheets API error:', e?.message || e);
    if (e?.response?.data?.error) {
      console.error('Google API error details:', e.response.data.error);
    }
    
    // In development, simulate success
    if (process.env.NODE_ENV === 'development') {
      console.log('Would have appended these rows in production:', rows.length);
      return { inserted: rows.length };
    }
    
    throw e;
  }
}

export async function readJobs() {
  const client = getSheetsClient();
  if (!client) {
    // If not configured, return an empty list so the app can function in dev
    console.warn('readJobs: Google Sheets client not configured, returning mock data');
    if (process.env.NODE_ENV === 'development') {
      // Return some mock data in development
      return [
        {
          title: 'Senior Frontend Developer',
          company: 'Example Corp',
          location: 'Remote, Worldwide',
          remote_policy: 'remote',
          salary: '$120k-$160k',
          tags: ['react', 'typescript', 'nextjs'],
          url: 'https://example.com/job1',
          posted_at: new Date().toISOString(),
          source: 'test',
        },
        {
          title: 'Backend Engineer',
          company: 'Tech Startup',
          location: 'Remote, US',
          remote_policy: 'remote',
          salary: '$130k-$170k',
          tags: ['node', 'typescript', 'aws'],
          url: 'https://example.com/job2',
          posted_at: new Date().toISOString(),
          source: 'test',
        }
      ];
    }
    return [];
  }
  
  const { sheets, spreadsheetId } = client;
  try {
    console.log('Fetching jobs from Google Sheet');
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: SHEETS_JOBS_RANGE,
    });
    
    const values = res.data.values || [];
    if (values.length <= 1) {
      console.log('No job data found in sheet (or only headers)');
      return [];
    }
    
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
    
    const jobs = rows.map((r: any[]) => ({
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
    
    console.log(`Loaded ${jobs.length} jobs from Google Sheet`);
    return jobs;
  } catch (e: any) {
    console.error('Google Sheets API error:', e?.message || e);
    if (e?.response?.data?.error) {
      console.error('Google API error details:', e.response.data.error);
    }
    
    // In development, return mock data
    if (process.env.NODE_ENV === 'development') {
      console.log('Returning mock data due to API error');
      return [
        {
          title: 'Mock Developer Job',
          company: 'Mock Company',
          location: 'Remote',
          remote_policy: 'remote',
          salary: null,
          tags: ['mock'],
          url: 'https://example.com/mock',
          posted_at: new Date().toISOString(),
          source: 'mock',
        }
      ];
    }
    
    return [];
  }
}

export async function appendSavedSearch(email: string, keywords: string, tzBucket: string) {
  if (!email || !keywords) {
    console.warn('appendSavedSearch: Missing required fields');
    return { success: false, error: 'Missing required fields' };
  }

  const client = getSheetsClient();
  if (!client) {
    console.warn('appendSavedSearch skipped: Sheets client not configured');
    // Simulate success in development
    if (process.env.NODE_ENV === 'development') {
      console.log(`Would save search in production: ${email}, ${keywords}, ${tzBucket}`);
      return { success: true };
    }
    return { success: false, error: 'Google Sheets not configured' };
  }
  const { sheets, spreadsheetId } = client;
  try {
    console.log(`Saving search for ${email}: ${keywords} (${tzBucket})`);
    const now = new Date().toISOString();
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: SHEETS_SAVED_SEARCHES_RANGE,
      valueInputOption: 'RAW',
      requestBody: { values: [[email, keywords, tzBucket, now]] },
    });
    console.log('Search saved successfully');
    return { success: true };
  } catch (e: any) {
    console.error('Google Sheets API error:', e?.message || e);
    if (e?.response?.data?.error) {
      console.error('Google API error details:', e.response.data.error);
    }
    
    // In development, simulate success
    if (process.env.NODE_ENV === 'development') {
      console.log(`Would save search in production: ${email}, ${keywords}, ${tzBucket}`);
      return { success: true };
    }
    
    return { 
      success: false, 
      error: e?.message || 'Unknown error saving search'
    };
  }
}

/**
 * Setup Google Sheet with required headers and structure if it doesn't exist
 */
export async function setupSheetIfNeeded() {
  const client = getSheetsClient();
  if (!client) {
    console.warn('setupSheetIfNeeded skipped: Sheets client not configured');
    return { success: false };
  }
  
  const { sheets, spreadsheetId } = client;
  try {
    // Check if the jobs sheet has headers
    const jobsRes = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: 'jobs!A1:I1',
    });
    
    const jobsHeaders = jobsRes.data.values?.[0] || [];
    if (jobsHeaders.length === 0) {
      // No headers, let's set them up
      console.log('Setting up jobs sheet headers');
      await sheets.spreadsheets.values.update({
        spreadsheetId,
        range: 'jobs!A1:I1',
        valueInputOption: 'RAW',
        requestBody: {
          values: [['title', 'company', 'location', 'remote_policy', 'salary', 'tags', 'url', 'posted_at', 'source']]
        }
      });
    }
    
    // Check if the saved_searches sheet has headers
    const searchesRes = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: 'saved_searches!A1:D1',
    });
    
    const searchesHeaders = searchesRes.data.values?.[0] || [];
    if (searchesHeaders.length === 0) {
      // No headers, let's set them up
      console.log('Setting up saved_searches sheet headers');
      await sheets.spreadsheets.values.update({
        spreadsheetId,
        range: 'saved_searches!A1:D1',
        valueInputOption: 'RAW',
        requestBody: {
          values: [['email', 'keywords', 'tz_bucket', 'created_at']]
        }
      });
    }
    
    return { success: true };
  } catch (e: any) {
    console.error('Error setting up sheets:', e?.message || e);
    return { success: false, error: e?.message || 'Unknown error setting up sheets' };
  }
}
