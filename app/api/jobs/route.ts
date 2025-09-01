import { NextResponse } from 'next/server';
import { readJobs, setupSheetIfNeeded } from '@/lib/sheets';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 60; // Revalidate every minute to allow for caching

export async function GET() {
  try {
    console.log('Fetching jobs for API endpoint');
    
    // Attempt to set up the sheet if needed (only in production)
    if (process.env.NODE_ENV === 'production') {
      await setupSheetIfNeeded();
    }
    
    // Get jobs from sheet or fall back to mock data in development
    const jobs = await readJobs();
    
    console.log(`Returning ${jobs.length} jobs from API`);
    
    // Set cache-control headers
    return NextResponse.json(
      { jobs, timestamp: new Date().toISOString() },
      { 
        status: 200,
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300'
        }
      }
    );
  } catch (error: any) {
    console.error('Error fetching jobs:', error);
    return NextResponse.json(
      { 
        error: 'Failed to fetch jobs', 
        message: error?.message || 'Unknown error',
        jobs: [] 
      },
      { status: 500 }
    );
  }
}
