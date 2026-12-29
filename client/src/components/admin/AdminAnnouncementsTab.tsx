// [GSA-ADM-F-CM-05: Admin Announcements & Notice Management Component]
import React, { useState } from 'react';
import { Bell, Edit2, MapPin, Trash2, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useConfirm } from '../../context/ConfirmContext';
import { ActionMenu } from '../common/ActionMenu';

export const ANNOUNCEMENT_CATEGORIES = [
  { value: 'Annual Meeting', hi: 'वार्षिक स्नेह मिलन', en: 'Annual Meeting' },
  { value: 'Matchmaking Meet', hi: 'परिचय सम्मेलन', en: 'Matchmaking Meet' },
  { value: 'Samaj Meeting', hi: 'समाज बैठक / निमंत्रण', en: 'Samaj Meeting / Invite' },
  { value: 'Award Ceremony', hi: 'प्रतिभा सम्मान', en: 'Award Ceremony' },
  { value: 'Education & Jobs', hi: 'शिक्षा व रोज़गार', en: 'Education & Jobs' },
  { value: 'Condolence', hi: 'शोक समाचार', en: 'Condolence Notice' },
  { value: 'General Notice', hi: 'सामान्य सूचना', en: 'General Notice' },
];

export const formatAnnouncementCategory = (cat: string, lang: 'hi' | 'en') =>
  ANNOUNCEMENT_CATEGORIES.find((c) => c.value === cat)?.[lang] || cat;

export interface AnnouncementPayload {
  title: string;
  details: string;
  category: string;
  location: string;
  eventDate: string;
}

interface AdminAnnouncementsTabProps {
  announcements: any[];
  onCreate: (payload: AnnouncementPayload) => void;
  onUpdate: (id: string, payload: AnnouncementPayload) => void;
  onDelete: (id: string) => void;
}

const todayIso = () => new Date().toISOString().split('T')[0];

export const AdminAnnouncementsTab: React.FC<AdminAnnouncementsTabProps> = ({ announcements, onCreate, onUpdate, onDelete }) => {
  const { language } = useLanguage();
  const { confirmAction } = useConfirm();
  const isHi = language === 'hi';

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [category, setCategory] = useState('Samaj Meeting');
  const [eventDate, setEventDate] = useState(todayIso);
  const [location, setLocation] = useState('');

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDetails('');
    setCategory('Samaj Meeting');
    setEventDate(todayIso());
    setLocation('');
  };

  const startEdit = (n: any) => {
    setEditingId(n.id);
    setTitle(n.title || '');
    setDetails(n.details || '');
    setCategory(n.category || 'General Notice');
    setEventDate(n.eventDate || todayIso());
    setLocation(n.location || '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const payload = { title: title.trim(), details: details.trim(), category, location: location.trim(), eventDate };
    if (editingId) {
      if (!(await confirmAction({ variant: 'save', title: isHi ? 'सूचना अपडेट करें?' : 'Update Notice?', message: isHi ? `क्या आप "${payload.title}" में किए गए बदलाव सहेजना चाहते हैं?` : `Save changes to "${payload.title}"?`, confirmText: isHi ? 'हाँ, अपडेट करें' : 'Update' }))) return;
      onUpdate(editingId, payload);
    } else onCreate(payload);
    resetForm();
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
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
            <Bell className="w-4 h-4 text-blue-600" />
            {editingId
              ? (isHi ? 'सूचना संपादित करें' : 'Edit Notice / Event')
              : (isHi ? 'नई समाज सूचना / कार्यक्रम जारी करें' : 'Publish New Notice / Event')}
          </h3>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-[11px] font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1">
              <X className="w-3.5 h-3.5" /> {isHi ? 'रद्द करें' : 'Cancel'}
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={isHi ? 'सूचना का शीर्षक (Heading)...' : 'Notice or Event Title...'}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold"
            required
          />

          <textarea
            rows={4}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder={isHi ? 'यहाँ पूरा मैटर / संदेश, समय, मुख्य बिंदु या संपर्क नंबर लिखें...' : 'Write complete notice matter, timings, rules, or contact numbers...'}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium leading-relaxed"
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
            {editingId ? (isHi ? '💾 बदलाव सहेजें' : '💾 Save Changes') : (isHi ? '📢 सूचना प्रकाशित करें' : '📢 Publish Announcement')}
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
            <div className="min-w-0 flex-1 space-y-1">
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
              {n.details && <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed">{n.details}</p>}
              {n.location && (
                <p className="text-xs text-slate-500 font-medium flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span className="truncate">{n.location}</span>
                </p>
              )}
            </div>
            <ActionMenu
              size="sm"
              title={isHi ? 'अन्य विकल्प' : 'More actions'}
              items={[
                { label: isHi ? 'संपादित करें' : 'Edit', icon: <Edit2 className="w-3.5 h-3.5 text-blue-600" />, onClick: () => startEdit(n) },
                { label: isHi ? 'हटाएं' : 'Delete', icon: <Trash2 className="w-3.5 h-3.5" />, variant: 'danger', onClick: () => handleRemove(n) },
              ]}
            />
          </div>
        ))}
      </div>
    </div>
  );
};
