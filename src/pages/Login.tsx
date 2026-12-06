import { useState } from 'react';
import { sb, errText } from '../lib/supabase';
import { Button, Field, Input } from '../components/ui';

export default function Login() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      if (mode === 'in') {
        const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else {
        const { data, error } = await sb.auth.signUp({
          email: email.trim(), password, options: { data: { full_name: name.trim() } },
        });
        if (error) throw error;
        if (!data.session) setMsg({ ok: true, text: 'Почтангизга тасдиқлаш хати юборилди. Хатдаги ҳаволани босинг.' });
      }
    } catch (err) {
      setMsg({ ok: false, text: errText(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-700 to-brand-900 p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-3xl bg-white p-6 shadow-xl">
        <div className="text-center">
          <div className="mx-auto mb-2 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-700 text-3xl font-bold text-white">A</div>
          <h1 className="text-2xl font-bold">«AKSON» МЧЖ</h1>
          <p className="text-slate-500">Омбор ва ишлаб чиқариш ҳисоби</p>
        </div>
        {mode === 'up' && (
          <Field label="Исм-фамилия" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
          </Field>
        )}
        <Field label="Email" required>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </Field>
        <Field label="Парол" required>
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6}
            autoComplete={mode === 'in' ? 'current-password' : 'new-password'} />
        </Field>
        {msg && <div className={msg.ok ? 'rounded-xl bg-emerald-50 p-3 text-emerald-800' : 'rounded-xl bg-red-50 p-3 text-red-800'}>{msg.text}</div>}
        <Button type="submit" size="lg" className="w-full" busy={busy}>{mode === 'in' ? 'Кириш' : 'Рўйхатдан ўтиш'}</Button>
        <button type="button" className="block w-full py-2 text-center font-semibold text-brand-700"
          onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setMsg(null); }}>
          {mode === 'in' ? 'Ҳисобингиз йўқми? Рўйхатдан ўтинг' : 'Ҳисобингиз борми? Киринг'}
        </button>
      </form>
    </div>
  );
}
