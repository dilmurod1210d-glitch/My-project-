import { useEffect, useState } from 'react';
import { sb } from './supabase';

export type Settings = Record<string, string>;
let cache: Settings | null = null;
const DEFAULTS: Settings = { company_name: '«AKSON» МЧЖ', company_details: '', expiry_warning_days: '90' };

export async function loadSettings(force = false): Promise<Settings> {
  if (cache && !force) return cache;
  const { data } = await sb.from('settings').select('key,value');
  const s: Settings = { ...DEFAULTS, ...Object.fromEntries((data ?? []).map((r) => [r.key, r.value])) };
  cache = s;
  return s;
}

export function useSettings(): Settings {
  const [s, setS] = useState<Settings>(cache ?? DEFAULTS);
  useEffect(() => { loadSettings().then(setS); }, []);
  return s;
}

export const warnDays = (s: Settings) => Number(s.expiry_warning_days) || 90;
