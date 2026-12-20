import { requireSupabase } from './supabase.js';

export interface SectionVisibility {
  about: boolean;
  skills: boolean;
  education: boolean;
  projects: boolean;
  achievements: boolean;
  contact: boolean;
}

export const DEFAULT_VISIBILITY: SectionVisibility = {
  about: true,
  skills: true,
  education: true,
  projects: true,
  achievements: true,
  contact: true,
};

export interface SiteSettingsRow {
  id: number;
  hero_label: string;
  hero_headline: string;
  owner_name: string;
  full_name: string;
  supporting_text: string;
  tagline: string;
  location_short: string;
  location_full: string;
  portrait_file_id: string | null;
  about_eyebrow: string;
  about_title: string;
  about_paragraphs: string[];
  about_facts: Array<{ label: string; value: string }>;
  contact_email: string;
  contact_phone: string;
  whatsapp_number: string;
  linkedin_url: string;
  github_url: string;
  section_visibility: SectionVisibility;
  updated_at: string;
}

export function coerceVisibility(raw: unknown): SectionVisibility {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    about: obj.about !== false,
    skills: obj.skills !== false,
    education: obj.education !== false,
    projects: obj.projects !== false,
    achievements: obj.achievements !== false,
    contact: obj.contact !== false,
  };
}

// Ensures neutral empty settings row id=1 exists (zero hardcoded personal details!)
export async function getOrCreateSiteSettings(): Promise<SiteSettingsRow> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('site_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load site settings from Supabase: ${error.message}`);
  }

  if (data) {
    return data as SiteSettingsRow;
  }

  const { data: inserted, error: insertErr } = await sb
    .from('site_settings')
    .upsert(
      {
        id: 1,
        hero_label: 'PORTFOLIO / 2026',
        hero_headline: 'PORTFOLIO',
        owner_name: '',
        full_name: '',
        supporting_text: '',
        tagline: '',
        location_short: '',
        location_full: '',
        portrait_file_id: null,
        about_eyebrow: 'ABOUT ME',
        about_title: '',
        about_paragraphs: [],
        about_facts: [],
        contact_email: '',
        contact_phone: '',
        whatsapp_number: '',
        linkedin_url: '',
        github_url: '',
        section_visibility: DEFAULT_VISIBILITY,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    )
    .select('*')
    .single();

  if (insertErr || !inserted) {
    throw new Error(`Failed to initialize site settings row in Supabase: ${insertErr?.message || 'Unknown error'}`);
  }

  return inserted as SiteSettingsRow;
}
