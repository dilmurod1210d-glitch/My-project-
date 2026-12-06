import {
  createContext, useContext, useEffect, useMemo, useRef, useState,
  type ButtonHTMLAttributes, type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { fmtDate, fmtFixed, parseDate, parseNum } from '../lib/format';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

// ---------------------------------------------------------------- Button
type BtnVariant = 'primary' | 'secondary' | 'danger' | 'success' | 'ghost';
const BTN: Record<BtnVariant, string> = {
  primary: 'bg-brand-700 text-white hover:bg-brand-800 active:bg-brand-900',
  secondary: 'bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 active:bg-slate-100',
  danger: 'bg-red-600 text-white hover:bg-red-700 active:bg-red-800',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700 active:bg-emerald-800',
  ghost: 'text-brand-800 hover:bg-brand-50',
};

export function Button({
  variant = 'primary', size = 'md', busy, className, children, disabled, ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md' | 'lg'; busy?: boolean }) {
  return (
    <button
      {...rest}
      disabled={disabled || busy}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition select-none',
        'disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-200',
        size === 'sm' && 'min-h-10 px-3 text-sm',
        size === 'md' && 'min-h-12 px-5 text-base',
        size === 'lg' && 'min-h-14 px-6 text-lg',
        BTN[variant], className,
      )}
    >
      {busy && <Spinner small />}
      {children}
    </button>
  );
}

export function LinkButton({ to, children, variant = 'primary', className }: {
  to: string; children: ReactNode; variant?: BtnVariant; className?: string;
}) {
  return (
    <Link
      to={to}
      className={cx('inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 font-semibold transition', BTN[variant], className)}
    >
      {children}
    </Link>
  );
}

// ---------------------------------------------------------------- Layout bits
export function Card({ children, className, title, actions }: {
  children: ReactNode; className?: string; title?: ReactNode; actions?: ReactNode;
}) {
  return (
    <section className={cx('rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5', className)}>
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-lg font-bold text-slate-800">{title}</h2>}
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, back, actions, subtitle }: {
  title: ReactNode; back?: string; actions?: ReactNode; subtitle?: ReactNode;
}) {
  const nav = useNavigate();
  return (
    <div className="no-print mb-4 flex flex-wrap items-center gap-3">
      {back && (
        <button
          onClick={() => (window.history.length > 1 ? nav(-1) : nav(back))}
          className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-2xl ring-1 ring-slate-200"
          aria-label="Орқага"
        >
          ←
        </button>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-bold leading-tight text-slate-900">{title}</h1>
        {subtitle && <div className="text-sm text-slate-500">{subtitle}</div>}
      </div>
      {actions && <div className="flex w-full flex-wrap gap-2 sm:w-auto">{actions}</div>}
    </div>
  );
}

export function Spinner({ small }: { small?: boolean }) {
  return (
    <span
      className={cx('inline-block animate-spin rounded-full border-2 border-current border-t-transparent', small ? 'h-4 w-4' : 'h-8 w-8 text-brand-700')}
    />
  );
}

export function Loading() {
  return <div className="flex justify-center py-12"><Spinner /></div>;
}

export function ErrorBox({ error, onRetry }: { error: string | null; onRetry?: () => void }) {
  if (!error) return null;
  return (
    <div className="my-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
      <div className="font-semibold">Хатолик</div>
      <div>{error}</div>
      {onRetry && <Button variant="secondary" size="sm" className="mt-2" onClick={onRetry}>Қайта уриниш</Button>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border-2 border-dashed border-slate-200 p-8 text-center text-slate-500">{children}</div>;
}

const BADGE = {
  gray: 'bg-slate-100 text-slate-700', green: 'bg-emerald-100 text-emerald-800', red: 'bg-red-100 text-red-800',
  amber: 'bg-amber-100 text-amber-900', blue: 'bg-sky-100 text-sky-800', teal: 'bg-brand-100 text-brand-800',
};
export type BadgeColor = keyof typeof BADGE;
export function Badge({ color = 'gray', children }: { color?: BadgeColor; children: ReactNode }) {
  return <span className={cx('inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-medium', BADGE[color])}>{children}</span>;
}

export function Tabs<T extends string>({ value, onChange, items }: {
  value: T; onChange: (v: T) => void; items: { value: T; label: ReactNode }[];
}) {
  return (
    <div className="no-print mb-4 flex gap-1 overflow-x-auto rounded-xl bg-slate-200/70 p-1">
      {items.map((it) => (
        <button
          key={it.value}
          onClick={() => onChange(it.value)}
          className={cx(
            'min-h-11 flex-1 whitespace-nowrap rounded-lg px-4 text-sm font-semibold sm:text-base',
            value === it.value ? 'bg-white text-brand-800 shadow' : 'text-slate-600',
          )}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

/** Horizontal-scroll wrapper so wide tables work on phones. */
export function TableWrap({ children }: { children: ReactNode }) {
  return (
    <div className="-mx-4 overflow-x-auto sm:mx-0">
      <table className="w-full min-w-[640px] border-collapse text-sm sm:text-base [&_td]:border-b [&_td]:border-slate-100 [&_td]:px-3 [&_td]:py-2.5 [&_th]:border-b [&_th]:border-slate-200 [&_th]:bg-slate-50 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:text-xs [&_th]:font-semibold [&_th]:uppercase [&_th]:tracking-wide [&_th]:text-slate-500">
        {children}
      </table>
    </div>
  );
}

export function Stat({ label, value, hint, color = 'slate' }: {
  label: ReactNode; value: ReactNode; hint?: ReactNode; color?: 'slate' | 'red' | 'green' | 'amber';
}) {
  const c = { slate: 'text-slate-900', red: 'text-red-700', green: 'text-emerald-700', amber: 'text-amber-700' }[color];
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <div className="text-sm text-slate-500">{label}</div>
      <div className={cx('text-lg font-bold tabular-nums leading-snug sm:text-xl', c)}>{value}</div>
      {hint && <div className="text-xs text-slate-500">{hint}</div>}
    </div>
  );
}

// ---------------------------------------------------------------- Form controls
const INPUT = 'block w-full min-h-12 rounded-xl border border-slate-300 bg-white px-3 text-base shadow-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100 disabled:bg-slate-100';

export function Field({ label, children, hint, required, className }: {
  label: ReactNode; children: ReactNode; hint?: ReactNode; required?: boolean; className?: string;
}) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1 block text-sm font-semibold text-slate-700">
        {label}{required && <span className="text-red-600"> *</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(INPUT, props.className)} />;
}

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={2} {...props} className={cx(INPUT, 'py-2', props.className)} />;
}

export function Select({ value, onChange, options, placeholder, disabled, className }: {
  value: string | number | null | undefined; onChange: (v: string) => void;
  options: { value: string | number; label: string }[]; placeholder?: string; disabled?: boolean; className?: string;
}) {
  return (
    <select
      value={value ?? ''}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className={cx(INPUT, 'pr-8', className)}
    >
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

/** Numeric input: accepts "1 250,5" or "1250.5"; shows spaces after leaving the field. */
export function NumInput({ value, onChange, digits = 3, placeholder, disabled, className }: {
  value: number | null | undefined; onChange: (v: number | null) => void;
  digits?: number; placeholder?: string; disabled?: boolean; className?: string;
}) {
  const show = (v: number | null | undefined) => {
    if (v === null || v === undefined) return '';
    let t = fmtFixed(v, digits);
    if (t.includes(',')) t = t.replace(/0+$/, '').replace(/,$/, '');
    return t.replace('−', '-');
  };
  const [text, setText] = useState(show(value));
  const [focus, setFocus] = useState(false);
  useEffect(() => { if (!focus) setText(show(value)); }, [value, focus]);
  return (
    <input
      inputMode="decimal"
      value={text}
      placeholder={placeholder ?? '0'}
      disabled={disabled}
      onFocus={() => setFocus(true)}
      onBlur={() => { setFocus(false); setText(show(value)); }}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d\s,.\- ]/g, '');
        setText(t);
        const n = parseNum(t);
        onChange(n === null ? null : Math.round(n * 10 ** digits) / 10 ** digits);
      }}
      className={cx(INPUT, 'num text-right', className)}
    />
  );
}

/** Date input that always shows DD.MM.YYYY (native pickers vary by phone locale). */
export function DateInput({ value, onChange, disabled }: {
  value: string | null | undefined; onChange: (iso: string | null) => void; disabled?: boolean;
}) {
  const [text, setText] = useState(value ? fmtDate(value) : '');
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => { setText(value ? fmtDate(value) : ''); }, [value]);
  return (
    <div className="relative">
      <input
        inputMode="numeric"
        placeholder="КК.ОО.ЙЙЙЙ"
        value={text}
        disabled={disabled}
        maxLength={10}
        onChange={(e) => {
          let t = e.target.value.replace(/[^\d.]/g, '');
          if (/^\d{2}$/.test(t) && text.length < t.length) t += '.';
          if (/^\d{2}\.\d{2}$/.test(t) && text.length < t.length) t += '.';
          setText(t);
          if (t === '') onChange(null);
          else { const iso = parseDate(t); if (iso) onChange(iso); }
        }}
        onBlur={() => setText(value ? fmtDate(value) : '')}
        className={cx(INPUT, 'num pr-14', text && !parseDate(text) && 'border-red-400')}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => { const el = picker.current; if (!el) return; try { el.showPicker(); } catch { el.click(); } }}
        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-xl text-slate-500"
        aria-label="Календар"
      >
        📅
      </button>
      <input
        ref={picker}
        type="date"
        tabIndex={-1}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value || null)}
        className="pointer-events-none absolute bottom-0 right-0 h-0 w-0 opacity-0"
      />
    </div>
  );
}

/** Searchable picker for long lists (materials, customers…). Opens a full list with a search box. */
export function SearchSelect({ value, onChange, options, placeholder = 'Танланг…', disabled }: {
  value: string | number | null | undefined; onChange: (v: string) => void;
  options: { value: string | number; label: string; hint?: string }[]; placeholder?: string; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [s, setS] = useState('');
  const cur = options.find((o) => String(o.value) === String(value ?? ''));
  const list = useMemo(() => {
    const t = s.trim().toLowerCase();
    return t ? options.filter((o) => (o.label + ' ' + (o.hint ?? '')).toLowerCase().includes(t)) : options;
  }, [s, options]);
  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => { setS(''); setOpen(true); }}
        className={cx(INPUT, 'flex items-center justify-between text-left')}
      >
        <span className={cx('truncate', !cur && 'text-slate-400')}>{cur ? cur.label : placeholder}</span>
        <span className="ml-2 text-slate-400">▾</span>
      </button>
      {open && (
        <Modal title={placeholder} onClose={() => setOpen(false)}>
          <Input autoFocus placeholder="🔍 Қидириш…" value={s} onChange={(e) => setS(e.target.value)} />
          <div className="mt-3 max-h-[60vh] divide-y divide-slate-100 overflow-y-auto">
            {list.length === 0 && <div className="p-4 text-center text-slate-500">Ҳеч нарса топилмади</div>}
            {list.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => { onChange(String(o.value)); setOpen(false); }}
                className={cx('block w-full px-3 py-3 text-left hover:bg-brand-50', String(o.value) === String(value) && 'bg-brand-50 font-semibold')}
              >
                <div>{o.label}</div>
                {o.hint && <div className="text-sm text-slate-500">{o.hint}</div>}
              </button>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}

// ---------------------------------------------------------------- Modal
const modalStack: object[] = [];
export function Modal({ title, children, onClose, footer }: {
  title: ReactNode; children: ReactNode; onClose: () => void; footer?: ReactNode;
}) {
  useEffect(() => {
    const me = {};
    modalStack.push(me);
    // Escape closes only the top-most modal (pickers open inside forms)
    const k = (e: KeyboardEvent) => e.key === 'Escape' && modalStack[modalStack.length - 1] === me && onClose();
    window.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', k);
      modalStack.splice(modalStack.indexOf(me), 1);
      if (!modalStack.length) document.body.style.overflow = '';
    };
  }, [onClose]);
  return createPortal(
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4" onClick={onClose}>
      <div
        className="flex max-h-[92vh] w-full flex-col rounded-t-3xl bg-white shadow-xl sm:max-w-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
          <h3 className="text-lg font-bold">{title}</h3>
          <button onClick={onClose} className="h-11 w-11 rounded-xl text-2xl text-slate-500 hover:bg-slate-100" aria-label="Ёпиш">×</button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/** Ask for confirmation, optionally with a required text reason. */
export function useConfirm() {
  const [st, setSt] = useState<null | {
    title: string; text?: string; reason?: string; danger?: boolean; ok: string;
    resolve: (v: string | false) => void;
  }>(null);
  const [reason, setReason] = useState('');
  const ask = (o: { title: string; text?: string; reason?: string; danger?: boolean; ok?: string }) =>
    new Promise<string | false>((resolve) => { setReason(''); setSt({ ok: 'Тасдиқлаш', ...o, resolve }); });
  const close = (v: string | false) => { st?.resolve(v); setSt(null); };
  const node = st && (
    <Modal
      title={st.title}
      onClose={() => close(false)}
      footer={<>
        <Button variant="secondary" onClick={() => close(false)}>Бекор қилиш</Button>
        <Button
          variant={st.danger ? 'danger' : 'primary'}
          disabled={!!st.reason && !reason.trim()}
          onClick={() => close(reason.trim() || 'ok')}
        >{st.ok}</Button>
      </>}
    >
      {st.text && <p className="mb-3 text-slate-700">{st.text}</p>}
      {st.reason && <Field label={st.reason} required><Textarea autoFocus value={reason} onChange={(e) => setReason(e.target.value)} /></Field>}
    </Modal>
  );
  return { ask, node };
}

// ---------------------------------------------------------------- Toasts
const ToastCtx = createContext<(msg: string, kind?: 'ok' | 'err') => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: number; msg: string; kind: 'ok' | 'err' }[]>([]);
  const push = (msg: string, kind: 'ok' | 'err' = 'ok') => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, msg, kind }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), kind === 'err' ? 7000 : 3500);
  };
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="no-print pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-3">
        {items.map((t) => (
          <div
            key={t.id}
            className={cx('pointer-events-auto max-w-md rounded-xl px-4 py-3 text-base font-medium text-white shadow-lg', t.kind === 'ok' ? 'bg-emerald-700' : 'bg-red-700')}
          >
            {t.kind === 'ok' ? '✓ ' : '⚠ '}{t.msg}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);
