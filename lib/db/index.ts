import { createClient, SupabaseClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';

// Load .env variables once for standalone CLI scripts (Next.js loads .env automatically).
function loadEnvIfNeeded(): void {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return;
  }
  try {
    const envPath = path.resolve(process.cwd(), '.env');
    if (!fs.existsSync(envPath)) return;
    const lines = fs.readFileSync(envPath, 'utf8').split('\n');
    for (const line of lines) {
      const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
      if (!match) continue;
      const key = match[1];
      let val = (match[2] || '').trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  } catch {
    // Ignore .env read errors in restricted runtimes
  }
}

let supabaseAdminInstance: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  loadEnvIfNeeded();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return Boolean(url && key && url.startsWith('http'));
}

/**
 * Returns the authoritative server-side Supabase client using the service role key.
 * Must only be invoked on the server (API routes, Server Components, CLI scripts).
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (supabaseAdminInstance) {
    return supabaseAdminInstance;
  }

  loadEnvIfNeeded();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      '[Supabase Configuration Error]: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.'
    );
  }

  supabaseAdminInstance = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return supabaseAdminInstance;
}

/**
 * Throws a clean error when a Supabase PostgREST or RPC call fails.
 */
export function assertNoSupabaseError(
  error: { message: string; code?: string } | null,
  context: string
): void {
  if (error) {
    console.error(`[Supabase ${context} Error]:`, error);
    const failure = new Error(error.message || `Supabase ${context} failed`);
    // P0001 is our own RAISE EXCEPTION, worded for the user; any other code marks a real database fault (see errorStatus).
    throw error.code && error.code !== 'P0001' ? Object.assign(failure, { code: error.code }) : failure;
  }
}

/**
 * Reads every row. Supabase silently stops at 1,000 rows per request, which would make totals wrong.
 * shortcut: assumes the project's "Max rows" API setting is 1,000 or more (the default).
 */
export async function fetchAll(
  page: (from: number, to: number) => PromiseLike<{ data: any[] | null; error: { message: string; code?: string } | null }>,
  context: string
): Promise<any[]> {
  const size = 1000;
  const rows: any[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + size - 1);
    assertNoSupabaseError(error, context);
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < size) return rows;
  }
}
