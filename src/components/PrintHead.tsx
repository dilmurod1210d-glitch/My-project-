import type { ReactNode } from 'react';
import { useSettings } from '../lib/settings';

/** Company header + document title for printed documents. */
export function PrintHead({ title, no, date }: { title: string; no?: string; date?: string }) {
  const s = useSettings();
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-2 border-b-2 border-slate-800 pb-3">
      <div>
        <div className="text-xl font-bold">{s.company_name}</div>
        {s.company_details && <div className="text-sm text-slate-600">{s.company_details}</div>}
      </div>
      <div className="text-right">
        <div className="text-lg font-bold uppercase">{title}</div>
        {no && <div className="num">№ {no}</div>}
        {date && <div className="num">{date}</div>}
      </div>
    </div>
  );
}

export function InfoGrid({ items }: { items: [ReactNode, ReactNode][] }) {
  return (
    <dl className="mb-4 grid gap-x-6 gap-y-1 sm:grid-cols-2 print:grid-cols-2">
      {items.map(([k, v], i) => (
        <div key={i} className="flex gap-2 border-b border-dotted border-slate-200 py-1">
          <dt className="shrink-0 text-slate-500">{k}:</dt>
          <dd className="font-medium">{v ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Signatures({ roles }: { roles: string[] }) {
  return (
    <div className="mt-10 grid grid-cols-2 gap-8 text-sm">
      {roles.map((r) => (
        <div key={r}>
          <div>{r}:</div>
          <div className="mt-8 border-b border-slate-800" />
          <div className="text-xs text-slate-500">(Ф.И.Ш., имзо)</div>
        </div>
      ))}
    </div>
  );
}
