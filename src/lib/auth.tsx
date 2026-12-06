import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { sb } from './supabase';

export type Role = 'admin' | 'technologist' | 'warehouse' | 'qc' | 'production' | 'sales' | 'viewer';
export type Profile = { id: string; email: string; full_name: string | null; role: Role; active: boolean };

type Ctx = {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  /** Same rule as has_role() in the database: admin can do everything. */
  can: (...roles: Role[]) => boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthCtx = createContext<Ctx>(null as unknown as Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadProfile(s: Session | null) {
    if (!s) { setProfile(null); return; }
    const { data } = await sb.from('profiles').select('*').eq('id', s.user.id).maybeSingle();
    setProfile((data as Profile) ?? null);
  }

  useEffect(() => {
    sb.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      await loadProfile(data.session);
      setLoading(false);
    });
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      loadProfile(s);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const can = (...roles: Role[]) =>
    !!profile && profile.active && (profile.role === 'admin' || roles.includes(profile.role));

  return (
    <AuthCtx.Provider
      value={{
        session, profile, loading, can,
        refresh: () => loadProfile(session),
        signOut: async () => { await sb.auth.signOut(); setProfile(null); },
      }}
    >
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
