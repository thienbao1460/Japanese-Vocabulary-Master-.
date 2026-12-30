// Supabase Edge Function: check-username
// Rate-limited username uniqueness check for registration form (returns only { available: boolean }).
// Deploy: supabase functions deploy check-username --no-verify-jwt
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

const MAX_CHECKS = 40;
const WINDOW_MS = 10 * 60 * 1000;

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
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: 'Server not configured' }), {
      status: 503,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await req.json().catch(() => null);
    const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
      return new Response(
        JSON.stringify({
          available: false,
          reason: 'Tên tài khoản gồm 3–30 ký tự: chữ thường không dấu, số, dấu . _ -',
        }),
        { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } }
      );
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const ip =
      (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() ||
      req.headers.get('cf-connecting-ip') ||
      'unknown';
    const rateKey = `chkuser:${ip}`;
    const now = Date.now();
    const { data: rlRow } = await adminClient
      .from('auth_rate_limits')
      .select('attempts, first_attempt_at')
      .eq('key', rateKey)
      .maybeSingle();

    const prevFirst = rlRow?.first_attempt_at ? new Date(rlRow.first_attempt_at).getTime() : 0;
    const withinWindow = prevFirst > 0 && now - prevFirst < WINDOW_MS;
    const attempts = withinWindow ? (rlRow?.attempts ?? 0) + 1 : 1;

    if (attempts > MAX_CHECKS) {
      return new Response(JSON.stringify({ error: 'Quá nhiều yêu cầu. Vui lòng thử lại sau.' }), {
        status: 429,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    await adminClient.from('auth_rate_limits').upsert({
      key: rateKey,
      attempts,
      first_attempt_at: withinWindow ? rlRow!.first_attempt_at : new Date(now).toISOString(),
      locked_until: null,
    });

    const { data: existing } = await adminClient
      .from('profiles')
      .select('id')
      .ilike('username', username)
      .maybeSingle();

    return new Response(JSON.stringify({ available: !existing }), {
      status: 200,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('check-username error:', err);
    return new Response(JSON.stringify({ error: 'Internal error' }), {
      status: 500,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }
});
