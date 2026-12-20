import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_SECRET_KEY,
  SUPABASE_STORAGE_BUCKET,
  SUPABASE_URL,
} from './config.js';

export class SupabaseConfigError extends Error {
  status = 503;
  constructor(message: string) {
    super(message);
    this.name = 'SupabaseConfigError';
  }
}

let adminClient: SupabaseClient | null = null;
let bucketVerified = false;

function isValidHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getSupabaseConfigStatus() {
  const hasUrl = Boolean(SUPABASE_URL && isValidHttpUrl(SUPABASE_URL));
  const hasPublishableKey = Boolean(SUPABASE_PUBLISHABLE_KEY);
  const hasSecretKey = Boolean(SUPABASE_SECRET_KEY);
  return {
    configured: hasUrl && hasSecretKey,
    hasUrl,
    hasPublishableKey,
    hasSecretKey,
    bucket: SUPABASE_STORAGE_BUCKET,
    mode: 'supabase',
  };
}

// Server-side privileged Supabase client (NEVER import in src/ frontend!)
export function getSupabaseAdmin(): SupabaseClient | null {
  if (adminClient) return adminClient;
  const status = getSupabaseConfigStatus();
  if (!status.configured) return null;

  adminClient = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  return adminClient;
}

export function requireSupabase(): SupabaseClient {
  const status = getSupabaseConfigStatus();
  if (!status.hasUrl) {
    throw new SupabaseConfigError(
      'SUPABASE_URL is missing. Add https://<your-project-ref>.supabase.co to your environment variables.'
    );
  }
  if (!status.hasSecretKey) {
    throw new SupabaseConfigError(
      'SUPABASE_SECRET_KEY is missing. Add your Supabase secret/service-role key to your environment variables.'
    );
  }
  const client = getSupabaseAdmin();
  if (!client) {
    throw new SupabaseConfigError('Unable to initialize Supabase client.');
  }
  return client;
}

export async function ensureStorageBucket(): Promise<void> {
  if (bucketVerified) return;
  const client = requireSupabase();
  const { data, error } = await client.storage.getBucket(SUPABASE_STORAGE_BUCKET);
  if (data && !error) {
    bucketVerified = true;
    return;
  }
  const { error: createErr } = await client.storage.createBucket(SUPABASE_STORAGE_BUCKET, {
    public: false,
  });
  if (createErr && !/already exists/i.test(createErr.message)) {
    throw new Error(`Could not prepare Supabase Storage bucket "${SUPABASE_STORAGE_BUCKET}": ${createErr.message}`);
  }
  bucketVerified = true;
}

export async function verifySupabaseConnection(): Promise<{
  ok: boolean;
  message: string;
}> {
  const status = getSupabaseConfigStatus();
  if (!status.hasUrl) {
    return {
      ok: false,
      message:
        'Missing SUPABASE_URL. Set SUPABASE_URL=https://<project-ref>.supabase.co in Render Environment (or local .env).',
    };
  }
  if (!status.hasSecretKey) {
    return {
      ok: false,
      message: 'Missing SUPABASE_SECRET_KEY in environment variables.',
    };
  }
  try {
    const client = requireSupabase();
    const { error } = await client.from('site_settings').select('id', { head: true, count: 'exact' });
    if (error) {
      return {
        ok: false,
        message: `Supabase reachable, but schema query failed: ${error.message}. Run supabase/schema.sql in your Supabase SQL Editor.`,
      };
    }
    return { ok: true, message: 'Connected to Supabase PostgreSQL & Storage.' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Failed to reach Supabase.',
    };
  }
}
