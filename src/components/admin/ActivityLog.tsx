import { useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { EmptyState, Notice, Spinner, dbError, fmtDate } from './ui';

interface Log {
  id: string; action: string; entity_type: string; entity_id: string | null;
  details: Record<string, unknown> | null; created_at: string;
}

export default function ActivityLog() {
  const [logs, setLogs] = useState<Log[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase.from('admin_activity_logs').select('*').order('created_at', { ascending: false }).limit(100)
      .then(({ data, error: err }) => {
        if (err) setError(dbError(err, 'Could not load activity.')); else setLogs(data ?? []);
        setLoading(false);
      });
  }, []);

  return (
    <div>
      {error && <Notice kind="error">{error}</Notice>}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-card overflow-hidden">
        {loading ? <Spinner /> : logs.length === 0 ? <EmptyState icon={Activity} text="No activity logged yet." /> : (
          <div className="divide-y divide-gray-100">
            {logs.map(l => (
              <div key={l.id} className="flex items-center gap-4 px-5 py-3.5">
                <div className="w-9 h-9 rounded-lg bg-violet-50 flex items-center justify-center shrink-0">
                  <Activity className="w-4 h-4 text-violet-700" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-800"><span className="capitalize">{l.action}</span> · {l.entity_type.replace('_', ' ')}</p>
                  <p className="text-xs text-gray-400">{fmtDate(l.created_at)}</p>
                </div>
                {l.entity_id && <code className="text-xs text-gray-400 bg-gray-50 px-2 py-1 rounded font-mono hidden sm:block">{l.entity_id.slice(0, 8)}</code>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
