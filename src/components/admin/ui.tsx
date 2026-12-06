import { AlertCircle, CheckCircle2 } from 'lucide-react';

export const inputCls =
  'w-full border-2 border-gray-200 focus:border-violet-500 focus:ring-2 focus:ring-violet-100 rounded-xl px-4 py-2.5 text-sm outline-none transition-all bg-white';

const pillColors: Record<string, string> = {
  new: 'bg-violet-100 text-violet-700 border-violet-200',
  read: 'bg-gray-100 text-gray-600 border-gray-200',
  replied: 'bg-green-100 text-green-700 border-green-200',
  shortlisted: 'bg-blue-100 text-blue-700 border-blue-200',
  rejected: 'bg-red-100 text-red-700 border-red-200',
  archived: 'bg-orange-100 text-orange-700 border-orange-200',
};

export function StatusPill({ status }: { status: string }) {
  return (
    <span className={`inline-block text-xs font-medium px-2.5 py-1 rounded-full border capitalize ${pillColors[status] ?? pillColors.read}`}>
      {status}
    </span>
  );
}

export function Notice({ kind, children }: { kind: 'error' | 'success'; children: React.ReactNode }) {
  const isErr = kind === 'error';
  const Icon = isErr ? AlertCircle : CheckCircle2;
  return (
    <div
      role={isErr ? 'alert' : 'status'}
      className={`flex items-start gap-2 rounded-xl px-4 py-3 mb-4 text-sm border ${
        isErr ? 'bg-red-50 border-red-200 text-red-700' : 'bg-green-50 border-green-200 text-green-700'
      }`}
    >
      <Icon className="w-4 h-4 mt-0.5 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

export function EmptyState({ icon: Icon, text }: { icon: typeof AlertCircle; text: string }) {
  return (
    <div className="text-center py-16">
      <Icon className="w-12 h-12 text-gray-300 mx-auto mb-3" />
      <p className="text-gray-500 text-sm">{text}</p>
    </div>
  );
}

export function Spinner() {
  return (
    <div className="flex justify-center py-16">
      <div className="w-7 h-7 border-2 border-violet-200 border-t-violet-700 rounded-full animate-spin" />
    </div>
  );
}

/** Turn a Postgres/PostgREST error into something actionable. */
export function dbError(err: { code?: string; message?: string } | null | undefined, fallback: string): string {
  if (!err) return fallback;
  const msg = err.message ?? '';
  if (err.code === '42P01' || err.code === 'PGRST205' || /does not exist|schema cache/i.test(msg)) {
    return 'A database table or column is missing. Run supabase/migrations/20261005090000_admin_dashboard_and_hardening.sql in the Supabase SQL Editor.';
  }
  if (err.code === '42501' || /not authorized|permission denied|row-level security/i.test(msg)) {
    return 'Permission denied. Your account is not recognised as an admin by the database — sign out and back in, or check the migration was applied.';
  }
  // Our own RAISE EXCEPTION messages are safe and helpful to show
  if (/cannot be removed|cannot remove|Invalid email/i.test(msg)) return msg;
  return fallback;
}

/** CSV with formula-injection protection (cells starting with = + - @ are neutralised). */
export function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    let t = v == null ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
    return `"${t.replace(/"/g, '""')}"`;
  };
  const csv = [headers.join(','), ...rows.map(r => headers.map(h => esc(r[h])).join(','))].join('\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
