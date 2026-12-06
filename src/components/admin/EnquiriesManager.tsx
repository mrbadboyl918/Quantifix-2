import { useCallback, useEffect, useState } from 'react';
import { Mail, Phone, Building2, Trash2, Download, Search, ChevronDown, Inbox } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Notice, StatusPill, EmptyState, Spinner, inputCls, dbError, downloadCsv, fmtDate } from './ui';

interface Enquiry {
  id: string; name: string; email: string; phone: string | null; company: string | null;
  service: string | null; message: string; status: string; created_at: string;
}

const STATUSES = ['new', 'read', 'replied', 'archived'];

export default function EnquiriesManager({ onChanged }: { onChanged?: () => void }) {
  const [rows, setRows] = useState<Enquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error: err } = await supabase
      .from('contact_submissions').select('*').order('created_at', { ascending: false });
    if (err) setError(dbError(err, 'Could not load enquiries.')); else { setRows(data ?? []); setError(''); }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const setStatus = async (id: string, status: string) => {
    const { error: err } = await supabase.from('contact_submissions').update({ status }).eq('id', id);
    if (err) { setError(dbError(err, 'Could not update status.')); return; }
    setRows(prev => prev.map(r => (r.id === id ? { ...r, status } : r)));
    onChanged?.();
  };

  const remove = async (id: string) => {
    if (!window.confirm('Delete this enquiry permanently?')) return;
    const { error: err } = await supabase.from('contact_submissions').delete().eq('id', id);
    if (err) { setError(dbError(err, 'Could not delete enquiry.')); return; }
    setRows(prev => prev.filter(r => r.id !== id));
    onChanged?.();
  };

  const toggle = (r: Enquiry) => {
    setOpenId(openId === r.id ? null : r.id);
    if (r.status === 'new') void setStatus(r.id, 'read');
  };

  const q = search.toLowerCase();
  const shown = rows.filter(r =>
    (filter === 'all' || r.status === filter) &&
    (!q || [r.name, r.email, r.company ?? '', r.message].some(v => v.toLowerCase().includes(q))));

  return (
    <div>
      {error && <Notice kind="error">{error}</Notice>}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input className={`${inputCls} pl-10`} placeholder="Search name, email, company, message…" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className={`${inputCls} sm:w-44`} value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="all">All statuses</option>
          {STATUSES.map(s => <option key={s} value={s} className="capitalize">{s}</option>)}
        </select>
        <button
          onClick={() => downloadCsv('enquiries.csv', shown.map(r => ({
            date: r.created_at, name: r.name, email: r.email, phone: r.phone, company: r.company,
            service: r.service, status: r.status, message: r.message,
          })))}
          disabled={shown.length === 0}
          className="btn-outline text-sm py-2.5 px-4 flex items-center justify-center gap-2 disabled:opacity-40"
        >
          <Download className="w-4 h-4" /> CSV
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-card overflow-hidden">
        {loading ? <Spinner /> : shown.length === 0 ? (
          <EmptyState icon={Inbox} text="No enquiries found." />
        ) : (
          <div className="divide-y divide-gray-100">
            {shown.map(r => (
              <div key={r.id}>
                <button onClick={() => toggle(r)} className="w-full flex items-center gap-4 px-5 py-4 text-left hover:bg-gray-50 transition-colors">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className={`text-sm text-gray-900 ${r.status === 'new' ? 'font-bold' : 'font-medium'}`}>{r.name}</p>
                      <StatusPill status={r.status} />
                    </div>
                    <p className="text-xs text-gray-500 truncate mt-0.5">{r.service ? `${r.service} · ` : ''}{r.message}</p>
                  </div>
                  <span className="text-xs text-gray-400 hidden sm:block shrink-0">{fmtDate(r.created_at)}</span>
                  <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${openId === r.id ? 'rotate-180' : ''}`} />
                </button>
                {openId === r.id && (
                  <div className="px-5 pb-5 bg-gray-50/60">
                    <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-gray-600 mb-3">
                      <a href={`mailto:${r.email}`} className="flex items-center gap-1.5 hover:text-violet-700"><Mail className="w-4 h-4" />{r.email}</a>
                      {r.phone && <a href={`tel:${r.phone}`} className="flex items-center gap-1.5 hover:text-violet-700"><Phone className="w-4 h-4" />{r.phone}</a>}
                      {r.company && <span className="flex items-center gap-1.5"><Building2 className="w-4 h-4" />{r.company}</span>}
                    </div>
                    <p className="text-sm text-gray-800 whitespace-pre-wrap bg-white border border-gray-100 rounded-xl p-4">{r.message}</p>
                    <div className="flex flex-wrap items-center gap-2 mt-4">
                      <a
                        href={`mailto:${r.email}?subject=${encodeURIComponent('Re: your enquiry to Quantifix Technologies')}`}
                        onClick={() => void setStatus(r.id, 'replied')}
                        className="btn-primary text-xs py-2 px-4"
                      >Reply by email</a>
                      <select className="border-2 border-gray-200 rounded-xl px-3 py-2 text-xs bg-white capitalize" value={r.status} onChange={e => void setStatus(r.id, e.target.value)}>
                        {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                      <button onClick={() => void remove(r.id)} className="ml-auto text-xs text-red-600 hover:bg-red-50 rounded-lg px-3 py-2 flex items-center gap-1.5">
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
