// [GSA-FAM-F-TY-01: Family Types, Shared Role/Status Config & Age Utilities]
export type MemberMaritalStatus = 'married' | 'unmarried' | 'engaged' | 'divorced' | 'widowed';

export interface FamilyMember {
  id: string;
  nameHi: string;
  nameEn: string;
  roleHi: string;
  roleEn: string;
  parentId: string | null;
  spouseId: string | null;
  spouseName?: string;
  gender: 'M' | 'F';
  avatarUrl?: string;
  detailsHi?: string;
  detailsEn?: string;
  statusHi?: string;
  statusEn?: string;
  statusColor?: string;
  fatherName?: string;
  phone?: string;
  dob?: string;
  age?: number;
  isDeceased?: boolean;
  deathDate?: string;
  gotra?: string;
  village?: string;
  district?: string;
  inMatrimony?: boolean;
  hasBiodata?: boolean;
}

export const MARITAL_STATUS_OPTIONS: Array<{
  value: MemberMaritalStatus;
  optionHi: string;
  optionEn: string;
  hi: string;
  en: string;
  matStatus: string;
  color: string;
}> = [
  { value: 'married', optionHi: '👩‍❤️‍👨 विवाहित (Married)', optionEn: '👩‍❤️‍👨 Married', hi: 'विवाहित', en: 'Married', matStatus: 'Married', color: 'bg-emerald-600 text-white' },
  { value: 'unmarried', optionHi: '👤 अविवाहित (Unmarried)', optionEn: '👤 Unmarried', hi: 'अविवाहित', en: 'Unmarried', matStatus: 'Never Married', color: 'bg-slate-200 text-slate-700' },
  { value: 'engaged', optionHi: '💍 सगाई हो चुकी (Engaged)', optionEn: '💍 Engaged', hi: 'सगाई हो चुकी', en: 'Engaged', matStatus: 'Engaged', color: 'bg-pink-500 text-white' },
  { value: 'divorced', optionHi: '💔 तलाक़शुदा (Divorced)', optionEn: '💔 Divorced', hi: 'तलाक़शुदा', en: 'Divorced', matStatus: 'Divorced', color: 'bg-amber-100 text-amber-900 border border-amber-300' },
  { value: 'widowed', optionHi: '🕊️ विधवा / विधुर (Widowed)', optionEn: '🕊️ Widowed', hi: 'विधवा / विधुर', en: 'Widowed', matStatus: 'Widowed', color: 'bg-slate-100 text-slate-800 border border-slate-300' },
];

export const ALWAYS_MARRIED_RELATIONS = ['father', 'mother', 'grandfather', 'grandmother', 'wife', 'husband'];
export const ENGAGED_RELATIONS = ['fiancee', 'fiance'];

export const FAMILY_RELATION_GROUPS: Array<{
  groupHi: string;
  groupEn: string;
  items: Array<{ value: string; optHi: string; optEn: string; roleHi: string; roleEn: string; gender: 'M' | 'F' }>;
}> = [
  {
    groupHi: 'बुजुर्ग (Parents & Grandparents)',
    groupEn: 'Elders (Parents & Grandparents)',
    items: [
      { value: 'father', optHi: '👨‍👧‍👦 पिता (Father)', optEn: '👨‍👧‍👦 Father', roleHi: 'पिता', roleEn: 'Father', gender: 'M' },
      { value: 'mother', optHi: '👩‍👧‍👦 माता (Mother)', optEn: '👩‍👧‍👦 Mother', roleHi: 'माता', roleEn: 'Mother', gender: 'F' },
      { value: 'grandfather', optHi: '👴 दादाजी (Grandfather)', optEn: '👴 Grandfather', roleHi: 'दादाजी', roleEn: 'Grandfather', gender: 'M' },
      { value: 'grandmother', optHi: '👵 दादीजी (Grandmother)', optEn: '👵 Grandmother', roleHi: 'दादीजी', roleEn: 'Grandmother', gender: 'F' },
    ],
  },
  {
    groupHi: 'जीवनसाथी / मंगेतर (Spouse & Engaged)',
    groupEn: 'Spouse & Fiancé(e)',
    items: [
      { value: 'wife', optHi: '👰 पत्नी (Wife)', optEn: '👰 Wife', roleHi: 'पत्नी', roleEn: 'Wife', gender: 'F' },
      { value: 'husband', optHi: '🤵 पति (Husband)', optEn: '🤵 Husband', roleHi: 'पति', roleEn: 'Husband', gender: 'M' },
      { value: 'fiancee', optHi: '💍 मंगेतर - वधू / बहू (Fiancée)', optEn: '💍 Fiancée (Engaged Bride)', roleHi: 'मंगेतर', roleEn: 'Fiancée', gender: 'F' },
      { value: 'fiance', optHi: '💍 मंगेतर - वर / दामाद (Fiancé)', optEn: '💍 Fiancé (Engaged Groom)', roleHi: 'मंगेतर', roleEn: 'Fiancé', gender: 'M' },
    ],
  },
  {
    groupHi: 'संतान व भाई-बहन (Children & Siblings)',
    groupEn: 'Children & Siblings',
    items: [
      { value: 'son', optHi: '👦 बेटा (Son)', optEn: '👦 Son', roleHi: 'बेटा', roleEn: 'Son', gender: 'M' },
      { value: 'daughter', optHi: '👧 बेटी (Daughter)', optEn: '👧 Daughter', roleHi: 'बेटी', roleEn: 'Daughter', gender: 'F' },
      { value: 'brother', optHi: '👨 भाई (Brother)', optEn: '👨 Brother', roleHi: 'भाई', roleEn: 'Brother', gender: 'M' },
      { value: 'sister', optHi: '👩 बहन (Sister)', optEn: '👩 Sister', roleHi: 'बहन', roleEn: 'Sister', gender: 'F' },
    ],
  },
];

export const EDITABLE_ROLE_OPTIONS: Array<{ roleHi: string; roleEn: string; label: string; gender?: 'M' | 'F' }> = [
  { roleHi: 'स्वयं', roleEn: 'Self', label: 'स्वयं (Self)' },
  ...FAMILY_RELATION_GROUPS.flatMap((g) =>
    g.items.map((i) => ({ roleHi: i.roleHi, roleEn: i.roleEn, label: `${i.roleHi} (${i.roleEn})`, gender: i.gender }))
  ),
  { roleHi: 'सदस्य', roleEn: 'Member', label: 'सदस्य (Member)' },
];

export function parseStatusFromMember(member: FamilyMember | null): MemberMaritalStatus {
  const sHi = member?.statusHi || '';
  const sEn = (member?.statusEn || '').toLowerCase();
  if (sHi.includes('तलाक़शुदा') || sEn.includes('divorced')) return 'divorced';
  if (sHi.includes('विधवा') || sHi.includes('विधुर') || sEn.includes('widow')) return 'widowed';
  if (sHi.includes('अविवाहित') || sEn.includes('unmarried')) return 'unmarried';
  if (sHi.includes('सगाई') || sEn.includes('engaged')) return 'engaged';
  return 'married';
}

export function getStatusMeta(status: string) {
  return MARITAL_STATUS_OPTIONS.find((s) => s.value === status) || MARITAL_STATUS_OPTIONS[0];
}

export function calculateAgeFromDob(dob?: string | null, asOfDate?: string | null): number | null {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const rawAsOf = (asOfDate || '').trim();
  if (rawAsOf) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(rawAsOf)) {
      const ref = new Date(rawAsOf);
      let age = ref.getFullYear() - birth.getFullYear();
      const mDiff = ref.getMonth() - birth.getMonth();
      if (mDiff < 0 || (mDiff === 0 && ref.getDate() < birth.getDate())) age--;
      return age >= 0 ? age : null;
    }
    const yMatch = rawAsOf.match(/\d{4}/)?.[0];
    if (yMatch) {
      const age = parseInt(yMatch, 10) - birth.getFullYear();
      return age >= 0 ? age : null;
    }
  }
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const mDiff = today.getMonth() - birth.getMonth();
  if (mDiff < 0 || (mDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age >= 0 ? age : null;
}

export function isMarriageAgeEligible(dob?: string | null, manualAge?: string | number | null): boolean {
  const fromDob = calculateAgeFromDob(dob);
  const effectiveAge =
    fromDob !== null
      ? fromDob
      : manualAge !== undefined && manualAge !== null && String(manualAge).trim() !== ''
        ? parseInt(String(manualAge), 10)
        : null;
  if (effectiveAge === null || Number.isNaN(effectiveAge)) return true;
  return effectiveAge >= 18;
}

export function formatLifeSpanLabel(dob?: string | null, deathDate?: string | null): string {
  const bYear = (dob || '').match(/\d{4}/)?.[0] || '';
  const rawD = (deathDate || '').trim();
  const dYear = rawD.match(/\d{4}/)?.[0] || '';
  if (bYear && dYear) return `${bYear}–${dYear}`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(rawD)) {
    const [y, m, d] = rawD.split('-');
    return `${d}/${m}/${y}`;
  }
  return rawD || dYear;
}
