import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const configured = Boolean(url && key);
export const sb = createClient(url || 'http://localhost', key || 'missing');

/** Turn any Supabase/Postgres/network error into a short Uzbek message. */
export function errText(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e);
  if (/row-level security|permission denied/i.test(m)) return 'Сизда бу амал учун рухсат йўқ';
  if (/duplicate key/i.test(m)) return 'Бундай ёзув аллақачон мавжуд';
  if (/foreign key/i.test(m)) return 'Бу ёзув бошқа ҳужжатларда ишлатилган';
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Интернет билан алоқа йўқ. Қайта уриниб кўринг';
  if (/Invalid login credentials/i.test(m)) return 'Email ёки парол нотўғри';
  if (/Email not confirmed/i.test(m)) return 'Email тасдиқланмаган. Почтангизни текширинг';
  if (/User already registered/i.test(m)) return 'Бу email билан фойдаланувчи аллақачон рўйхатдан ўтган';
  if (/Password should be/i.test(m)) return 'Парол камида 6 белгидан иборат бўлиши керак';
  if (/invalid input syntax/i.test(m)) return 'Киритилган маълумот нотўғри';
  return m;
}

/** Await a Supabase query; throw a readable error, return data. */
export async function q<T = any>(p: PromiseLike<{ data: T | null; error: any }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(errText(error));
  return data as T;
}

export async function rpc<T = any>(fn: string, args?: Record<string, unknown>): Promise<T> {
  return q<T>(sb.rpc(fn, args));
}

/** Upload a certificate file; returns the storage path. */
export async function uploadCoa(file: File): Promise<string> {
  const ext = file.name.split('.').pop()?.toLowerCase() || 'bin';
  const path = `${new Date().getFullYear()}/${crypto.randomUUID()}.${ext}`;
  const { error } = await sb.storage.from('certificates').upload(path, file, { contentType: file.type });
  if (error) throw new Error(errText(error));
  return path;
}

export async function openCoa(path: string) {
  const w = window.open('', '_blank');
  const { data, error } = await sb.storage.from('certificates').createSignedUrl(path, 300);
  if (error || !data) {
    w?.close();
    alert(errText(error));
    return;
  }
  if (w) w.location.href = data.signedUrl;
  else window.location.href = data.signedUrl;
}
