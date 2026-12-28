// [GSA-BIZ-F-PG: Community Business Directory Page Connected to Live Member DB]
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Briefcase, ChevronDown, MapPin, Phone, Plus, Store, X, CheckCircle2, Search, ShieldCheck, MessageCircle, User, Users, Edit3, Trash2, Share2, Navigation } from 'lucide-react';
import { prepareBilingualQuery, scoreBilingualFields } from '@shared/types';
import { useLanguage } from '../context/LanguageContext';
import { useAuth, isAdminRole } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import { formatVillage, formatDistrict, formatCity, formatNameWithGotra, capitalizeWords } from '../data/locationGotraData';
import { fetchBusinesses, getCachedBusinesses, fetchCommunityMembers } from '../hooks/useDirectoryMembers';
import { ActionMenu } from '../components/common/ActionMenu';

interface BusinessOwner {
  memberId: string;
  displayOwner: string;
  shortName: string;
  fatherName: string;
  nativeVillage: string;
  nativeLabel: string;
  phone: string;
  verified: boolean;
}

interface BusinessItem {
  id: string; memberId: string; isExtraShop: boolean; branchCount: number;
  title: string; owner: string; rawOwner: string; fatherName: string; category: string;
  city: string; nativeVillage: string; address: string; placeLabel: string; nativeLabel: string; phone: string; verified: boolean;
  owners: BusinessOwner[]; partnerMemberIds: string[]; explicitPartnerIds: string[]; jointType: 'family' | 'partnership' | null;
}

const CARD_ACCENTS = [
  'border-l-amber-500 hover:border-amber-400',
  'border-l-blue-600 hover:border-blue-400',
  'border-l-indigo-600 hover:border-indigo-400',
  'border-l-rose-500 hover:border-rose-400',
  'border-l-slate-800 hover:border-slate-500',
] as const;

const formatOwnerEntry = (o: any, language: 'hi' | 'en'): BusinessOwner => {
  const isHi = language === 'hi';
  const rawName = capitalizeWords((o.ownerName || '').trim());
  const named = formatNameWithGotra(rawName, o.gotra, language);
  const prefix = o.gender === 'F' ? (isHi ? 'श्रीमती ' : 'Smt. ') : (isHi ? 'श्री ' : 'Shri ');
  const hasPrefix = /^(श्री|श्रीमती|shri|smt\.?)/i.test(named);
  const nativeVillage = o.nativeVillage ? formatVillage(o.nativeVillage, language) : '';
  return {
    memberId: o.memberId,
    displayOwner: o.verified && !hasPrefix ? `${prefix}${named}` : named,
    shortName: rawName.split(' ')[0] || rawName,
    fatherName: String(o.fatherName || '').replace(/^(s\/o|d\/o|w\/o|c\/o)\s*/i, '').trim(),
    nativeVillage,
    nativeLabel: [nativeVillage, o.nativeDistrict ? formatDistrict(o.nativeDistrict, language) : ''].filter(Boolean).join(', '),
    phone: cleanDigits(o.phone),
    verified: Boolean(o.verified),
  };
};

const formatBusinessItems = (list: any[], language: 'hi' | 'en'): BusinessItem[] => {
  const isHi = language === 'hi';
  const collator = new Intl.Collator(isHi ? 'hi' : 'en', { sensitivity: 'base' });
  return list
    .map((b: any) => {
      const rawCity = (b.city || '').trim();
      const city = formatCity(rawCity, language);
      const rawAddress = String(b.address || '').trim();
      const dedupParts = rawAddress
        .split(',')
        .map((s) => s.trim())
        .filter((s, idx, arr) => s && arr.findIndex((x) => x.toLowerCase() === s.toLowerCase()) === idx);
      const address = dedupParts.join(', ').replace(/\b(\w+)\s+\1\b/gi, '$1');
      const lower = address.toLowerCase();
      const cityLower = city.toLowerCase();
      const rawCityLower = rawCity.toLowerCase();
      const hasCity = (cityLower && lower.includes(cityLower)) || (rawCityLower && lower.includes(rawCityLower));
      const addrInCity = Boolean(lower && (cityLower.includes(lower) || rawCityLower.includes(lower)));
      const ownersList: BusinessOwner[] = Array.isArray(b.owners) && b.owners.length > 0
        ? b.owners.map((o: any) => formatOwnerEntry(o, language))
        : [formatOwnerEntry({ memberId: b.memberId || b.id, ownerName: b.ownerName, gotra: b.gotra, gender: b.gender, nativeVillage: b.nativeVillage, nativeDistrict: b.nativeDistrict, fatherName: b.fatherName, phone: b.phone, verified: b.verified }, language)];
      const lead = ownersList[0];
      return {
        id: b.id,
        memberId: b.memberId || b.id,
        isExtraShop: Boolean(b.isExtraShop),
        branchCount: Number(b.branchCount || 1),
        title: b.title,
        owner: lead.displayOwner,
        rawOwner: capitalizeWords((b.ownerName || '').trim()),
        fatherName: lead.fatherName,
        category: b.category || (isHi ? 'सत्यापित व्यापार' : 'Samaj Enterprise'),
        city,
        nativeVillage: lead.nativeVillage,
        address,
        placeLabel: addrInCity ? city : [address, hasCity ? '' : city].filter(Boolean).join(', '),
        nativeLabel: lead.nativeLabel,
        phone: lead.phone,
        verified: ownersList.some((o) => o.verified),
        owners: ownersList,
        partnerMemberIds: Array.isArray(b.partnerMemberIds) ? b.partnerMemberIds : ownersList.map((o) => o.memberId),
        explicitPartnerIds: Array.isArray(b.explicitPartnerIds) ? b.explicitPartnerIds : [],
        jointType: b.jointType || null,
      };
    })
    .sort((a, b) => collator.compare(a.title, b.title));
};

const CATEGORIES = [
  'समाज व्यवसाय (General Business)', 'उद्योग / मैन्युफैक्चरिंग (Industries)',
  'कपड़ा / गारमेंट्स (Textiles)', 'दवाइयां / मेडिकल (Pharmacy)',
  'किराणा / तेल घानी (Grocery / Oil)', 'ज्वैलरी / स्वर्णकार (Jewellery)', 'इंजीनियरिंग / आईटी (IT / Tech)',
];

const cleanDigits = (p?: string | null) => (p || '').replace(/[^0-9]/g, '').slice(-10);

export const Business: React.FC<{ initialSearch?: string }> = ({ initialSearch = '' }) => {
  // [GSA-BIZ-F-PG-01: State & Live Member DB Fetch]
  const { language } = useLanguage();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { confirmAction } = useConfirm();
  const isHi = language === 'hi';

  const [businesses, setBusinesses] = useState<BusinessItem[]>(() => {
    const snap = getCachedBusinesses();
    return snap ? formatBusinessItems(snap, language) : [];
  });
  const [isLoading, setIsLoading] = useState(!getCachedBusinesses());
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  useEffect(() => {
    if (initialSearch) setSearchQuery(initialSearch);
  }, [initialSearch]);
  const [selectedCity, setSelectedCityState] = useState(() => { try { return localStorage.getItem('gsa_biz_city') || ''; } catch { return ''; } });
  const [selectedVillage, setSelectedVillageState] = useState(() => { try { return localStorage.getItem('gsa_biz_village') || ''; } catch { return ''; } });
  useEffect(() => { try { localStorage.setItem('gsa_biz_city', selectedCity); localStorage.setItem('gsa_biz_village', selectedVillage); } catch {} }, [selectedCity, selectedVillage]);
  const [visibleLimit, setVisibleLimit] = useState(40);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingBiz, setEditingBiz] = useState<BusinessItem | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [form, setForm] = useState({ title: '', owner: user?.name || '', category: CATEGORIES[0], city: '', address: '', phone: cleanDigits(user?.mobile) });
  const [selectedOwner, setSelectedOwner] = useState<{ id: string; name: string; sub: string } | null>(null);
  const [selectedPartners, setSelectedPartners] = useState<Array<{ id: string; name: string; sub: string }>>([]);
  const [partnerSearch, setPartnerSearch] = useState('');
  const [memberPool, setMemberPool] = useState<any[]>([]);

  const isUuidVal = (v?: string | null) => Boolean(v && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v));

  const openModal = (b?: BusinessItem) => {
    setEditingBiz(b || null);
    const selfUuid = !b && isUuidVal(user?.id) ? user!.id : '';
    setForm({
      title: b?.title || '',
      owner: b?.rawOwner || (selfUuid ? user?.name || '' : ''),
      category: b?.category && CATEGORIES.includes(b.category) ? b.category : CATEGORIES[0],
      city: b?.city || '',
      address: b?.address || '',
      phone: b?.phone || (selfUuid ? cleanDigits(user?.mobile) : ''),
    });
    setSelectedOwner(selfUuid ? { id: selfUuid, name: formatNameWithGotra(capitalizeWords(user?.name || ''), user?.gotra, language), sub: '' } : null);
    setSelectedPartners(
      b?.owners && b.owners.length > 1
        ? b.owners.slice(1).map((o) => ({ id: o.memberId, name: o.displayOwner, sub: o.nativeVillage }))
        : []
    );
    setPartnerSearch('');
    fetchCommunityMembers().then(setMemberPool).catch(() => {});
    setIsAddOpen(true);
  };

  const findMatchingMembers = (query: string, excludedIds: Set<string>) => {
    const pq = prepareBilingualQuery(query);
    if (!pq || query.trim().length < 2) return [];
    return memberPool
      .filter((m) => !excludedIds.has(m.id))
      .map((m) => ({
        m,
        score: scoreBilingualFields(pq, { primary: [m.fullName], secondary: [m.fatherName, m.nativeVillage], meta: [m.paternalGotra, m.phone] }),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  };

  const loadBusinesses = async (force = false) => {
    try {
      const list = await fetchBusinesses(force);
      setBusinesses(formatBusinessItems(list, language));
    } catch (err) {
      console.error('Failed to load businesses:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadBusinesses();
    const onUpdated = () => loadBusinesses(true);
    window.addEventListener('gsa:members-updated', onUpdated);
    return () => window.removeEventListener('gsa:members-updated', onUpdated);
  }, [language]);
  useEffect(() => { setVisibleLimit(40); }, [searchQuery, selectedCity, selectedVillage]);

  const loc = isHi ? 'hi' : 'en';
  const collator = useMemo(() => new Intl.Collator(loc, { sensitivity: 'base' }), [loc]);
  const cityOptions = useMemo(() => {
    const pool = selectedVillage ? businesses.filter((b) => b.nativeVillage === selectedVillage) : businesses;
    return Array.from(new Set(pool.map((b) => b.city).filter(Boolean))).sort((a, b) => collator.compare(a, b));
  }, [businesses, selectedVillage, collator]);

  const villageOptions = useMemo(() => {
    const pool = selectedCity ? businesses.filter((b) => b.city === selectedCity) : businesses;
    return Array.from(new Set(pool.flatMap((b) => b.owners.map((o) => o.nativeVillage)).filter(Boolean))).sort((a, b) => collator.compare(a, b));
  }, [businesses, selectedCity, collator]);

  const setSelectedCity = (nextCity: string) => {
    setSelectedCityState(nextCity);
    if (nextCity && selectedVillage && !businesses.some((b) => b.city === nextCity && b.owners.some((o) => o.nativeVillage === selectedVillage))) {
      setSelectedVillageState('');
    }
  };

  const setSelectedVillage = (nextVillage: string) => {
    setSelectedVillageState(nextVillage);
    if (nextVillage && selectedCity && !businesses.some((b) => b.owners.some((o) => o.nativeVillage === nextVillage) && b.city === selectedCity)) {
      setSelectedCityState('');
    }
  };

  const filtered = useMemo(() => {
    const base = (!selectedCity && !selectedVillage)
      ? businesses
      : businesses.filter((b) => (!selectedCity || b.city === selectedCity) && (!selectedVillage || b.owners.some((o) => o.nativeVillage === selectedVillage)));
    const pq = prepareBilingualQuery(searchQuery);
    if (!pq) return base;
    return base
      .map((b) => ({
        b,
        score: scoreBilingualFields(pq, {
          primary: [b.title, b.rawOwner, ...b.owners.map((o) => o.displayOwner)],
          secondary: [b.city, b.address, ...b.owners.map((o) => o.fatherName)],
          meta: [...b.owners.map((o) => o.nativeLabel), ...b.owners.map((o) => o.phone)],
        }),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || collator.compare(a.b.title, b.b.title))
      .map((x) => x.b);
  }, [businesses, searchQuery, selectedCity, selectedVillage, collator]);
  const visibleBusinesses = useMemo(() => filtered.slice(0, visibleLimit), [filtered, visibleLimit]);
  const hasMoreBiz = visibleLimit < filtered.length;

  useEffect(() => {
    if (!hasMoreBiz || !sentinelRef.current) return;
    const io = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) setVisibleLimit((n) => n + 40);
    }, { rootMargin: '250px' });
    io.observe(sentinelRef.current);
    return () => io.disconnect();
  }, [hasMoreBiz]);

  // [GSA-BIZ-F-PG-02: Persist Business to Member Database]
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.owner.trim()) return;
    const confirmed = await confirmAction({
      variant: 'save',
      title: isHi ? 'व्यवसाय सुरक्षित करें?' : 'Save Business Listing?',
      message: isHi ? `क्या आप "${form.title.trim()}" को डेटाबेस में सुरक्षित करना चाहते हैं?` : `Save "${form.title.trim()}" to Database?`,
      confirmText: isHi ? 'हाँ, सुरक्षित करें' : 'Yes, Save',
    });
    if (!confirmed) return;

    setIsSaving(true);
    try {
      const isEdit = Boolean(editingBiz?.id);
      const res = await fetch(isEdit ? `/api/businesses/${editingBiz!.id}` : '/api/businesses', {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memberId: editingBiz?.memberId || selectedOwner?.id || (isUuidVal(user?.id) ? user?.id : undefined),
          isExtraShop: editingBiz?.isExtraShop || false,
          owner: form.owner.trim(),
          name: form.owner.trim(),
          title: form.title.trim(),
          category: form.category,
          city: form.city.trim(),
          businessAddress: form.address.trim(),
          phone: cleanDigits(form.phone),
          gotra: user?.gotra || 'Bhati',
          partnerIds: selectedPartners.map((p) => p.id),
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to save');
      await loadBusinesses(true);
      window.dispatchEvent(new CustomEvent('gsa:members-updated'));
      showToast(isHi ? '✨ व्यवसाय सफलतापूर्वक सुरक्षित हो गया!' : '✨ Business saved!', 'success');
      setIsAddOpen(false);
    } catch (err: any) {
      showToast(err.message || (isHi ? 'सेव करने में समस्या आई' : 'Save failed'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteShop = async (b: BusinessItem) => {
    const ok = await confirmAction({
      variant: 'delete',
      title: isHi ? 'दुकान / व्यवसाय हटाएं?' : 'Delete Business?',
      message: isHi ? `क्या आप "${b.title}" को व्यापार निर्देशिका से हटाना चाहते हैं? (सदस्य प्रोफ़ाइल सुरक्षित रहेगी)` : `Remove "${b.title}" from business directory?`,
      confirmText: isHi ? 'हाँ, हटाएं' : 'Yes, Remove',
    });
    if (!ok) return;
    try {
      const res = await fetch(`/api/businesses/${b.id}?extra=${b.isExtraShop ? 1 : 0}`, { method: 'DELETE' });
      const data = await res.json();
      if (!data.success) throw new Error('Delete failed');
      await loadBusinesses(true);
      window.dispatchEvent(new CustomEvent('gsa:members-updated'));
      showToast(isHi ? 'व्यवसाय हटा दिया गया' : 'Business removed', 'info');
    } catch {
      showToast(isHi ? 'हटाने में समस्या आई' : 'Delete failed', 'error');
    }
  };

  const shareBusiness = (b: BusinessItem, ownerSummary: string) => {
    const text = `🏪 *${b.title}*\n👤 ${ownerSummary}${b.placeLabel ? `\n📍 ${b.placeLabel}` : ''}${b.phone ? `\n📞 ${b.phone}` : ''}\n— ${isHi ? 'श्री क्षत्रिय घाँची समाज निर्देशिका' : 'Kshatriya Ghanchi Samaj'}`;
    if (navigator.share) return navigator.share({ title: b.title, text }).catch(() => {});
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noreferrer');
  };

  const renderCallWa = (phoneNum: string, mapQuery?: string) => (
    <div className="flex items-center gap-1.5 shrink-0">
      {mapQuery && (
        <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`} target="_blank" rel="noreferrer" title={isHi ? 'मैप देखें' : 'Open Map'} className="p-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/80 transition-colors">
          <Navigation className="w-3 h-3" />
        </a>
      )}
      <a href={`tel:${phoneNum}`} className="px-2.5 py-1 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/80 text-[11px] font-extrabold flex items-center gap-1 transition-colors"><Phone className="w-3 h-3" /><span>{isHi ? 'कॉल' : 'Call'}</span></a>
      <a href={`https://wa.me/91${phoneNum}`} target="_blank" rel="noreferrer" className="px-2.5 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 text-[11px] font-extrabold flex items-center gap-1 transition-colors"><MessageCircle className="w-3 h-3" /><span>WhatsApp</span></a>
    </div>
  );

  const inputCls = 'w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-bold focus:ring-2 focus:ring-emerald-500';
  const fields: Array<{ key: keyof typeof form; hi: string; en: string; phHi: string; phEn: string; type?: string; req?: boolean }> = [
    { key: 'title', hi: 'व्यवसाय / फ़र्म का नाम *', en: 'Business / Firm Name *', phHi: 'उदा: बालाजी इंटरप्राइजेज', phEn: 'Ex: Balaji Enterprises', req: true },
    { key: 'owner', hi: 'मालिक का नाम (समाज सदस्य) *', en: 'Owner Name (Samaj Member) *', phHi: 'नाम या मोबाइल से सदस्य चुनें...', phEn: 'Search member by name or phone...', req: true },
    { key: 'address', hi: 'व्यवसाय / दुकान का पता', en: 'Business Address', phHi: 'उदा: प्लॉट 12, इंडस्ट्रियल एरिया', phEn: 'Ex: Plot 12, Industrial Area' },
    { key: 'city', hi: 'व्यापार शहर', en: 'Business City', phHi: 'उदा: दिल्ली / जयपुर / हैदराबाद', phEn: 'Ex: Delhi / Jaipur / Hyderabad' },
    { key: 'phone', hi: 'मोबाइल / WhatsApp नंबर', en: 'Mobile / WhatsApp', phHi: '10 अंकों का मोबाइल नंबर', phEn: '10-digit mobile number', type: 'tel' },
  ];

  return (
    <div className="space-y-3.5 max-w-6xl mx-auto pb-24">
      {/* [GSA-BIZ-F-PG-03: Header & Live Search Filter Bar] */}
      <div className="ios-glass-card p-3.5 sm:p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-200 shrink-0"><Briefcase className="w-4 h-4" /></div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">{isHi ? 'समाज व्यापार निर्देशिका' : 'Business Directory'}</h2>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 shrink-0">{filtered.length}</span>
              </div>
              <p className="text-[10.5px] text-slate-500 font-semibold truncate">{isHi ? 'सदस्य प्रोफ़ाइल व डेटाबेस से स्वतः सिंक' : 'Auto-synced with verified profiles'}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {(searchQuery || selectedCity || selectedVillage) && (
              <button type="button" onClick={() => { setSearchQuery(''); setSelectedCityState(''); setSelectedVillageState(''); }} className="text-[10.5px] font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 px-2 py-1 rounded-xl border border-rose-200 flex items-center gap-1">
                <X className="w-3 h-3" />{isHi ? 'हटाएँ' : 'Reset'}
              </button>
            )}
            <button onClick={() => openModal()} className="ios-btn-gold text-slate-950 font-black px-3 py-1.5 rounded-xl text-xs flex items-center gap-1 shadow-xs border border-amber-300 shrink-0 active:scale-95">
              <Plus className="w-3.5 h-3.5 stroke-[3]" /><span>{isHi ? 'व्यवसाय जोड़ें' : 'Add Business'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="relative col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder={isHi ? 'व्यापार, फर्म, पिता या मालिक खोजें...' : 'Search business, father or owner...'} className="w-full bg-white/85 border border-slate-200 rounded-xl pl-8 pr-3 py-1.5 text-[11px] sm:text-xs placeholder:text-[10.5px] sm:placeholder:text-xs text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500" />
          </div>
          <select value={selectedCity} onChange={(e) => setSelectedCity(e.target.value)} className="col-span-1 bg-white/85 border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-800 font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 truncate">
            <option value="">{isHi ? 'सभी शहर' : 'All Cities'}</option>
            {cityOptions.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={selectedVillage} onChange={(e) => setSelectedVillage(e.target.value)} className="col-span-1 bg-white/85 border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-800 font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 truncate">
            <option value="">{isHi ? 'सभी मूल गाँव' : 'All Villages'}</option>
            {villageOptions.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </div>
      </div>

      {/* [GSA-BIZ-F-PG-04: Visiting Card Style Business Grid] */}
      {isLoading ? (
        <div className="flex justify-center py-12"><div className="animate-spin w-7 h-7 border-4 border-emerald-500 border-t-transparent rounded-full" /></div>
      ) : filtered.length === 0 ? (
        <div className="ios-glass-card p-8 text-center space-y-2"><Store className="w-9 h-9 text-slate-300 mx-auto" /><p className="text-xs font-bold text-slate-600">{isHi ? 'कोई व्यवसाय दर्ज नहीं मिला।' : 'No businesses listed yet.'}</p></div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {visibleBusinesses.map((b, idx) => {
              const myPhone = cleanDigits(user?.mobile);
              const canEdit = isAdminRole(user?.role) || b.partnerMemberIds.includes(user?.id || '') || (Boolean(myPhone) && b.owners.some((o) => o.phone === myPhone));
              const distinctPhones = b.owners.filter((o, idx, arr) => o.phone && arr.findIndex((x) => x.phone === o.phone) === idx);
              const allVillagesSame = b.owners.every((o) => o.nativeLabel === b.owners[0]?.nativeLabel);
              const sharedFather = b.jointType === 'family' && b.owners[0]?.fatherName ? b.owners[0].fatherName : '';
              const ownerSummary = b.owners.length > 1
                ? b.owners.map((o) => `${o.displayOwner}${!allVillagesSame && o.nativeVillage ? ` (${o.nativeVillage})` : ''}`).join(isHi ? ' एवं ' : ' & ')
                : b.owner;

              return (
            <div key={b.id} className={`bg-white/95 backdrop-blur-xl rounded-[20px] border border-slate-200/80 border-l-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.1)] p-3 space-y-2 transition-all ${CARD_ACCENTS[idx % CARD_ACCENTS.length]}`}>
              {/* Compact 1-Row Header: Firm Title + Inline Badge + Share/Menu */}
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-black text-[14.5px] sm:text-base text-slate-900 tracking-tight leading-snug min-w-0 flex-1 flex items-center gap-1.5 flex-wrap">
                  <span>{b.title}</span>
                  {b.verified && <CheckCircle2 className="w-4 h-4 text-emerald-500 fill-emerald-100 shrink-0" aria-label={isHi ? 'सत्यापित व्यापार' : 'Verified Business'} />}
                </h3>
                <div className="flex items-center gap-1 shrink-0 flex-wrap justify-end">
                  {b.jointType === 'family' && (
                    <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-900 border border-amber-200 text-[9.5px] font-extrabold px-2 py-0.5 rounded-full">
                      <Users className="w-2.5 h-2.5 text-amber-700" />{isHi ? 'संयुक्त परिवार उद्यम' : 'Family Enterprise'}
                    </span>
                  )}
                  {b.jointType === 'partnership' && (
                    <span className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-800 border border-indigo-200 text-[9.5px] font-extrabold px-2 py-0.5 rounded-full">
                      🤝 {isHi ? `संयुक्त साझेदारी (${b.owners.length} साझेदार)` : `Joint Partnership (${b.owners.length})`}
                    </span>
                  )}
                  {!b.jointType && !/सत्यापित व्यापार|samaj enterprise/i.test(b.category) && (
                    <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9.5px] font-extrabold px-2 py-0.5 rounded-full">{b.category}</span>
                  )}
                  {b.branchCount > 1 && (
                    <button type="button" onClick={() => setSearchQuery(b.rawOwner)} title={isHi ? 'इस मालिक के सभी व्यवसाय देखें' : 'Show all businesses of this owner'} className="inline-flex items-center gap-0.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[9.5px] font-extrabold px-2 py-0.5 rounded-full transition-colors">
                      🏪 {b.branchCount} {isHi ? 'व्यवसाय' : 'Firms'}
                    </button>
                  )}
                  <button type="button" onClick={() => shareBusiness(b, ownerSummary)} title={isHi ? 'विज़िटिंग कार्ड शेयर करें' : 'Share Business Card'} className="p-1.5 rounded-xl bg-slate-100/90 hover:bg-slate-200/80 text-slate-600 transition-colors">
                    <Share2 className="w-3.5 h-3.5" />
                  </button>
                  {canEdit && (
                    <ActionMenu
                      size="sm"
                      title={isHi ? 'अन्य विकल्प' : 'More actions'}
                      items={[
                        { label: isHi ? 'व्यवसाय संपादित करें' : 'Edit Business', icon: <Edit3 className="w-3.5 h-3.5 text-amber-700" />, onClick: () => openModal(b) },
                        ...(b.isExtraShop ? [{ label: isHi ? 'व्यवसाय हटाएं' : 'Remove Business', icon: <Trash2 className="w-3.5 h-3.5" />, onClick: () => handleDeleteShop(b), variant: 'danger' as const }] : []),
                      ]}
                    />
                  )}
                </div>
              </div>

              {/* Frosted Details Strip: Clickable Maps + Owner */}
              <div className="bg-slate-50/85 border border-slate-100 rounded-2xl px-3 py-2 space-y-1 text-xs font-semibold text-slate-700">
                {b.placeLabel && (
                  <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${b.title} ${b.placeLabel}`)}`} target="_blank" rel="noreferrer" className="flex items-start gap-1.5 text-slate-600 hover:text-blue-700 hover:underline font-normal">
                    <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                    <span>{b.placeLabel}</span>
                  </a>
                )}
                <p className="flex items-start gap-1.5 text-slate-600 leading-snug">
                  <User className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-900">{ownerSummary}</strong>
                    {(b.owners.length === 1 ? b.fatherName : sharedFather) && <span className="text-slate-700"> ({isHi ? 'सुपुत्र:' : 'S/o'} {b.owners.length === 1 ? b.fatherName : sharedFather})</span>}
                    {allVillagesSame && b.nativeLabel ? <span className="text-slate-500"> • {b.nativeLabel}</span> : ''}
                  </span>
                </p>
              </div>

              {/* iPhone Tinted Action Dock */}
              <div className="space-y-1.5 pt-0.5">
                {distinctPhones.length > 1 ? (
                  distinctPhones.map((o) => (
                    <div key={o.memberId} className="flex items-center justify-between gap-2 text-xs">
                      <a href={`tel:${o.phone}`} className="font-mono font-extrabold text-slate-800 hover:text-blue-700 truncate">
                        <span className="font-sans text-slate-600 font-bold mr-1">{o.shortName}:</span>{o.phone.slice(0, 5)}-{o.phone.slice(5)}
                      </a>
                      {renderCallWa(o.phone)}
                    </div>
                  ))
                ) : b.phone ? (
                  <div className="flex items-center justify-between gap-2">
                    <a href={`tel:${b.phone}`} className="text-xs font-mono font-extrabold text-slate-800 hover:text-blue-700 bg-slate-100/80 px-2.5 py-1 rounded-xl border border-slate-200/70">
                      {b.phone.slice(0, 5)}-{b.phone.slice(5)}
                    </a>
                    {renderCallWa(b.phone, b.placeLabel ? `${b.title} ${b.placeLabel}` : undefined)}
                  </div>
                ) : <p className="text-[11px] text-slate-400 font-semibold w-full text-center">{isHi ? 'संपर्क नंबर उपलब्ध नहीं' : 'Contact unavailable'}</p>}
              </div>
            </div>
              );
            })}
          </div>
          {hasMoreBiz && (
            <div ref={sentinelRef} className="flex justify-center pt-2">
              <button type="button" onClick={() => setVisibleLimit((n) => n + 40)} className="px-4 py-2 rounded-xl bg-white/90 hover:bg-white border border-slate-200 text-xs font-extrabold text-emerald-700 shadow-2xs flex items-center gap-1.5">
                <ChevronDown className="w-4 h-4" />
                <span>{isHi ? `और व्यवसाय दिखाएँ (${visibleBusinesses.length}/${filtered.length})` : `Load More (${visibleBusinesses.length}/${filtered.length})`}</span>
              </button>
            </div>
          )}
        </>
      )}

      {/* [GSA-BIZ-F-PG-05: Add / Edit Business Modal with Joint Partner Selector] */}
      {isAddOpen && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/70 backdrop-blur-md p-4">
          <div className="ios-glass-card w-full max-w-md bg-white p-5 shadow-2xl rounded-3xl border border-slate-200 space-y-3.5 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200/60 pb-2.5">
              <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2"><Store className="w-5 h-5 text-emerald-600" />{isHi ? 'व्यवसाय विवरण दर्ज करें' : 'Business Details'}</h3>
              <button onClick={() => setIsAddOpen(false)} className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-2.5 text-xs font-medium text-slate-700">
              {fields.map((f) => (
                <div key={f.key} className="space-y-1">
                  <label className="block font-bold text-slate-900">{isHi ? f.hi : f.en}</label>
                  <input
                    type={f.type || 'text'}
                    required={f.req}
                    value={form[f.key]}
                    onChange={(e) => {
                      setForm({ ...form, [f.key]: e.target.value });
                      if (f.key === 'owner' && !editingBiz) setSelectedOwner(null);
                    }}
                    placeholder={isHi ? f.phHi : f.phEn}
                    className={inputCls}
                  />
                  {f.key === 'owner' && !editingBiz && selectedOwner && (
                    <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] font-bold">
                      <span className="truncate">✓ {isHi ? 'समाज सदस्य जुड़ा:' : 'Linked Member:'} {selectedOwner.name}{selectedOwner.sub ? ` (${selectedOwner.sub})` : ''}</span>
                      <button type="button" onClick={() => { setSelectedOwner(null); setForm((p) => ({ ...p, owner: '', phone: '' })); }} className="text-rose-600 hover:text-rose-800 shrink-0 font-extrabold">
                        {isHi ? 'बदलें' : 'Change'}
                      </button>
                    </div>
                  )}
                  {f.key === 'owner' && !editingBiz && !selectedOwner && form.owner.trim().length >= 2 && (
                    <div className="max-h-32 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 divide-y divide-slate-200/70">
                      {findMatchingMembers(form.owner, new Set(selectedPartners.map((x) => x.id))).map(({ m }) => {
                        const label = formatNameWithGotra(capitalizeWords(m.fullName || ''), m.paternalGotra, language);
                        const vil = m.nativeVillage ? formatVillage(m.nativeVillage, language) : '';
                        const fName = String(m.fatherName || '').trim();
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              setSelectedOwner({ id: m.id, name: label, sub: vil });
                              setForm((p) => ({ ...p, owner: capitalizeWords(m.fullName || ''), phone: cleanDigits(m.phone) || p.phone }));
                            }}
                            className="w-full text-left px-3 py-1.5 hover:bg-emerald-50 flex items-center justify-between gap-2 text-[11px]"
                          >
                            <span className="truncate font-bold text-slate-800">{label}{fName ? ` (सुपुत्र: ${fName})` : ''}</span>
                            <span className="shrink-0 text-emerald-700 font-extrabold">{vil ? `${vil} • ` : ''}+ {isHi ? 'चुनें' : 'Select'}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
              <div>
                <label className="block font-bold text-slate-900 mb-1">{isHi ? 'श्रेणी' : 'Category'}</label>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputCls}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div className="pt-1 border-t border-slate-100 space-y-1.5">
                <label className="block font-bold text-slate-900">
                  {isHi ? '🤝 संयुक्त साझेदार / भाई जोड़ें (वैकल्पिक)' : '🤝 Add Joint Partner / Co-Owner (Optional)'}
                </label>
                {selectedPartners.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedPartners.map((p) => (
                      <span key={p.id} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-900 text-[11px] font-bold">
                        {p.name}{p.sub ? ` (${p.sub})` : ''}
                        <button type="button" onClick={() => setSelectedPartners((prev) => prev.filter((x) => x.id !== p.id))} className="text-rose-600 hover:text-rose-800 ml-0.5">✕</button>
                      </span>
                    ))}
                  </div>
                )}
                <input
                  type="text"
                  value={partnerSearch}
                  onChange={(e) => setPartnerSearch(e.target.value)}
                  placeholder={isHi ? 'साझेदार का नाम खोजें (उदा: रमेश कुमार)...' : 'Search partner by name (Ex: Ramesh)...'}
                  className={inputCls}
                />
                {partnerSearch.trim().length >= 2 && (
                  <div className="max-h-32 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 divide-y divide-slate-200/70">
                    {(() => {
                      const excluded = new Set([editingBiz?.memberId, selectedOwner?.id, ...selectedPartners.map((x) => x.id)].filter((v): v is string => Boolean(v)));
                      const matches = findMatchingMembers(partnerSearch, excluded);
                      if (matches.length === 0) {
                        return <p className="p-2 text-[11px] text-slate-400 text-center">{isHi ? 'कोई सदस्य नहीं मिला' : 'No member found'}</p>;
                      }
                      return matches.map(({ m }) => {
                        const label = formatNameWithGotra(capitalizeWords(m.fullName || ''), m.paternalGotra, language);
                        const vil = m.nativeVillage ? formatVillage(m.nativeVillage, language) : '';
                        const fName = String(m.fatherName || '').trim();
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              setSelectedPartners((prev) => [...prev, { id: m.id, name: label, sub: vil }]);
                              setPartnerSearch('');
                            }}
                            className="w-full text-left px-3 py-1.5 hover:bg-emerald-50 flex items-center justify-between gap-2 text-[11px]"
                          >
                            <span className="truncate font-bold text-slate-800">{label}{fName ? ` (सुपुत्र: ${fName})` : ''}</span>
                            <span className="shrink-0 text-emerald-700 font-extrabold">{vil ? `${vil} • ` : ''}+ {isHi ? 'जोड़ें' : 'Add'}</span>
                          </button>
                        );
                      });
                    })()}
                  </div>
                )}
              </div>

              <button type="submit" disabled={isSaving} className="ios-btn-primary w-full py-2.5 rounded-xl text-xs font-bold shadow-md flex items-center justify-center gap-1.5 disabled:opacity-50">
                <CheckCircle2 className="w-4 h-4" />{isSaving ? (isHi ? 'सेव हो रहा है...' : 'Saving...') : (isHi ? 'डेटाबेस में सहेजें' : 'Save to Database')}
              </button>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
