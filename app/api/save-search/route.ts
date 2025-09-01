import { NextRequest, NextResponse } from 'next/server';
import { appendSavedSearch, setupSheetIfNeeded } from '@/lib/sheets';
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
    console.log(`Saving search for ${email}: "${keywords}" (TZ: ${tzBucket})`);

    // Setup the sheet if needed
    if (process.env.NODE_ENV === 'production') {
      await setupSheetIfNeeded();
    }

    // Save the search
    const result = await appendSavedSearch(email, keywords, tzBucket);
    
    if (!result.success) {
      console.error('Failed to save search:', result.error);
      return NextResponse.json({ 
        ok: false, 
        error: result.error || 'Failed to save search' 
      }, { status: 500 });
    }

    // Send confirmation email if configured
    const key = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM || 'jobs@example.com';
    
    if (key) {
      try {
        console.log(`Sending confirmation email to ${email}`);
        const resend = new Resend(key);
        await resend.emails.send({
          from,
          to: email,
          subject: 'Remote Job Hunter - Search Saved',
          text: `Hello,\n\nYou have successfully saved a job search for: "${keywords}" (Time Zone: ${tzBucket}).\n\nWe'll notify you when new matching jobs are found.\n\nRegards,\nRemote Job Hunter Team`,
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
              <h2>Search Saved Successfully</h2>
              <p>You have saved a job search with the following criteria:</p>
              <ul>
                <li><strong>Keywords:</strong> ${keywords}</li>
                <li><strong>Time Zone:</strong> ${tzBucket}</li>
              </ul>
              <p>We'll notify you when new matching jobs are found.</p>
              <p>Regards,<br>Remote Job Hunter Team</p>
            </div>
          `,
        });
        console.log('Confirmation email sent successfully');
      } catch (emailError: any) {
        console.error('Failed to send confirmation email:', emailError);
        // Don't fail the whole request if email fails
      }
    } else {
      console.log('Email sending skipped - RESEND_API_KEY not configured');
    }

    return NextResponse.json({ 
      ok: true,
      message: 'Search saved successfully' 
    });
  } catch (e: any) {
    console.error('Save search error:', e);
    return NextResponse.json({ 
      ok: false,
      error: e.message || 'Unknown error' 
    }, { status: 400 });
  }
}
