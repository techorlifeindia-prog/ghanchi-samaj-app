// [GSA-BIZ-F-PG: Community Business Directory Page Connected to Live Member DB]
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Briefcase, ChevronDown, MapPin, Phone, Plus, Store, X, CheckCircle2, Search, ShieldCheck, MessageCircle, User, Edit3, Trash2 } from 'lucide-react';
import { prepareBilingualQuery, scoreBilingualFields } from '@shared/types';
import { useLanguage } from '../context/LanguageContext';
import { useAuth, isAdminRole } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import { formatVillage, formatDistrict, formatCity, formatNameWithGotra, capitalizeWords } from '../data/locationGotraData';
import { fetchBusinesses, getCachedBusinesses } from '../hooks/useDirectoryMembers';

interface BusinessItem {
  id: string; memberId: string; isExtraShop: boolean; branchCount: number;
  title: string; owner: string; rawOwner: string; fatherName: string; category: string;
  city: string; nativeVillage: string; address: string; placeLabel: string; nativeLabel: string; phone: string; verified: boolean;
}

const formatBusinessItems = (list: any[], language: 'hi' | 'en'): BusinessItem[] => {
  const isHi = language === 'hi';
  const collator = new Intl.Collator(isHi ? 'hi' : 'en', { sensitivity: 'base' });
  return list
    .map((b: any) => {
      const rawCity = (b.city || '').trim();
      const city = formatCity(rawCity, language);
      const address = (b.address || '').trim();
      const lower = address.toLowerCase();
      const hasCity = (city && lower.includes(city.toLowerCase())) || (rawCity && lower.includes(rawCity.toLowerCase()));
      const rawOwner = capitalizeWords((b.ownerName || '').trim());
      const namedOwner = formatNameWithGotra(rawOwner, b.gotra, language);
      const prefix = b.gender === 'F' ? (isHi ? 'श्रीमती ' : 'Smt. ') : (isHi ? 'श्री ' : 'Shri ');
      const hasPrefix = /^(श्री|श्रीमती|shri|smt\.?)/i.test(namedOwner);
      const nativeVillage = b.nativeVillage ? formatVillage(b.nativeVillage, language) : '';
      return {
        id: b.id,
        memberId: b.memberId || b.id,
        isExtraShop: Boolean(b.isExtraShop),
        branchCount: Number(b.branchCount || 1),
        title: b.title,
        owner: b.verified && !hasPrefix ? `${prefix}${namedOwner}` : namedOwner,
        rawOwner,
        fatherName: String(b.fatherName || '').replace(/^(s\/o|d\/o|w\/o|c\/o)\s*/i, '').trim(),
        category: b.category || (isHi ? 'सत्यापित व्यापार' : 'Samaj Enterprise'),
        city,
        nativeVillage,
        address,
        placeLabel: [address, hasCity ? '' : city].filter(Boolean).join(', '),
        nativeLabel: [nativeVillage, b.nativeDistrict ? formatDistrict(b.nativeDistrict, language) : ''].filter(Boolean).join(', '),
        phone: cleanDigits(b.phone),
        verified: Boolean(b.verified),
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

export const Business: React.FC = () => {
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
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCity, setSelectedCityState] = useState('');
  const [selectedVillage, setSelectedVillageState] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(40);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingBiz, setEditingBiz] = useState<BusinessItem | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [form, setForm] = useState({ title: '', owner: user?.name || '', category: CATEGORIES[0], city: '', address: '', phone: cleanDigits(user?.mobile) });

  const openModal = (b?: BusinessItem) => {
    setEditingBiz(b || null);
    setForm({
      title: b?.title || '',
      owner: b?.rawOwner || user?.name || '',
      category: b?.category && CATEGORIES.includes(b.category) ? b.category : CATEGORIES[0],
      city: b?.city || '',
      address: b?.address || '',
      phone: b?.phone || cleanDigits(user?.mobile),
    });
    setIsAddOpen(true);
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
    return Array.from(new Set(pool.map((b) => b.nativeVillage).filter(Boolean))).sort((a, b) => collator.compare(a, b));
  }, [businesses, selectedCity, collator]);

  const setSelectedCity = (nextCity: string) => {
    setSelectedCityState(nextCity);
    if (nextCity && selectedVillage && !businesses.some((b) => b.city === nextCity && b.nativeVillage === selectedVillage)) {
      setSelectedVillageState('');
    }
  };

  const setSelectedVillage = (nextVillage: string) => {
    setSelectedVillageState(nextVillage);
    if (nextVillage && selectedCity && !businesses.some((b) => b.nativeVillage === nextVillage && b.city === selectedCity)) {
      setSelectedCityState('');
    }
  };

  const filtered = useMemo(() => {
    const base = (!selectedCity && !selectedVillage)
      ? businesses
      : businesses.filter((b) => (!selectedCity || b.city === selectedCity) && (!selectedVillage || b.nativeVillage === selectedVillage));
    const pq = prepareBilingualQuery(searchQuery);
    if (!pq) return base;
    return base
      .map((b) => ({
        b,
        score: scoreBilingualFields(pq, {
          primary: [b.title, b.owner, b.rawOwner],
          secondary: [b.fatherName, b.city, b.address],
          meta: [b.nativeLabel, b.phone],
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
          memberId: editingBiz?.memberId || (user?.id && /^[0-9a-f-]{36}$/i.test(user.id) ? user.id : undefined),
          isExtraShop: editingBiz?.isExtraShop || false,
          owner: form.owner.trim(),
          name: form.owner.trim(),
          title: form.title.trim(),
          category: form.category,
          city: form.city.trim(),
          businessAddress: form.address.trim(),
          phone: cleanDigits(form.phone),
          gotra: user?.gotra || 'Bhati',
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

  const inputCls = 'w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-bold focus:ring-2 focus:ring-emerald-500';
  const fields: Array<{ key: keyof typeof form; hi: string; en: string; ph: string; type?: string; req?: boolean }> = [
    { key: 'title', hi: 'व्यवसाय / फ़र्म का नाम *', en: 'Business / Firm Name *', ph: 'CHAMUNDA INDUSTRIES', req: true },
    { key: 'owner', hi: 'मालिक का नाम *', en: 'Owner Name *', ph: 'श्री Babulal Bhati', req: true },
    { key: 'address', hi: 'व्यवसाय / दुकान का पता', en: 'Business Address', ph: 'उदा: प्लॉट 12, इंडस्ट्रियल एरिया' },
    { key: 'city', hi: 'व्यापार शहर', en: 'Business City', ph: 'हैदराबाद / जोधपुर / पाली' },
    { key: 'phone', hi: 'मोबाइल / WhatsApp नंबर', en: 'Mobile / WhatsApp', ph: '98290XXXXX', type: 'tel' },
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
            <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder={isHi ? 'व्यापार, फर्म, पिता या मालिक खोजें...' : 'Search business, father or owner...'} className="w-full bg-white/85 border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500" />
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
            {visibleBusinesses.map((b) => (
            <div key={b.id} className="ios-glass-card p-4 space-y-2.5 hover:border-emerald-400 transition-all">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-black text-sm sm:text-base text-slate-900 tracking-tight leading-snug">{b.title}</h3>
                <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                  {b.branchCount > 1 && (
                    <span className="inline-flex items-center gap-0.5 bg-blue-50 text-blue-700 border border-blue-200 text-[9.5px] font-extrabold px-1.5 py-0.5 rounded-full">
                      🏪 {b.branchCount} {isHi ? 'दुकानें' : 'Shops'}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                    {b.verified && <ShieldCheck className="w-3 h-3 text-emerald-600" />}{b.category}
                  </span>
                  {(isAdminRole(user?.role) || user?.id === b.memberId || (cleanDigits(user?.mobile) && cleanDigits(user?.mobile) === b.phone)) && (
                    <>
                      <button type="button" onClick={() => openModal(b)} className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200" title={isHi ? 'व्यवसाय संपादित करें' : 'Edit Business'}>
                        <Edit3 className="w-3 h-3" />
                      </button>
                      {b.isExtraShop && (
                        <button type="button" onClick={() => handleDeleteShop(b)} className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200" title={isHi ? 'अतिरिक्त दुकान हटाएं' : 'Remove Branch'}>
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-1 text-xs font-semibold text-slate-700">
                {b.placeLabel && (
                  <p className="flex items-start gap-1.5 text-emerald-800 font-bold">
                    <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{isHi ? `व्यापार स्थान: ${b.placeLabel}` : `Business Place: ${b.placeLabel}`}</span>
                  </p>
                )}
                <p className="flex items-start gap-1.5 text-slate-600 leading-normal">
                  <User className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    {isHi ? 'मालिक:' : 'Owner:'} <strong className="text-slate-900">{b.owner}</strong>
                    {b.fatherName && <span className="text-slate-700"> ({isHi ? 'सुपुत्र:' : 'S/o'} {b.fatherName})</span>}
                    {b.nativeLabel ? <span className="text-slate-500"> • {b.nativeLabel}</span> : ''}
                  </span>
                </p>
              </div>

              <div className="pt-2.5 border-t border-slate-200/70 flex items-center justify-between gap-2">
                {b.phone ? (
                  <>
                    <a href={`tel:${b.phone}`} className="text-xs font-mono font-extrabold text-blue-700 hover:underline flex items-center gap-1">📞 {b.phone.slice(0, 5)}-{b.phone.slice(5)}</a>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <a href={`tel:${b.phone}`} className="px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold flex items-center gap-1 shadow-2xs"><Phone className="w-3 h-3" /><span>{isHi ? 'कॉल' : 'Call'}</span></a>
                      <a href={`https://wa.me/91${b.phone}`} target="_blank" rel="noreferrer" className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 shadow-2xs"><MessageCircle className="w-3 h-3" /><span>WhatsApp</span></a>
                    </div>
                  </>
                ) : <p className="text-[11px] text-slate-400 font-semibold w-full text-center">{isHi ? 'संपर्क नंबर उपलब्ध नहीं' : 'Contact unavailable'}</p>}
              </div>
            </div>
          ))}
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

      {/* [GSA-BIZ-F-PG-05: Add / Edit Business Modal] */}
      {isAddOpen && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/70 backdrop-blur-md p-4">
          <div className="ios-glass-card w-full max-w-md bg-white p-5 shadow-2xl rounded-3xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200/60 pb-3">
              <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2"><Store className="w-5 h-5 text-emerald-600" />{isHi ? 'व्यवसाय विवरण दर्ज करें' : 'Business Details'}</h3>
              <button onClick={() => setIsAddOpen(false)} className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs font-medium text-slate-700">
              {fields.map((f) => (
                <div key={f.key}>
                  <label className="block font-bold text-slate-900 mb-1">{isHi ? f.hi : f.en}</label>
                  <input type={f.type || 'text'} required={f.req} value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} placeholder={f.ph} className={inputCls} />
                </div>
              ))}
              <div>
                <label className="block font-bold text-slate-900 mb-1">{isHi ? 'श्रेणी' : 'Category'}</label>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputCls}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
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
