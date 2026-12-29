// [GSA-ADM-F-CM-05: Admin Patti / Para & Master Village Manager Component]
import React, { useEffect, useMemo, useState } from 'react';
import { Edit2, MapPin, Plus, Search, Trash2, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import { ActionMenu } from '../common/ActionMenu';
import {
  DISTRICT_OPTIONS, MasterGotra, MasterPatti, MasterVillage, fetchMasterLocations, formatDistrict, formatGotra, formatVillage,
} from '../../data/locationGotraData';
import { AdminMember } from '../../pages/AdminDashboard';
import { prepareBilingualQuery, scoreBilingualFields } from '@shared/types';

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
    if (isEdit && !(await confirmAction({ variant: 'save', title: isHi ? `${labelHi} अपडेट करें?` : 'Update Entry?', message: isHi ? `क्या आप "${form.nameHi.trim()}" में बदलाव सहेजना चाहते हैं?` : `Save changes to "${form.nameHi.trim()}"?`, confirmText: isHi ? 'हाँ, अपडेट करें' : 'Update' }))) return;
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
  const activePatti = pattiById.get(selectedPatti) || (pattis.length === 1 ? pattis[0] : undefined);
  const renderCardMenu = (onEdit: () => void, onDelete?: () => void) => (
    <ActionMenu
      size="sm"
      title={isHi ? 'अन्य विकल्प' : 'More actions'}
      items={[
        { label: isHi ? 'संपादित करें' : 'Edit', icon: <Edit2 className="w-3.5 h-3.5 text-blue-600" />, onClick: onEdit },
        ...(isSuperAdmin && onDelete ? [{ label: isHi ? 'हटाएँ' : 'Delete', icon: <Trash2 className="w-3.5 h-3.5" />, variant: 'danger' as const, onClick: onDelete }] : []),
      ]}
    />
  );

  const findSimilar = <T extends { id: string; nameHi: string; nameEn: string }>(rows: T[], form: { id?: string; nameHi: string; nameEn: string } | null): T[] => {
    const queries = [form?.nameHi, form?.nameEn].map((s) => (s || '').trim()).filter((s) => s.length >= 2).map((s) => prepareBilingualQuery(s)).filter(Boolean);
    if (!form || queries.length === 0) return [];
    return rows.filter((r) => r.id !== form.id && queries.some((pq) => pq && scoreBilingualFields(pq, { primary: [r.nameHi, r.nameEn] }) > 0)).slice(0, 5);
  };

  const renderSimilarBox = <T extends { id: string; nameHi: string; nameEn: string; district?: string }>(matches: T[], spanCls: string, onPick: (item: T) => void) =>
    matches.length > 0 ? (
      <div className={`${spanCls} px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold text-amber-900`}>
        <span>⚠️ {isHi ? 'मिलते-जुलते नाम पहले से दर्ज हैं:' : 'Similar entries already exist:'}</span>
        {matches.map((m) => (
          <button key={m.id} type="button" onClick={() => onPick(m)} className="px-2 py-0.5 rounded-full bg-white hover:bg-amber-100 border border-amber-300 text-slate-900 inline-flex items-center gap-1 shadow-2xs">
            <span>{isHi ? `${m.nameHi}${m.nameEn && m.nameEn !== m.nameHi ? ` (${m.nameEn})` : ''}` : m.nameEn}</span>
            {m.district && <span className="text-[9.5px] text-slate-500">• {formatDistrict(m.district, language)}</span>}
            <Edit2 className="w-2.5 h-2.5 text-blue-600" />
          </button>
        ))}
      </div>
    ) : null;
  const visibleGotras = gotras.filter((g) => {
    const q = search.trim().toLowerCase();
    return !q || g.nameHi.includes(search.trim()) || g.nameEn.toLowerCase().includes(q);
  });

  return (
    <div className="flex-1 overflow-y-auto p-2 sm:p-3 space-y-2">
      {/* [GSA-ADM-F-CM-05.C: Compact 2-Line Sticky Header Toolbar] */}
      <div className="sticky top-0 z-10 ios-glass-card p-2 space-y-1.5 shadow-sm">
        <div className="flex items-center justify-between gap-1.5">
          <div className="grid grid-cols-2 gap-1 bg-slate-100 p-0.5 rounded-xl border border-slate-200 shrink-0">
            {[
              { id: 'villages' as const, label: isHi ? `📍 पट्टी-गाँव (${villages.length})` : `📍 Villages (${villages.length})`, activeCls: 'bg-blue-600 text-white shadow-xs' },
              { id: 'gotras' as const, label: isHi ? `🛡️ गोत्र (${gotras.length})` : `🛡️ Gotras (${gotras.length})`, activeCls: 'bg-purple-600 text-white shadow-xs' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => { setSubSection(tab.id); setSearch(''); }}
                className={`py-1 px-2.5 rounded-lg text-[11px] font-extrabold transition-all whitespace-nowrap ${subSection === tab.id ? tab.activeCls : 'text-slate-600 hover:text-slate-900'}`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {subSection === 'villages' ? (
              <>
                <button
                  type="button"
                  onClick={() => { setPattiForm(null); setVillageForm({ nameHi: '', nameEn: '', district: 'Jalore', pattiId: selectedPatti !== 'all' && selectedPatti !== 'none' ? selectedPatti : '' }); }}
                  className="px-2.5 py-1 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-black flex items-center gap-1 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" /> {isHi ? 'गाँव' : 'Village'}
                </button>
                <ActionMenu
                  size="sm"
                  title={isHi ? 'पट्टी विकल्प' : 'Patti Options'}
                  items={[
                    { label: isHi ? '+ नई पट्टी जोड़ें' : '+ Add Patti', onClick: () => { setVillageForm(null); setPattiForm({ nameHi: '', nameEn: '', district: 'Jalore' }); } },
                    ...(activePatti ? [{
                      label: isHi ? `✏️ ${activePatti.nameHi} बदलें` : `✏️ Edit ${activePatti.nameEn}`,
                      onClick: () => { setVillageForm(null); setPattiForm({ id: activePatti.id, nameHi: activePatti.nameHi, nameEn: activePatti.nameEn, district: activePatti.district }); },
                    }] : []),
                    ...(activePatti && isSuperAdmin ? [{
                      label: isHi ? `🗑️ ${activePatti.nameHi} हटाएँ` : `🗑️ Delete ${activePatti.nameEn}`,
                      variant: 'danger' as const,
                      onClick: () => handleDelete('pattis', activePatti.id, activePatti.nameHi),
                    }] : []),
                  ]}
                />
              </>
            ) : (
              <button
                type="button"
                onClick={() => setGotraForm({ nameHi: '', nameEn: '' })}
                className="px-2.5 py-1 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-black flex items-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" /> {isHi ? 'गोत्र' : 'Gotra'}
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={subSection === 'villages' ? (isHi ? 'गाँव या जिला खोजें...' : 'Search village...') : (isHi ? 'गोत्र खोजें...' : 'Search gotra...')}
              className="w-full bg-white border border-slate-200 rounded-xl pl-8 pr-2.5 py-1.5 text-[11px] sm:text-xs placeholder:text-[10.5px] sm:placeholder:text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          {subSection === 'villages' && (
            <select
              value={selectedPatti}
              onChange={(e) => setSelectedPatti(e.target.value)}
              className="bg-white border border-slate-200 rounded-xl px-2 py-1.5 text-[11px] font-extrabold text-slate-800 max-w-[46%] shrink-0 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">{isHi ? `सभी पट्टी (${villages.length})` : `All (${villages.length})`}</option>
              {pattis.map((p) => (
                <option key={p.id} value={p.id}>
                  {`${isHi ? p.nameHi : p.nameEn} (${pattiCounts[p.id] || 0})`}
                </option>
              ))}
              {(pattiCounts['none'] || 0) > 0 && pattis.length > 0 && (
                <option value="none">{isHi ? `बिना पट्टी (${pattiCounts['none']})` : `Unassigned (${pattiCounts['none']})`}</option>
              )}
            </select>
          )}
        </div>
      </div>

      {/* [GSA-ADM-F-CM-05.D: Villages List & Inline Forms] */}
      {subSection === 'villages' && (<>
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
            {renderSimilarBox(findSimilar(pattis, pattiForm), 'sm:col-span-4', (p) => setPattiForm({ id: p.id, nameHi: p.nameHi, nameEn: p.nameEn, district: p.district }))}
          </form>
        )}

        {villageForm && (
          <form onSubmit={(e) => saveEntity(e, 'villages', villageForm, () => setVillageForm(null), 'गाँव')} className="p-2.5 rounded-2xl bg-blue-50/80 border border-blue-200 grid grid-cols-1 sm:grid-cols-5 gap-2">
            <input value={villageForm.nameHi} onChange={(e) => setVillageForm({ ...villageForm, nameHi: e.target.value })} placeholder={isHi ? 'गाँव नाम (हिंदी)*' : 'Village (Hi)*'} className={inputCls} required />
            <input value={villageForm.nameEn} onChange={(e) => setVillageForm({ ...villageForm, nameEn: e.target.value })} placeholder={isHi ? 'अंग्रेज़ी नाम (वैकल्पिक, जैसे Akoli)' : 'English Name'} className={inputCls} />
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
            {renderSimilarBox(findSimilar(villages, villageForm), 'sm:col-span-5', (v) => setVillageForm({ id: v.id, nameHi: v.nameHi, nameEn: v.nameEn, district: v.district, pattiId: v.pattiId || '' }))}
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
          {visibleVillages.map((v) => {
            const patti = v.pattiId ? pattiById.get(v.pattiId) : undefined;
            const mCount = memberCounts[v.nameEn.toLowerCase()] || memberCounts[v.nameHi.toLowerCase()] || 0;
            return (
              <div key={v.id} className="px-2.5 py-2 rounded-2xl bg-white border border-slate-200 flex items-center justify-between gap-2 shadow-2xs">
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
                {renderCardMenu(
                  () => setVillageForm({ id: v.id, nameHi: v.nameHi, nameEn: v.nameEn, district: v.district, pattiId: v.pattiId || '' }),
                  () => handleDelete('villages', v.id, v.nameHi)
                )}
              </div>
            );
          })}
        </div>
      </>)}

      {/* [GSA-ADM-F-CM-05.E: Gotra Master CRUD] */}
      {subSection === 'gotras' && (<>
        {gotraForm && (
          <form onSubmit={(e) => saveEntity(e, 'gotras', gotraForm, () => setGotraForm(null), 'गोत्र')} className="p-2.5 rounded-2xl bg-purple-50/90 border border-purple-200 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input value={gotraForm.nameHi} onChange={(e) => setGotraForm({ ...gotraForm, nameHi: e.target.value })} placeholder={isHi ? 'गोत्र नाम (हिंदी)*' : 'Gotra (Hi)*'} className={inputCls} required />
            <input value={gotraForm.nameEn} onChange={(e) => setGotraForm({ ...gotraForm, nameEn: e.target.value })} placeholder={isHi ? 'अंग्रेज़ी नाम (वैकल्पिक, जैसे Rathore)' : 'English Name'} className={inputCls} />
            <div className="flex gap-1.5">
              <button type="submit" className="flex-1 bg-purple-700 text-white rounded-xl text-xs font-extrabold py-1.5">{isHi ? 'सेव करें' : 'Save'}</button>
              <button type="button" onClick={() => setGotraForm(null)} className="px-2.5 bg-white border border-slate-200 rounded-xl text-slate-600"><X className="w-4 h-4" /></button>
            </div>
            {renderSimilarBox(findSimilar(gotras, gotraForm), 'sm:col-span-3', (g) => setGotraForm({ id: g.id, nameHi: g.nameHi, nameEn: g.nameEn }))}
          </form>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-1.5">
          {visibleGotras.map((g) => {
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
                {renderCardMenu(
                  () => setGotraForm({ id: g.id, nameHi: g.nameHi, nameEn: g.nameEn }),
                  () => handleDelete('gotras', g.id, g.nameHi)
                )}
              </div>
            );
          })}
        </div>
      </>)}
    </div>
  );
};
