import { createClient } from '@supabase/supabase-js';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedUser, getSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) return Response.json({ user: null });
  const profile = await prisma.profile.upsert({
    where: { userId: user.id },
    update: { email: user.email },
    create: {
      userId: user.id,
      email: user.email,
      name: user.user_metadata?.name || null,
      role: 'customer',
    },
  });
  return Response.json({
    user: {
      id: user.id,
      email: user.email,
      name: profile?.name || user.user_metadata?.name || null,
      role: profile?.role || 'customer',
    },
  });
}

export async function POST(request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const name = String(body.name || '').trim();

    if (!email || !password || password.length < 8) {
      return Response.json({ error: 'Valid email and password (min 8 chars) required.' }, { status: 400 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    // Use Admin API when service role key is configured to bypass Supabase's 2/hr built-in email rate limit
    if (supabaseUrl && serviceRoleKey) {
      const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { name },
      });

      if (createError) {
        const msg = createError.message || 'Unable to create account';
        if (/already.*registered|already exists/i.test(msg)) {
          return Response.json(
            { error: 'An account with this email already exists. Please login instead.' },
            { status: 400 }
          );
        }
        return Response.json({ error: msg }, { status: 400 });
      }

      if (created?.user) {
        await prisma.profile.upsert({
          where: { userId: created.user.id },
          update: { name, email: created.user.email },
          create: {
            userId: created.user.id,
            name,
            email: created.user.email,
            role: 'customer',
          },
        });
      }

      // Immediately establish browser session cookies so user enters the site seamlessly
      const supabase = getSupabaseServerClient();
      const { data: signInData } = await supabase.auth.signInWithPassword({ email, password });

      return Response.json(
        {
          user: signInData?.user || created.user,
          needsEmailConfirmation: !signInData?.session,
        },
        { status: 201 }
      );
    }

    // Fallback standard signUp
    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name } },
    });
    if (error) return Response.json({ error: error.message }, { status: 400 });
    if (data.user) {
      await prisma.profile.upsert({
        where: { userId: data.user.id },
        update: { name, email: data.user.email },
        create: { userId: data.user.id, name, email: data.user.email, role: 'customer' },
      });
    }
    return Response.json({ user: data.user, needsEmailConfirmation: !data.session }, { status: 201 });
  } catch (error) {
    console.error('Signup error:', error);
    return Response.json({ error: 'Unable to create account' }, { status: 400 });
  }
}
