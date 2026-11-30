import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { verifyAdmin2FACookie, getVerifiedAdminUserIdFromCookie } from '@/lib/admin-2fa';

export async function getAdminUser() {
  // Strictly require the dedicated HMAC-signed Admin OTP cookie (frontend website logins never grant admin access)
  const verifiedAdminId = await getVerifiedAdminUserIdFromCookie();
  if (!verifiedAdminId) {
    return { user: null, profile: null, is2faVerified: false };
  }

  const adminProfile = await prisma.profile
    .findUnique({
      where: { userId: verifiedAdminId },
      select: { id: true, userId: true, role: true, email: true, name: true },
    })
    .catch(() => null);

  if (adminProfile?.role !== 'admin') {
    return { user: null, profile: null, is2faVerified: false };
  }

  return {
    user: { id: adminProfile.userId, email: adminProfile.email },
    profile: adminProfile,
    is2faVerified: true,
  };
}

export async function requireAdmin() {
  try {
    const { user, profile, is2faVerified } = await getAdminUser();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (profile?.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    // Verify 2FA session token
    const is2faOk = is2faVerified || (await verifyAdmin2FACookie(user.id));
    if (!is2faOk) {
      return Response.json({ error: '2FA_REQUIRED' }, { status: 403 });
    }

    return null;
  } catch {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
}

export async function requireAdminMedia(request) {
  return requireAdmin(request);
}

export async function requireAdminPage() {
  let result;
  try {
    result = await getAdminUser();
  } catch {
    redirect('/admin-login');
  }
  if (!result.user || result.profile?.role !== 'admin') {
    redirect('/admin-login');
  }

  // Verify 2FA session token
  const is2faOk = result.is2faVerified || (await verifyAdmin2FACookie(result.user.id));
  if (!is2faOk) {
    redirect('/admin-login?needs2fa=1');
  }
}
