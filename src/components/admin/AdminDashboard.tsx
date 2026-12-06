import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard, Briefcase, Inbox, Users, Settings, ShieldCheck, Activity,
  LogOut, ExternalLink, Menu, X, type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import AdminPanel from '@/components/AdminPanel';
import EnquiriesManager from './EnquiriesManager';
import ApplicationsManager from './ApplicationsManager';
import SettingsManager from './SettingsManager';
import AdminsManager from './AdminsManager';
import ActivityLog from './ActivityLog';

type TabKey = 'overview' | 'jobs' | 'enquiries' | 'applications' | 'settings' | 'admins' | 'activity';

const TABS: { key: TabKey; label: string; icon: LucideIcon }[] = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'jobs', label: 'Jobs', icon: Briefcase },
  { key: 'enquiries', label: 'Enquiries', icon: Inbox },
  { key: 'applications', label: 'Applications', icon: Users },
  { key: 'settings', label: 'Site Settings', icon: Settings },
  { key: 'admins', label: 'Admins', icon: ShieldCheck },
  { key: 'activity', label: 'Activity', icon: Activity },
];

interface Counts { publishedJobs: number; newEnquiries: number; newApplications: number; totalEnquiries: number; totalApplications: number }

const count = async (table: string, filter?: [string, string]) => {
  let q = supabase.from(table).select('id', { count: 'exact', head: true });
  if (filter) q = q.eq(filter[0], filter[1]);
  const { count: c } = await q;
  return c ?? 0;
};

export default function AdminDashboard() {
  const { user, signOut } = useAuth();
  const [tab, setTab] = useState<TabKey>(() => {
    const h = window.location.hash.replace('#', '') as TabKey;
    return TABS.some(t => t.key === h) ? h : 'overview';
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [counts, setCounts] = useState<Counts | null>(null);

  const loadCounts = useCallback(async () => {
    const [publishedJobs, newEnquiries, newApplications, totalEnquiries, totalApplications] = await Promise.all([
      count('jobs', ['status', 'published']),
      count('contact_submissions', ['status', 'new']),
      count('career_applications', ['status', 'new']),
      count('contact_submissions'),
      count('career_applications'),
    ]);
    setCounts({ publishedJobs, newEnquiries, newApplications, totalEnquiries, totalApplications });
  }, []);

  useEffect(() => { void loadCounts(); }, [loadCounts]);

  const go = (k: TabKey) => {
    setTab(k);
    setMenuOpen(false);
    window.history.replaceState(null, '', `#${k}`);
    window.scrollTo(0, 0);
  };

  const badge = (k: TabKey) =>
    k === 'enquiries' ? counts?.newEnquiries : k === 'applications' ? counts?.newApplications : 0;

  const Nav = () => (
    <nav className="space-y-1">
      {TABS.map(t => {
        const b = badge(t.key);
        return (
          <button
            key={t.key}
            onClick={() => go(t.key)}
            className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
              tab === t.key ? 'bg-violet-700 text-white shadow-violet' : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            <t.icon className="w-4 h-4" />
            <span className="flex-1 text-left">{t.label}</span>
            {b ? (
              <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${tab === t.key ? 'bg-white text-violet-700' : 'bg-violet-100 text-violet-700'}`}>{b}</span>
            ) : null}
          </button>
        );
      })}
    </nav>
  );

  const current = TABS.find(t => t.key === tab)!;

  const statCards = [
    { label: 'Published jobs', value: counts?.publishedJobs, icon: Briefcase, go: 'jobs' as TabKey, bg: 'bg-violet-100', fg: 'text-violet-600' },
    { label: 'New enquiries', value: counts?.newEnquiries, icon: Inbox, go: 'enquiries' as TabKey, bg: 'bg-blue-100', fg: 'text-blue-600' },
    { label: 'New applications', value: counts?.newApplications, icon: Users, go: 'applications' as TabKey, bg: 'bg-green-100', fg: 'text-green-600' },
    { label: 'Total enquiries', value: counts?.totalEnquiries, icon: Inbox, go: 'enquiries' as TabKey, bg: 'bg-amber-100', fg: 'text-amber-600' },
    { label: 'Total applications', value: counts?.totalApplications, icon: Users, go: 'applications' as TabKey, bg: 'bg-rose-100', fg: 'text-rose-600' },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top bar */}
      <header className="sticky top-0 z-40 bg-white border-b border-gray-100">
        <div className="flex items-center gap-3 px-4 md:px-6 h-16">
          <button className="md:hidden p-2 -ml-2 rounded-lg hover:bg-gray-100" onClick={() => setMenuOpen(o => !o)} aria-label="Toggle menu">
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <img src="/file_0000000044e861fa873930d3fff21c26_20260413_072832_0000.png" alt="" className="w-8 h-8 object-contain" />
          <div className="leading-tight">
            <p className="font-poppins font-bold text-gray-900 text-sm">Quantifix Admin</p>
            <p className="text-xs text-gray-400 hidden sm:block">{user?.email ?? user?.phone}</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Link to="/" className="text-sm text-gray-600 hover:text-violet-700 flex items-center gap-1.5 px-3 py-2 rounded-lg hover:bg-gray-100">
              <ExternalLink className="w-4 h-4" /><span className="hidden sm:inline">View site</span>
            </Link>
            <button onClick={() => void signOut()} className="text-sm text-red-600 hover:bg-red-50 flex items-center gap-1.5 px-3 py-2 rounded-lg">
              <LogOut className="w-4 h-4" /><span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
        {menuOpen && <div className="md:hidden border-t border-gray-100 p-3 bg-white"><Nav /></div>}
      </header>

      <div className="flex">
        <aside className="hidden md:block w-60 shrink-0 p-4 sticky top-16 self-start h-[calc(100vh-4rem)] overflow-y-auto">
          <Nav />
        </aside>

        <main className="flex-1 min-w-0 p-4 md:p-8 max-w-6xl">
          <h1 className="font-poppins font-bold text-2xl md:text-3xl text-gray-900 mb-6 flex items-center gap-3">
            <current.icon className="w-7 h-7 text-violet-700" /> {current.label}
          </h1>

          {tab === 'overview' && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {statCards.map(c => (
                <button key={c.label} onClick={() => go(c.go)} className="text-left bg-white rounded-2xl border border-gray-100 shadow-card p-6 hover:-translate-y-0.5 transition-transform">
                  <div className={`w-12 h-12 rounded-xl ${c.bg} flex items-center justify-center mb-4`}>
                    <c.icon className={`w-6 h-6 ${c.fg}`} />
                  </div>
                  <p className="text-3xl font-poppins font-bold text-gray-900">{c.value ?? '–'}</p>
                  <p className="text-sm text-gray-500 mt-1">{c.label}</p>
                </button>
              ))}
            </div>
          )}
          {tab === 'jobs' && <AdminPanel embedded />}
          {tab === 'enquiries' && <EnquiriesManager onChanged={loadCounts} />}
          {tab === 'applications' && <ApplicationsManager onChanged={loadCounts} />}
          {tab === 'settings' && <SettingsManager />}
          {tab === 'admins' && <AdminsManager />}
          {tab === 'activity' && <ActivityLog />}
        </main>
      </div>
    </div>
  );
}
