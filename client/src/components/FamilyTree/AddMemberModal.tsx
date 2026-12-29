// [GSA-FAM-F-CM-02: Add Member Modal Component]
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Users, X, CheckCircle2, Heart, Calendar } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useConfirm } from '../../context/ConfirmContext';
import {
  FamilyMember, MARITAL_STATUS_OPTIONS, ALWAYS_MARRIED_RELATIONS, ENGAGED_RELATIONS, FAMILY_RELATION_GROUPS,
  getStatusMeta, calculateAgeFromDob, isMarriageAgeEligible,
} from '../../types/family';
import { getMemberAvatar } from '../../utils/avatarHelper';
import { GOTRA_OPTIONS, toCanonicalGotra, formatGotra, formatVillage } from '../../data/locationGotraData';
import { stripGotraFromName } from '@shared/types';
import { VillageInput } from '../common/LocationDatalists';
import { SpousePickerFlow } from './SpousePickerFlow';

export interface FocusContextInfo {
  focusName?: string;
  focusFatherName?: string;
  focusFatherGotra?: string;
  focusFatherVillage?: string;
  hasParentNode?: boolean;
  hasFatherNode?: boolean;
  hasMotherNode?: boolean;
  focusMaleName?: string;
  focusGender?: 'M' | 'F';
  focusGotra?: string;
  focusSpouseGotra?: string;
  focusVillage?: string;
  focusSpouseVillage?: string;
}

const getSmartDefaultRelation = (ctx?: FocusContextInfo): string => {
  if (ctx?.hasFatherNode) return ctx?.hasMotherNode ? 'son' : 'mother';
  return 'father';
};

const getRelationMeta = (rel: string) =>
  FAMILY_RELATION_GROUPS.flatMap((g) => g.items).find((o) => o.value === rel);

const SPOUSE_LINK_RELATIONS = ['wife', 'husband', 'spouse', 'fiance', 'fiancee'];
const PIHAR_SPOUSE_RELATIONS = [...SPOUSE_LINK_RELATIONS, 'mother', 'grandmother'];

const isDifferentGotraRel = (rel: string, gender?: 'M' | 'F') =>
  PIHAR_SPOUSE_RELATIONS.includes(rel) ||
  (gender === 'F' && ['father', 'grandfather', 'brother', 'sister'].includes(rel));

const getDefaultGotra = (rel: string, ctx?: FocusContextInfo): string => {
  if (PIHAR_SPOUSE_RELATIONS.includes(rel)) return '';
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
  if (PIHAR_SPOUSE_RELATIONS.includes(rel)) return '';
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
  onLinkExistingSpouse?: (partner: FamilyMember, maritalStatus: 'Engaged' | 'Married') => Promise<void>;
  onLinkExistingRelation?: (target: FamilyMember, relationType: string, commonFatherName?: string) => Promise<void>;
  allMembers?: FamilyMember[];
  focusId: string;
  isFirstMember?: boolean;
  defaultName?: string;
  defaultPhone?: string;
  focusContext?: FocusContextInfo;
}

export const AddMemberModal: React.FC<AddMemberModalProps> = ({ isOpen, onClose, onAdd, onLinkExistingSpouse, onLinkExistingRelation, allMembers = [], focusId, isFirstMember = false, defaultName = '', defaultPhone = '', focusContext }) => {
  // [GSA-FAM-F-CM-02.A: State & Auto-Defaults]
  const { t, language } = useLanguage();
  const { confirmAction } = useConfirm();
  const [name, setName] = useState('');
  const [selfGender, setSelfGender] = useState<'M' | 'F'>('M');
  const [relation, setRelation] = useState('father');
  const [status, setStatus] = useState('married');
  const [fatherName, setFatherName] = useState('');
  const [gotra, setGotra] = useState('');
  const [village, setVillage] = useState('');
  const [mobile, setMobile] = useState('');
  const [dob, setDob] = useState('');
  const [age, setAge] = useState('');
  const [isDeceased, setIsDeceased] = useState(false);
  const [deathDate, setDeathDate] = useState('');
  const [addToMatrimony, setAddToMatrimony] = useState(true);
  const [linkMode, setLinkMode] = useState<'pick' | 'manual'>('pick');
  const [selectedPartner, setSelectedPartner] = useState<FamilyMember | null>(null);
  const [commonFather, setCommonFather] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (isFirstMember) {
      setRelation('self');
      setStatus('unmarried');
      if (defaultName && !name) setName(defaultName);
      if (defaultPhone && !mobile) setMobile(defaultPhone.replace(/\D/g, '').slice(-10));
      return;
    }
    const smartRel = getSmartDefaultRelation(focusContext);
    setRelation(smartRel);
    setIsDeceased(false);
    setDeathDate('');
    setStatus(
      ENGAGED_RELATIONS.includes(smartRel)
        ? 'engaged'
        : ALWAYS_MARRIED_RELATIONS.includes(smartRel)
          ? 'married'
          : 'unmarried'
    );
  }, [isOpen, isFirstMember]);

  useEffect(() => {
    if (!isOpen) return;
    setFatherName(getDefaultFatherName(relation, focusContext));
    setGotra(getDefaultGotra(relation, focusContext));
    setVillage(getDefaultVillage(relation, focusContext));
    setSelectedPartner(null);
    setCommonFather(focusContext?.focusFatherName || '');
    const isSp = SPOUSE_LINK_RELATIONS.includes(relation);
    setLinkMode(isSp && allMembers.length > 0 ? 'pick' : 'manual');
  }, [isOpen, relation, focusContext, allMembers.length]);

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
  const isSpouseSelect = !isFirstMember && SPOUSE_LINK_RELATIONS.includes(relation);
  const canPickExisting = !isFirstMember && allMembers.length > 0;
  const isUsingPicker = canPickExisting && linkMode === 'pick';
  const selectedRelMeta = getRelationMeta(relation);
  const relGender: 'M' | 'F' = selectedRelMeta?.gender || 'F';
  const needsCommonFather = Boolean(
    isUsingPicker && !isSpouseSelect && ['brother', 'sister'].includes(relation) &&
    selectedPartner && !focusContext?.hasParentNode && !selectedPartner.parentId
  );

  // [GSA-FAM-F-CM-02.B: Submit Handler]
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUsingPicker) {
      if (!selectedPartner) return;
      const targetName = selectedPartner.nameHi || selectedPartner.nameEn;
      if (isSpouseSelect) {
        if (!onLinkExistingSpouse) return;
        const mStatus: 'Engaged' | 'Married' = ENGAGED_RELATIONS.includes(relation) ? 'Engaged' : 'Married';
        const confirmed = await confirmAction({
          variant: 'save',
          title: isHi ? 'सगाई / जीवनसाथी जोड़ें?' : 'Link Spouse / Fiancé(e)?',
          message: isHi ? `क्या आप "${targetName}" को वंशावली में जोड़ना चाहते हैं?` : `Link "${targetName}" in Family Tree?`,
          confirmText: isHi ? 'हाँ, लिंक करें' : 'Yes, Link',
        });
        if (!confirmed) return;
        await onLinkExistingSpouse(selectedPartner, mStatus);
      } else {
        if (!onLinkExistingRelation) return;
        const confirmed = await confirmAction({
          variant: 'save',
          title: isHi ? 'सदस्य लिंक करें?' : 'Link Relative?',
          message: isHi
            ? `क्या आप "${targetName}" को "${focusContext?.focusName || 'चुने हुए सदस्य'}" के ${selectedRelMeta?.roleHi || 'सदस्य'} के रूप में लिंक करना चाहते हैं?`
            : `Link "${targetName}" as ${selectedRelMeta?.roleEn || 'relative'} of "${focusContext?.focusName || 'selected member'}"?`,
          confirmText: isHi ? 'हाँ, लिंक करें' : 'Yes, Link',
        });
        if (!confirmed) return;
        await onLinkExistingRelation(selectedPartner, relation, commonFather || selectedPartner.fatherName);
      }
      setSelectedPartner(null);
      onClose();
      return;
    }
    if (!name.trim()) return;
    const confirmed = await confirmAction({
      variant: 'save',
      title: isHi ? 'नया सदस्य जोड़ें?' : 'Add Family Member?',
      message: focusContext?.focusName && selectedRelMeta
        ? (isHi
          ? `क्या आप "${name.trim()}" को "${focusContext.focusName}" के ${selectedRelMeta.roleHi} के रूप में जोड़ना चाहते हैं?`
          : `Save "${name.trim()}" as ${focusContext.focusName}'s ${selectedRelMeta.roleEn}?`)
        : (isHi ? `क्या आप "${name.trim()}" को वंशावली में जोड़कर सुरक्षित करना चाहते हैं?` : `Save and add "${name.trim()}" to the Family Tree?`),
      confirmText: isHi ? 'हाँ, जोड़ें' : 'Yes, Add',
    });
    if (!confirmed) return;

    const meta = getStatusMeta(status);
    const gender: 'M' | 'F' = isFirstMember ? selfGender : selectedRelMeta?.gender || 'M';
    const effectiveAge = calculateAgeFromDob(dob, isDeceased ? deathDate : undefined) ?? (age ? parseInt(age, 10) : undefined);

    const cleanName = stripGotraFromName(name, [gotra]);
    const cleanFather = stripGotraFromName(fatherName, [gotra]);
    const newMember: FamilyMember = {
      id: isFirstMember ? 'c1' : Date.now().toString(),
      nameHi: cleanName,
      nameEn: cleanName,
      roleHi: isFirstMember ? 'मुखिया' : (selectedRelMeta?.roleHi || 'सदस्य'),
      roleEn: isFirstMember ? 'Head' : (selectedRelMeta?.roleEn || 'Member'),
      parentId: isFirstMember ? null : focusId,
      spouseId: null,
      gender,
      detailsHi: mobile ? `📞 ${mobile}` : undefined,
      detailsEn: mobile ? `📞 ${mobile}` : undefined,
      fatherName: cleanFather,
      gotra: gotra || 'Not Specified',
      village: village.trim() || resolvedVillage || undefined,
      phone: mobile,
      dob: dob || undefined,
      age: effectiveAge,
      isDeceased,
      deathDate: isDeceased ? (deathDate.trim() || undefined) : undefined,
      avatarUrl: getMemberAvatar(null, gender, relation),
      statusHi: meta.hi,
      statusEn: meta.en,
      statusColor: meta.color,
    };

    onAdd(newMember, isFirstMember ? 'self' : relation, !isDeceased && isEligibleStatus && isAdult && addToMatrimony);
    setName(''); setFatherName(''); setMobile(''); setDob(''); setAge(''); setIsDeceased(false); setDeathDate('');
    setRelation(getSmartDefaultRelation(focusContext));
    setStatus('married');
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/70 backdrop-blur-md sm:p-4">
      <div className="w-full h-[100dvh] sm:h-auto sm:max-h-[92dvh] sm:max-w-lg sm:rounded-3xl bg-white shadow-2xl sm:border sm:border-slate-200 flex flex-col overflow-hidden">
        <div className="shrink-0 px-4 sm:px-5 pt-[max(0.75rem,env(safe-area-inset-top,0px))] sm:pt-4 pb-2.5 border-b border-slate-200/70 bg-white space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2"><Users className="w-5 h-5 text-blue-600" />{t('btnAddMember')}</h3>
            <button type="button" onClick={onClose} className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"><X className="w-5 h-5" /></button>
          </div>

          {!isFirstMember && focusContext?.focusName && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-2xl bg-amber-50/90 border border-amber-200/90 text-xs">
              <span className="font-bold text-amber-900 truncate">
                🎯 {isHi ? 'चुने हुए सदस्य:' : 'Selected Member:'}{' '}
                <strong className="font-black text-slate-900">{focusContext.focusName}</strong>
              </span>
              {focusContext.focusGotra && focusContext.focusGotra !== 'Not Specified' && (
                <span className="text-[10px] font-extrabold text-amber-800 bg-white/90 px-2 py-0.5 rounded-full border border-amber-200 shrink-0">
                  {isHi
                    ? `${formatGotra(focusContext.focusGotra, 'hi')}${focusContext.focusVillage ? ` • ${formatVillage(focusContext.focusVillage, 'hi')}` : ''}`
                    : `${focusContext.focusGotra}${focusContext.focusVillage ? ` • ${focusContext.focusVillage}` : ''}`}
                </span>
              )}
            </div>
          )}
        </div>

        <form id="add-member-form" onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto px-4 py-3 sm:px-5 space-y-3 text-xs font-medium text-slate-700">
          {!isFirstMember && (
            <div>
              <label className="block font-bold text-slate-900 mb-1">
                {focusContext?.focusName
                  ? (isHi ? `"${focusContext.focusName}" से रिश्ता चुनें` : `Relation to "${focusContext.focusName}"`)
                  : (isHi ? 'रिश्ता (चुने हुए सदस्य से)' : 'Relation (to selected focus)')}
              </label>
              <select
                value={relation}
                onChange={(e) => {
                  const next = e.target.value;
                  setRelation(next);
                  const nextStatus = ENGAGED_RELATIONS.includes(next)
                    ? 'engaged'
                    : ALWAYS_MARRIED_RELATIONS.includes(next)
                      ? 'married'
                      : 'unmarried';
                  setStatus(nextStatus);
                  setSelectedPartner(null);
                  if (!ALWAYS_MARRIED_RELATIONS.includes(next) && !ENGAGED_RELATIONS.includes(next)) setAddToMatrimony(true);
                }}
                className={inputCls}
              >
                {FAMILY_RELATION_GROUPS.map((grp) => (
                  <optgroup key={grp.groupEn} label={isHi ? grp.groupHi : grp.groupEn}>
                    {grp.items.map((opt) => <option key={opt.value} value={opt.value}>{isHi ? opt.optHi : opt.optEn}</option>)}
                  </optgroup>
                ))}
              </select>
              {focusContext?.focusName && selectedRelMeta && (
                <p className="mt-1.5 text-[10.5px] font-bold text-blue-800 bg-blue-50/80 border border-blue-200/80 rounded-xl px-2.5 py-1">
                  {isHi
                    ? `➡️ जुड़ने वाला सदस्य "${focusContext.focusName}" से ${selectedRelMeta.roleHi} के रूप में जुड़ेगा`
                    : `➡️ New member will link as ${focusContext.focusName}'s ${selectedRelMeta.roleEn}`}
                </p>
              )}
              {relation === 'father' && focusContext?.hasParentNode && (
                <p className="mt-1 text-[10.5px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1">
                  {isHi ? `ℹ️ पिता (${focusContext.focusFatherName}) वंशावली में पहले से जुड़े हैं` : `ℹ️ Father (${focusContext.focusFatherName}) is already linked in tree`}
                </p>
              )}
            </div>
          )}

          {canPickExisting && (
            <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
              {[
                { id: 'pick' as const, label: isSpouseSelect ? (isHi ? '🔍 समाज से चुनें' : '🔍 Pick Existing') : (isHi ? '🔍 पहले से मौजूद चुनें' : '🔍 Link Existing') },
                { id: 'manual' as const, label: isHi ? '➕ नया नाम लिखें' : '➕ Add New' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => { setLinkMode(m.id); if (m.id === 'manual') setSelectedPartner(null); }}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-extrabold transition-all ${linkMode === m.id ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600'}`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {isUsingPicker ? (
            <div className="space-y-2.5">
              <SpousePickerFlow
                allMembers={allMembers}
                excludeMemberId={focusId}
                targetGender={relGender}
                ownGotra={['father', 'grandfather', 'brother', 'sister', 'son', 'daughter'].includes(relation) ? getDefaultGotra(relation, focusContext) : focusContext?.focusGotra}
                lockSameGotra={['father', 'grandfather', 'brother', 'sister', 'son', 'daughter'].includes(relation)}
                mode={isSpouseSelect ? 'spouse' : 'relative'}
                relationLabel={isHi ? selectedRelMeta?.roleHi : selectedRelMeta?.roleEn}
                selectedPartner={selectedPartner}
                onSelectPartner={(p) => {
                  setSelectedPartner(p);
                  if (p?.fatherName && !commonFather) setCommonFather(p.fatherName);
                }}
                onSwitchToManual={() => setLinkMode('manual')}
              />
              {needsCommonFather && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 space-y-1">
                  <label className="block font-bold text-amber-950 text-[11px]">
                    {isHi ? 'दोनों भाइयों के साझा पिता का नाम' : "Common Father's Name (for linking siblings)"}
                  </label>
                  <input
                    type="text"
                    value={commonFather}
                    onChange={(e) => setCommonFather(e.target.value)}
                    placeholder={isHi ? 'उदा. सुपचन्दजी...' : "Enter father's name..."}
                    className={inputCls}
                    required
                  />
                </div>
              )}
            </div>
          ) : (
            <>
              <div>
                <label className="block font-bold text-slate-900 mb-1">{isFirstMember ? (isHi ? 'आपका नाम (स्वयं)*' : 'Your Name*') : (isHi ? 'सदस्य का नाम' : 'Member Name')}</label>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder={isHi ? 'उदा: विक्रम (सिर्फ़ नाम, बिना गोत्र/घाँची)...' : 'e.g. Vikram (name only, without gotra)...'} className={inputCls} required />
              </div>
              {!isFirstMember && (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
                    {[{ v: false, hi: '🌿 जीवित', en: '🌿 Living' }, { v: true, hi: '🕯️ स्वर्गीय (Late)', en: '🕯️ Late' }].map((o) => (
                      <button key={String(o.v)} type="button" onClick={() => setIsDeceased(o.v)} className={`py-1 px-2 rounded-lg text-[11px] font-extrabold transition-all ${isDeceased === o.v ? (o.v ? 'bg-stone-800 text-amber-200 shadow-xs' : 'bg-emerald-600 text-white shadow-xs') : 'text-slate-600'}`}>
                        {isHi ? o.hi : o.en}
                      </button>
                    ))}
                  </div>
                  {isDeceased && (
                    <div className="relative flex items-center">
                      <input type="text" value={deathDate} onChange={(e) => { setDeathDate(e.target.value); const c = calculateAgeFromDob(dob, e.target.value); if (c !== null) setAge(String(c)); }} placeholder={isHi ? '🕯️ निधन वर्ष/तिथि (उदा: 2018 या सुदी 2)' : '🕯️ Death date/year/tithi (e.g. 2018)'} className={`${inputCls} pr-9 bg-stone-50 border-stone-300`} />
                      <div className="relative w-7 h-7 right-8 shrink-0 flex items-center justify-center rounded-lg text-stone-600">
                        <Calendar className="w-4 h-4 pointer-events-none" />
                        <input type="date" max={new Date().toISOString().split('T')[0]} value={/^\d{4}-\d{2}-\d{2}$/.test(deathDate) ? deathDate : ''} onChange={(e) => { if (e.target.value) { setDeathDate(e.target.value); const c = calculateAgeFromDob(dob, e.target.value); if (c !== null) setAge(String(c)); } }} className="absolute inset-0 opacity-0 cursor-pointer" />
                      </div>
                    </div>
                  )}
                </div>
              )}
              {isFirstMember && (
                <div>
                  <label className="block font-bold text-slate-900 mb-1">{isHi ? 'लिंग (Gender)' : 'Gender'}</label>
                  <select value={selfGender} onChange={(e) => setSelfGender(e.target.value as 'M' | 'F')} className={inputCls}>
                    <option value="M">{isHi ? 'पुरुष (Male)' : 'Male'}</option>
                    <option value="F">{isHi ? 'महिला (Female)' : 'Female'}</option>
                  </select>
                </div>
              )}

          {(isFirstMember || (!ALWAYS_MARRIED_RELATIONS.includes(relation) && !ENGAGED_RELATIONS.includes(relation))) && (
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
                onChange={(e) => { setDob(e.target.value); const c = calculateAgeFromDob(e.target.value, isDeceased ? deathDate : undefined); if (c !== null) setAge(String(c)); }}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block font-bold text-slate-900 mb-1">{isDeceased ? (isHi ? '🕯️ निधन आयु (वर्ष)' : '🕯️ Age at Passing') : (isHi ? '🎂 आयु (वर्ष)' : '🎂 Age (Years)')}</label>
              <input type="number" value={age} onChange={(e) => setAge(e.target.value)} min="0" max="125" placeholder={isDeceased ? (isHi ? 'उदा. 78' : 'e.g. 78') : (isHi ? 'उदा. 24' : 'e.g. 24')} className={inputCls} />
            </div>
          </div>

          {!isDeceased && isEligibleStatus && (!isAdult ? (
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

            {!isFirstMember && !PIHAR_SPOUSE_RELATIONS.includes(relation) && !resolvedGotra && (
              <p className="text-[10.5px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1">
                {isHi ? '⚠️ इस सदस्य का गोत्र पहले से दर्ज नहीं है — चुनने पर दोनों में सेव हो जाएगा।' : '⚠️ Focus member has no Gotra yet — selecting one saves it for both.'}
              </p>
            )}

            <div>
              <label className="block font-bold text-slate-900 mb-1">{isHi ? 'मोबाइल नंबर (वैकल्पिक)' : 'Mobile Number (Optional)'}</label>
              <input type="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="9876543210" maxLength={10} className={inputCls} />
            </div>
          </div>
          </>
          )}
        </form>

        <div className="shrink-0 px-4 sm:px-5 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] sm:pb-4 border-t border-slate-100 bg-slate-50/90 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100">{t('btnCancel')}</button>
          <button type="submit" form="add-member-form" disabled={isUsingPicker && !selectedPartner} className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-md flex items-center gap-1.5 disabled:opacity-50">
            <CheckCircle2 className="w-4 h-4" />{isUsingPicker ? (isHi ? 'लिंक करके जोड़ें' : 'Link Member') : (isHi ? 'सदस्य जोड़ें' : 'Add Member')}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
