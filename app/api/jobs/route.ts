import { NextResponse } from 'next/server';
import { readJobs } from '@/lib/sheets';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const jobs = await readJobs();
  return NextResponse.json({ jobs });
}
