// [GSA-SHR-B-TYP-01: Shared Types & Gotra Enums]

export const GHANCHI_GOTRAS = [
  "बोराणा (Borana)",
  "सोलंकी (Solanki)",
  "पंवार (Panwar)",
  "राठौड़ (Rathore)",
  "परमार (Parmar)",
  "चौहान (Chauhan)",
  "भाटी (Bhati)",
  "सोनगरा (Songara)",
  "देवड़ा (Deora)",
  "सांखला (Sankhla)",
  "टांक (Tank)",
  "गहलोत (Gehlot)",
  "खंडेलवाल (Khandelwal)",
  "काटारिया (Katariya)",
  "भाटीवाल (Bhatiwal)"
] as const;

export type GotraType = typeof GHANCHI_GOTRAS[number];

export type MaritalStatus = 'unmarried' | 'engaged' | 'married' | 'divorced' | 'widowed';

export type ProfessionCategory =
  | 'Business / Shop'
  | 'Private Job'
  | 'Government Job'
  | 'Self Employed / Professional'
  | 'Student'
  | 'Housewife'
  | 'Retired';

export interface MemberProfile {
  id: string;
  userId: string;
  familyId: string;
  fullName: string;
  gender: 'male' | 'female' | 'other';
  dob: string;
  age: number;
  bloodGroup?: string;
  fatherName: string;
  motherName: string;
  spouseName?: string;
  nanihalGotra: string;
  nanihalPlace: string;
  paternalGotra: GotraType | string;
  nativePlace: string;
  nativeDistrict: string;
  currentAddress: string;
  currentCity: string;
  currentDistrict: string;
  currentState: string;
  pincode: string;
  educationQualification: string;
  professionType: ProfessionCategory;
  professionDetails?: string;
  companyName?: string;
  maritalStatus: MaritalStatus;
  availableForMarriage: boolean;
  photoUrl?: string;
}

export interface FamilyRelation {
  id: string;
  fromMemberId: string;
  toMemberId: string;
  relationType: 'FATHER' | 'MOTHER' | 'SPOUSE' | 'SON' | 'DAUGHTER' | 'BROTHER' | 'SISTER';
}

export interface AIAssistantMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  cardStatus?: 'confirmed' | 'cancelled' | 'opened_edit';
  actionCard?: {
    type: 'UPDATE_STATUS_CONFIRMATION' | 'ADD_MEMBER_CONFIRMATION' | 'UPDATE_PROFILE_CONFIRMATION' | 'DIRECTORY_SEARCH_RESULTS';
    memberId?: string;
    memberName?: string;
    targetStatus?: MaritalStatus;
    payload?: any;
  };
}

// [GSA-SHR-S-UT-02: Shared Hindi-English Bilingual Identity & Consonant Skeleton Matcher]
const HI_CONSONANTS: Record<string, string> = {
  क: 'k', ख: 'k', ग: 'g', घ: 'g', ङ: 'n',
  च: 'c', छ: 'c', ज: 'j', झ: 'j', ञ: 'n',
  ट: 't', ठ: 't', ड: 'd', ढ: 'd', ण: 'n',
  त: 't', थ: 't', द: 'd', ध: 'd', न: 'n',
  प: 'p', फ: 'p', ब: 'b', भ: 'b', म: 'm',
  य: 'y', र: 'r', ल: 'l', व: 'v',
  श: 's', ष: 's', स: 's', ह: 'h',
  ड़: 'r', ढ़: 'r', 'ं': 'n', 'ँ': 'n',
};

export function toBilingualConsonantSkeleton(raw?: string | null): string {
  const s = (raw || '')
    .normalize('NFC')
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
    .replace(/^(s\/o|d\/o|w\/o|c\/o|shrimati|shri|smt\.?|mr\.?|mrs\.?|ms\.?|late|श्रीमती|श्रीमति|सुश्री|श्री|स्वर्गीय|स्व\.?)\s+/gi, '')
    .replace(/(जी|ji)\s*$/gi, '')
    .replace(/[\u093C\u094D]/g, '')
    .toLowerCase()
    .trim();
  if (!s) return '';

  let latin = '';
  for (const ch of s) latin += HI_CONSONANTS[ch] ?? ch;

  return latin
    .replace(/(ch|kh|gh|jh|th|dh|ph|bh|sh)/g, (m) => m[0])
    .replace(/w/g, 'v')
    .replace(/m(?=[pbtdkgcj])/g, 'n')
    .replace(/[aeiou\u0900-\u097F\s\-_.()]/g, '');
}

const sameNameOrPrefix = (a: string, b: string, minLen = 4) =>
  Boolean(a && b && (a === b || (Math.min(a.length, b.length) >= minLen && (a.startsWith(b) || b.startsWith(a)))));

export function isSameFatherSkeleton(f1: string, f2: string): boolean {
  if (!f1 || !f2) return false;
  if (f1 === f2) return true;
  const shorter = f1.length <= f2.length ? f1 : f2;
  const longer = f1.length <= f2.length ? f2 : f1;
  if (shorter.length >= 3) return longer.startsWith(shorter);
  return shorter.length === 2 && longer.startsWith(shorter) && longer.slice(2).startsWith('rm');
}

export function isSameMemberIdentity(
  candidate: { fullName?: string | null; fatherName?: string | null; nativeVillage?: string | null; paternalGotra?: string | null; phone?: string | null },
  input: { name?: string | null; fatherName?: string | null; village?: string | null; gotra?: string | null; phone?: string | null }
): boolean {
  const s1 = toBilingualConsonantSkeleton(candidate.fullName);
  const s2 = toBilingualConsonantSkeleton(input.name);
  if (!s1 || !s2 || !sameNameOrPrefix(s1, s2, 4)) return false;

  const p1 = (candidate.phone || '').replace(/\D/g, '').slice(-10);
  const p2 = (input.phone || '').replace(/\D/g, '').slice(-10);
  const samePhone = p1.length === 10 && p2.length === 10 && p1 === p2;

  const f1 = toBilingualConsonantSkeleton(candidate.fatherName);
  const f2 = toBilingualConsonantSkeleton(input.fatherName);
  if (f1 && f2) {
    if (!isSameFatherSkeleton(f1, f2)) return false;
  } else if (f1 !== f2) {
    if (!samePhone) return false;
  } else if (samePhone) {
    return true;
  }

  const g1 = toBilingualConsonantSkeleton(candidate.paternalGotra);
  const g2 = toBilingualConsonantSkeleton(input.gotra);
  if (g1 && g2 && g1 !== g2) return false;

  const v1 = toBilingualConsonantSkeleton(candidate.nativeVillage);
  const v2 = toBilingualConsonantSkeleton(input.village);
  if (v1 && v2) return v1 === v2 || v1.includes(v2) || v2.includes(v1);
  if (samePhone) return true;

  if (g1 && g2) return g1 === g2;
  return Boolean(f1 && f2);
}

// [GSA-SHR-S-UT-03: Unified Bilingual Phonetic Search & Relevance Engine]
export interface PreparedBilingualQuery {
  q: string;
  qCompact: string;
  qBase: string;
  qSkel: string;
  qStemSkel: string;
}

const stripHonorificPrefix = (s: string) =>
  s.replace(/^(s\/o|d\/o|w\/o|c\/o|shrimati|shri|smt\.?|mr\.?|mrs\.?|ms\.?|late|श्रीमती|श्रीमति|सुश्री|श्री|स्वर्गीय|स्व\.?)\s*/i, '');

const stripIndicSearchStem = (s: string) =>
  stripHonorificPrefix(s.trim())
    .replace(/(जी|ji)\s*$/i, '')
    .replace(/(ram|lal|bhai|das|chand|mal|devi|bai|kumari|ben|राम|लाल|भाई|दास|चंद|मल|देवी|बाई|कुमारी|बेन)\s*$/i, '')
    .trim();

export function prepareBilingualQuery(rawQuery: string): PreparedBilingualQuery | null {
  const q = (rawQuery || '').trim().toLowerCase();
  if (!q) return null;
  const qCompact = q.replace(/\s+/g, '');
  const stripped = qCompact.replace(/(जी|ji)$/, '');
  const qBase = stripped.length >= 3 ? stripped : qCompact;
  const qSkel = q.length >= 3 ? toBilingualConsonantSkeleton(q) : '';
  const qStemSkel = q.length >= 4 ? toBilingualConsonantSkeleton(stripIndicSearchStem(q)) : '';
  return { q, qCompact, qBase, qSkel, qStemSkel };
}

export function scoreBilingualText(pq: PreparedBilingualQuery, fieldVal?: string | null): number {
  if (!fieldVal) return 0;
  const lower = fieldVal.toLowerCase().trim();
  if (!lower) return 0;
  const comp = lower.replace(/\s+/g, '');
  const compNoHon = stripHonorificPrefix(lower).replace(/\s+/g, '');

  if (lower.startsWith(pq.q) || comp.startsWith(pq.qCompact) || compNoHon.startsWith(pq.qCompact)) return 4;
  if (lower.includes(pq.q) || comp.includes(pq.qCompact) || (pq.qBase.length >= 3 && comp.includes(pq.qBase))) return 3;

  const fSkel = pq.qSkel.length >= 2 || pq.qStemSkel.length >= 2 ? toBilingualConsonantSkeleton(fieldVal) : '';
  if (!fSkel) return 0;

  if (pq.qSkel.length >= 2 && (fSkel === pq.qSkel || (pq.qSkel.length >= 3 && fSkel.startsWith(pq.qSkel)))) return 3;
  if (pq.qSkel.length >= 3 && fSkel.includes(pq.qSkel)) return 2;
  if (pq.qStemSkel.length >= 2 && (fSkel === pq.qStemSkel || (pq.qStemSkel.length >= 3 && fSkel.startsWith(pq.qStemSkel)))) return 1;
  return 0;
}

const GOTRA_STRIP_SET: Set<string> = (() => {
  const s = new Set<string>([
    'bhati', 'bhatti', 'भाटी', 'rathore', 'rathor', 'राठौड़', 'राठौर',
    'chauhan', 'chouhan', 'चौहान', 'solanki', 'solanky', 'सोलंकी',
    'parmar', 'परमार', 'panwar', 'पंवार', 'borana', 'बोराणा',
    'gehlot', 'गहलोत', 'deora', 'devda', 'देवड़ा', 'sankhla', 'सांखला',
    'parihar', 'pratihar', 'परिहार', 'प्रतिहार', 'tank', 'taak', 'टांक', 'टाक',
    'dayma', 'दायमा', 'songara', 'सोनगरा', 'khandelwal', 'खंडेलवाल',
    'katariya', 'काटारिया', 'bhatiwal', 'भाटीवाल', 'goyal', 'गोयल', 'kag', 'काग',
  ]);
  for (const g of GHANCHI_GOTRAS) {
    for (const part of g.replace(/[()]/g, ' ').split(/\s+/)) {
      if (part.trim().length >= 2) s.add(part.trim().toLowerCase());
    }
  }
  return s;
})();

export function stripGotraFromName(rawName?: string | null, extraGotras?: Array<string | null | undefined>): string {
  const clean = (rawName || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const tokens = clean.split(' ');
  if (tokens.length <= 1) return clean;
  const extras = new Set(GOTRA_STRIP_SET);
  for (const eg of extraGotras || []) {
    for (const part of String(eg || '').replace(/[()]/g, ' ').split(/\s+/)) {
      if (part.trim().length >= 2) extras.add(part.trim().toLowerCase());
    }
  }
  const filtered = tokens.filter((w) => !extras.has(w.replace(/[(),.]/g, '').toLowerCase()));
  return (filtered.length > 0 ? filtered.join(' ') : clean).replace(/[,.\s]+$/, '').trim();
}

export function scoreBilingualFields(
  pq: PreparedBilingualQuery,
  groups: { primary?: Array<string | null | undefined>; secondary?: Array<string | null | undefined>; meta?: Array<string | null | undefined> }
): number {
  const maxOf = (arr?: Array<string | null | undefined>) => {
    let best = 0;
    if (!arr) return 0;
    for (const val of arr) {
      const s = scoreBilingualText(pq, val);
      if (s > best) best = s;
      if (best === 4) break;
    }
    return best;
  };
  return maxOf(groups.primary) * 100 + maxOf(groups.secondary) * 10 + maxOf(groups.meta);
}
