import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_SECRET_KEY,
  SUPABASE_URL,
} from './config.js';

let adminClient: SupabaseClient | null = null;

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
    mode: hasUrl && hasSecretKey ? 'supabase-sync' : 'local-sqlite',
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

export async function verifySupabaseConnection(): Promise<{
  ok: boolean;
  message: string;
}> {
  const status = getSupabaseConfigStatus();
  if (!status.hasUrl) {
    return {
      ok: false,
      message:
        'Missing SUPABASE_URL in server .env. Keys are stored safely server-side; add your https://<project-ref>.supabase.co URL to activate live sync.',
    };
  }
  if (!status.hasSecretKey) {
    return {
      ok: false,
      message: 'Missing SUPABASE_SECRET_KEY in server .env.',
    };
  }
  const client = getSupabaseAdmin();
  if (!client) {
    return { ok: false, message: 'Unable to initialize Supabase client.' };
  }
  try {
    const { error } = await client.from('projects').select('id', { head: true, count: 'exact' });
    if (error) {
      return {
        ok: false,
        message: `Supabase reachable, but schema query returned: ${error.message}. Run supabase/schema.sql in your Supabase SQL Editor.`,
      };
    }
    return { ok: true, message: 'Connected to Supabase successfully.' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Failed to reach Supabase.',
    };
  }
}

export async function syncProjectToSupabase(project: {
  id: string;
  title: string;
  description: string;
  techStack: string[];
  githubUrl: string;
  liveUrl: string;
  status: string;
  sortOrder: number;
  isPublished: boolean;
}) {
  const client = getSupabaseAdmin();
  if (!client) return;
  try {
    await client.from('projects').upsert({
      id: project.id,
      title: project.title,
      description: project.description,
      tech_stack: project.techStack,
      github_url: project.githubUrl,
      live_url: project.liveUrl,
      status: project.status,
      sort_order: project.sortOrder,
      is_published: project.isPublished,
      updated_at: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('Supabase project sync failed (local SQLite remains source of truth):', err);
  }
}

export async function deleteProjectFromSupabase(id: string) {
  const client = getSupabaseAdmin();
  if (!client) return;
  try {
    await client.from('projects').delete().eq('id', id);
  } catch (err) {
    console.warn('Supabase project delete sync failed:', err);
  }
}

export async function syncMessageToSupabase(msg: {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
}) {
  const client = getSupabaseAdmin();
  if (!client) return;
  try {
    await client.from('contact_messages').insert({
      id: msg.id,
      name: msg.name,
      email: msg.email,
      subject: msg.subject,
      message: msg.message,
      is_read: false,
      created_at: msg.createdAt,
    });
  } catch (err) {
    console.warn('Supabase message sync failed:', err);
  }
}
