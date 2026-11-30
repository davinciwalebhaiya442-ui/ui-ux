import { prisma } from '@/lib/prisma';
import { generateAndSendAdminOtp, verifyAdminOtp } from '@/lib/admin-2fa';

export const dynamic = 'force-dynamic';

function maskEmail(email) {
  if (!email || !email.includes('@')) return 'admin email';
  const [local, domain] = email.split('@');
  const visible = local.slice(0, 2);
  return `${visible}${'*'.repeat(Math.max(3, local.length - 2))}@${domain}`;
}

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const code = body.code ? String(body.code).trim() : '';

    // Always resolve the current active admin profile automatically
    const profile = await prisma.profile.findFirst({
      where: { role: 'admin' },
      orderBy: { createdAt: 'asc' },
      select: { userId: true, email: true },
    });

    if (!profile || !profile.email) {
      return Response.json(
        { error: 'No administrator account configured.' },
        { status: 404 }
      );
    }

    // Step 1: Dispatch 6-digit OTP directly to the current admin email
    if (!code) {
      const otpRes = await generateAndSendAdminOtp({
        id: profile.userId,
        email: profile.email,
      });
      return Response.json({
        requiresOtp: true,
        maskedEmail: maskEmail(profile.email),
        rateLimited: Boolean(otpRes?.rateLimited),
        message:
          otpRes?.message ||
          `A 6-digit verification code has been sent to ${maskEmail(profile.email)}.`,
      });
    }

    // Step 2: Verify 6-digit OTP and set independent dwb_admin_2fa cookie
    const verifyRes = await verifyAdminOtp(profile.userId, code);
    if (!verifyRes.success) {
      return Response.json(
        { error: verifyRes.error || 'Invalid verification code.' },
        { status: 400 }
      );
    }

    return Response.json({ success: true });
  } catch (err) {
    console.error('Admin OTP login error:', err);
    return Response.json({ error: 'Unable to process admin OTP.' }, { status: 500 });
  }
}
