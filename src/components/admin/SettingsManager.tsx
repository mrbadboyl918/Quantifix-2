import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useSiteSettings, refreshSiteSettings, type SiteSettings } from '@/hooks/useSiteSettings';
import { Notice, inputCls, dbError } from './ui';

export default function SettingsManager() {
  const current = useSiteSettings();
  const [form, setForm] = useState<SiteSettings>(current);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');

  useEffect(() => {
    void refreshSiteSettings().then(setForm);
  }, []);

  const set = <K extends keyof SiteSettings>(k: K, v: SiteSettings[K]) => setForm(f => ({ ...f, [k]: v }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.announcement_link && !/^(https?:\/\/|mailto:|\/|#)/i.test(form.announcement_link)) {
      setError('Announcement link must start with https://, mailto:, / or #.');
      return;
    }
    setSaving(true); setError(''); setOk('');
    const { error: err } = await supabase.rpc('admin_save_settings', { p_settings: form });
    setSaving(false);
    if (err) { setError(dbError(err, 'Could not save settings.')); return; }
    await refreshSiteSettings();
    setOk('Settings saved. The public site now shows the new details.');
    setTimeout(() => setOk(''), 4000);
  };

  const Label = ({ children }: { children: React.ReactNode }) => (
    <label className="block text-sm font-medium text-gray-700 mb-1.5">{children}</label>
  );

  return (
    <form onSubmit={save} className="space-y-6 max-w-3xl">
      {error && <Notice kind="error">{error}</Notice>}
      {ok && <Notice kind="success">{ok}</Notice>}

      <section className="bg-white rounded-2xl border border-gray-100 shadow-card p-6 space-y-4">
        <h3 className="font-poppins font-semibold text-gray-900">Contact details</h3>
        <p className="text-xs text-gray-500 -mt-2">Shown in the website footer and the Contact section.</p>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><Label>Email</Label><input type="email" className={inputCls} value={form.contact_email} onChange={e => set('contact_email', e.target.value)} required /></div>
          <div><Label>Phone / WhatsApp</Label><input className={inputCls} value={form.contact_phone} onChange={e => set('contact_phone', e.target.value)} placeholder="+91 9014786159" required /></div>
        </div>
        <div><Label>Address</Label><textarea rows={3} className={inputCls} value={form.contact_address} onChange={e => set('contact_address', e.target.value)} required /></div>
      </section>

      <section className="bg-white rounded-2xl border border-gray-100 shadow-card p-6 space-y-4">
        <h3 className="font-poppins font-semibold text-gray-900">Announcement banner</h3>
        <label className="flex items-center gap-3 cursor-pointer">
          <input type="checkbox" className="w-4 h-4 accent-violet-700" checked={form.announcement_enabled === 'true'} onChange={e => set('announcement_enabled', e.target.checked ? 'true' : 'false')} />
          <span className="text-sm text-gray-700">Show banner on the public website</span>
        </label>
        <div><Label>Message</Label><input className={inputCls} maxLength={160} value={form.announcement_text} onChange={e => set('announcement_text', e.target.value)} placeholder="We're hiring! Check out our open roles." /></div>
        <div><Label>Link (optional)</Label><input className={inputCls} value={form.announcement_link} onChange={e => set('announcement_link', e.target.value)} placeholder="/#careers or https://…" /></div>
      </section>

      <section className="bg-white rounded-2xl border border-gray-100 shadow-card p-6">
        <h3 className="font-poppins font-semibold text-gray-900 mb-3">Careers</h3>
        <label className="flex items-center gap-3 cursor-pointer">
          <input type="checkbox" className="w-4 h-4 accent-violet-700" checked={form.careers_open !== 'false'} onChange={e => set('careers_open', e.target.checked ? 'true' : 'false')} />
          <span className="text-sm text-gray-700">Accepting job applications</span>
        </label>
        <p className="text-xs text-gray-500 mt-2">Untick to replace the application form with a “currently closed” message.</p>
      </section>

      <button type="submit" disabled={saving} className="btn-primary text-sm flex items-center gap-2 disabled:opacity-60">
        <Save className="w-4 h-4" /> {saving ? 'Saving…' : 'Save settings'}
      </button>
    </form>
  );
}
