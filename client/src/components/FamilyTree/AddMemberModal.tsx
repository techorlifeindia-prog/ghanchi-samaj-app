// [GSA-FAM-F-CM-02: Add Member Modal Component]
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Users, X, CheckCircle2, Heart } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useConfirm } from '../../context/ConfirmContext';
import {
  FamilyMember, MARITAL_STATUS_OPTIONS, ALWAYS_MARRIED_RELATIONS, FAMILY_RELATION_GROUPS,
  getStatusMeta, calculateAgeFromDob, isMarriageAgeEligible,
} from '../../types/family';
import { getMemberAvatar } from '../../utils/avatarHelper';
import { GOTRA_OPTIONS, toCanonicalGotra, formatGotra, formatVillage } from '../../data/locationGotraData';
import { VillageInput } from '../common/LocationDatalists';

export interface FocusContextInfo {
  focusFatherName?: string;
  focusFatherGotra?: string;
  focusFatherVillage?: string;
  hasParentNode?: boolean;
  focusMaleName?: string;
  focusGender?: 'M' | 'F';
  focusGotra?: string;
  focusSpouseGotra?: string;
  focusVillage?: string;
  focusSpouseVillage?: string;
}

const isDifferentGotraRel = (rel: string, gender?: 'M' | 'F') =>
  ['wife', 'husband', 'spouse'].includes(rel) ||
  (gender === 'F' && ['father', 'mother', 'grandfather', 'grandmother', 'brother', 'sister'].includes(rel));

const getDefaultGotra = (rel: string, ctx?: FocusContextInfo): string => {
  if (['wife', 'husband', 'spouse'].includes(rel)) return '';
  const own = toCanonicalGotra(ctx?.focusGotra);
  const spouse = toCanonicalGotra(ctx?.focusSpouseGotra);
  if (rel === 'son' || rel === 'daughter') return ctx?.focusGender === 'M' ? own : spouse || own;
  if (isDifferentGotraRel(rel, ctx?.focusGender)) {
    const fg = toCanonicalGotra(ctx?.focusFatherGotra);
    return fg || (own && own !== spouse ? own : '');
  }
  return toCanonicalGotra(ctx?.focusFatherGotra) || own;
};

const getDefaultVillage = (rel: string, ctx?: FocusContextInfo): string => {
  if (['wife', 'husband', 'spouse'].includes(rel)) return '';
  const own = (ctx?.focusVillage || '').trim();
  const spouse = (ctx?.focusSpouseVillage || '').trim();
  const fv = (ctx?.focusFatherVillage || '').trim();
  if (rel === 'son' || rel === 'daughter') return ctx?.focusGender === 'M' ? own : spouse || own;
  if (isDifferentGotraRel(rel, ctx?.focusGender)) {
    if (fv && (!spouse || fv.toLowerCase() !== spouse.toLowerCase())) return fv;
    return own && spouse && own.toLowerCase() !== spouse.toLowerCase() ? own : '';
  }
  return fv || own;
};

const getDefaultFatherName = (rel: string, ctx?: FocusContextInfo): string =>
  rel === 'brother' || rel === 'sister' ? (ctx?.focusFatherName || '') : rel === 'son' || rel === 'daughter' ? (ctx?.focusMaleName || '') : '';

interface AddMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (member: FamilyMember, relationType: string, openBiodata?: boolean) => void;
  focusId: string;
  isFirstMember?: boolean;
  focusContext?: FocusContextInfo;
}

export const AddMemberModal: React.FC<AddMemberModalProps> = ({ isOpen, onClose, onAdd, focusId, isFirstMember = false, focusContext }) => {
  // [GSA-FAM-F-CM-02.A: State & Auto-Defaults]
  const { t, language } = useLanguage();
  const { confirmAction } = useConfirm();
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('father');
  const [status, setStatus] = useState('married');
  const [fatherName, setFatherName] = useState('');
  const [gotra, setGotra] = useState('');
  const [village, setVillage] = useState('');
  const [mobile, setMobile] = useState('');
  const [dob, setDob] = useState('');
  const [age, setAge] = useState('');
  const [addToMatrimony, setAddToMatrimony] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    setFatherName(getDefaultFatherName(relation, focusContext));
    setGotra(getDefaultGotra(relation, focusContext));
    setVillage(getDefaultVillage(relation, focusContext));
  }, [isOpen, relation, focusContext]);

  if (!isOpen) return null;

  const isHi = language === 'hi';
  const inputCls = 'w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm font-bold';
  const isEligibleStatus = ['unmarried', 'divorced', 'widowed'].includes(status);
  const isAdult = isMarriageAgeEligible(dob, age);
  const resolvedGotra = isFirstMember ? '' : getDefaultGotra(relation, focusContext);
  const resolvedVillage = isFirstMember ? '' : getDefaultVillage(relation, focusContext);
  const needsGotra = isFirstMember || !resolvedGotra;
  const needsVillage = isFirstMember || !resolvedVillage;
  const isPiharRel = isDifferentGotraRel(relation, focusContext?.focusGender);

  // [GSA-FAM-F-CM-02.B: Submit Handler]
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const confirmed = await confirmAction({
      variant: 'save',
      title: isHi ? 'नया सदस्य जोड़ें?' : 'Add Family Member?',
      message: isHi ? `क्या आप "${name.trim()}" को वंशावली में जोड़कर सुरक्षित करना चाहते हैं?` : `Save and add "${name.trim()}" to the Family Tree?`,
      confirmText: isHi ? 'हाँ, जोड़ें' : 'Yes, Add',
    });
    if (!confirmed) return;

    const meta = getStatusMeta(status);
    const relMeta = FAMILY_RELATION_GROUPS.flatMap((g) => g.items).find((o) => o.value === relation);
    const gender: 'M' | 'F' = isFirstMember ? 'M' : relMeta?.gender || 'M';
    const effectiveAge = calculateAgeFromDob(dob) ?? (age ? parseInt(age, 10) : undefined);

    const newMember: FamilyMember = {
      id: isFirstMember ? 'c1' : Date.now().toString(),
      nameHi: name,
      nameEn: name,
      roleHi: isFirstMember ? 'मुखिया' : (relMeta?.roleHi || 'सदस्य'),
      roleEn: isFirstMember ? 'Head' : (relMeta?.roleEn || 'Member'),
      parentId: isFirstMember ? null : focusId,
      spouseId: null,
      gender,
      detailsHi: mobile ? `📞 ${mobile}` : undefined,
      detailsEn: mobile ? `📞 ${mobile}` : undefined,
      fatherName,
      gotra: gotra || 'Not Specified',
      village: village.trim() || resolvedVillage || undefined,
      phone: mobile,
      dob: dob || undefined,
      age: effectiveAge,
      avatarUrl: getMemberAvatar(null, gender, relation),
      statusHi: meta.hi,
      statusEn: meta.en,
      statusColor: meta.color,
    };

    onAdd(newMember, isFirstMember ? 'self' : relation, isEligibleStatus && isAdult && addToMatrimony);
    setName(''); setFatherName(''); setMobile(''); setDob(''); setAge(''); setRelation('father'); setStatus('married');
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/70 backdrop-blur-md p-4 overflow-y-auto">
      <div className="ios-glass-card w-full max-w-md bg-white p-5 sm:p-6 shadow-2xl rounded-3xl border border-slate-200 space-y-4 my-auto">
        <div className="flex items-center justify-between border-b border-slate-200/60 pb-3">
          <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2"><Users className="w-5 h-5 text-blue-600" />{t('btnAddMember')}</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs font-medium text-slate-700">
          <div>
            <label className="block font-bold text-slate-900 mb-1">{isHi ? 'सदस्य का नाम' : 'Full Name'}</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder={isHi ? 'उदा: विक्रम घाँची...' : 'e.g. Vikram Ghanchi...'} className={inputCls} required />
          </div>

          {!isFirstMember && (
            <div>
              <label className="block font-bold text-slate-900 mb-1">{isHi ? 'रिश्ता (चुने हुए सदस्य से)' : 'Relation (to selected focus)'}</label>
              <select
                value={relation}
                onChange={(e) => {
                  const next = e.target.value;
                  setRelation(next);
                  setStatus(ALWAYS_MARRIED_RELATIONS.includes(next) ? 'married' : 'unmarried');
                  if (!ALWAYS_MARRIED_RELATIONS.includes(next)) setAddToMatrimony(true);
                }}
                className={inputCls}
              >
                {FAMILY_RELATION_GROUPS.map((grp) => (
                  <optgroup key={grp.groupEn} label={isHi ? grp.groupHi : grp.groupEn}>
                    {grp.items.map((opt) => <option key={opt.value} value={opt.value}>{isHi ? opt.optHi : opt.optEn}</option>)}
                  </optgroup>
                ))}
              </select>
              {relation === 'father' && focusContext?.hasParentNode && (
                <p className="mt-1 text-[10.5px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1">
                  {isHi ? `ℹ️ पिता (${focusContext.focusFatherName}) वंशावली में पहले से जुड़े हैं` : `ℹ️ Father (${focusContext.focusFatherName}) is already linked in tree`}
                </p>
              )}
            </div>
          )}

          {(isFirstMember || !ALWAYS_MARRIED_RELATIONS.includes(relation)) && (
            <div>
              <label className="block font-bold text-slate-900 mb-1">{isHi ? 'वैवाहिक स्थिति' : 'Marital Status'}</label>
              <select value={status} onChange={(e) => { setStatus(e.target.value); setAddToMatrimony(e.target.value === 'unmarried'); }} className={inputCls}>
                {MARITAL_STATUS_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{isHi ? opt.optionHi : opt.optionEn}</option>)}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-bold text-slate-900 mb-1">{isHi ? '📅 जन्म तिथि (DOB)' : '📅 Date of Birth'}</label>
              <input
                type="date"
                value={dob}
                max={new Date().toISOString().split('T')[0]}
                onChange={(e) => { setDob(e.target.value); const c = calculateAgeFromDob(e.target.value); if (c !== null) setAge(String(c)); }}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block font-bold text-slate-900 mb-1">{isHi ? '🎂 आयु (वर्ष)' : '🎂 Age (Years)'}</label>
              <input type="number" value={age} onChange={(e) => setAge(e.target.value)} min="0" max="110" placeholder={isHi ? 'उदा. 24' : 'e.g. 24'} className={inputCls} />
            </div>
          </div>

          {isEligibleStatus && (!isAdult ? (
            <div className="p-2.5 bg-amber-50/90 border border-amber-200/90 rounded-2xl text-[11px] font-bold text-amber-900 flex items-center gap-2">
              <span>🔒</span>
              <span>{isHi ? 'आयु 18 वर्ष से कम है — बाल विवाह रोकथाम हेतु वैवाहिक मंच 18+ उम्र पर खुलेगा।' : 'Age under 18 — Matrimony listing unlocks automatically at 18+.'}</span>
            </div>
          ) : (
            <div className="p-2.5 bg-gradient-to-r from-rose-50/90 via-amber-50/80 to-rose-50/90 rounded-2xl border border-rose-200/90 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Heart className="w-4 h-4 text-rose-600 fill-rose-500 shrink-0" />
                <div className="min-w-0">
                  <span className="font-black text-xs text-rose-950 truncate block">{status === 'unmarried' ? (isHi ? 'वैवाहिक बायोडाटा भी भरें' : 'Fill Matrimony Biodata Next') : (isHi ? 'पुनर्विवाह बायोडाटा भरें' : 'Fill Remarriage Biodata Next')}</span>
                  <span className="text-[10px] text-slate-500 truncate block">{isHi ? 'सदस्य जुड़ते ही Auto-Fill फ़ॉर्म खुलेगा' : 'Opens auto-filled biodata after saving'}</span>
                </div>
              </div>
              <button type="button" onClick={() => setAddToMatrimony(!addToMatrimony)} className={`text-[10px] font-black px-2.5 py-1 rounded-xl border shrink-0 ${addToMatrimony ? 'bg-rose-500 text-white border-rose-600' : 'bg-white text-slate-600 border-slate-200'}`}>
                {addToMatrimony ? (isHi ? 'चालू (ON)' : 'ON') : (isHi ? 'बंद (OFF)' : 'OFF')}
              </button>
            </div>
          ))}

          {/* [GSA-FAM-F-CM-02.C: Lineage Father, Gotra & Native/Pihar Village] */}
          <div className="pt-2 border-t border-slate-100 space-y-2.5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="font-bold text-slate-900">{isHi ? 'पिता का नाम (वैकल्पिक)' : "Father's Name (Optional)"}</label>
                {!needsGotra && resolvedGotra && (
                  <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 truncate">
                    {isHi ? `गोत्र: ${formatGotra(resolvedGotra, 'hi')}${resolvedVillage ? ` • ${formatVillage(resolvedVillage, 'hi')}` : ''} ✓` : `Gotra: ${resolvedGotra}${resolvedVillage ? ` • ${resolvedVillage}` : ''} ✓`}
                  </span>
                )}
              </div>
              <input type="text" value={fatherName} onChange={(e) => setFatherName(e.target.value)} placeholder={isHi ? 'पिता का नाम दर्ज करें' : "Enter father's name"} className={inputCls} />
            </div>

            {(needsGotra || needsVillage) && (
              <div className={needsGotra && needsVillage ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5' : ''}>
                {needsGotra && (
                  <div>
                    <label className="block font-bold text-slate-900 mb-1">{isPiharRel ? (isHi ? 'पीहर / निज गोत्र' : 'Pihar / Gotra') : (isHi ? 'गोत्र (Gotra)' : 'Gotra')}</label>
                    <select value={gotra} onChange={(e) => setGotra(e.target.value)} className={inputCls}>
                      <option value="">{isPiharRel ? (isHi ? '-- पीहर गोत्र चुनें --' : '-- Select Gotra --') : (isHi ? '-- गोत्र चुनें --' : '-- Select Gotra --')}</option>
                      {GOTRA_OPTIONS.map((g) => <option key={g.value} value={g.value}>{isHi ? `${g.hi} (${g.en})` : g.en}</option>)}
                    </select>
                  </div>
                )}
                {needsVillage && (
                  <div>
                    <label className="block font-bold text-slate-900 mb-1">{isPiharRel ? (isHi ? 'पीहर / मूल गाँव' : 'Pihar Village') : (isHi ? 'मूल गाँव (Village)' : 'Native Village')}</label>
                    <VillageInput value={village} onChange={setVillage} language={language} placeholder={isHi ? 'गाँव चुनें या लिखें...' : 'Select or type village...'} className={inputCls} />
                  </div>
                )}
              </div>
            )}

            {!isFirstMember && !['wife', 'husband', 'spouse'].includes(relation) && !resolvedGotra && (
              <p className="text-[10.5px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1">
                {isHi ? '⚠️ इस सदस्य का गोत्र पहले से दर्ज नहीं है — चुनने पर दोनों में सेव हो जाएगा।' : '⚠️ Focus member has no Gotra yet — selecting one saves it for both.'}
              </p>
            )}

            <div>
              <label className="block font-bold text-slate-900 mb-1">{isHi ? 'मोबाइल नंबर (वैकल्पिक)' : 'Mobile Number (Optional)'}</label>
              <input type="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="9876543210" maxLength={10} className={inputCls} />
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200">{t('btnCancel')}</button>
            <button type="submit" className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-md flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />{isHi ? 'सदस्य जोड़ें' : 'Add Member'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
