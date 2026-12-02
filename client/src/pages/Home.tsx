// [GSA-HOM-F-PG] - Professional Minimalist Samaj Home Screen Component
import React, { useState, useEffect } from 'react';
import { Users, Heart, Briefcase, Calendar, ChevronRight, MapPin, UserCheck } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';

interface HomeProps {
  setActiveTab: (tab: string) => void;
  openAIBot: () => void;
}

export const Home: React.FC<HomeProps> = ({ setActiveTab }) => {
  // [GSA-HOM-F-PG-01: Language Context, Auth & Community Statistics]
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const [stats, setStats] = useState({ membersCount: 0, villagesCount: 0, matchesCount: 0, isLoading: true });

  useEffect(() => {
    fetch('/api/community/stats')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.stats) {
          setStats({
            membersCount: data.stats.membersCount || 0,
            villagesCount: data.stats.villagesCount || 0,
            matchesCount: data.stats.matchesCount || 0,
            isLoading: false,
          });
        }
      })
      .catch(() => setStats((prev) => ({ ...prev, isLoading: false })));
  }, []);

  const formatCount = (num: number) => (num >= 100 ? `${num.toLocaleString()}+` : `${num}`);

  // [GSA-HOM-F-PG-02: Data-Driven Hub Cards, Stats & Events Config]
  const hubCards = [
    {
      tab: 'family',
      icon: Users,
      iconWrap: 'bg-blue-50 text-blue-600 border-blue-100',
      chevronHover: 'group-hover:text-blue-600',
      titleHover: 'group-hover:text-blue-600',
      title: t('cardFamilyTitle'),
      subtitle: language === 'hi' ? 'पारिवारिक वंशावली व पीढ़ियां' : 'Generations & Lineage',
    },
    {
      tab: 'matrimony',
      icon: Heart,
      iconClass: 'fill-rose-500 text-rose-500',
      iconWrap: 'bg-rose-50 text-rose-600 border-rose-100',
      chevronHover: 'group-hover:text-rose-600',
      titleHover: 'group-hover:text-rose-600',
      title: t('cardMatrimonyTitle'),
      subtitle: language === 'hi' ? 'सत्यापित वैवाहिक रिश्ते' : 'Verified Matches',
    },
    {
      tab: 'directory',
      icon: UserCheck,
      iconWrap: 'bg-amber-50 text-amber-700 border-amber-200',
      chevronHover: 'group-hover:text-amber-700',
      titleHover: 'group-hover:text-amber-700',
      title: t('cardDirectoryTitle'),
      subtitle: language === 'hi' ? 'गोत्र व मूल गाँव अनुसार' : 'By Gotra & Village',
    },
    {
      tab: 'business',
      icon: Briefcase,
      iconWrap: 'bg-emerald-50 text-emerald-600 border-emerald-100',
      chevronHover: 'group-hover:text-emerald-600',
      titleHover: 'group-hover:text-emerald-600',
      title: t('cardBusinessTitle'),
      subtitle: language === 'hi' ? 'समाज व्यवसाय निर्देशिका' : 'Community Businesses',
    },
  ];

  const statItems = [
    {
      tab: 'directory',
      count: stats.membersCount,
      label: language === 'hi' ? 'कुल सदस्य' : 'Members',
      color: 'text-slate-900 group-hover:text-blue-600',
      title: language === 'hi' ? 'सदस्य डायरेक्टरी देखें' : 'View Member Directory',
    },
    {
      tab: 'directory',
      count: stats.villagesCount,
      label: language === 'hi' ? 'मूल गाँव' : 'Villages',
      color: 'text-blue-600 group-hover:underline',
      title: language === 'hi' ? 'गाँव अनुसार डायरेक्टरी देखें' : 'View Village Directory',
    },
    {
      tab: 'matrimony',
      count: stats.matchesCount,
      label: language === 'hi' ? 'विवाह रिश्ते' : 'Matches',
      color: 'text-amber-600 group-hover:underline',
      title: language === 'hi' ? 'वैवाहिक मंच देखें' : 'View Matrimony Platform',
    },
  ];

  const upcomingEvents = [
    {
      month: 'DEC',
      day: '15',
      dateBox: 'bg-blue-600 text-white',
      badge: 'bg-blue-100 text-blue-900',
      hoverBorder: 'hover:border-blue-300',
      category: t('event1Category'),
      title: t('event1Title'),
      location: t('event1Location'),
    },
    {
      month: 'DEC',
      day: '28',
      dateBox: 'ios-btn-gold text-slate-950 border border-amber-300',
      badge: 'bg-amber-100 text-amber-900',
      hoverBorder: 'hover:border-amber-300',
      category: t('event2Category'),
      title: t('event2Title'),
      location: t('event2Location'),
    },
  ];

  return (
    // [GSA-HOM-F-PG-03: Clean & Minimalist Home Layout]
    <div className="space-y-4 max-w-3xl mx-auto pb-6">
      {user?.kycStatus !== 'verified' && (
        <div
          onClick={() => setActiveTab('profile')}
          className="ios-glass-card p-3 sm:p-3.5 bg-amber-50/95 border border-amber-200/90 flex items-center justify-between gap-3 cursor-pointer hover:bg-amber-100/90 transition-all shadow-xs"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse shrink-0" />
            <p className="text-xs font-bold text-amber-950 truncate">
              {language === 'hi'
                ? 'सदस्यता सत्यापन (KYC) अधूरा है — 1-सदस्य गारंटी से तुरंत सत्यापित करें'
                : 'Membership Verification (KYC) Pending — Verify now'}
            </p>
          </div>
          <span className="text-[11px] font-black text-amber-800 flex items-center gap-0.5 shrink-0 bg-white/90 px-2.5 py-1 rounded-xl border border-amber-300 shadow-xs">
            {language === 'hi' ? 'सत्यापित करें' : 'Verify'} <ChevronRight className="w-3 h-3 text-amber-700" />
          </span>
        </div>
      )}

      {/* 4 Core Hub Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
        {hubCards.map((card) => {
          const IconComponent = card.icon;
          return (
            <div
              key={card.tab}
              onClick={() => setActiveTab(card.tab)}
              className="ios-glass-card p-3 sm:p-3.5 cursor-pointer group hover:scale-[1.01] active:scale-[0.98] transition-all bg-white border-slate-200/80 shadow-xs flex flex-col justify-between"
            >
              <div className="flex items-center justify-between mb-2">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center border group-hover:scale-105 transition-transform ${card.iconWrap}`}>
                  <IconComponent className={`w-5 h-5 ${card.iconClass || ''}`} />
                </div>
                <ChevronRight className={`w-3.5 h-3.5 text-slate-300 group-hover:translate-x-0.5 transition-all ${card.chevronHover}`} />
              </div>
              <div>
                <h3 className={`font-black text-xs sm:text-sm text-slate-900 transition-colors ${card.titleHover}`}>
                  {card.title}
                </h3>
                <p className="text-[10px] text-slate-500 font-medium mt-0.5 truncate">{card.subtitle}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Community Statistics Bar */}
      <div className="ios-glass-card p-3 bg-slate-50/80 border-slate-200/70 shadow-sm">
        <div className="grid grid-cols-3 divide-x divide-slate-200 text-center">
          {statItems.map((item) => (
            <div
              key={item.label}
              onClick={() => setActiveTab(item.tab)}
              className="px-2 cursor-pointer hover:bg-slate-100/70 rounded-xl py-1 transition-colors group"
              title={item.title}
            >
              <span className={`block text-sm sm:text-base font-black transition-colors ${item.color}`}>
                {stats.isLoading ? '...' : formatCount(item.count)}
              </span>
              <span className="block text-[10px] text-slate-500 font-semibold">{item.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Upcoming Events & Notices */}
      <div className="ios-glass-card p-4 sm:p-5 space-y-3 bg-white shadow-sm border-slate-200/80">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <h3 className="font-black text-xs sm:text-sm text-slate-900 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-blue-600" />
            <span>{t('eventsHeader')}</span>
          </h3>
          <span
            onClick={() => setActiveTab('directory')}
            className="text-[11px] font-extrabold text-blue-600 cursor-pointer hover:underline flex items-center gap-0.5"
          >
            {t('viewAll')} <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </div>

        <div className="space-y-2.5">
          {upcomingEvents.map((ev) => (
            <div
              key={ev.title}
              className={`bg-slate-50/90 rounded-2xl p-3 border border-slate-200/70 flex items-center gap-3.5 transition-all ${ev.hoverBorder}`}
            >
              <div className={`rounded-xl p-2 h-fit text-center min-w-[48px] shadow-sm font-black shrink-0 ${ev.dateBox}`}>
                <span className="block text-[9px] font-extrabold uppercase">{ev.month}</span>
                <span className="block text-sm font-black leading-tight">{ev.day}</span>
              </div>
              <div className="space-y-0.5 min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className={`inline-block text-[9.5px] font-extrabold px-2 py-0.2 rounded-full ${ev.badge}`}>
                    {ev.category}
                  </span>
                </div>
                <h4 className="font-extrabold text-xs text-slate-900 truncate">{ev.title}</h4>
                <p className="text-[10px] text-slate-500 flex items-center gap-1 font-medium truncate">
                  <MapPin className="w-3 h-3 text-slate-400 shrink-0" /> {ev.location}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
