import { useState } from 'react';
import { Megaphone, X } from 'lucide-react';
import { useSiteSettings } from '@/hooks/useSiteSettings';

export default function AnnouncementBanner() {
  const s = useSiteSettings();
  const [dismissed, setDismissed] = useState(false);

  if (s.announcement_enabled !== 'true' || !s.announcement_text.trim() || dismissed) return null;

  const body = (
    <span className="text-sm font-medium">{s.announcement_text}</span>
  );

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-2rem)] max-w-xl">
      <div className="flex items-center gap-3 bg-violet-900 text-white rounded-2xl shadow-2xl px-4 py-3 border border-violet-700">
        <Megaphone className="w-4 h-4 text-violet-300 shrink-0" />
        <div className="flex-1 min-w-0">
          {s.announcement_link ? (
            <a href={s.announcement_link} className="hover:underline">{body}</a>
          ) : body}
        </div>
        <button
          onClick={() => setDismissed(true)}
          aria-label="Dismiss announcement"
          className="p-1 rounded-lg hover:bg-white/10 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
