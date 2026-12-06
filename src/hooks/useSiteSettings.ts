import { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export interface SiteSettings {
  contact_email: string;
  contact_phone: string;
  contact_address: string;
  announcement_enabled: string;
  announcement_text: string;
  announcement_link: string;
  careers_open: string;
}

/** Used until (or if) the database answers, so the site never renders blanks. */
export const defaultSettings: SiteSettings = {
  contact_email: 'quantifixtechnologies@outlook.com',
  contact_phone: '+91 9014786159',
  contact_address:
    'Floor No: 7, Flat No: 604, DSL Building, Survey Colony, IADA, Uppal, Hyderabad, Telangana 500039',
  announcement_enabled: 'false',
  announcement_text: '',
  announcement_link: '',
  careers_open: 'true',
};

let cache: SiteSettings | null = null;
let inflight: Promise<SiteSettings> | null = null;

async function load(force = false): Promise<SiteSettings> {
  if (cache && !force) return cache;
  if (inflight && !force) return inflight;
  inflight = (async () => {
    if (!isSupabaseConfigured) return defaultSettings;
    try {
      const { data, error } = await supabase.from('site_settings').select('key,value');
      if (error || !data) return cache ?? defaultSettings;
      const merged = { ...defaultSettings } as Record<string, string>;
      for (const row of data) merged[row.key] = row.value;
      cache = merged as unknown as SiteSettings;
      return cache;
    } catch {
      return cache ?? defaultSettings;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

export function refreshSiteSettings() {
  return load(true);
}

export function useSiteSettings() {
  const [settings, setSettings] = useState<SiteSettings>(cache ?? defaultSettings);
  useEffect(() => {
    let alive = true;
    load().then(s => { if (alive) setSettings(s); });
    return () => { alive = false; };
  }, []);
  return settings;
}

/** "+91 90147 86159" -> "919014786159" for tel:/wa.me links */
export const digitsOnly = (v: string) => v.replace(/\D/g, '');
