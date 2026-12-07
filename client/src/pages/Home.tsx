// [GSA-HOM-F-PG] - Professional Minimalist Samaj Home Screen Component
import React, { useState, useEffect } from 'react';
import { Users, Heart, Briefcase, Calendar, ChevronRight, MapPin, UserCheck, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { formatAnnouncementCategory } from '../components/admin/AdminAnnouncementsTab';
import { SamajHistorySection } from '../components/home/SamajHistorySection';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const formatEventBadge = (dateStr?: string) => {
  const d = dateStr ? new Date(dateStr) : null;
  if (!d || Number.isNaN(d.getTime())) return { month: 'DATE', day: '••' };
  return { month: MONTHS[d.getMonth()], day: String(d.getDate()).padStart(2, '0') };
};

export const Home: React.FC<{ setActiveTab: (tab: string) => void; openAIBot?: () => void }> = ({ setActiveTab }) => {
  // [GSA-HOM-F-PG-01: Live Community Stats & Announcements Fetch]
  const { t, language } = useLanguage();
  const { user, role } = useAuth();
  const isHi = language === 'hi';
  const [stats, setStats] = useState({ membersCount: 0, villagesCount: 0, matchesCount: 0, isLoading: true });
  const [liveEvents, setLiveEvents] = useState<any[]>([]);
  const [selectedNotice, setSelectedNotice] = useState<any | null>(null);

  useEffect(() => {
    fetch('/api/community/stats')
      .then((r) => r.json())
      .then((d) => { if (d.success && d.stats) setStats({ ...d.stats, isLoading: false }); })
      .catch(() => setStats((p) => ({ ...p, isLoading: false })));

    fetch('/api/announcements')
      .then((r) => r.json())
      .then((d) => { if (d.success && Array.isArray(d.data)) setLiveEvents(d.data); })
      .catch(() => {});
  }, []);

  const formatCount = (n: number) => (n >= 100 ? `${n.toLocaleString()}+` : `${n}`);

  // [GSA-HOM-F-PG-02: Hub Cards & Stat Bar Configurations]
  const hubCards = [
    { tab: 'family', icon: Users, wrap: 'bg-blue-50 text-blue-600 border-blue-100', hover: 'group-hover:text-blue-600', title: t('cardFamilyTitle'), sub: isHi ? 'पारिवारिक वंशावली व पीढ़ियां' : 'Generations & Lineage' },
    { tab: 'matrimony', icon: Heart, iconCls: 'fill-rose-500 text-rose-500', wrap: 'bg-rose-50 text-rose-600 border-rose-100', hover: 'group-hover:text-rose-600', title: t('cardMatrimonyTitle'), sub: isHi ? 'सत्यापित वैवाहिक रिश्ते' : 'Verified Matches' },
    { tab: 'directory', icon: UserCheck, wrap: 'bg-amber-50 text-amber-700 border-amber-200', hover: 'group-hover:text-amber-700', title: t('cardDirectoryTitle'), sub: isHi ? 'गोत्र व मूल गाँव अनुसार' : 'By Gotra & Village' },
    { tab: 'business', icon: Briefcase, wrap: 'bg-emerald-50 text-emerald-600 border-emerald-100', hover: 'group-hover:text-emerald-600', title: t('cardBusinessTitle'), sub: isHi ? 'समाज व्यवसाय निर्देशिका' : 'Community Businesses' },
  ];

  const statItems = [
    { tab: 'directory', val: stats.membersCount, label: isHi ? 'कुल सदस्य' : 'Members', color: 'text-slate-900 group-hover:text-blue-600' },
    { tab: 'directory', val: stats.villagesCount, label: isHi ? 'मूल गाँव' : 'Villages', color: 'text-blue-600 group-hover:underline' },
    { tab: 'matrimony', val: stats.matchesCount, label: isHi ? 'विवाह रिश्ते' : 'Matches', color: 'text-amber-600 group-hover:underline' },
  ];

  return (
    // [GSA-HOM-F-PG-03: Minimalist Home Screen Layout]
    <div className="space-y-4 max-w-3xl mx-auto pb-6">
      {role !== 'super_admin' && user?.kycStatus !== 'verified' && (
        <div onClick={() => setActiveTab('profile')} className="ios-glass-card p-3 sm:p-3.5 bg-amber-50/95 border border-amber-200/90 flex items-center justify-between gap-3 cursor-pointer hover:bg-amber-100/90 shadow-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse shrink-0" />
            <p className="text-xs font-bold text-amber-950 truncate">
              {isHi ? 'सदस्यता सत्यापन (KYC) अधूरा है — 1-सदस्य गारंटी से तुरंत सत्यापित करें' : 'Membership Verification (KYC) Pending — Verify now'}
            </p>
          </div>
          <span className="text-[11px] font-black text-amber-800 flex items-center gap-0.5 shrink-0 bg-white/90 px-2.5 py-1 rounded-xl border border-amber-300 shadow-xs">
            {isHi ? 'सत्यापित करें' : 'Verify'} <ChevronRight className="w-3 h-3 text-amber-700" />
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
        {hubCards.map(({ tab, icon: Icon, iconCls, wrap, hover, title, sub }) => (
          <div key={tab} onClick={() => setActiveTab(tab)} className="ios-glass-card p-3 sm:p-3.5 cursor-pointer group hover:scale-[1.01] active:scale-[0.98] transition-all bg-white border-slate-200/80 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center border group-hover:scale-105 transition-transform ${wrap}`}>
                <Icon className={`w-5 h-5 ${iconCls || ''}`} />
              </div>
              <ChevronRight className={`w-3.5 h-3.5 text-slate-300 group-hover:translate-x-0.5 transition-all ${hover}`} />
            </div>
            <div>
              <h3 className={`font-black text-xs sm:text-sm text-slate-900 transition-colors ${hover}`}>{title}</h3>
              <p className="text-[10px] text-slate-500 font-medium mt-0.5 truncate">{sub}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="ios-glass-card p-3 bg-slate-50/80 border-slate-200/70 shadow-sm grid grid-cols-3 divide-x divide-slate-200 text-center">
        {statItems.map((s) => (
          <div key={s.label} onClick={() => setActiveTab(s.tab)} className="px-2 cursor-pointer hover:bg-slate-100/70 rounded-xl py-1 transition-colors group">
            <span className={`block text-sm sm:text-base font-black ${s.color}`}>{stats.isLoading ? '...' : formatCount(s.val)}</span>
            <span className="block text-[10px] text-slate-500 font-semibold">{s.label}</span>
          </div>
        ))}
      </div>

      <SamajHistorySection />

      <div className="ios-glass-card p-4 sm:p-5 space-y-3 bg-white shadow-sm border-slate-200/80">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <h3 className="font-black text-xs sm:text-sm text-slate-900 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-blue-600" /><span>{t('eventsHeader')}</span>
          </h3>
          <span onClick={() => setActiveTab('directory')} className="text-[11px] font-extrabold text-blue-600 cursor-pointer hover:underline flex items-center gap-0.5">
            {t('viewAll')} <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </div>

        <div className="space-y-2.5">
          {liveEvents.length === 0 ? (
            <p className="text-center text-xs text-slate-400 py-3 font-medium">{isHi ? 'फिलहाल कोई आगामी सूचना नहीं है' : 'No upcoming announcements'}</p>
          ) : liveEvents.map((ev, idx) => {
            const { month, day } = formatEventBadge(ev.eventDate);
            const isAlt = idx % 2 === 1;
            return (
              <div key={ev.id || ev.title} onClick={() => setSelectedNotice(ev)} className={`bg-slate-50/90 rounded-2xl p-3 border border-slate-200/70 flex items-start gap-3.5 transition-all cursor-pointer ${isAlt ? 'hover:border-amber-300' : 'hover:border-blue-300'}`}>
                <div className={`rounded-xl p-2 h-fit text-center min-w-[48px] shadow-sm font-black shrink-0 ${isAlt ? 'ios-btn-gold text-slate-950 border border-amber-300' : 'bg-blue-600 text-white'}`}>
                  <span className="block text-[9px] font-extrabold uppercase">{month}</span>
                  <span className="block text-sm font-black leading-tight">{day}</span>
                </div>
                <div className="space-y-0.5 min-w-0 flex-1">
                  <span className={`inline-block text-[9.5px] font-extrabold px-2 py-0.2 rounded-full ${isAlt ? 'bg-amber-100 text-amber-900' : 'bg-blue-100 text-blue-900'}`}>
                    {formatAnnouncementCategory(ev.category, language)}
                  </span>
                  <h4 className="font-extrabold text-xs text-slate-900">{ev.title}</h4>
                  {ev.details && <p className="text-[11px] text-slate-600 line-clamp-2 whitespace-pre-line">{ev.details}</p>}
                  {ev.location && (
                    <p className="text-[10px] text-slate-500 flex items-center gap-1 font-medium truncate">
                      <MapPin className="w-3 h-3 text-slate-400 shrink-0" /> {ev.location}
                    </p>
                  )}
                </div>
                <ChevronRight className="w-4 h-4 text-slate-300 shrink-0 self-center" />
              </div>
            );
          })}
        </div>
      </div>

      {selectedNotice && (
        <div className="fixed inset-0 z-[70] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-3" onClick={() => setSelectedNotice(null)}>
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden max-h-[85vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50/80">
              <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900">
                {formatAnnouncementCategory(selectedNotice.category, language)}
              </span>
              <button onClick={() => setSelectedNotice(null)} className="p-1.5 rounded-xl hover:bg-slate-200/70 text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-2.5">
              <h3 className="font-black text-base text-slate-900 leading-snug">{selectedNotice.title}</h3>
              <div className="flex flex-wrap gap-2 text-[11px] font-bold text-slate-500">
                {selectedNotice.eventDate && <span>📅 {selectedNotice.eventDate}</span>}
                {selectedNotice.location && <span className="flex items-center gap-1"><MapPin className="w-3 h-3 text-blue-600" /> {selectedNotice.location}</span>}
              </div>
              {selectedNotice.details && (
                <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3 text-xs text-slate-700 whitespace-pre-line leading-relaxed font-medium">
                  {selectedNotice.details}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
