import { prisma } from '@/lib/prisma';
import { generateAndSendAdminOtp, verifyAdminOtp } from '@/lib/admin-2fa';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const code = body.code ? String(body.code).trim() : '';

    if (!email) {
      return Response.json({ error: 'Admin email is required.' }, { status: 400 });
    }

    const profile = await prisma.profile.findFirst({
      where: {
        email: { equals: email, mode: 'insensitive' },
        role: 'admin',
      },
      select: { userId: true, email: true, role: true },
    });

    if (!profile) {
      return Response.json(
        { error: 'This email is not registered as an administrator.' },
        { status: 403 }
      );
    }

    // Step 1: Dispatch 6-digit OTP directly to admin email
    if (!code) {
      const otpRes = await generateAndSendAdminOtp({
        id: profile.userId,
        email: profile.email,
      });
      return Response.json({
        requiresOtp: true,
        email: profile.email,
        rateLimited: Boolean(otpRes?.rateLimited),
        message: otpRes?.message || 'A 6-digit verification code has been sent to your admin email.',
      });
    }

    // Step 2: Verify 6-digit OTP and set independent dwb_admin_2fa cookie
    const verifyRes = await verifyAdminOtp(profile.userId, code);
    if (!verifyRes.success) {
      return Response.json({ error: verifyRes.error || 'Invalid verification code.' }, { status: 400 });
    }

    return Response.json({ success: true });
  } catch (err) {
    console.error('Admin OTP login error:', err);
    return Response.json({ error: 'Unable to process admin OTP.' }, { status: 500 });
  }
}
