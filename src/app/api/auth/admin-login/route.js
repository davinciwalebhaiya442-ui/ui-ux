import { createClient } from '@supabase/supabase-js';
import { prisma } from '@/lib/prisma';
import { generateAndSendAdminOtp, verifyAdminOtp } from '@/lib/admin-2fa';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const code = body.code ? String(body.code).trim() : '';

    if (!email || !password) {
      return Response.json({ error: 'Email and password are required.' }, { status: 400 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseAnonKey) {
      return Response.json({ error: 'Auth configuration missing.' }, { status: 500 });
    }

    // Stateless verification: does NOT overwrite frontend customer cookies
    const supabaseStateless = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data, error } = await supabaseStateless.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data?.user) {
      return Response.json({ error: error?.message || 'Invalid admin credentials.' }, { status: 401 });
    }

    const profile = await prisma.profile.findUnique({
      where: { userId: data.user.id },
      select: { role: true, email: true },
    });

    if (profile?.role !== 'admin') {
      return Response.json(
        { error: 'This account does not have administrator privileges.' },
        { status: 403 }
      );
    }

    // Step 1: Send 2FA OTP
    if (!code) {
      await generateAndSendAdminOtp(data.user);
      return Response.json({
        requiresOtp: true,
        email: data.user.email,
      });
    }

    // Step 2: Verify 2FA OTP and set independent dwb_admin_2fa cookie
    const verifyRes = await verifyAdminOtp(data.user.id, code);
    if (!verifyRes.success) {
      return Response.json({ error: verifyRes.error || 'Invalid verification code.' }, { status: 400 });
    }

    return Response.json({ success: true });
  } catch (err) {
    console.error('Admin login error:', err);
    return Response.json({ error: 'Unable to sign in to admin.' }, { status: 500 });
  }
}
