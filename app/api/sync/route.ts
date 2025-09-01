import { NextRequest, NextResponse } from 'next/server';
import { fetchAllJobs } from '@/lib/sources';
import { appendJobs } from '@/lib/sheets';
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
    const jobs = await fetchAllJobs(kw, {
      greenhouseBoards: body.greenhouseBoards,
      leverSites: body.leverSites,
    });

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

    if (rows.length) await appendJobs(rows);

    return NextResponse.json({ inserted: rows.length }, { status: 200 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Unknown error' }, { status: 400 });
  }
}
