import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function respond(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  if (request.method !== 'POST') {
    return respond({ error: 'Metode tidak diizinkan.' }, 405)
  }

  const { username, password } = await request.json()
  if (
    typeof username !== 'string' ||
    username.trim().length < 3 ||
    typeof password !== 'string' ||
    password.length === 0
  ) {
    return respond({ error: 'Username atau kata sandi tidak sesuai.' })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  if (!supabaseUrl || !serviceRoleKey || !anonKey) {
    console.error('Username login is missing required Supabase environment variables.')
    return respond({ error: 'Layanan login tidak tersedia.' }, 500)
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: profile, error: profileError } = await adminClient
    .from('profiles')
    .select('id')
    .eq('username', username.trim().toLowerCase())
    .maybeSingle()

  if (profileError) {
    console.error('Username lookup failed:', profileError.message)
    return respond({ error: 'Layanan login tidak tersedia.' }, 500)
  }
  if (!profile) {
    return respond({ error: 'Username atau kata sandi tidak sesuai.' })
  }

  const { data: userResult, error: userError } = await adminClient.auth.admin.getUserById(profile.id)
  if (userError) {
    console.error('User lookup failed:', userError.message)
    return respond({ error: 'Layanan login tidak tersedia.' }, 500)
  }
  if (!userResult.user.email) {
    return respond({ error: 'Username atau kata sandi tidak sesuai.' })
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: authResult, error: authError } = await authClient.auth.signInWithPassword({
    email: userResult.user.email,
    password,
  })

  if (authError || !authResult.session) {
    return respond({ error: 'Username atau kata sandi tidak sesuai.' })
  }

  return respond({
    access_token: authResult.session.access_token,
    refresh_token: authResult.session.refresh_token,
  })
})
