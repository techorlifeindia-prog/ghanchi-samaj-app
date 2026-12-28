// [GSA-FAM-F-CM-03: Edit Member Modal Component]
import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Edit3, X, CheckCircle2, Trash2, Camera, Heart, Lock, Calendar } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { getActorHeaders, useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import {
  FamilyMember, MemberMaritalStatus, MARITAL_STATUS_OPTIONS, EDITABLE_ROLE_OPTIONS,
  parseStatusFromMember, getStatusMeta, calculateAgeFromDob, isMarriageAgeEligible,
} from '../../types/family';
import { compressImageFile } from '../../utils/imageCompressor';
import { getMemberAvatar } from '../../utils/avatarHelper';
import { GOTRA_OPTIONS, toCanonicalGotra, formatGotra, formatVillage } from '../../data/locationGotraData';
import { stripGotraFromName } from '@shared/types';
import { VillageInput } from '../common/LocationDatalists';
import { getCascadeGotraIds } from '../../utils/familyTreeGraph';
import { SpousePickerFlow } from './SpousePickerFlow';

interface EditMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  member: FamilyMember | null;
  onUpdate: (updatedMember: FamilyMember, openBiodata?: boolean, cascadeGotraIds?: string[], skipLocalMerge?: boolean) => void;
  onLinkPartner?: (memberId: string, partnerId: string, maritalStatus: 'Engaged' | 'Married') => Promise<any>;
  onUnlinkPartner?: (memberId: string, nextStatus?: string) => Promise<any>;
  onRefreshTree?: () => Promise<void>;
  onRelinkRelation?: (focusMemberId: string, targetId: string, relationType: string) => Promise<any>;
  focusMemberId?: string;
  onDelete?: (memberId: string) => void;
  isMukhiya?: boolean;
  mukhiyaGotra?: string;
  mukhiyaVillage?: string;
  allMembers?: FamilyMember[];
}

const ROLE_HI_TO_REL: Record<string, string> = {
  'पिता': 'father', 'माता': 'mother', 'दादाजी': 'grandfather', 'दादीजी': 'grandmother',
  'भाई': 'brother', 'बहन': 'sister', 'बेटा': 'son', 'बेटी': 'daughter',
};

export const EditMemberModal: React.FC<EditMemberModalProps> = ({
  isOpen, onClose, member, onUpdate, onLinkPartner, onUnlinkPartner, onRefreshTree, onRelinkRelation, focusMemberId, onDelete, isMukhiya = false, mukhiyaGotra, mukhiyaVillage, allMembers = [],
}) => {
  // [GSA-FAM-F-CM-03.A: State & Member Sync]
  const { language } = useLanguage();
  const { user, role } = useAuth();
  const { showToast } = useToast();
  const { confirmAction } = useConfirm();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(() => stripGotraFromName(member?.nameHi || member?.nameEn || '', [member?.gotra]));
  const [fatherName, setFatherName] = useState(() => stripGotraFromName(member?.fatherName || '', [member?.gotra]));
  const [gotra, setGotra] = useState(() => toCanonicalGotra(member?.gotra));
  const [isGotraUnlocked, setIsGotraUnlocked] = useState(() => !toCanonicalGotra(member?.gotra));
  const [village, setVillage] = useState((member?.village || '').trim());
  const [isVillageUnlocked, setIsVillageUnlocked] = useState(() => !(member?.village || '').trim());
  const [mobile, setMobile] = useState(member?.phone || '');
  const [dob, setDob] = useState(member?.dob || '');
  const [age, setAge] = useState(() => {
    const calc = calculateAgeFromDob(member?.dob, member?.isDeceased ? member?.deathDate : undefined);
    return calc !== null ? String(calc) : (member?.age ? String(member.age) : '');
  });
  const [isDeceased, setIsDeceased] = useState(Boolean(member?.isDeceased));
  const [deathDate, setDeathDate] = useState(member?.deathDate || '');
  const [roleHi, setRoleHi] = useState(member?.roleHi || 'सदस्य');
  const [roleEn, setRoleEn] = useState(member?.roleEn || 'Member');
  const [status, setStatus] = useState<MemberMaritalStatus>(() => parseStatusFromMember(member));
  const [photoUrl, setPhotoUrl] = useState(member?.avatarUrl || '');
  const [addToMatrimony, setAddToMatrimony] = useState(() => member?.inMatrimony !== undefined ? Boolean(member.inMatrimony) : parseStatusFromMember(member) === 'unmarried');
  const [selectedPartner, setSelectedPartner] = useState<FamilyMember | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [initSnap, setInitSnap] = useState('');

  const curSnap = JSON.stringify([name.trim(), fatherName.trim(), gotra, village.trim(), mobile.trim(), dob, age, isDeceased, deathDate.trim(), roleHi, status, photoUrl, addToMatrimony]);
  const hasChanges = Boolean(initSnap && (curSnap !== initSnap || selectedPartner));

  React.useEffect(() => {
    if (!member) return;
    const parsedStatus = parseStatusFromMember(member);
    const calcAge = calculateAgeFromDob(member.dob);
    const canonical = toCanonicalGotra(member.gotra);
    const savedV = (member.village || '').trim();
    const initName = stripGotraFromName(member.nameHi || member.nameEn || '', [member.gotra]);
    const initFather = stripGotraFromName(member.fatherName || '', [member.gotra]);
    const initAge = (() => {
      const calc = calculateAgeFromDob(member.dob, member.isDeceased ? member.deathDate : undefined);
      return calc !== null ? String(calc) : (member.age ? String(member.age) : '');
    })();
    const initRole = member.roleHi || 'सदस्य';
    const initPhoto = member.avatarUrl || '';
    const initMatrimony = member.inMatrimony !== undefined ? Boolean(member.inMatrimony) : parsedStatus === 'unmarried';
    setName(initName);
    setFatherName(initFather);
    setGotra(canonical); setIsGotraUnlocked(!canonical);
    setVillage(savedV); setIsVillageUnlocked(!savedV);
    setMobile(member.phone || '');
    setDob(member.dob || '');
    setAge(initAge);
    setIsDeceased(Boolean(member.isDeceased));
    setDeathDate(member.deathDate || '');
    setRoleHi(initRole); setRoleEn(member.roleEn || 'Member');
    setPhotoUrl(initPhoto);
    setStatus(parsedStatus); setAddToMatrimony(initMatrimony);
    setSelectedPartner(null);
    setInitSnap(JSON.stringify([initName.trim(), initFather.trim(), canonical, savedV, member.phone || '', member.dob || '', initAge, Boolean(member.isDeceased), (member.deathDate || '').trim(), initRole, parsedStatus, initPhoto, initMatrimony]));
  }, [member]);

  if (!isOpen || !member) return null;

  const isHi = language === 'hi';
  const inputCls = 'w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-2xs font-bold';
  const memberCanonical = toCanonicalGotra(member.gotra);
  const mukhiyaCanonical = toCanonicalGotra(mukhiyaGotra);
  const savedVillage = (member.village || '').trim();
  const isSpouseOrPiharHead =
    ['पत्नी', 'पति', 'माता', 'दादीजी', 'मंगेतर'].includes(member.roleHi || '') ||
    (!member.parentId && Boolean(memberCanonical) && Boolean(mukhiyaCanonical) && memberCanonical !== mukhiyaCanonical);
  const showGotraControl = Boolean(isMukhiya || isSpouseOrPiharHead || !memberCanonical);
  const showVillageControl = Boolean(
    isMukhiya || isSpouseOrPiharHead || !savedVillage ||
    (mukhiyaVillage && memberCanonical && mukhiyaCanonical && memberCanonical !== mukhiyaCanonical && savedVillage.toLowerCase() === mukhiyaVillage.trim().toLowerCase())
  );

  const linkedPartner = (member.spouseId && allMembers.find((m) => m.id === member.spouseId)) || allMembers.find((m) => m.spouseId === member.id);
  const linkedPartnerName = member.spouseName || linkedPartner?.nameHi || linkedPartner?.nameEn || '';
  const hasLinkedSpouse = Boolean(linkedPartner || member.spouseId || member.spouseName);

  const handleUnlinkSpouse = async () => {
    if (!onUnlinkPartner) return;
    const ok = await confirmAction({
      variant: 'delete',
      title: isHi ? 'जीवनसाथी लिंक हटाएं?' : 'Unlink Spouse / Fiance?',
      message: isHi ? `क्या आप "${name}" और "${linkedPartnerName || 'साथी'}" का जीवनसाथी लिंक हटाना चाहते हैं?` : `Unlink "${name}" from "${linkedPartnerName || 'partner'}"?`,
      confirmText: isHi ? 'हाँ, लिंक हटाएं' : 'Yes, Unlink',
    });
    if (!ok) return;
    setIsSubmitting(true);
    try {
      const res = await onUnlinkPartner(member.id, status === 'divorced' ? 'Divorced' : 'Never Married');
      if (res?.success === false) {
        showToast(res.error || (isHi ? 'लिंक हटाने में समस्या आई' : 'Failed to unlink'), 'error');
        return;
      }
      showToast(isHi ? 'जीवनसाथी लिंक हटा दिया गया' : 'Spouse link removed', 'success');
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  // [GSA-FAM-F-CM-03.B: Photo Upload Handler]
  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      showToast(isHi ? 'फ़ोटो कंप्रेस हो रही है...' : 'Compressing photo...', 'info');
      setPhotoUrl(await compressImageFile(file, 400, 0.85));
      showToast(isHi ? 'फ़ोटो तैयार है' : 'Photo ready', 'success');
    } catch {
      showToast(isHi ? 'फ़ोटो प्रोसेस नहीं हो सकी' : 'Failed to process photo', 'error');
    }
  };

  // [GSA-FAM-F-CM-03.C: Save & Delete Handlers]
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return showToast(isHi ? 'कृपया सदस्य का नाम भरें' : 'Please enter member name', 'error');

    const confirmed = await confirmAction({
      variant: 'save',
      title: isHi ? 'सदस्य विवरण सुरक्षित करें?' : 'Save Member Details?',
      message: isHi ? `क्या आप "${name.trim()}" की जानकारी को वंशावली और डेटाबेस में सुरक्षित करना चाहते हैं?` : `Save updated details for "${name.trim()}" to Family Tree & Database?`,
      confirmText: isHi ? 'हाँ, सुरक्षित करें' : 'Yes, Save',
    });
    if (!confirmed) return;

    setIsSubmitting(true);
    const meta = getStatusMeta(status);
    const effectiveAge = calculateAgeFromDob(dob, isDeceased ? deathDate : undefined) ?? (age ? parseInt(age, 10) : undefined);
    const roleMeta = EDITABLE_ROLE_OPTIONS.find((r) => r.roleHi === roleHi);
    const inferredGender: 'M' | 'F' = roleMeta?.gender ?? member.gender;
    const nextVillage = village.trim();

    const cleanName = stripGotraFromName(name, [gotra, member.gotra]);
    const cleanFather = stripGotraFromName(fatherName, [gotra, member.gotra]);
    const updated: FamilyMember = {
      ...member, gender: inferredGender, nameHi: cleanName, nameEn: cleanName, fatherName: cleanFather || undefined,
      gotra: gotra || member.gotra, village: nextVillage || undefined, phone: mobile || undefined,
      dob: dob || undefined, age: effectiveAge, isDeceased, deathDate: isDeceased ? (deathDate.trim() || undefined) : undefined,
      roleHi, roleEn: roleMeta?.roleEn || roleEn,
      statusHi: meta.hi, statusEn: meta.en, statusColor: meta.color, avatarUrl: photoUrl || member.avatarUrl,
      detailsHi: mobile ? `📞 ${mobile}` : undefined, detailsEn: mobile ? `📞 ${mobile}` : undefined,
    };

    const gotraChanged = Boolean(gotra && gotra !== toCanonicalGotra(member.gotra));
    const villageChanged = nextVillage !== savedVillage;
    const cascadeMemberIds = (gotraChanged || villageChanged) && isMukhiya && !isSpouseOrPiharHead && allMembers.length > 0
      ? getCascadeGotraIds(allMembers, member.id, member.gotra)
      : undefined;

    const nextShowInMatrimony = !isDeceased && ['unmarried', 'divorced', 'widowed'].includes(status) && isMarriageAgeEligible(dob, age) ? addToMatrimony : false;
    try {
      const putRes = await fetch(`/api/family-tree/${member.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getActorHeaders(user, role) },
        body: JSON.stringify({
          name: cleanName, gender: inferredGender, fatherName: cleanFather, gotra: gotra || undefined, village: nextVillage || undefined,
          cascadeMemberIds, cascadeGotra: gotraChanged, cascadeVillage: villageChanged,
          phone: mobile, dob: dob || null, age: effectiveAge ?? null, isDeceased, deathDate: isDeceased ? (deathDate.trim() || null) : null,
          avatarUrl: photoUrl, maritalStatus: status, showInMatrimony: nextShowInMatrimony,
        }),
      });
      const putData = await putRes.json().catch(() => ({}));
      if (!putRes.ok || !putData.success) {
        showToast(putData.error || (isHi ? 'अपडेट करने का अधिकार नहीं है' : 'Not authorized to update'), 'error');
        return;
      }
      if (selectedPartner && onLinkPartner && (status === 'engaged' || status === 'married')) {
        await onLinkPartner(member.id, selectedPartner.id, status === 'engaged' ? 'Engaged' : 'Married');
      }
      const nextRel = roleHi !== member.roleHi ? ROLE_HI_TO_REL[roleHi] : undefined;
      const didRelink = Boolean(nextRel && onRelinkRelation && focusMemberId && member.id !== focusMemberId);
      if (didRelink && nextRel && onRelinkRelation && focusMemberId) {
        await onRelinkRelation(focusMemberId, member.id, nextRel);
      }
      const unlinkedByStatus = hasLinkedSpouse && (status === 'divorced' || status === 'unmarried');
      if (unlinkedByStatus && onRefreshTree) await onRefreshTree();
      const finalUpdatedBase = selectedPartner
        ? { ...updated, spouseId: selectedPartner.id, spouseName: selectedPartner.nameHi || selectedPartner.nameEn }
        : unlinkedByStatus
          ? { ...updated, spouseId: null, spouseName: undefined }
          : updated;
      const finalUpdated = { ...finalUpdatedBase, inMatrimony: nextShowInMatrimony };
      const shouldOpenBiodata = !member.hasBiodata && nextShowInMatrimony;
      onUpdate(finalUpdated, shouldOpenBiodata, cascadeMemberIds, didRelink || unlinkedByStatus);
      window.dispatchEvent(new CustomEvent('gsa:members-updated'));
      showToast(isHi ? '✨ सदस्य का विवरण सफलतापूर्वक अपडेट हो गया!' : '✨ Member details updated successfully!', 'success');
      onClose();
    } catch {
      showToast(isHi ? 'अपडेट नहीं हो सका' : 'Failed to update', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!onDelete) return;
    const ok = await confirmAction({
      variant: 'delete',
      title: isHi ? 'सदस्य को हटाएं?' : 'Remove Member?',
      message: isHi ? `क्या आप वाकई "${name || member.nameHi}" को वंशावली से हटाना चाहते हैं?` : `Are you sure you want to remove "${name || member.nameEn}" from the family tree?`,
      confirmText: isHi ? 'हाँ, हटाएं' : 'Yes, Remove',
    });
    if (!ok) return;
    try {
      const delRes = await fetch(`/api/family-tree/${member.id}`, {
        method: 'DELETE',
        headers: getActorHeaders(user, role),
      });
      const delData = await delRes.json().catch(() => ({}));
      if (!delRes.ok || !delData.success) {
        showToast(delData.error || (isHi ? 'हटाने का अधिकार नहीं है' : 'Not authorized to delete'), 'error');
        return;
      }
      onDelete(member.id);
      showToast(isHi ? 'सदस्य को वंशावली से हटा दिया गया' : 'Member removed from Family Tree', 'info');
      onClose();
    } catch {
      showToast(isHi ? 'हटाने में समस्या आई' : 'Failed to delete member', 'error');
    }
  };

  // [GSA-FAM-F-CM-03.D: Locked Lineage Controls Config]
  const lockedControls = [
    showGotraControl && {
      key: 'gotra',
      label: isMukhiya ? (isHi ? 'परिवार का गोत्र' : 'Family Gotra') : (isHi ? 'पीहर / निज गोत्र' : 'Pihar / Gotra'),
      unlocked: isGotraUnlocked,
      unlock: () => setIsGotraUnlocked(true),
      lockedText: isHi ? `${formatGotra(gotra, 'hi')} (${gotra})` : gotra,
      editor: (
        <select value={gotra} onChange={(e) => setGotra(e.target.value)} className={inputCls.replace('border-slate-200', 'border-amber-300')}>
          <option value="">{isHi ? '-- गोत्र चुनें --' : '-- Select Gotra --'}</option>
          {GOTRA_OPTIONS.map((g) => <option key={g.value} value={g.value}>{isHi ? `${g.hi} (${g.en})` : g.en}</option>)}
        </select>
      ),
    },
    showVillageControl && {
      key: 'village',
      label: isMukhiya ? (isHi ? 'परिवार का मूल गाँव' : 'Family Village') : (isHi ? 'पीहर / मूल गाँव' : 'Pihar Village'),
      unlocked: isVillageUnlocked,
      unlock: () => setIsVillageUnlocked(true),
      lockedText: formatVillage(village, language),
      editor: (
        <VillageInput value={village} onChange={setVillage} language={language} placeholder={isHi ? 'गाँव चुनें या लिखें...' : 'Select or type village...'} className={inputCls.replace('border-slate-200', 'border-amber-300')} />
      ),
    },
  ].filter(Boolean) as { key: string; label: string; unlocked: boolean; unlock: () => void; lockedText: string; editor: React.ReactNode }[];

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/70 backdrop-blur-md p-2.5 sm:p-4">
      <div className="ios-glass-card w-full max-w-md max-h-[92dvh] flex flex-col overflow-hidden bg-white shadow-2xl rounded-3xl border border-amber-200/90">
        <div className="shrink-0 flex items-center justify-between border-b border-slate-100 px-4 py-2.5 bg-white">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0"><Edit3 className="w-3.5 h-3.5" /></div>
            <h3 className="font-extrabold text-sm sm:text-base text-slate-900 truncate">{isHi ? 'सदस्य विवरण संपादित करें' : 'Edit Member Details'}</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 shrink-0"><X className="w-4 h-4" /></button>
        </div>

        <form id="edit-member-form" onSubmit={handleSave} className="flex-1 overflow-y-auto px-4 py-2.5 space-y-2.5 text-xs font-medium text-slate-700">
          <div className="flex items-center gap-2.5 bg-amber-50/60 px-2.5 py-1.5 rounded-2xl border border-amber-200/70">
            <div className="relative shrink-0">
              <img src={getMemberAvatar(photoUrl, member.gender, roleHi || roleEn)} alt={name} className="w-10 h-10 rounded-xl object-cover border border-white shadow-xs" />
              <button type="button" onClick={() => fileInputRef.current?.click()} className="absolute -bottom-0.5 -right-0.5 w-5 h-5 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-full border border-white flex items-center justify-center shadow-xs" title={isHi ? 'फ़ोटो बदलें' : 'Change Photo'}>
                <Camera className="w-2.5 h-2.5" />
              </button>
              <input ref={fileInputRef} type="file" accept="image/*" onChange={handlePhotoSelect} className="hidden" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="text-[10.5px] font-extrabold text-amber-800 block leading-tight">{isHi ? 'प्रोफ़ाइल फ़ोटो' : 'Member Photo'}</span>
              <p className="text-[10px] text-slate-500 truncate">{isHi ? 'कैमरा आइकन दबाकर फ़ोटो बदलें' : 'Tap camera icon to update'}</p>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-900 mb-1">{isHi ? 'पूरा नाम *' : 'Full Name *'}</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} required className={inputCls} />
          </div>

          {/* Living / Late (Swargiya) Smart Toggle */}
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
            {[
              { val: false, hi: '🌿 जीवित (Living)', en: '🌿 Living' },
              { val: true, hi: '🕯️ स्वर्गीय (Late)', en: '🕯️ Late / Deceased' },
            ].map((opt) => (
              <button key={String(opt.val)} type="button" onClick={() => setIsDeceased(opt.val)} className={`py-1.5 px-2 rounded-lg text-[11px] font-extrabold transition-all ${isDeceased === opt.val ? (opt.val ? 'bg-stone-800 text-amber-200 shadow-xs' : 'bg-emerald-600 text-white shadow-xs') : 'text-slate-600'}`}>
                {isHi ? opt.hi : opt.en}
              </button>
            ))}
          </div>

          {isDeceased && (
            <div className="bg-stone-50 border border-stone-200 rounded-xl p-2.5 space-y-1">
              <label className="block font-bold text-stone-800 text-[11px]">{isHi ? '🕯️ निधन तिथि / पुण्यतिथि (तारीख, वर्ष या हिंदू तिथि)' : '🕯️ Death Date, Year or Tithi (Optional)'}</label>
              <div className="relative flex items-center">
                <input type="text" value={deathDate} onChange={(e) => { setDeathDate(e.target.value); const c = calculateAgeFromDob(dob, e.target.value); if (c !== null) setAge(String(c)); }} placeholder={isHi ? 'उदा: 2018 या भाद्रपद सुदी 2' : 'e.g. 2018 or pick date'} className={`${inputCls} pr-9 bg-white`} />
                <div className="relative w-7 h-7 right-8 shrink-0 flex items-center justify-center rounded-lg hover:bg-stone-100 text-stone-600" title={isHi ? 'कैलेंडर से तिथि चुनें' : 'Pick Date'}>
                  <Calendar className="w-4 h-4 pointer-events-none" />
                  <input type="date" max={new Date().toISOString().split('T')[0]} value={/^\d{4}-\d{2}-\d{2}$/.test(deathDate) ? deathDate : ''} onChange={(e) => { if (e.target.value) { setDeathDate(e.target.value); const c = calculateAgeFromDob(dob, e.target.value); if (c !== null) setAge(String(c)); } }} className="absolute inset-0 opacity-0 cursor-pointer" />
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-bold text-slate-900 mb-1">{isHi ? 'रिश्ता / पदवी' : 'Relation Role'}</label>
              <select value={roleHi} onChange={(e) => { setRoleHi(e.target.value); setRoleEn(EDITABLE_ROLE_OPTIONS.find((r) => r.roleHi === e.target.value)?.roleEn || e.target.value); }} className={inputCls}>
                {EDITABLE_ROLE_OPTIONS.map((r) => <option key={r.roleHi} value={r.roleHi}>{r.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-900 mb-1">{isHi ? 'वैवाहिक स्थिति' : 'Marital Status'}</label>
              <select value={status} onChange={(e) => { const n = e.target.value as MemberMaritalStatus; setStatus(n); setAddToMatrimony(n === 'unmarried'); }} className={inputCls}>
                {MARITAL_STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{isHi ? o.optionHi : o.optionEn}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-900 mb-1">{isHi ? '📅 जन्म तिथि (DOB)' : '📅 Date of Birth'}</label>
              <input type="date" value={dob} max={new Date().toISOString().split('T')[0]} onChange={(e) => { setDob(e.target.value); const c = calculateAgeFromDob(e.target.value, isDeceased ? deathDate : undefined); if (c !== null) setAge(String(c)); }} className={inputCls} />
            </div>
            <div>
              <label className="block font-bold text-slate-900 mb-1">{isDeceased ? (isHi ? '🕯️ निधन आयु (वर्ष)' : '🕯️ Age at Passing') : (isHi ? '🎂 आयु (वर्ष)' : '🎂 Age (Years)')}</label>
              <input type="number" value={age} onChange={(e) => setAge(e.target.value)} min="0" max="125" placeholder={isDeceased ? (isHi ? 'उदा. 78' : 'e.g. 78') : (isHi ? 'उदा. 24' : 'e.g. 24')} className={inputCls} />
            </div>
          </div>

          {['engaged', 'married'].includes(status) && (hasLinkedSpouse ? (
            <div className="p-2.5 rounded-2xl bg-rose-50/90 border border-rose-200 text-xs font-bold text-rose-950 flex items-center justify-between gap-2">
              <span className="truncate">{status === 'engaged' ? '💍 मंगेतर:' : '💑 जीवनसाथी:'} {linkedPartnerName || 'जुड़े हुए'}</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[10px] font-extrabold text-emerald-700 bg-white px-2 py-0.5 rounded-full border border-emerald-200">{isHi ? 'लिंक है ✓' : 'Linked ✓'}</span>
                {onUnlinkPartner && (
                  <button type="button" onClick={handleUnlinkSpouse} disabled={isSubmitting} className="text-[10px] font-extrabold text-rose-700 bg-white hover:bg-rose-100 px-2 py-0.5 rounded-full border border-rose-300">
                    {isHi ? 'लिंक हटाएं' : 'Unlink'}
                  </button>
                )}
              </div>
            </div>
          ) : !isDeceased && allMembers.length > 0 && (
            <SpousePickerFlow
              allMembers={allMembers}
              excludeMemberId={member.id}
              targetGender={member.gender === 'F' ? 'M' : 'F'}
              ownGotra={gotra || member.gotra}
              selectedPartner={selectedPartner}
              onSelectPartner={setSelectedPartner}
            />
          ))}

          {!isDeceased && hasLinkedSpouse && (status === 'divorced' || status === 'unmarried') && (
            <div className="p-2.5 rounded-2xl bg-amber-50 border border-amber-300 text-[11px] font-bold text-amber-900">
              {isHi
                ? `ℹ️ सुरक्षित करते ही "${linkedPartnerName || 'साथी'}" के साथ जुड़ा जीवनसाथी लिंक स्वतः हट जाएगा।`
                : `ℹ️ Saving will automatically unlink "${linkedPartnerName || 'partner'}" on both profiles.`}
            </div>
          )}

          {!isDeceased && ['unmarried', 'divorced', 'widowed'].includes(status) && (!isMarriageAgeEligible(dob, age) ? (
            <div className="p-2.5 bg-amber-50/90 border border-amber-200/90 rounded-2xl text-[11px] font-bold text-amber-900 flex items-center gap-2">
              <span>🔒</span><span>{isHi ? 'आयु 18 वर्ष से कम है — बाल विवाह रोकथाम हेतु वैवाहिक मंच 18+ उम्र पर खुलेगा।' : 'Age under 18 — Matrimony listing unlocks automatically at 18+.'}</span>
            </div>
          ) : (
            <div className="p-2.5 bg-gradient-to-r from-rose-50/90 via-amber-50/80 to-rose-50/90 rounded-2xl border border-rose-200/90 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Heart className="w-4 h-4 text-rose-600 fill-rose-500 shrink-0" />
                <div className="min-w-0">
                  <span className="font-black text-xs text-rose-950 truncate block">
                    {member.hasBiodata ? (isHi ? 'वैवाहिक मंच पर दिखाएँ' : 'Show on Matrimony') : status === 'unmarried' ? (isHi ? 'वैवाहिक बायोडाटा भरें' : 'Fill Matrimony Biodata') : (isHi ? 'पुनर्विवाह बायोडाटा भरें' : 'Fill Remarriage Biodata')}
                  </span>
                  <span className="text-[10px] text-slate-500 truncate block">
                    {member.hasBiodata
                      ? (addToMatrimony ? (isHi ? 'कार्ड अभी लाइव है (बंद करने पर छुप जाएगा)' : 'Card is live (turn OFF to hide)') : (isHi ? 'कार्ड अभी छुपा है (चालू करने पर दिखेगा)' : 'Card is hidden (turn ON to show)'))
                      : (isHi ? 'सेव करते ही Auto-Fill फ़ॉर्म खुलेगा' : 'Opens auto-filled biodata after save')}
                  </span>
                </div>
              </div>
              <button type="button" onClick={() => setAddToMatrimony(!addToMatrimony)} className={`text-[10px] font-black px-2.5 py-1 rounded-xl border shrink-0 ${addToMatrimony ? 'bg-rose-500 text-white border-rose-600' : 'bg-white text-slate-600 border-slate-200'}`}>
                {addToMatrimony ? (isHi ? 'चालू (ON)' : 'ON') : (isHi ? 'बंद (OFF)' : 'OFF')}
              </button>
            </div>
          ))}

          <div>
            <label className="block font-bold text-slate-900 mb-1">{isHi ? 'पिता का नाम' : "Father's Name"}</label>
            <input type="text" value={fatherName} onChange={(e) => setFatherName(e.target.value)} placeholder={isHi ? 'पिता का नाम' : "Father's name"} className={inputCls} />
          </div>

          {lockedControls.length > 0 && (
            <div className={lockedControls.length > 1 ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5' : ''}>
              {lockedControls.map((f) => (
                <div key={f.key}>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-slate-900">{f.label}</label>
                    {!f.unlocked && <button type="button" onClick={f.unlock} className="text-[10px] font-extrabold text-amber-800 hover:text-amber-950 underline">{isHi ? 'बदलें' : 'Change'}</button>}
                  </div>
                  {!f.unlocked ? (
                    <div className="w-full bg-amber-50/70 border border-amber-200/90 rounded-xl px-3 py-1.5 text-xs text-slate-800 font-bold flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <span className="truncate">{f.lockedText}</span>
                    </div>
                  ) : f.editor}
                </div>
              ))}
            </div>
          )}

          {lockedControls.some((f) => f.unlocked) && (isMukhiya || isSpouseOrPiharHead) && (
            <p className="text-[10px] font-bold text-amber-800 bg-amber-50/90 border border-amber-200 rounded-xl px-2.5 py-1">
              {isHi ? 'ℹ️ यहाँ गोत्र या गाँव बदलने पर इसी वंश/पीहर के सभी सदस्यों में अपने-आप अपडेट होगा (अन्य पक्ष सुरक्षित रहेंगे)।' : 'ℹ️ Updating Gotra or Village cascades across this blood/Pihar branch automatically (other branch stays intact).'}
            </p>
          )}

          <div>
            <label className="block font-bold text-slate-900 mb-1">{isHi ? 'मोबाइल नंबर' : 'Mobile Number'}</label>
            <input type="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="98765XXXXX" maxLength={10} className={inputCls} />
          </div>
        </form>

        {/* Always-Visible Sticky Bottom Save Footer */}
        <div className="shrink-0 px-4 py-2.5 flex items-center justify-between gap-2 border-t border-slate-100 bg-white/95 backdrop-blur-md">
          {onDelete && (
            <button type="button" onClick={handleDelete} className="px-2 py-1.5 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 flex items-center gap-1 shrink-0">
              <Trash2 className="w-3.5 h-3.5" /><span>{isHi ? 'हटाएं' : 'Remove'}</span>
            </button>
          )}
          <div className="flex items-center gap-2 ml-auto">
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border hidden sm:inline-flex ${hasChanges ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
              {hasChanges ? (isHi ? '● बदलाव तैयार' : '● Unsaved') : (isHi ? '✓ अपडेट है' : '✓ Saved')}
            </span>
            <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200">{isHi ? 'रद्द' : 'Cancel'}</button>
            <button
              type="submit"
              form="edit-member-form"
              disabled={isSubmitting}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-xs disabled:opacity-50 ${
                hasChanges
                  ? 'text-slate-950 bg-gradient-to-tr from-amber-400 via-amber-300 to-amber-200 border border-amber-300'
                  : 'text-white bg-slate-900 hover:bg-slate-800'
              }`}
            >
              <CheckCircle2 className={`w-3.5 h-3.5 ${hasChanges ? 'text-emerald-800' : 'text-emerald-400'}`} />
              <span>{isSubmitting ? (isHi ? 'सेव हो रहा...' : 'Saving...') : (hasChanges ? (isHi ? 'अपडेट सहेजें' : 'Save Updates') : (isHi ? 'सुरक्षित करें' : 'Save'))}</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
