// [GSA-ADM-F-CM-05: Admin Announcements & Notice Management Component]
import React, { useState } from 'react';
import { Bell, MapPin, Trash2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useConfirm } from '../../context/ConfirmContext';

export const ANNOUNCEMENT_CATEGORIES = [
  { value: 'Annual Meeting', hi: 'वार्षिक स्नेह मिलन', en: 'Annual Meeting' },
  { value: 'Matchmaking Meet', hi: 'परिचय सम्मेलन', en: 'Matchmaking Meet' },
  { value: 'Award Ceremony', hi: 'प्रतिभा सम्मान', en: 'Award Ceremony' },
  { value: 'General Notice', hi: 'सामान्य सूचना', en: 'General Notice' },
];

export const formatAnnouncementCategory = (cat: string, lang: 'hi' | 'en') =>
  ANNOUNCEMENT_CATEGORIES.find((c) => c.value === cat)?.[lang] || cat;

interface AdminAnnouncementsTabProps {
  announcements: any[];
  onCreate: (title: string, category: string, location: string, eventDate: string) => void;
  onDelete: (id: string) => void;
}

export const AdminAnnouncementsTab: React.FC<AdminAnnouncementsTabProps> = ({ announcements, onCreate, onDelete }) => {
  const { language } = useLanguage();
  const { confirmAction } = useConfirm();
  const isHi = language === 'hi';
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Annual Meeting');
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [location, setLocation] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onCreate(title.trim(), category, location.trim(), eventDate);
    setTitle('');
    setLocation('');
  };

  const handleRemove = async (item: any) => {
    const ok = await confirmAction({
      variant: 'delete',
      title: isHi ? 'सूचना हटाएं?' : 'Delete Notice?',
      message: isHi ? `क्या आप "${item.title}" को हटाना चाहते हैं?` : `Delete "${item.title}"?`,
      confirmText: isHi ? 'हाँ, हटाएं' : 'Delete',
    });
    if (ok) onDelete(item.id);
  };

  return (
    <div className="flex-1 overflow-y-auto p-3 sm:p-4 pb-24 space-y-3.5">
      <div className="ios-glass-card p-3.5 sm:p-5 space-y-3 bg-white/95">
        <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
          <Bell className="w-4 h-4 text-blue-600" />
          {isHi ? 'नई समाज सूचना / कार्यक्रम जारी करें' : 'Publish New Notice / Event'}
        </h3>

        <form onSubmit={handleSubmit} className="space-y-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={isHi ? 'सूचना / कार्यक्रम का शीर्षक...' : 'Notice or Event Title...'}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold"
            required
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 font-bold"
            >
              {ANNOUNCEMENT_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{isHi ? c.hi : c.en}</option>)}
            </select>
            <input
              type="date"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 font-bold"
            />
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder={isHi ? 'स्थान (उदा: जोधपुर)' : 'Location (e.g. Jodhpur)'}
              className="col-span-2 sm:col-span-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
            />
          </div>

          <button type="submit" className="ios-btn-primary w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-bold shadow-md">
            📢 {isHi ? 'सूचना प्रकाशित करें' : 'Publish Announcement'}
          </button>
        </form>
      </div>

      <div className="space-y-2.5">
        {announcements.length === 0 ? (
          <div className="ios-glass-card p-6 text-center text-xs text-slate-400 font-semibold">
            {isHi ? 'फिलहाल कोई सूचना प्रकाशित नहीं है' : 'No announcements published yet'}
          </div>
        ) : announcements.map((n) => (
          <div key={n.id} className="ios-glass-card p-3.5 flex items-start justify-between gap-3 bg-white/90">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="ios-badge-gotra text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                  {formatAnnouncementCategory(n.category, language)}
                </span>
                <span className="text-[10px] text-slate-500 font-semibold">📅 {n.eventDate || n.date}</span>
                <span className="ios-badge-verified text-[10px] font-bold px-2 py-0.5 rounded-full">
                  {isHi ? 'सक्रिय' : n.status}
                </span>
              </div>
              <h4 className="font-extrabold text-sm text-slate-900">{n.title}</h4>
              {n.location && (
                <p className="text-xs text-slate-500 font-medium flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span className="truncate">{n.location}</span>
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => handleRemove(n)}
              className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 shrink-0"
              title={isHi ? 'हटाएं' : 'Delete'}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
