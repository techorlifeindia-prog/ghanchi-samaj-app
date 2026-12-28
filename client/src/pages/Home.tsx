// [GSA-HOM-F-PG] - Royal Heritage & Apple Glassmorphism Samaj Home Screen Component
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Users, Heart, Briefcase, Calendar, ChevronRight, MapPin, UserCheck, X, Search, Sparkles, ShieldCheck, CreditCard, Share2, PencilLine, UserPlus, Download } from 'lucide-react';
import { InviteMemberModal } from '../components/profile/PeerVouchSection';
import { SmartQrBox } from '../components/common/SmartQrBox';
import { renderDigitalIdCardBlob } from '../components/home/VerifiedIdPassModal';
import { APP_VERSION_CODE, LIVE_ORIGIN, PLAY_STORE_URL } from '../lib/apiBase';
import { useLanguage } from '../context/LanguageContext';
import { useAuth, isAdminRole } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatAnnouncementCategory } from '../components/admin/AdminAnnouncementsTab';
import { SamajHistorySection } from '../components/home/SamajHistorySection';
import { getMemberAvatar } from '../utils/avatarHelper';
import { capitalizeWords, formatCity, formatGotra as formatGotraInLang } from '../data/locationGotraData';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const formatEventBadge = (dateStr?: string) => {
  const d = dateStr ? new Date(dateStr) : null;
  if (!d || Number.isNaN(d.getTime())) return { month: 'DATE', day: '••' };
  return { month: MONTHS[d.getMonth()], day: String(d.getDate()).padStart(2, '0') };
};

interface HomeProps {
  setActiveTab: (tab: string) => void;
  openAIBot?: () => void;
  onQuickSearch?: (tab: 'directory' | 'business', query: string) => void;
}

let cachedStats: { membersCount: number; villagesCount: number; matchesCount: number; businessesCount: number } | null = null;
let cachedEvents: any[] | null = null;

export const Home: React.FC<HomeProps> = ({ setActiveTab, openAIBot, onQuickSearch }) => {
  // [GSA-HOM-F-PG-01: Live Community Stats, Member Profile & Announcements Fetch]
  const { t, language, formatGotra, formatVillage, formatDistrict, formatNameWithGotra } = useLanguage();
  const { user, role } = useAuth();
  const { showToast } = useToast();
  const isHi = language === 'hi';
  const [stats, setStats] = useState(() => cachedStats ? { ...cachedStats, isLoading: false } : { membersCount: 0, villagesCount: 0, matchesCount: 0, businessesCount: 0, isLoading: true });
  const [liveEvents, setLiveEvents] = useState<any[]>(() => cachedEvents || []);
  const [selectedNotice, setSelectedNotice] = useState<any | null>(null);
  const [quickQuery, setQuickQuery] = useState('');
  const [isIdCardOpen, setIsIdCardOpen] = useState(false);
  const [isQrZoomOpen, setIsQrZoomOpen] = useState(false);
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [isExportingCard, setIsExportingCard] = useState(false);
  const [memberProfile, setMemberProfile] = useState<any | null>(null);

  useEffect(() => {
    fetch('/api/community/stats')
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.stats) {
          cachedStats = { businessesCount: 0, ...d.stats };
          setStats({ ...cachedStats!, isLoading: false });
        }
      })
      .catch(() => setStats((p) => ({ ...p, isLoading: false })));

    fetch('/api/announcements')
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.data)) {
          cachedEvents = d.data;
          setLiveEvents(d.data);
        }
      })
      .catch(() => { });
  }, []);

  useEffect(() => {
    const contact = user?.mobile || user?.email || user?.id;
    if (!contact || role === 'super_admin' || user?.id === 'admin-1') return;
    fetch(`/api/auth/current-user?id=${encodeURIComponent(user?.id || '')}&phone=${encodeURIComponent(user?.mobile || '')}&email=${encodeURIComponent(user?.email || '')}`)
      .then((r) => r.json())
      .then((d) => { if (d.success && d.user) setMemberProfile(d.user); })
      .catch(() => { });
  }, [user?.id, user?.mobile, user?.email, role]);

  const formatCount = (n: number) => (n >= 100 ? `${n.toLocaleString()}+` : `${n}`);
  const isVerified = isAdminRole(role) || user?.kycStatus === 'verified';
  const memberCode = user?.memberId || (isAdminRole(role) ? 'GHS-SUP-001' : 'GHS-MEM');
  const rawGotra = memberProfile?.paternalGotra || user?.gotra || '';
  const gotraLabel = rawGotra ? formatGotra(rawGotra) : '';
  const displayName = formatNameWithGotra(memberProfile?.fullName || user?.name || (isHi ? 'सदस्य' : 'Member'), rawGotra) || user?.name || '';
  const cleanHeroBase = [formatGotraInLang(rawGotra, 'hi'), formatGotraInLang(rawGotra, 'en')].filter(Boolean).reduce(
    (acc, g) => acc.replace(new RegExp(`\\s+(?:जी|ji\\s+)?${g.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\s+(?:जी|ji))?$`, 'i'), '').trim(),
    (memberProfile?.fullName || user?.name || '').trim()
  );
  const heroMemberName = capitalizeWords(cleanHeroBase) || (isHi ? 'सदस्य' : 'Member');
  const greetingName = isHi ? (/(जी|ji)$/i.test(heroMemberName) ? heroMemberName : `${heroMemberName} जी`) : heroMemberName;
  const nanihalLabel = memberProfile?.nanihalGotra ? formatGotra(memberProfile.nanihalGotra) : '';
  const fatherLabel = capitalizeWords(String(memberProfile?.fatherName || '').replace(/^(s\/o|d\/o|w\/o|c\/o)\s*/i, '').trim());
  const nativeVillageLabel = [
    memberProfile?.nativeVillage ? formatVillage(memberProfile.nativeVillage) : '',
    memberProfile?.nativeDistrict ? formatDistrict(memberProfile.nativeDistrict) : '',
  ].filter(Boolean).join(', ');
  const currentCityLabel = memberProfile?.currentCity ? formatCity(memberProfile.currentCity, language) : '';
  const businessLabel = memberProfile?.companyName || memberProfile?.professionType || '';
  const mobileLabel = memberProfile?.phone || user?.mobile || '';
  const qrMid = /^GHS-[A-Z0-9]{4,}$/i.test(memberCode) && memberCode !== 'GHS-MEM'
    ? memberCode
    : (mobileLabel || memberProfile?.id || user?.id || memberCode);
  const idCardQrUrl = `${LIVE_ORIGIN}/?qr=id&mid=${encodeURIComponent(qrMid)}`;

  const exportIdCard = async (action: 'download' | 'share') => {
    setIsExportingCard(true);
    try {
      const blob = await renderDigitalIdCardBlob({
        displayName,
        fatherLabel: fatherLabel ? `${isHi ? 'सुपुत्र:' : 'S/o:'} ${fatherLabel}` : '',
        memberCode,
        verifiedLabel: isVerified ? (isHi ? 'सत्यापित' : 'Verified') : (isHi ? 'लंबित' : 'Pending'),
        mobileLabel,
        photoUrl: getMemberAvatar(memberProfile?.photoUrl || user?.photoUrl, 'M', user?.name),
        qrUrl: idCardQrUrl,
        fields: idCardFields,
        headerTitle: isHi ? '🚩 क्षत्रिय घाँची समाज • डिजिटल पहचान पत्र' : '🚩 Kshatriya Ghanchi Samaj • Digital ID',
        footerTag: isHi ? '🛡️ सत्यापित डिजिटल पहचान पत्र  •  QR स्कैन कर सत्यापित करें' : '🛡️ Verified Digital ID  •  Scan QR to Verify',
      });
      if (!blob) throw new Error('Canvas unavailable');

      const fileName = `Ghanchi-ID-${memberCode}.png`;
      if (action === 'share') {
        const file = new File([blob], fileName, { type: 'image/png' });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title: displayName, text: `${displayName} (${memberCode})\n${idCardQrUrl}` });
          return;
        }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast(isHi ? '🖼️ डिजिटल ID कार्ड इमेज गैलरी में सेव हो गई!' : '🖼️ Digital ID Card PNG saved!', 'success');
    } catch {
      if (action === 'share' && navigator.share) {
        await navigator.share({ title: displayName, text: `${displayName} (${memberCode})\n${idCardQrUrl}` }).catch(() => { });
      }
    } finally {
      setIsExportingCard(false);
    }
  };

  const idCardFields = [
    { label: isHi ? 'गोत्र / ननिहाल' : 'Gotra / Nanihal', value: [gotraLabel, nanihalLabel ? `(${isHi ? 'ननिहाल' : 'Mat'}: ${nanihalLabel})` : ''].filter(Boolean).join(' ') || '—' },
    { label: isHi ? 'मूल गाँव' : 'Native Village', value: nativeVillageLabel || '—' },
    { label: isHi ? 'वर्तमान शहर' : 'Current City', value: currentCityLabel || '—' },
    { label: isHi ? 'व्यवसाय / कार्य' : 'Business / Work', value: businessLabel || '—' },
  ];

  const triggerSearch = (tab: 'directory' | 'business') => {
    const q = quickQuery.trim();
    if (onQuickSearch) onQuickSearch(tab, q);
    else setActiveTab(tab);
  };

  // [GSA-HOM-F-PG-02: Apple Compact Bento Hub Config (Zero Duplicate Numbers)]
  const matchLabel = stats.matchesCount === 1 ? (isHi ? '1 रिश्ता' : '1 Match') : `${stats.matchesCount} ${isHi ? 'रिश्ते' : 'Matches'}`;
  const hubCards = [
    {
      tab: 'family', icon: Users, badgeCls: 'bg-blue-50 text-blue-700 border-blue-200/70',
      iconBox: 'bg-blue-600/10 text-blue-600 border-blue-200/60', hover: 'group-hover:text-blue-600',
      badge: isHi ? 'पीढ़ियां' : 'Lineage', title: t('cardFamilyTitle'), sub: isHi ? 'पारिवारिक वृक्ष व वंश' : 'Family Tree',
    },
    {
      tab: 'matrimony', icon: Heart, iconCls: 'fill-rose-500 text-rose-500', badgeCls: 'bg-rose-50 text-rose-700 border-rose-200/70',
      iconBox: 'bg-rose-500/10 text-rose-600 border-rose-200/60', hover: 'group-hover:text-rose-600',
      badge: stats.isLoading ? '...' : matchLabel, title: t('cardMatrimonyTitle'), sub: isHi ? 'सत्यापित बायोडाटा' : 'Verified Matches',
    },
    {
      tab: 'directory', icon: UserCheck, badgeCls: 'bg-amber-50 text-amber-800 border-amber-200/80',
      iconBox: 'bg-amber-500/10 text-amber-700 border-amber-200/70', hover: 'group-hover:text-amber-700',
      badge: stats.isLoading ? '...' : `${formatCount(stats.membersCount)} • ${stats.villagesCount} ${isHi ? 'गाँव' : 'Vil'}`,
      title: t('cardDirectoryTitle'), sub: isHi ? 'गोत्र व मूल गाँव' : 'Gotra & Village',
    },
    {
      tab: 'business', icon: Briefcase, badgeCls: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
      iconBox: 'bg-emerald-500/10 text-emerald-600 border-emerald-200/60', hover: 'group-hover:text-emerald-600',
      badge: stats.isLoading ? '...' : `${formatCount(stats.businessesCount)} ${isHi ? 'व्यापार' : 'Biz'}`,
      title: t('cardBusinessTitle'), sub: isHi ? 'समाज के व्यवसाय' : 'Businesses',
    },
  ];

  const [appUpdate, setAppUpdate] = useState<{ latestVersionCode: number; latestVersionName: string; playStoreUrl: string } | null>(null);

  useEffect(() => {
    fetch('/api/app-version').then((r) => r.json()).then((d) => {
      if (d?.success && d.latestVersionCode > APP_VERSION_CODE) {
        setAppUpdate({ latestVersionCode: d.latestVersionCode, latestVersionName: d.latestVersionName, playStoreUrl: d.playStoreUrl || PLAY_STORE_URL });
      }
    }).catch(() => {});
  }, []);

  return (
    // [GSA-HOM-F-PG-03: Ultra-Compact Apple Glass Home Layout]
    <div className="space-y-2.5 sm:space-y-3 max-w-3xl mx-auto pb-24 sm:pb-8">
      {appUpdate && (
        <a href={appUpdate.playStoreUrl} target="_blank" rel="noreferrer" className="bg-emerald-50/95 border border-emerald-300 rounded-2xl px-3 py-2 flex items-center justify-between gap-2 hover:bg-emerald-100/90 shadow-2xs">
          <p className="text-[11px] font-black text-emerald-950 truncate">
            {isHi ? `🔄 नया ऐप अपडेट v${appUpdate.latestVersionName} उपलब्ध है` : `🔄 New Update v${appUpdate.latestVersionName} Available`}
          </p>
          <span className="text-[10.5px] font-black text-white bg-emerald-600 px-2.5 py-0.5 rounded-lg shrink-0">
            {isHi ? 'अपडेट करें' : 'Update'}
          </span>
        </a>
      )}
      {!isVerified && (
        <div onClick={() => setActiveTab('profile')} className="bg-amber-50/95 border border-amber-200/90 rounded-2xl px-3 py-2 flex items-center justify-between gap-2 cursor-pointer hover:bg-amber-100/90 shadow-2xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
            <p className="text-[11px] font-bold text-amber-950 truncate">
              {isHi ? 'सदस्यता सत्यापन (KYC) अधूरा है — तुरंत सत्यापित करें' : 'KYC Verification Pending — Verify now'}
            </p>
          </div>
          <span className="text-[10.5px] font-black text-amber-900 flex items-center gap-0.5 shrink-0 bg-white px-2 py-0.5 rounded-lg border border-amber-300">
            {isHi ? 'सत्यापित करें' : 'Verify'} <ChevronRight className="w-3 h-3" />
          </span>
        </div>
      )}

      {/* Slim Royal Navy-Gold Greeting Strip (No Header Duplication) */}
      <section className="rounded-2xl px-3.5 py-2.5 bg-gradient-to-r from-[#0f1f3d] via-[#172e57] to-[#1e3a6e] text-white border border-amber-400/35 shadow-sm flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-extrabold tracking-tight truncate">
            {isHi ? `जय साँवलाजी री, ${greetingName}` : `Jay Savlaji Ri, ${greetingName}`}
          </p>
          <p className="text-[11px] text-slate-200/85 font-medium truncate mt-0.5">
            {[gotraLabel ? `${gotraLabel} ${isHi ? 'गोत्र' : 'Gotra'}` : '', user?.mobile || ''].filter(Boolean).join(' • ') || (isHi ? 'डिजिटल समाज परिवार मंच' : 'Digital Samaj Portal')}
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {isVerified && Boolean(memberProfile?.phone || user?.mobile) && (
            <button
              type="button"
              onClick={() => setIsInviteOpen(true)}
              className="px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 font-black text-[11px] active:scale-95 transition-all flex items-center gap-1"
              title={isHi ? 'मोबाइल नंबर लॉक्ड WhatsApp आमंत्रण भेजें' : 'Send WhatsApp Invite'}
            >
              <UserPlus className="w-3.5 h-3.5 text-amber-300" />
              <span>{isHi ? 'जोड़ें' : 'Invite'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => { setIsQrZoomOpen(false); setIsIdCardOpen(true); }}
            className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-300 to-amber-400 text-slate-950 font-black text-[11px] shadow-xs hover:brightness-105 active:scale-95 transition-all flex items-center gap-1"
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>{isHi ? 'डिजिटल ID' : 'ID Card'}</span>
          </button>
        </div>
      </section>

      {/* Apple Spotlight Quick Search Pill */}
      <form
        onSubmit={(e) => { e.preventDefault(); triggerSearch('directory'); }}
        className="bg-white/90 backdrop-blur-md rounded-2xl border border-slate-200/80 px-3 py-1.5 shadow-2xs flex items-center gap-2 focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100 transition-all"
      >
        <Search className="w-4 h-4 text-slate-400 shrink-0" />
        <input
          type="text"
          value={quickQuery}
          onChange={(e) => setQuickQuery(e.target.value)}
          placeholder={isHi ? 'नाम, गाँव, गोत्र या व्यापार खोजें...' : 'Search name, village, gotra or shop...'}
          className="w-full text-[11px] sm:text-xs placeholder:text-[10.5px] sm:placeholder:text-xs font-semibold text-slate-800 placeholder:text-slate-400 bg-transparent outline-none py-0.5"
        />
        {quickQuery.trim() ? (
          <div className="flex items-center gap-1 shrink-0">
            <button type="submit" className="px-2.5 py-1 rounded-xl bg-blue-600 text-white text-[11px] font-extrabold">
              {isHi ? 'सदस्य' : 'People'}
            </button>
            <button type="button" onClick={() => triggerSearch('business')} className="px-2.5 py-1 rounded-xl bg-emerald-600 text-white text-[11px] font-extrabold">
              {isHi ? 'व्यापार' : 'Shop'}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => openAIBot?.()}
            className="shrink-0 px-2.5 py-1 rounded-xl bg-indigo-50/90 border border-indigo-200/80 text-indigo-700 text-[11px] font-extrabold flex items-center gap-1 hover:bg-indigo-100 transition-colors"
          >
            <Sparkles className="w-3 h-3" />
            <span>{isHi ? 'AI मित्र' : 'AI Guide'}</span>
          </button>
        )}
      </form>

      {/* Compact Apple 2x2 Bento Grid (Subtle Squircles + Integrated Live Counts) */}
      <div className="grid grid-cols-2 gap-2.5">
        {hubCards.map(({ tab, icon: Icon, iconCls, badgeCls, iconBox, hover, badge, title, sub }) => (
          <div
            key={tab}
            onClick={() => setActiveTab(tab)}
            className="bg-white/95 backdrop-blur-xl rounded-2xl p-3 border border-slate-200/80 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)] hover:shadow-md hover:border-slate-300 cursor-pointer group active:scale-[0.98] transition-all flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between gap-1.5">
              <div className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${iconBox}`}>
                <Icon className={`w-4 h-4 ${iconCls || ''}`} />
              </div>
              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border truncate ${badgeCls}`}>{badge}</span>
            </div>
            <div className="min-w-0">
              <h3 className={`font-extrabold text-xs sm:text-sm text-slate-900 truncate transition-colors ${hover}`}>{title}</h3>
              <p className="text-[10.5px] text-slate-500 font-medium truncate">{sub}</p>
            </div>
          </div>
        ))}
      </div>

      <SamajHistorySection />

      {/* Upcoming Announcements Card */}
      <div className="bg-white/95 backdrop-blur-xl rounded-2xl p-3.5 space-y-2.5 shadow-xs border border-slate-200/80">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <h3 className="font-extrabold text-xs sm:text-sm text-slate-900 flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-blue-600" /><span>{t('eventsHeader')}</span>
          </h3>
          <span onClick={() => setActiveTab('directory')} className="text-[11px] font-extrabold text-blue-600 cursor-pointer hover:underline flex items-center gap-0.5">
            {t('viewAll')} <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </div>

        <div className="space-y-2">
          {liveEvents.length === 0 ? (
            <p className="text-center text-xs text-slate-400 py-2 font-medium">{isHi ? 'फिलहाल कोई आगामी सूचना नहीं है' : 'No upcoming announcements'}</p>
          ) : liveEvents.map((ev, idx) => {
            const { month, day } = formatEventBadge(ev.eventDate);
            const isAlt = idx % 2 === 1;
            return (
              <div key={ev.id || ev.title} onClick={() => setSelectedNotice(ev)} className={`bg-slate-50/90 rounded-xl p-2.5 border border-slate-200/70 flex items-start gap-3 transition-all cursor-pointer ${isAlt ? 'hover:border-amber-300' : 'hover:border-blue-300'}`}>
                <div className={`rounded-xl px-2 py-1.5 h-fit text-center min-w-[44px] shadow-2xs font-black shrink-0 ${isAlt ? 'ios-btn-gold text-slate-950 border border-amber-300' : 'bg-blue-600 text-white'}`}>
                  <span className="block text-[9px] font-extrabold uppercase">{month}</span>
                  <span className="block text-sm font-black leading-tight">{day}</span>
                </div>
                <div className="space-y-0.5 min-w-0 flex-1">
                  <span className={`inline-block text-[9.5px] font-extrabold px-2 py-0.2 rounded-full ${isAlt ? 'bg-amber-100 text-amber-900' : 'bg-blue-100 text-blue-900'}`}>
                    {formatAnnouncementCategory(ev.category, language)}
                  </span>
                  <h4 className="font-extrabold text-xs text-slate-900 truncate">{ev.title}</h4>
                  {ev.location && (
                    <p className="text-[10.5px] text-slate-500 flex items-center gap-1 font-medium truncate">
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

      {/* [GSA-HOM-F-PG-04: Rich Digital Samaj Member ID & Notice Detail Modals] */}
      {isIdCardOpen && createPortal(
        <div className="fixed inset-0 z-[999] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setIsIdCardOpen(false)}>
          <div className="w-full max-w-sm rounded-3xl bg-gradient-to-br from-[#0f1f3d] via-[#18305a] to-[#112244] text-white p-5 border-2 border-amber-400/70 shadow-2xl space-y-4 relative overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-white/15 pb-2.5">
              <span className="text-xs font-extrabold text-amber-300 tracking-wide">
                {isHi ? 'क्षत्रिय घाँची समाज • डिजिटल ID कार्ड' : 'Kshatriya Ghanchi Samaj • Digital ID'}
              </span>
              <button type="button" onClick={() => setIsIdCardOpen(false)} className="p-1 rounded-lg bg-white/15 hover:bg-white/25">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex flex-col items-center shrink-0 w-[68px]">
                <img
                  src={getMemberAvatar(memberProfile?.photoUrl || user?.photoUrl, 'M', user?.name)}
                  alt={displayName}
                  className="w-14 h-14 rounded-2xl object-cover border-2 border-amber-400 bg-amber-100"
                />
                <span className="mt-1.5 text-[10px] font-black font-mono text-amber-300 tracking-tight leading-none whitespace-nowrap">
                  {memberCode}
                </span>
                <span className={`mt-1 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[9.5px] font-extrabold leading-none border whitespace-nowrap ${isVerified ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40' : 'bg-amber-500/20 text-amber-300 border-amber-400/40'}`}>
                  <ShieldCheck className="w-2.5 h-2.5 shrink-0" /> {isVerified ? (isHi ? 'सत्यापित' : 'Verified') : (isHi ? 'लंबित' : 'Pending')}
                </span>
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <h4 className="text-[16px] font-black truncate leading-tight">{displayName}</h4>
                {fatherLabel && <p className="text-[11.5px] text-slate-200 font-semibold truncate">{isHi ? 'सुपुत्र:' : 'S/o:'} {fatherLabel}</p>}
                {mobileLabel && <p className="text-[11.5px] text-amber-200/90 font-semibold truncate">📞 {mobileLabel}</p>}
              </div>
              <button
                type="button"
                onClick={() => setIsQrZoomOpen((z) => !z)}
                className="shrink-0 bg-white rounded-xl p-1 border-2 border-amber-300 shadow-sm hover:scale-105 transition-transform"
                title={isHi ? 'पहचान सत्यापन QR बड़ा करें' : 'Zoom ID Verification QR'}
              >
                <SmartQrBox value={idCardQrUrl} size={82} />
              </button>
            </div>

            {isQrZoomOpen ? (
              <div className="bg-white text-slate-900 rounded-2xl p-4 flex flex-col items-center text-center gap-2 border border-amber-300">
                <SmartQrBox value={idCardQrUrl} size={220} />
                <p className="text-[11px] font-black text-slate-900">
                  {isHi ? '🛡️ डिजिटल ID सत्यापन QR (स्कैन कर पहचान जाँचें)' : '🛡️ Live Verified Digital ID QR'}
                </p>
                <button type="button" onClick={() => setIsQrZoomOpen(false)} className="text-[11px] font-bold text-blue-700 underline">
                  {isHi ? 'कार्ड विवरण पर लौटें' : 'Back to Card Details'}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {idCardFields.map((f) => (
                  <div key={f.label} className="bg-white/10 rounded-xl px-2.5 py-2 border border-white/10">
                    <span className="block text-[10px] text-amber-200/80 font-bold">{f.label}</span>
                    <span className="block text-xs text-white font-extrabold truncate mt-0.5">{f.value}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => { setIsIdCardOpen(false); setActiveTab('profile'); }}
                className="py-2 px-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold flex items-center justify-center gap-1 border border-white/15 transition-colors"
              >
                <PencilLine className="w-3.5 h-3.5 shrink-0" />
                <span>{isHi ? 'सुधारें' : 'Edit'}</span>
              </button>
              <button
                type="button"
                disabled={isExportingCard}
                onClick={() => exportIdCard('download')}
                className="py-2 px-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold flex items-center justify-center gap-1 border border-white/15 transition-colors disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                <span>{isHi ? 'सेव PNG' : 'Save PNG'}</span>
              </button>
              <button
                type="button"
                disabled={isExportingCard}
                onClick={() => exportIdCard('share')}
                className="py-2 px-2 rounded-xl bg-gradient-to-r from-amber-300 to-amber-500 text-slate-950 text-[11px] font-black flex items-center justify-center gap-1 shadow-sm hover:brightness-105 transition-all disabled:opacity-50"
              >
                <Share2 className="w-3.5 h-3.5 shrink-0" />
                <span>{isHi ? 'शेयर' : 'Share'}</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {selectedNotice && createPortal(
        <div className="fixed inset-0 z-[999] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-3" onClick={() => setSelectedNotice(null)}>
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
        </div>,
        document.body
      )}
      <InviteMemberModal
        isOpen={isInviteOpen}
        onClose={() => setIsInviteOpen(false)}
        userPhone={memberProfile?.phone || user?.mobile}
      />
    </div>
  );
};
