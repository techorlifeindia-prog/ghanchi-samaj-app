// [GSA-ADM-F-CM-05: Admin Patti / Para & Master Village Manager Component]
import React, { useEffect, useMemo, useState } from 'react';
import { Edit2, Layers, MapPin, Plus, Search, Shield, Trash2, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import {
  DISTRICT_OPTIONS, MasterGotra, MasterPatti, MasterVillage, fetchMasterLocations, formatDistrict, formatGotra, formatVillage,
} from '../../data/locationGotraData';
import { AdminMember } from '../../pages/AdminDashboard';

interface AdminVillagesTabProps {
  isSuperAdmin: boolean;
  actorRole: string;
  membersList: AdminMember[];
  onLocationsChanged?: () => void;
}

export const AdminVillagesTab: React.FC<AdminVillagesTabProps> = ({ isSuperAdmin, actorRole, membersList, onLocationsChanged }) => {
  // [GSA-ADM-F-CM-05.A: State, Sync & Live Counts]
  const { language } = useLanguage();
  const { confirmAction } = useConfirm();
  const { showToast } = useToast();
  const isHi = language === 'hi';

  const [pattis, setPattis] = useState<MasterPatti[]>([]);
  const [villages, setVillages] = useState<MasterVillage[]>([]);
  const [gotras, setGotras] = useState<MasterGotra[]>([]);
  const [selectedPatti, setSelectedPatti] = useState<string>('all');
  const [subSection, setSubSection] = useState<'villages' | 'gotras'>('villages');
  const [search, setSearch] = useState('');
  const [pattiForm, setPattiForm] = useState<{ id?: string; nameHi: string; nameEn: string; district: string } | null>(null);
  const [villageForm, setVillageForm] = useState<{ id?: string; nameHi: string; nameEn: string; district: string; pattiId: string } | null>(null);
  const [gotraForm, setGotraForm] = useState<{ id?: string; nameHi: string; nameEn: string } | null>(null);

  const applyData = (data: { pattis: MasterPatti[]; villages: MasterVillage[]; gotras: MasterGotra[] }) => {
    setPattis(data.pattis);
    setVillages(data.villages);
    setGotras(data.gotras);
  };

  const reload = async () => {
    applyData(await fetchMasterLocations(true));
    onLocationsChanged?.();
  };

  useEffect(() => {
    fetchMasterLocations(true).then(applyData);
  }, []);

  const { pattiCounts, memberCounts, gotraCounts, pattiById } = useMemo(() => {
    const pCounts: Record<string, number> = {};
    villages.forEach((v) => { const k = v.pattiId || 'none'; pCounts[k] = (pCounts[k] || 0) + 1; });
    const mCounts: Record<string, number> = {};
    const gCounts: Record<string, number> = {};
    membersList.forEach((m) => {
      const normV = formatVillage(m.village, 'en').toLowerCase();
      if (normV) mCounts[normV] = (mCounts[normV] || 0) + 1;
      const normG = formatGotra(m.gotra, 'en').toLowerCase();
      if (normG) gCounts[normG] = (gCounts[normG] || 0) + 1;
    });
    return { pattiCounts: pCounts, memberCounts: mCounts, gotraCounts: gCounts, pattiById: new Map(pattis.map((p) => [p.id, p])) };
  }, [pattis, villages, membersList]);

  // [GSA-ADM-F-CM-05.B: Unified Add / Edit / Super-Admin Delete Handlers]
  const mutateLocation = async (url: string, method: 'POST' | 'PUT' | 'DELETE', body?: any, msg?: string) => {
    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', 'x-actor-role': actorRole },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || (isHi ? 'कार्रवाई विफल रही' : 'Action failed'), 'error');
        return false;
      }
      if (msg) showToast(msg, 'success');
      await reload();
      return true;
    } catch {
      showToast(isHi ? 'सर्वर त्रुटि' : 'Server error', 'error');
      return false;
    }
  };

  const saveEntity = async (e: React.FormEvent, kind: 'pattis' | 'villages' | 'gotras', form: any, clear: () => void, labelHi: string) => {
    e.preventDefault();
    if (!form?.nameHi?.trim()) return;
    const isEdit = Boolean(form.id);
    const ok = await mutateLocation(
      isEdit ? `/api/admin/${kind}/${form.id}` : `/api/admin/${kind}`,
      isEdit ? 'PUT' : 'POST',
      form,
      isHi ? (isEdit ? `✅ ${labelHi} अपडेट!` : `✅ नया ${labelHi} जुड़ा!`) : 'Saved!'
    );
    if (ok) clear();
  };

  const handleDelete = async (kind: 'pattis' | 'villages' | 'gotras', id: string, label: string) => {
    if (!isSuperAdmin) return;
    const titleHi = kind === 'pattis' ? 'पट्टी' : kind === 'gotras' ? 'गोत्र' : 'गाँव';
    const ok = await confirmAction({
      variant: 'delete',
      title: isHi ? `${titleHi} हटाएँ?` : 'Delete Entry?',
      message: isHi ? `क्या आप "${label}" को मास्टर सूची से हटाना चाहते हैं?` : `Delete "${label}" from master list?`,
      confirmText: isHi ? 'हाँ, हटाएँ' : 'Delete',
    });
    if (!ok) return;
    await mutateLocation(`/api/admin/${kind}/${id}`, 'DELETE', undefined, isHi ? '🗑️ हटा दिया गया' : 'Deleted');
  };

  const visibleVillages = villages.filter((v) => {
    const matchPatti = selectedPatti === 'all' ? true : selectedPatti === 'none' ? !v.pattiId : v.pattiId === selectedPatti;
    const q = search.trim().toLowerCase();
    return matchPatti && (!q || v.nameHi.includes(search.trim()) || v.nameEn.toLowerCase().includes(q) || v.district.toLowerCase().includes(q));
  });

  const inputCls = 'w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500';
  const districtOpts = DISTRICT_OPTIONS.en.map((en, i) => ({ en, hi: DISTRICT_OPTIONS.hi[i] || en }));

  return (
    <div className="flex-1 overflow-y-auto p-2.5 sm:p-4 space-y-3">
      <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-2xl border border-slate-200 max-w-md mx-auto">
        {[
          { id: 'villages' as const, label: isHi ? `📍 पट्टी व गाँव (${villages.length})` : `📍 Patti & Villages (${villages.length})`, activeCls: 'bg-blue-600 text-white shadow-xs' },
          { id: 'gotras' as const, label: isHi ? `🛡️ गोत्र (${gotras.length})` : `🛡️ Gotras (${gotras.length})`, activeCls: 'bg-purple-600 text-white shadow-xs' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubSection(tab.id)}
            className={`py-1.5 px-3 rounded-xl text-xs font-extrabold transition-all ${subSection === tab.id ? tab.activeCls : 'text-slate-600 hover:text-slate-900'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* [GSA-ADM-F-CM-05.C: Patti / Para Section] */}
      {subSection === 'villages' && (<>
      <div className="ios-glass-card p-3 sm:p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-black text-xs sm:text-sm text-slate-900 flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-amber-600" />
            <span>{isHi ? `पट्टी / पारा मास्टर (${pattis.length})` : `Patti / Para (${pattis.length})`}</span>
          </h3>
          <button
            type="button"
            onClick={() => setPattiForm({ nameHi: '', nameEn: '', district: 'Jalore' })}
            className="px-2.5 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-black flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> {isHi ? 'नई पट्टी' : 'Add Patti'}
          </button>
        </div>

        {pattiForm && (
          <form onSubmit={(e) => saveEntity(e, 'pattis', pattiForm, () => setPattiForm(null), 'पट्टी')} className="p-2.5 rounded-2xl bg-amber-50/90 border border-amber-200 grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input value={pattiForm.nameHi} onChange={(e) => setPattiForm({ ...pattiForm, nameHi: e.target.value })} placeholder={isHi ? 'पट्टी नाम (हिंदी)*' : 'Patti Name (Hi)*'} className={inputCls} required />
            <input value={pattiForm.nameEn} onChange={(e) => setPattiForm({ ...pattiForm, nameEn: e.target.value })} placeholder={isHi ? 'अंग्रेज़ी नाम (वैकल्पिक)' : 'English Name'} className={inputCls} />
            <select value={pattiForm.district} onChange={(e) => setPattiForm({ ...pattiForm, district: e.target.value })} className={inputCls}>
              {districtOpts.map((d) => <option key={d.en} value={d.en}>{isHi ? `${d.hi} (${d.en})` : d.en}</option>)}
            </select>
            <div className="flex gap-1.5">
              <button type="submit" className="flex-1 bg-slate-900 text-white rounded-xl text-xs font-extrabold py-1.5">{isHi ? 'सेव करें' : 'Save'}</button>
              <button type="button" onClick={() => setPattiForm(null)} className="px-2.5 bg-white border border-slate-200 rounded-xl text-slate-600"><X className="w-4 h-4" /></button>
            </div>
          </form>
        )}

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedPatti('all')}
            className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold border ${selectedPatti === 'all' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-700 border-slate-200'}`}
          >
            {isHi ? `सभी गाँव (${villages.length})` : `All (${villages.length})`}
          </button>
          {pattis.map((p) => (
            <div key={p.id} className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-extrabold ${selectedPatti === p.id ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-800 border-slate-200'}`}>
              <button type="button" onClick={() => setSelectedPatti(p.id)} className="flex items-center gap-1">
                <span>{isHi ? p.nameHi : p.nameEn}</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[9.5px] ${selectedPatti === p.id ? 'bg-blue-500 text-white' : 'bg-amber-100 text-amber-900'}`}>
                  {pattiCounts[p.id] || 0} {isHi ? 'गाँव' : ''}
                </span>
              </button>
              <button type="button" onClick={() => setPattiForm({ id: p.id, nameHi: p.nameHi, nameEn: p.nameEn, district: p.district })} className="p-0.5 opacity-80 hover:opacity-100" title="Edit">
                <Edit2 className="w-3 h-3" />
              </button>
              {isSuperAdmin && (
                <button type="button" onClick={() => handleDelete('pattis', p.id, p.nameHi)} className="p-0.5 text-rose-500 hover:text-rose-700" title="Delete (Super Admin)">
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
          {(pattiCounts['none'] || 0) > 0 && pattis.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedPatti('none')}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border ${selectedPatti === 'none' ? 'bg-slate-800 text-white border-slate-800' : 'bg-slate-100 text-slate-600 border-slate-200'}`}
            >
              {isHi ? `बिना पट्टी (${pattiCounts['none']})` : `Unassigned (${pattiCounts['none']})`}
            </button>
          )}
        </div>
      </div>

      {/* [GSA-ADM-F-CM-05.D: Villages List & CRUD] */}
      <div className="ios-glass-card p-3 sm:p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[160px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={isHi ? 'गाँव या जिला खोजें...' : 'Search village...'} className={`${inputCls} pl-8`} />
          </div>
          <button
            type="button"
            onClick={() => setVillageForm({ nameHi: '', nameEn: '', district: 'Jalore', pattiId: selectedPatti !== 'all' && selectedPatti !== 'none' ? selectedPatti : '' })}
            className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-black flex items-center gap-1 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> {isHi ? 'नया गाँव जोड़ें' : 'Add Village'}
          </button>
        </div>

        {villageForm && (
          <form onSubmit={(e) => saveEntity(e, 'villages', villageForm, () => setVillageForm(null), 'गाँव')} className="p-2.5 rounded-2xl bg-blue-50/80 border border-blue-200 grid grid-cols-1 sm:grid-cols-5 gap-2">
            <input value={villageForm.nameHi} onChange={(e) => setVillageForm({ ...villageForm, nameHi: e.target.value })} placeholder={isHi ? 'गाँव नाम (हिंदी)*' : 'Village (Hi)*'} className={inputCls} required />
            <input value={villageForm.nameEn} onChange={(e) => setVillageForm({ ...villageForm, nameEn: e.target.value })} placeholder={isHi ? 'English Name (जैसे Akoli)' : 'English Name'} className={inputCls} />
            <select value={villageForm.pattiId} onChange={(e) => setVillageForm({ ...villageForm, pattiId: e.target.value })} className={inputCls}>
              <option value="">{isHi ? '-- पट्टी चुनें (वैकल्पिक) --' : '-- Select Patti --'}</option>
              {pattis.map((p) => <option key={p.id} value={p.id}>{isHi ? p.nameHi : p.nameEn}</option>)}
            </select>
            <select value={villageForm.district} onChange={(e) => setVillageForm({ ...villageForm, district: e.target.value })} className={inputCls}>
              {districtOpts.map((d) => <option key={d.en} value={d.en}>{isHi ? d.hi : d.en}</option>)}
            </select>
            <div className="flex gap-1.5">
              <button type="submit" className="flex-1 bg-blue-600 text-white rounded-xl text-xs font-extrabold py-1.5">{isHi ? 'सेव करें' : 'Save'}</button>
              <button type="button" onClick={() => setVillageForm(null)} className="px-2.5 bg-white border border-slate-200 rounded-xl text-slate-600"><X className="w-4 h-4" /></button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {visibleVillages.map((v) => {
            const patti = v.pattiId ? pattiById.get(v.pattiId) : undefined;
            const mCount = memberCounts[v.nameEn.toLowerCase()] || memberCounts[v.nameHi.toLowerCase()] || 0;
            return (
              <div key={v.id} className="p-2.5 rounded-2xl bg-white border border-slate-200 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="font-black text-xs text-slate-900 truncate">{isHi ? v.nameHi : v.nameEn}</span>
                    {v.nameHi !== v.nameEn && <span className="text-[10px] text-slate-400 truncate">({isHi ? v.nameEn : v.nameHi})</span>}
                  </div>
                  <div className="flex flex-wrap items-center gap-1 mt-1 text-[10px] font-bold">
                    <span className="text-slate-500">{formatDistrict(v.district, language)}</span>
                    {patti && <span className="px-1.5 py-0.2 rounded-full bg-amber-50 text-amber-800 border border-amber-200">{isHi ? patti.nameHi : patti.nameEn}</span>}
                    {mCount > 0 && <span className="px-1.5 py-0.2 rounded-full bg-blue-50 text-blue-700">{mCount} {isHi ? 'सदस्य' : 'members'}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setVillageForm({ id: v.id, nameHi: v.nameHi, nameEn: v.nameEn, district: v.district, pattiId: v.pattiId || '' })}
                    className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-100 text-blue-700"
                    title="Edit"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  {isSuperAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDelete('villages', v.id, v.nameHi)}
                      className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600"
                      title={isHi ? 'हटाएँ (केवल Super Admin)' : 'Delete (Super Admin Only)'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      </>)}

      {/* [GSA-ADM-F-CM-05.E: Gotra Master CRUD] */}
      {subSection === 'gotras' && (
      <div className="ios-glass-card p-3 sm:p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-black text-xs sm:text-sm text-slate-900 flex items-center gap-1.5">
            <Shield className="w-4 h-4 text-purple-600" />
            <span>{isHi ? `गोत्र मास्टर (${gotras.length})` : `Gotra Master (${gotras.length})`}</span>
          </h3>
          <button
            type="button"
            onClick={() => setGotraForm({ nameHi: '', nameEn: '' })}
            className="px-2.5 py-1 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-black flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> {isHi ? 'नया गोत्र' : 'Add Gotra'}
          </button>
        </div>

        {gotraForm && (
          <form onSubmit={(e) => saveEntity(e, 'gotras', gotraForm, () => setGotraForm(null), 'गोत्र')} className="p-2.5 rounded-2xl bg-purple-50/90 border border-purple-200 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input value={gotraForm.nameHi} onChange={(e) => setGotraForm({ ...gotraForm, nameHi: e.target.value })} placeholder={isHi ? 'गोत्र नाम (हिंदी)*' : 'Gotra (Hi)*'} className={inputCls} required />
            <input value={gotraForm.nameEn} onChange={(e) => setGotraForm({ ...gotraForm, nameEn: e.target.value })} placeholder={isHi ? 'English Name (जैसे Rathore)' : 'English Name'} className={inputCls} />
            <div className="flex gap-1.5">
              <button type="submit" className="flex-1 bg-purple-700 text-white rounded-xl text-xs font-extrabold py-1.5">{isHi ? 'सेव करें' : 'Save'}</button>
              <button type="button" onClick={() => setGotraForm(null)} className="px-2.5 bg-white border border-slate-200 rounded-xl text-slate-600"><X className="w-4 h-4" /></button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
          {gotras.map((g) => {
            const gCount = gotraCounts[g.nameEn.toLowerCase()] || gotraCounts[g.nameHi.toLowerCase()] || 0;
            return (
              <div key={g.id} className="p-2.5 rounded-2xl border border-slate-200 bg-white flex items-center justify-between gap-1.5 shadow-2xs">
                <div className="min-w-0">
                  <p className="font-black text-xs text-slate-900 truncate">{isHi ? g.nameHi : g.nameEn}</p>
                  <div className="flex items-center gap-1 mt-0.5 text-[10px] font-bold">
                    {g.nameHi !== g.nameEn && <span className="text-slate-400 truncate">{isHi ? g.nameEn : g.nameHi}</span>}
                    {gCount > 0 && <span className="px-1.5 py-0.2 rounded-full bg-purple-50 text-purple-800 shrink-0">{gCount} {isHi ? 'सदस्य' : ''}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button type="button" onClick={() => setGotraForm({ id: g.id, nameHi: g.nameHi, nameEn: g.nameEn })} className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-100 text-blue-700" title="Edit">
                    <Edit2 className="w-3 h-3" />
                  </button>
                  {isSuperAdmin && (
                    <button type="button" onClick={() => handleDelete('gotras', g.id, g.nameHi)} className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600" title={isHi ? 'हटाएँ (केवल Super Admin)' : 'Delete (Super Admin Only)'}>
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      )}
    </div>
  );
};
