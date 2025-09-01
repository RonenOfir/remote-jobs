import { NextRequest, NextResponse } from 'next/server';
import { fetchAllJobs } from '@/lib/sources';
import { appendJobs, setupSheetIfNeeded } from '@/lib/sheets';
import { getConfig } from '@/lib/config';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const Body = z.object({
  keywords: z.string().min(1),
  greenhouseBoards: z.array(z.string()).optional(),
  leverSites: z.array(z.string()).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = Body.parse(await req.json());
    const kw = body.keywords.split(/\s+/).filter(Boolean);
    
    if (kw.length === 0) {
      return NextResponse.json({ error: 'At least one keyword is required' }, { status: 400 });
    }

    // Load config with defaults
    const config = getConfig();
    
    // Use provided boards/sites or fall back to defaults from config
    const greenhouseBoards = body.greenhouseBoards && body.greenhouseBoards.length > 0 
      ? body.greenhouseBoards 
      : config.greenhouseBoards;
      
    const leverSites = body.leverSites && body.leverSites.length > 0 
      ? body.leverSites 
      : config.leverSites;
    
    console.log(`Syncing jobs with keywords: ${kw.join(', ')}`);
    console.log(`Using Greenhouse boards: ${greenhouseBoards.join(', ')}`);
    console.log(`Using Lever sites: ${leverSites.join(', ')}`);
    
    // Setup sheet if needed (production only)
    if (process.env.NODE_ENV === 'production') {
      await setupSheetIfNeeded();
    }
    
    const jobs = await fetchAllJobs(kw, {
      greenhouseBoards: greenhouseBoards,
      leverSites: leverSites,
    });

    console.log(`Found ${jobs.length} jobs matching keywords`);
    
    if (jobs.length === 0) {
      return NextResponse.json({ 
        inserted: 0, 
        message: 'No jobs found matching the provided keywords' 
      }, { status: 200 });
    }

    const rows = jobs.map(j => [
      j.title,
      j.company,
      j.location,
      j.remote_policy,
      j.salary ?? '',
      (j.tags || []).join(','),
      j.url,
      j.posted_at ?? '',
      j.source,
    ]);

    let inserted = 0;
    if (rows.length) {
      const result = await appendJobs(rows);
      inserted = result.inserted;
      console.log(`Successfully appended ${inserted} jobs to spreadsheet`);
    }

    return NextResponse.json({ 
      inserted, 
      message: inserted > 0 ? `Successfully synced ${inserted} jobs` : 'No new jobs found'
    }, { status: 200 });
  } catch (e: any) {
    console.error('Sync error:', e);
    return NextResponse.json({ 
      error: e.message || 'Unknown error',
      stack: process.env.NODE_ENV === 'development' ? e.stack : undefined
    }, { status: 400 });
  }
}
