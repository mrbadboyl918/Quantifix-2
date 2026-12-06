import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, Trash2, UserPlus, Crown } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { Notice, Spinner, inputCls, dbError, fmtDate } from './ui';

interface AdminUser { email: string; is_owner: boolean; created_at: string }

export default function AdminsManager() {
  const { user } = useAuth();
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error: err } = await supabase.from('admin_users').select('email,is_owner,created_at').order('created_at');
    if (err) setError(dbError(err, 'Could not load admins.')); else setAdmins(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(''); setOk('');
    const { error: err } = await supabase.rpc('admin_add_admin', { p_email: email });
    setBusy(false);
    if (err) { setError(dbError(err, 'Could not add admin.')); return; }
    setOk(`${email.trim().toLowerCase()} is now an admin. They must sign in (or sign out and in again) to see the dashboard.`);
    setEmail('');
    void load();
  };

  const remove = async (target: string) => {
    if (!window.confirm(`Remove admin access for ${target}?`)) return;
    setError(''); setOk('');
    const { error: err } = await supabase.rpc('admin_remove_admin', { p_email: target });
    if (err) { setError(dbError(err, 'Could not remove admin.')); return; }
    setOk(`${target} is no longer an admin.`);
    void load();
  };

  return (
    <div className="max-w-3xl space-y-6">
      {error && <Notice kind="error">{error}</Notice>}
      {ok && <Notice kind="success">{ok}</Notice>}

      <form onSubmit={add} className="bg-white rounded-2xl border border-gray-100 shadow-card p-6">
        <h3 className="font-poppins font-semibold text-gray-900 mb-1">Add an administrator</h3>
        <p className="text-xs text-gray-500 mb-4">
          Enter their email. Admin rights apply once that email is verified (by email link or Google sign-in).
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <input type="email" required className={inputCls} placeholder="colleague@company.com" value={email} onChange={e => setEmail(e.target.value)} />
          <button disabled={busy} className="btn-primary text-sm flex items-center justify-center gap-2 shrink-0 disabled:opacity-60">
            <UserPlus className="w-4 h-4" /> {busy ? 'Adding…' : 'Add admin'}
          </button>
        </div>
      </form>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-card overflow-hidden">
        {loading ? <Spinner /> : (
          <div className="divide-y divide-gray-100">
            {admins.map(a => (
              <div key={a.email} className="flex items-center gap-4 px-5 py-3.5">
                <div className="w-9 h-9 rounded-lg bg-violet-50 flex items-center justify-center shrink-0">
                  {a.is_owner ? <Crown className="w-4 h-4 text-amber-500" /> : <ShieldCheck className="w-4 h-4 text-violet-700" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-800 truncate">
                    {a.email}{a.email === user?.email?.toLowerCase() && <span className="text-xs text-gray-400"> (you)</span>}
                  </p>
                  <p className="text-xs text-gray-400">{a.is_owner ? 'Owner' : 'Admin'} · added {fmtDate(a.created_at)}</p>
                </div>
                {!a.is_owner && a.email !== user?.email?.toLowerCase() && (
                  <button onClick={() => void remove(a.email)} className="text-xs text-red-600 hover:bg-red-50 rounded-lg px-3 py-2 flex items-center gap-1.5">
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
