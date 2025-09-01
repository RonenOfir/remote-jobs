import { NextRequest, NextResponse } from 'next/server';
import { appendSavedSearch } from '@/lib/sheets';
import { z } from 'zod';
import { Resend } from 'resend';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const Body = z.object({
  email: z.string().email(),
  keywords: z.string().min(1),
  tzBucket: z.string().default('Any'),
});

export async function POST(req: NextRequest) {
  try {
    const { email, keywords, tzBucket } = Body.parse(await req.json());
    await appendSavedSearch(email, keywords, tzBucket);

    const key = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM || 'jobs@example.com';
    if (key) {
      const resend = new Resend(key);
      await resend.emails.send({
        from,
        to: email,
        subject: 'Saved search confirmed',
        text: `You saved a search for: "${keywords}" (TZ: ${tzBucket}). We'll keep you posted when you run /api/sync.`,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Unknown error' }, { status: 400 });
  }
}
