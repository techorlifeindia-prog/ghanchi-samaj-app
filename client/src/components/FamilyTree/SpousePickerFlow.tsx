// [GSA-FAM-F-CM-04: 4-Step Cascading Spouse / Fiancé(e) Selector (Village → Gotra → Father → Candidate)]
import React, { useMemo, useState } from 'react';
import { CheckCircle2, HeartHandshake, Search, UserPlus } from 'lucide-react';
import { FamilyMember, calculateAgeFromDob } from '../../types/family';
import { useLanguage } from '../../context/LanguageContext';
import { formatGotra, formatVillage, toCanonicalGotra } from '../../data/locationGotraData';

interface SpousePickerFlowProps {
  allMembers: FamilyMember[];
  excludeMemberId: string;
  targetGender: 'M' | 'F';
  ownGotra?: string;
  mode?: 'spouse' | 'relative';
  relationLabel?: string;
  selectedPartner: FamilyMember | null;
  onSelectPartner: (partner: FamilyMember | null) => void;
  onSwitchToManual?: () => void;
}

export const SpousePickerFlow: React.FC<SpousePickerFlowProps> = ({
  allMembers,
  excludeMemberId,
  targetGender,
  ownGotra,
  mode = 'spouse',
  relationLabel,
  selectedPartner,
  onSelectPartner,
  onSwitchToManual,
}) => {
  const { language } = useLanguage();
  const isHi = language === 'hi';
  const isSpouseMode = mode === 'spouse';

  const [villageKey, setVillageKey] = useState('');
  const [gotraKey, setGotraKey] = useState('');
  const [fatherKey, setFatherKey] = useState('');

  const memberById = useMemo(() => new Map(allMembers.map((m) => [m.id, m])), [allMembers]);

  const candidates = useMemo(() => {
    const unknownFather = isHi ? 'पिता का नाम दर्ज नहीं' : 'Father name not listed';
    const unknownVillage = isHi ? 'गाँव दर्ज नहीं' : 'Village not listed';
    return allMembers
      .filter((m) => m.id !== excludeMemberId && m.gender === targetGender && (!isSpouseMode || !m.spouseId))
      .map((m) => {
        const parentNode = m.parentId ? memberById.get(m.parentId) : undefined;
        const vRaw = (m.village || parentNode?.village || '').trim();
        const vLabel = vRaw || (isSpouseMode ? '' : unknownVillage);
        const vNorm = (vRaw ? formatVillage(vRaw, 'hi') : vLabel).toLowerCase();
        const gCanon = toCanonicalGotra(m.gotra || parentNode?.gotra) || (isSpouseMode ? '' : 'Not Specified');
        const fName = (m.fatherName || (parentNode?.gender === 'M' ? parentNode.nameHi : '') || '').trim() || unknownFather;
        return { member: m, vLabel, vNorm, gCanon, fName };
      })
      .filter((c) => Boolean(c.vNorm && c.gCanon));
  }, [allMembers, memberById, excludeMemberId, targetGender, isHi, isSpouseMode]);

  const villages = useMemo(() => {
    const map = new Map<string, string>();
    candidates.forEach((c) => {
      if (!map.has(c.vNorm)) map.set(c.vNorm, formatVillage(c.vLabel, language));
    });
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [candidates, language]);

  const gotras = useMemo(() => {
    if (!villageKey) return [];
    return Array.from(new Set(candidates.filter((c) => c.vNorm === villageKey).map((c) => c.gCanon)));
  }, [candidates, villageKey]);

  const fathers = useMemo(() => {
    if (!villageKey || !gotraKey) return [];
    return Array.from(
      new Set(candidates.filter((c) => c.vNorm === villageKey && c.gCanon === gotraKey).map((c) => c.fName))
    ).sort();
  }, [candidates, villageKey, gotraKey]);

  const matchedPeople = useMemo(() => {
    if (!villageKey || !gotraKey || !fatherKey) return [];
    return candidates.filter((c) => c.vNorm === villageKey && c.gCanon === gotraKey && c.fName === fatherKey);
  }, [candidates, villageKey, gotraKey, fatherKey]);

  const ownCanon = toCanonicalGotra(ownGotra);
  const selectCls = 'w-full bg-white border border-rose-200 rounded-xl px-2.5 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500 font-bold';

  return (
    <div className="p-3 rounded-2xl bg-gradient-to-br from-rose-50/90 via-amber-50/60 to-white border border-rose-200/90 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-black text-rose-950 flex items-center gap-1.5">
          <HeartHandshake className="w-4 h-4 text-rose-600" />
          {isSpouseMode
            ? (isHi ? 'समाज वंशावली से मंगेतर / जीवनसाथी चुनें' : 'Select Match from Samaj Tree')
            : (isHi ? 'पहले से मौजूद सदस्य को चुनकर लिंक करें' : 'Select Existing Member to Link')}
        </span>
        {onSwitchToManual && (
          <button type="button" onClick={onSwitchToManual} className="text-[10.5px] font-extrabold text-blue-700 hover:underline flex items-center gap-1 shrink-0">
            <UserPlus className="w-3 h-3" /> {isHi ? 'नया नाम लिखें' : 'Add New'}
          </button>
        )}
      </div>

      {candidates.length === 0 ? (
        <div className="bg-white/90 border border-amber-200 rounded-xl p-2.5 text-[11px] font-semibold text-amber-900 flex items-center justify-between gap-2">
          <span>{isSpouseMode ? (isHi ? 'डेटाबेस में अभी कोई अविवाहित/उपलब्ध सदस्य नहीं मिला।' : 'No unlinked members found yet.') : (isHi ? 'कोई मेल खाता सदस्य नहीं मिला।' : 'No matching member found.')}</span>
          {onSwitchToManual && (
            <button type="button" onClick={onSwitchToManual} className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 font-black text-[10px] shrink-0">
              {isHi ? '+ नया जोड़ें' : '+ Add New'}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {/* Step 1: Village */}
          <select
            value={villageKey}
            onChange={(e) => { setVillageKey(e.target.value); setGotraKey(''); setFatherKey(''); onSelectPartner(null); }}
            className={selectCls}
          >
            <option value="">{isHi ? '1️⃣ पहले गाँव चुनें...' : '1️⃣ Select Village...'}</option>
            {villages.map(([val, label]) => <option key={val} value={val}>{label}</option>)}
          </select>

          {/* Step 2: Gotra */}
          {villageKey && (
            <select
              value={gotraKey}
              onChange={(e) => { setGotraKey(e.target.value); setFatherKey(''); onSelectPartner(null); }}
              className={selectCls}
            >
              <option value="">{isHi ? '2️⃣ अब गोत्र चुनें...' : '2️⃣ Select Gotra...'}</option>
              {gotras.map((g) => (
                <option key={g} value={g}>
                  {g === 'Not Specified' ? (isHi ? 'गोत्र दर्ज नहीं' : 'Not Specified') : formatGotra(g, language)}
                  {isSpouseMode && ownCanon && g === ownCanon ? (isHi ? ' ⚠️ (अपना ही गोत्र)' : ' ⚠️ (Same Gotra)') : ''}
                </option>
              ))}
            </select>
          )}

          {/* Step 3: Father's Name */}
          {gotraKey && (
            <select
              value={fatherKey}
              onChange={(e) => { setFatherKey(e.target.value); onSelectPartner(null); }}
              className={selectCls}
            >
              <option value="">{isHi ? '3️⃣ पिता का नाम चुनें...' : "3️⃣ Select Father's Name..."}</option>
              {fathers.map((f) => <option key={f} value={f}>{f.includes('दर्ज नहीं') || f.includes('not listed') ? f : `श्री ${f.replace(/^(श्री|shri|shree)\s*/i, '')}`}</option>)}
            </select>
          )}

          {/* Step 4: Child / Match Selection */}
          {fatherKey && (
            <div className="space-y-1.5 pt-0.5">
              <p className="text-[10.5px] font-extrabold text-slate-600 flex items-center gap-1">
                <Search className="w-3 h-3 text-rose-500" />
                {isSpouseMode
                  ? (isHi ? `4️⃣ ${targetGender === 'F' ? 'कन्या (मंगेतर)' : 'वर (मंगेतर)'} का नाम चुनें:` : '4️⃣ Select Candidate:')
                  : (isHi ? `4️⃣ ${relationLabel || 'सदस्य'} चुनें:` : `4️⃣ Select ${relationLabel || 'Member'}:`)}
              </p>
              {matchedPeople.map(({ member, gCanon }) => {
                const isSelected = selectedPartner?.id === member.id;
                const age = calculateAgeFromDob(member.dob) ?? member.age;
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => onSelectPartner(isSelected ? null : member)}
                    className={`w-full text-left p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-all ${
                      isSelected ? 'bg-rose-600 text-white border-rose-700 shadow-sm' : 'bg-white hover:bg-rose-50 border-rose-200 text-slate-900'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-black text-xs truncate">{member.nameHi || member.nameEn}</p>
                      <p className={`text-[10px] font-semibold truncate ${isSelected ? 'text-rose-100' : 'text-slate-500'}`}>
                        {formatGotra(gCanon, language)}{age ? ` • ${age} ${isHi ? 'वर्ष' : 'Yr'}` : ''}
                      </p>
                    </div>
                    <CheckCircle2 className={`w-4 h-4 shrink-0 ${isSelected ? 'text-white' : 'text-slate-300'}`} />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
