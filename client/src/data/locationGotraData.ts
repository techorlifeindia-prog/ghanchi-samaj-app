// [GSA-LOC-S-UT-01: Shared Location & Gotra Master Data Utilities]

export interface OptionItem {
  value: string;
  hi: string;
  en: string;
}

export const GOTRA_OPTIONS: OptionItem[] = [
  { value: 'Borana', hi: 'बोराणा', en: 'Borana' },
  { value: 'Solanki', hi: 'सोलंकी', en: 'Solanki' },
  { value: 'Panwar', hi: 'पंवार', en: 'Panwar' },
  { value: 'Rathore', hi: 'राठौड़', en: 'Rathore' },
  { value: 'Bhati', hi: 'भाटी', en: 'Bhati' },
  { value: 'Chauhan', hi: 'चौहान', en: 'Chauhan' },
  { value: 'Parmar', hi: 'परमार', en: 'Parmar' },
  { value: 'Gehlot', hi: 'गहलोत', en: 'Gehlot' },
  { value: 'Deora', hi: 'देवड़ा', en: 'Deora' },
  { value: 'Sankhla', hi: 'सांखला', en: 'Sankhla' },
  { value: 'Parihar', hi: 'परिहार', en: 'Parihar' },
  { value: 'Taak', hi: 'टाक', en: 'Taak' },
  { value: 'Dayma', hi: 'दायमा', en: 'Dayma' }
];

export const VILLAGE_OPTIONS = {
  hi: ['आकोली', 'बागरा', 'सियाणा', 'धानपुर', 'रायपुरिया', 'बिबलसर', 'डूडसी', 'नागणी', 'मायलावास', 'मोक', 'रेवतड़ा', 'साँथू', 'चूरा', 'धाणसा', 'बाकरा', 'सेरणा', 'आहोर', 'भीनमाल', 'सांचौर', 'सुमेरपुर'],
  en: ['Akoli', 'Bagra', 'Siyana', 'Dhanpur', 'Raipuriya', 'Bibalsar', 'Dudsi', 'Nagani', 'Maylawas', 'Mok', 'Revatda', 'Santhu', 'Chura', 'Dhansa', 'Bakra', 'Serna', 'Ahore', 'Bhinmal', 'Sanchore', 'Sumerpur']
};

export const DISTRICT_OPTIONS = {
  hi: ['जालोर', 'जोधपुर', 'पाली', 'सिरोही', 'बाड़मेर', 'बालोतरा', 'अहमदाबाद', 'सूरत', 'मुंबई'],
  en: ['Jalore', 'Jodhpur', 'Pali', 'Sirohi', 'Barmer', 'Balotra', 'Ahmedabad', 'Surat', 'Mumbai']
};

export const STATE_OPTIONS = {
  hi: ['राजस्थान', 'गुजरात', 'महाराष्ट्र', 'कर्नाटक', 'तेलंगाना', 'मध्य प्रदेश', 'दिल्ली'],
  en: ['Rajasthan', 'Gujarat', 'Maharashtra', 'Karnataka', 'Telangana', 'Madhya Pradesh', 'Delhi']
};

export const CITY_OPTIONS = {
  hi: ['जोधपुर', 'जालोर', 'पाली', 'अहमदाबाद', 'सूरत', 'मुंबई', 'बेंगलुरु', 'पुणे', 'हैदराबाद'],
  en: ['Jodhpur', 'Jalore', 'Pali', 'Ahmedabad', 'Surat', 'Mumbai', 'Bengaluru', 'Pune', 'Hyderabad']
};

// [GSA-LOC-S-UT-02: Bi-directional Bilingual Mapping Dictionaries]
const GOTRA_MAP: Record<string, { hi: string; en: string }> = {
  'borana': { hi: 'बोराणा', en: 'Borana' },
  'बोराणा': { hi: 'बोराणा', en: 'Borana' },
  'बोराना': { hi: 'बोराणा', en: 'Borana' },
  'solanki': { hi: 'सोलंकी', en: 'Solanki' },
  'सोलंकी': { hi: 'सोलंकी', en: 'Solanki' },
  'सोलकी': { hi: 'सोलंकी', en: 'Solanki' },
  'panwar': { hi: 'पंवार', en: 'Panwar' },
  'पंवार': { hi: 'पंवार', en: 'Panwar' },
  'rathore': { hi: 'राठौड़', en: 'Rathore' },
  'राठौड़': { hi: 'राठौड़', en: 'Rathore' },
  'राठौड़': { hi: 'राठौड़', en: 'Rathore' },
  'राठौर': { hi: 'राठौड़', en: 'Rathore' },
  'bhati': { hi: 'भाटी', en: 'Bhati' },
  'भाटी': { hi: 'भाटी', en: 'Bhati' },
  'chauhan': { hi: 'चौहान', en: 'Chauhan' },
  'चौहान': { hi: 'चौहान', en: 'Chauhan' },
  'parmar': { hi: 'परमार', en: 'Parmar' },
  'परमार': { hi: 'परमार', en: 'Parmar' },
  'gehlot': { hi: 'गहलोत', en: 'Gehlot' },
  'गहलोत': { hi: 'गहलोत', en: 'Gehlot' },
  'deora': { hi: 'देवड़ा', en: 'Deora' },
  'देवड़ा': { hi: 'देवड़ा', en: 'Deora' },
  'sankhla': { hi: 'सांखला', en: 'Sankhla' },
  'सांखला': { hi: 'सांखला', en: 'Sankhla' },
  'parihar': { hi: 'परिहार', en: 'Parihar' },
  'परिहार': { hi: 'परिहार', en: 'Parihar' },
  'taak': { hi: 'टाक', en: 'Taak' },
  'टाक': { hi: 'टाक', en: 'Taak' },
  'dayma': { hi: 'दायमा', en: 'Dayma' },
  'दायमा': { hi: 'दायमा', en: 'Dayma' }
};

const VILLAGE_MAP: Record<string, { hi: string; en: string }> = {
  'aakoli': { hi: 'आकोली', en: 'Akoli' },
  'akoli': { hi: 'आकोली', en: 'Akoli' },
  'आकोली': { hi: 'आकोली', en: 'Akoli' },
  'अकोली': { hi: 'आकोली', en: 'Akoli' },
  'bagra': { hi: 'बागरा', en: 'Bagra' },
  'बागरा': { hi: 'बागरा', en: 'Bagra' },
  'siyana': { hi: 'सियाणा', en: 'Siyana' },
  'सियाणा': { hi: 'सियाणा', en: 'Siyana' },
  'सियाना': { hi: 'सियाणा', en: 'Siyana' },
  'dhanpur': { hi: 'धानपुर', en: 'Dhanpur' },
  'धानपुर': { hi: 'धानपुर', en: 'Dhanpur' },
  'raipuriya': { hi: 'रायपुरिया', en: 'Raipuriya' },
  'रायपुरिया': { hi: 'रायपुरिया', en: 'Raipuriya' },
  'bibalsar': { hi: 'बिबलसर', en: 'Bibalsar' },
  'बिबलसर': { hi: 'बिबलसर', en: 'Bibalsar' },
  'dudsi': { hi: 'डूडसी', en: 'Dudsi' },
  'डूडसी': { hi: 'डूडसी', en: 'Dudsi' },
  'डुडसी': { hi: 'डूडसी', en: 'Dudsi' },
  'nagani': { hi: 'नागणी', en: 'Nagani' },
  'नागणी': { hi: 'नागणी', en: 'Nagani' },
  'नागनी': { hi: 'नागणी', en: 'Nagani' },
  'maylawas': { hi: 'मायलावास', en: 'Maylawas' },
  'mailawas': { hi: 'मायलावास', en: 'Maylawas' },
  'मायलावास': { hi: 'मायलावास', en: 'Maylawas' },
  'mok': { hi: 'मोक', en: 'Mok' },
  'मोक': { hi: 'मोक', en: 'Mok' },
  'मौक': { hi: 'मोक', en: 'Mok' },
  'मोंक': { hi: 'मोक', en: 'Mok' },
  'revatda': { hi: 'रेवतड़ा', en: 'Revatda' },
  'rewatra': { hi: 'रेवतड़ा', en: 'Revatda' },
  'रेवतड़ा': { hi: 'रेवतड़ा', en: 'Revatda' },
  'रेवतडा': { hi: 'रेवतड़ा', en: 'Revatda' },
  'santhu': { hi: 'साँथू', en: 'Santhu' },
  'साँथू': { hi: 'साँथू', en: 'Santhu' },
  'सांथू': { hi: 'साँथू', en: 'Santhu' },
  'सांथु': { hi: 'साँथू', en: 'Santhu' },
  'साँथु': { hi: 'साँथू', en: 'Santhu' },
  'chura': { hi: 'चूरा', en: 'Chura' },
  'चूरा': { hi: 'चूरा', en: 'Chura' },
  'चुरा': { hi: 'चूरा', en: 'Chura' },
  'dhansa': { hi: 'धाणसा', en: 'Dhansa' },
  'धाणसा': { hi: 'धाणसा', en: 'Dhansa' },
  'धानसा': { hi: 'धाणसा', en: 'Dhansa' },
  'bakra': { hi: 'बाकरा', en: 'Bakra' },
  'बाकरा': { hi: 'बाकरा', en: 'Bakra' },
  'बाकरा गाँव': { hi: 'बाकरा', en: 'Bakra' },
  'serna': { hi: 'सेरणा', en: 'Serna' },
  'सेरणा': { hi: 'सेरणा', en: 'Serna' },
  'सेरना': { hi: 'सेरणा', en: 'Serna' },
  'ahore': { hi: 'आहोर', en: 'Ahore' },
  'आहोर': { hi: 'आहोर', en: 'Ahore' },
  'bhinmal': { hi: 'भीनमाल', en: 'Bhinmal' },
  'भीनमाल': { hi: 'भीनमाल', en: 'Bhinmal' },
  'sanchore': { hi: 'सांचौर', en: 'Sanchore' },
  'सांचौर': { hi: 'सांचौर', en: 'Sanchore' },
  'sumerpur': { hi: 'सुमेरपुर', en: 'Sumerpur' },
  'सुमेरपुर': { hi: 'सुमेरपुर', en: 'Sumerpur' }
};

const DISTRICT_MAP: Record<string, { hi: string; en: string }> = {
  'jalore': { hi: 'जालोर', en: 'Jalore' },
  'जालोर': { hi: 'जालोर', en: 'Jalore' },
  'jodhpur': { hi: 'जोधपुर', en: 'Jodhpur' },
  'जोधपुर': { hi: 'जोधपुर', en: 'Jodhpur' },
  'pali': { hi: 'पाली', en: 'Pali' },
  'पाली': { hi: 'पाली', en: 'Pali' },
  'sirohi': { hi: 'सिरोही', en: 'Sirohi' },
  'सिरोही': { hi: 'सिरोही', en: 'Sirohi' },
  'barmer': { hi: 'बाड़मेर', en: 'Barmer' },
  'बाड़मेर': { hi: 'बाड़मेर', en: 'Barmer' },
  'balotra': { hi: 'बालोतरा', en: 'Balotra' },
  'बालोतरा': { hi: 'बालोतरा', en: 'Balotra' },
  'ahmedabad': { hi: 'अहमदाबाद', en: 'Ahmedabad' },
  'अहमदाबाद': { hi: 'अहमदाबाद', en: 'Ahmedabad' },
  'surat': { hi: 'सूरत', en: 'Surat' },
  'सूरत': { hi: 'सूरत', en: 'Surat' },
  'mumbai': { hi: 'मुंबई', en: 'Mumbai' },
  'मुंबई': { hi: 'मुंबई', en: 'Mumbai' },
  'delhi': { hi: 'दिल्ली', en: 'Delhi' },
  'दिल्ली': { hi: 'दिल्ली', en: 'Delhi' },
  'hyderabad': { hi: 'हैदराबाद', en: 'Hyderabad' },
  'हैदराबाद': { hi: 'हैदराबाद', en: 'Hyderabad' },
  'bengaluru': { hi: 'बेंगलुरु', en: 'Bengaluru' },
  'बेंगलुरु': { hi: 'बेंगलुरु', en: 'Bengaluru' },
  'bangalore': { hi: 'बेंगलुरु', en: 'Bengaluru' },
  'pune': { hi: 'पुणे', en: 'Pune' },
  'पुणे': { hi: 'पुणे', en: 'Pune' }
};

const cleanLocKey = (s?: string | null) =>
  (s || '').normalize('NFC').replace(/[\u200B-\u200D\uFEFF\u00A0]/g, ' ').replace(/\s+/g, ' ').trim();

// [GSA-LOC-S-UT-03: Dynamic Bilingual Formatters]
export const formatGotra = (gotra?: string | null, lang: 'hi' | 'en' = 'hi'): string => {
  const clean = cleanLocKey(gotra);
  if (!clean) return '';
  const key = clean.toLowerCase();
  const match = GOTRA_MAP[key] || GOTRA_MAP[clean];
  if (match) return match[lang];
  return clean;
};

export const formatVillage = (village?: string | null, lang: 'hi' | 'en' = 'hi'): string => {
  const clean = cleanLocKey(village);
  if (!clean) return '';
  const key = clean.toLowerCase();
  const match = VILLAGE_MAP[key] || VILLAGE_MAP[clean];
  if (match) return match[lang];
  return clean;
};

export const formatDistrict = (district?: string | null, lang: 'hi' | 'en' = 'hi'): string => {
  if (!district) return '';
  const key = district.trim().toLowerCase();
  const match = DISTRICT_MAP[key] || DISTRICT_MAP[district.trim()];
  if (match) return match[lang];
  return district.trim();
};

export const formatCity = (city?: string | null, lang: 'hi' | 'en' = 'hi'): string => {
  if (!city) return '';
  const clean = city.trim();
  const key = clean.toLowerCase();
  const enIdx = CITY_OPTIONS.en.findIndex((c) => c.toLowerCase() === key);
  if (enIdx !== -1) return CITY_OPTIONS[lang][enIdx];
  const hiIdx = CITY_OPTIONS.hi.findIndex((c) => c === clean);
  if (hiIdx !== -1) return CITY_OPTIONS[lang][hiIdx];
  return clean;
};

export const capitalizeWords = (str: string): string => {
  if (!str) return '';
  return str.replace(/\w\S*/g, txt => txt.charAt(0).toUpperCase() + txt.substring(1).toLowerCase());
};

export const formatNameWithGotra = (name?: string | null, gotra?: string | null, lang: 'hi' | 'en' = 'hi'): string => {
  if (!name) return '';
  const cleanName = name.trim();
  if (!gotra) return cleanName;

  const gEn = formatGotra(gotra, 'en');
  const gHi = formatGotra(gotra, 'hi');

  const lowerName = cleanName.toLowerCase();
  if (lowerName.includes(gEn.toLowerCase()) || cleanName.includes(gHi)) {
    return cleanName;
  }

  const suffix = lang === 'hi' ? gHi : gEn;
  return `${cleanName} ${suffix}`;
};

export const toCanonicalGotra = (val?: string | null): string => {
  if (!val || val === 'Not Specified') return '';
  const en = formatGotra(val, 'en');
  return GOTRA_OPTIONS.some((g) => g.value === en) ? en : '';
};

// [GSA-LOC-S-UT-04: Live Master Villages, Pattis & Gotras Sync Cache]
export interface MasterPatti {
  id: string;
  nameHi: string;
  nameEn: string;
  district: string;
}

export interface MasterVillage {
  id: string;
  pattiId?: string | null;
  nameHi: string;
  nameEn: string;
  district: string;
}

export interface MasterGotra {
  id: string;
  nameHi: string;
  nameEn: string;
}

let cachedPattis: MasterPatti[] = [];
let cachedVillages: MasterVillage[] = [];
let cachedGotras: MasterGotra[] = [];
let loadedPromise: Promise<{ pattis: MasterPatti[]; villages: MasterVillage[]; gotras: MasterGotra[] }> | null = null;

export function syncLocationsCache(pattis: MasterPatti[], villages: MasterVillage[], gotras: MasterGotra[] = []) {
  cachedPattis = pattis;
  cachedVillages = villages;
  villages.forEach((v) => {
    const pair = { hi: v.nameHi, en: v.nameEn };
    VILLAGE_MAP[v.nameEn.trim().toLowerCase()] = pair;
    VILLAGE_MAP[v.nameHi.trim()] = pair;
  });
  if (gotras.length > 0) {
    cachedGotras = gotras;
    GOTRA_OPTIONS.length = 0;
    gotras.forEach((g) => {
      GOTRA_OPTIONS.push({ value: g.nameEn, hi: g.nameHi, en: g.nameEn });
      const pair = { hi: g.nameHi, en: g.nameEn };
      GOTRA_MAP[g.nameEn.trim().toLowerCase()] = pair;
      GOTRA_MAP[g.nameHi.trim()] = pair;
    });
  }
}

export function getMasterLocationsSnapshot() {
  return { pattis: cachedPattis, villages: cachedVillages, gotras: cachedGotras };
}

export async function fetchMasterLocations(force = false): Promise<{ pattis: MasterPatti[]; villages: MasterVillage[]; gotras: MasterGotra[] }> {
  if (!force && loadedPromise) return loadedPromise;
  loadedPromise = fetch('/api/locations/villages')
    .then((r) => r.json())
    .then((d) => {
      if (d?.success && d.data) {
        syncLocationsCache(d.data.pattis || [], d.data.villages || [], d.data.gotras || []);
      }
      return { pattis: cachedPattis, villages: cachedVillages, gotras: cachedGotras };
    })
    .catch(() => ({ pattis: cachedPattis, villages: cachedVillages, gotras: cachedGotras }));
  return loadedPromise;
}

const normTxt = (s?: string | null) => (s || '').toLowerCase().replace(/^(s\/o|d\/o|w\/o|c\/o)\s*/i, '').trim();
const skelTxt = (s?: string | null) => normTxt(s).replace(/[aeiou\s\-_.]/g, '');

export function isSameSamajMember(
  a: { name?: string; guardianName?: string; village?: string; gotra?: string; phone?: string },
  b: { name?: string; guardianName?: string; village?: string; gotra?: string; phone?: string }
): boolean {
  const p1 = (a.phone || '').replace(/\D/g, '').slice(-10);
  const p2 = (b.phone || '').replace(/\D/g, '').slice(-10);
  if (p1.length === 10 && p1 === p2) return true;
  const n1 = normTxt(a.name), n2 = normTxt(b.name);
  if (!n1 || !n2) return false;
  const s1 = skelTxt(n1), s2 = skelTxt(n2);
  if (n1 !== n2 && !(s1.length >= 5 && s2.length >= 5 && s1 === s2)) return false;
  const f1 = normTxt(a.guardianName), f2 = normTxt(b.guardianName);
  if (f1 && f2) {
    if (f1 !== f2 && !f1.includes(f2) && !f2.includes(f1) && !(skelTxt(f1).length >= 4 && skelTxt(f1) === skelTxt(f2))) return false;
  } else if (f1 !== f2) {
    return false;
  }
  const v1 = normTxt(a.village), v2 = normTxt(b.village);
  const g1 = toCanonicalGotra(a.gotra || '').toLowerCase(), g2 = toCanonicalGotra(b.gotra || '').toLowerCase();
  if (v1 && v2) return v1 === v2 || v1.includes(v2) || v2.includes(v1);
  if (g1 && g2) return g1 === g2;
  return Boolean(f1 && f2);
}
