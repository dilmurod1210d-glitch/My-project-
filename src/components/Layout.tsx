import { useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth, type Role } from '../lib/auth';
import { ROLES } from '../lib/dict';
import { cx } from './ui';

type Item = { to: string; label: string; icon: string; roles?: Role[] };
const MAIN: Item[] = [
  { to: '/', label: 'Бош саҳифа', icon: '🏠' },
  { to: '/inbound', label: 'Кирим', icon: '📥' },
  { to: '/production', label: 'Ишлаб чиқариш', icon: '🏭' },
  { to: '/outbound', label: 'Жўнатиш', icon: '🚚' },
  { to: '/stock', label: 'Қолдиқ', icon: '📦' },
];
const MORE: { group: string; items: Item[] }[] = [
  { group: 'Назорат', items: [
    { to: '/qc', label: 'Сифат назорати', icon: '🔬' },
    { to: '/reports', label: 'Ҳисоботлар', icon: '📊' },
    { to: '/trace', label: 'Партияни кузатиш', icon: '🔎' },
  ] },
  { group: 'Маълумотномалар', items: [
    { to: '/materials', label: 'Хомашё ва қадоқ', icon: '🧪' },
    { to: '/products', label: 'Тайёр маҳсулотлар', icon: '💊' },
    { to: '/suppliers', label: 'Етказиб берувчилар', icon: '🏢' },
    { to: '/customers', label: 'Олувчилар', icon: '👥' },
    { to: '/locations', label: 'Омборлар', icon: '🏬' },
  ] },
  { group: 'Созламалар', items: [
    { to: '/users', label: 'Фойдаланувчилар', icon: '🔐', roles: ['admin'] },
    { to: '/settings', label: 'Созламалар', icon: '⚙️', roles: ['admin'] },
  ] },
];

function NavItem({ it, onClick }: { it: Item; onClick?: () => void }) {
  return (
    <NavLink
      to={it.to}
      end={it.to === '/'}
      onClick={onClick}
      className={({ isActive }) => cx(
        'flex min-h-12 items-center gap-3 rounded-xl px-3 text-base font-medium',
        isActive ? 'bg-brand-700 text-white' : 'text-slate-700 hover:bg-slate-100',
      )}
    >
      <span className="text-xl">{it.icon}</span>{it.label}
    </NavLink>
  );
}

export default function Layout({ children }: { children: ReactNode }) {
  const { profile, signOut, can } = useAuth();
  const [menu, setMenu] = useState(false);
  const loc = useLocation();
  const visible = (it: Item) => !it.roles || can(...it.roles);

  const sidebar = (close?: () => void) => (
    <nav className="space-y-1">
      {MAIN.map((it) => <NavItem key={it.to} it={it} onClick={close} />)}
      {MORE.map((g) => {
        const items = g.items.filter(visible);
        if (!items.length) return null;
        return (
          <div key={g.group} className="pt-3">
            <div className="px-3 pb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">{g.group}</div>
            {items.map((it) => <NavItem key={it.to} it={it} onClick={close} />)}
          </div>
        );
      })}
    </nav>
  );

  const userBox = (
    <div className="rounded-xl bg-slate-50 p-3">
      <div className="truncate font-semibold">{profile?.full_name || profile?.email}</div>
      <div className="text-sm text-slate-500">{profile ? ROLES[profile.role] : ''}</div>
      <button onClick={signOut} className="mt-2 min-h-10 w-full rounded-lg bg-white text-sm font-semibold text-red-700 ring-1 ring-slate-200">
        Чиқиш
      </button>
    </div>
  );

  return (
    <div className="min-h-screen lg:flex">
      {/* Desktop sidebar */}
      <aside className="no-print sticky top-0 hidden h-screen w-72 shrink-0 flex-col gap-4 overflow-y-auto border-r border-slate-200 bg-white p-4 lg:flex">
        <Brand />
        <div className="flex-1">{sidebar()}</div>
        {userBox}
      </aside>

      {/* Mobile top bar */}
      <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-2 backdrop-blur lg:hidden">
        <Brand />
        <button onClick={() => setMenu(true)} className="h-12 w-12 rounded-xl text-2xl ring-1 ring-slate-200" aria-label="Меню">☰</button>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-4 lg:px-8 lg:pb-10 lg:pt-6" key={loc.pathname}>
        {children}
      </main>

      {/* Mobile bottom navigation: the 4 core questions + home */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {MAIN.map((it) => (
          <NavLink
            key={it.to}
            to={it.to}
            end={it.to === '/'}
            className={({ isActive }) => cx('flex min-h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold leading-tight', isActive ? 'text-brand-700' : 'text-slate-500')}
          >
            <span className="text-2xl">{it.icon}</span>
            <span className="text-center">{it.label}</span>
          </NavLink>
        ))}
      </nav>

      {menu && (
        <div className="no-print fixed inset-0 z-40 bg-slate-900/50 lg:hidden" onClick={() => setMenu(false)}>
          <div className="absolute inset-y-0 right-0 flex w-80 max-w-[88vw] flex-col gap-4 overflow-y-auto bg-white p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <Brand />
              <button onClick={() => setMenu(false)} className="h-12 w-12 rounded-xl text-2xl" aria-label="Ёпиш">×</button>
            </div>
            {userBox}
            {sidebar(() => setMenu(false))}
          </div>
        </div>
      )}
    </div>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-2">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-700 text-lg font-bold text-white">A</div>
      <div className="leading-tight">
        <div className="font-bold">«AKSON» МЧЖ</div>
        <div className="text-xs text-slate-500">Омбор ва ишлаб чиқариш</div>
      </div>
    </div>
  );
}
