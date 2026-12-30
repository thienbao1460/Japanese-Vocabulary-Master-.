// Supabase Edge Function: username-login
// Secure server-side username -> Supabase Auth sign-in with brute-force rate limiting.
// NEVER returns internal email addresses or distinguishes "user not found" vs "wrong password".
//
// Deploy: supabase functions deploy username-login --no-verify-jwt
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const DEFAULT_ALLOWED_ORIGINS = [
  'https://thienbaodepzai.github.io',
  'https://ais-dev-a3buq6wgb2lhztaazmlvyl-747719439871.asia-east1.run.app',
  'https://ais-pre-a3buq6wgb2lhztaazmlvyl-747719439871.asia-east1.run.app',
  'http://localhost:3000',
  'http://localhost:5173',
];

function getAllowedOrigins(): string[] {
  const extra = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_ALLOWED_ORIGINS, ...extra]));
}

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '';
  const allowed = getAllowedOrigins();
  const allowOrigin = allowed.includes(origin) ? origin : DEFAULT_ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

const MAX_ATTEMPTS_PER_IP = 7;
const MAX_ATTEMPTS_PER_USER = 15;
const WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;
const GENERIC_ERROR = 'Tên tài khoản hoặc mật khẩu không đúng.';

Deno.serve(async (req) => {
  const cors = getCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: cors });
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

  if (!supabaseUrl || !serviceRoleKey || !anonKey) {
    return new Response(
      JSON.stringify({ error: 'Máy chủ xác thực chưa được cấu hình đầy đủ biến môi trường.' }),
      { status: 503, headers: { ...cors, 'Content-Type': 'application/json' } }
    );
  }

  try {
    const body = await req.json().catch(() => null);
    const rawUsername = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!rawUsername || !password || rawUsername.length > 60 || password.length > 200) {
      return new Response(JSON.stringify({ error: GENERIC_ERROR }), {
        status: 400,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    if (!/^[a-z0-9._-]{3,30}$/.test(rawUsername)) {
      return new Response(JSON.stringify({ error: GENERIC_ERROR }), {
        status: 401,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const ip =
      req.headers.get('cf-connecting-ip') ||
      (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() ||
      'unknown';
    const ipRateKey = `login:${ip}:${rawUsername}`;
    const userRateKey = `login_user:${rawUsername}`;
    const now = Date.now();

    // Check both IP+username and account-level rate limits (prevents spoofed X-Forwarded-For bypass)
    const [{ data: ipRow }, { data: userRow }] = await Promise.all([
      adminClient
        .from('auth_rate_limits')
        .select('attempts, first_attempt_at, locked_until')
        .eq('key', ipRateKey)
        .maybeSingle(),
      adminClient
        .from('auth_rate_limits')
        .select('attempts, first_attempt_at, locked_until')
        .eq('key', userRateKey)
        .maybeSingle(),
    ]);

    const activeLockMs = Math.max(
      ipRow?.locked_until ? new Date(ipRow.locked_until).getTime() : 0,
      userRow?.locked_until ? new Date(userRow.locked_until).getTime() : 0
    );
    if (activeLockMs > now) {
      const waitMin = Math.max(1, Math.ceil((activeLockMs - now) / 60000));
      return new Response(
        JSON.stringify({
          error: `Bạn đã thử đăng nhập sai quá nhiều lần. Vui lòng thử lại sau ${waitMin} phút.`,
        }),
        { status: 429, headers: { ...cors, 'Content-Type': 'application/json' } }
      );
    }

    const bumpRateLimit = async (
      key: string,
      row: { attempts?: number; first_attempt_at?: string } | null,
      maxAttempts: number
    ) => {
      const prevFirst = row?.first_attempt_at ? new Date(row.first_attempt_at).getTime() : 0;
      const withinWindow = prevFirst > 0 && now - prevFirst < WINDOW_MS;
      const nextAttempts = withinWindow ? (row?.attempts ?? 0) + 1 : 1;
      const lockedUntil = nextAttempts >= maxAttempts ? new Date(now + LOCK_MS).toISOString() : null;
      await adminClient.from('auth_rate_limits').upsert({
        key,
        attempts: nextAttempts,
        first_attempt_at: withinWindow ? row!.first_attempt_at : new Date(now).toISOString(),
        locked_until: lockedUntil,
      });
    };

    const recordFailure = async () => {
      await Promise.all([
        bumpRateLimit(ipRateKey, ipRow, MAX_ATTEMPTS_PER_IP),
        bumpRateLimit(userRateKey, userRow, MAX_ATTEMPTS_PER_USER),
      ]);
    };

    // Look up internal auth user email via profiles table (server-side only, NEVER returned on error)
    const { data: profile } = await adminClient
      .from('profiles')
      .select('id, email')
      .ilike('username', rawUsername)
      .maybeSingle();

    if (!profile?.id || !profile?.email) {
      await recordFailure();
      return new Response(JSON.stringify({ error: GENERIC_ERROR }), {
        status: 401,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    // Authenticate against real Supabase Auth password verification
    const authClient = createClient(supabaseUrl, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: signInData, error: signInErr } = await authClient.auth.signInWithPassword({
      email: profile.email,
      password,
    });

    if (signInErr || !signInData.session) {
      await recordFailure();
      if (signInErr?.message?.toLowerCase().includes('email not confirmed')) {
        return new Response(
          JSON.stringify({
            error: 'Tài khoản chưa xác nhận email. Vui lòng mở hộp thư để xác nhận trước khi đăng nhập.',
          }),
          { status: 403, headers: { ...cors, 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({ error: GENERIC_ERROR }), {
        status: 401,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    // Success: clear rate limit counters & return session tokens ONLY (no raw email field leaked)
    await adminClient.from('auth_rate_limits').delete().in('key', [ipRateKey, userRateKey]);

    return new Response(
      JSON.stringify({
        session: {
          access_token: signInData.session.access_token,
          refresh_token: signInData.session.refresh_token,
        },
      }),
      { status: 200, headers: { ...cors, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('username-login error:', err);
    return new Response(
      JSON.stringify({ error: 'Không thể xử lý đăng nhập lúc này. Vui lòng thử lại.' }),
      { status: 500, headers: { ...cors, 'Content-Type': 'application/json' } }
    );
  }
});
