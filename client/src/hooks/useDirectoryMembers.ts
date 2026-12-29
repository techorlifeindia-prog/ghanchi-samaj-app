// [GSA-DIR-F-HK-01: Directory Data Fetch, SWR Cache & Progressive Filter Hook]
import { useState, useEffect, useMemo } from 'react';
import { prepareBilingualQuery, scoreBilingualFields } from '@shared/types';
import { getMemberAvatar } from '../utils/avatarHelper';
import {
  formatGotra as utilFormatGotra,
  formatVillage as utilFormatVillage,
  formatDistrict as utilFormatDistrict,
  GOTRA_OPTIONS,
  VILLAGE_OPTIONS,
  OptionItem,
} from '../data/locationGotraData';

const CACHE_TTL_MS = 60_000;
const PAGE_BATCH = 20;

function createSwrFetcher(url: string, transform: (rows: any[]) => any[] = (r) => r) {
  let cached: any[] | null = null;
  let cacheAt = 0;
  let inflight: Promise<any[]> | null = null;

  const invalidate = () => { cached = null; cacheAt = 0; };
  if (typeof window !== 'undefined') window.addEventListener('gsa:members-updated', invalidate);

  const fetchList = async (force = false, retries = 1): Promise<any[]> => {
    if (!force && cached && Date.now() - cacheAt < CACHE_TTL_MS) return cached;
    if (!force && inflight) return inflight;
    inflight = fetch(url)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!json?.data) return cached || [];
        cached = transform(json.data || []);
        cacheAt = Date.now();
        return cached;
      })
      .catch(async () => {
        if (!cached && retries > 0) {
          await new Promise((r) => setTimeout(r, 1200));
          inflight = null;
          return fetchList(true, retries - 1);
        }
        return cached || [];
      })
      .finally(() => { inflight = null; });
    return inflight;
  };

  return {
    getSnapshot: () => cached,
    isStale: () => Boolean(cached && Date.now() - cacheAt >= CACHE_TTL_MS),
    fetchList,
    invalidate,
    prefetch: () => { fetchList().catch(() => {}); },
  };
}

const memberSwr = createSwrFetcher('/api/members', (rows) =>
  rows.filter((m: any) => {
    const name = (m.fullName || m.name || '').toLowerCase();
    const role = (m.role || '').toLowerCase();
    return m.isActive !== false && !name.includes('admin') && !name.includes('एडमिन') && role !== 'super_admin';
  })
);
const businessSwr = createSwrFetcher('/api/businesses');
const familyTreeSwr = createSwrFetcher('/api/family-tree/1');
const matrimonySwr = createSwrFetcher('/api/matrimony');
const adminMembersSwr = createSwrFetcher('/api/admin/members');
const adminKycSwr = createSwrFetcher('/api/admin/kyc-queue');
const announcementsSwr = createSwrFetcher('/api/announcements');

export const fetchCommunityMembers = memberSwr.fetchList;
export const invalidateCommunityMembersCache = () => {
  memberSwr.invalidate();
  adminMembersSwr.invalidate();
  adminKycSwr.invalidate();
};
export const prefetchCommunityMembers = memberSwr.prefetch;

export const getCachedBusinesses = businessSwr.getSnapshot;
export const fetchBusinesses = businessSwr.fetchList;
export const prefetchBusinesses = businessSwr.prefetch;

export const getCachedFamilyTree = familyTreeSwr.getSnapshot;
export const fetchFamilyTree = familyTreeSwr.fetchList;
export const prefetchFamilyTree = familyTreeSwr.prefetch;

export const getCachedMatrimony = matrimonySwr.getSnapshot;
export const fetchMatrimony = matrimonySwr.fetchList;
export const prefetchMatrimony = matrimonySwr.prefetch;

export const getCachedAdminMembers = adminMembersSwr.getSnapshot;
export const fetchAdminMembers = adminMembersSwr.fetchList;
export const prefetchAdminMembers = adminMembersSwr.prefetch;

export const getCachedAdminKyc = adminKycSwr.getSnapshot;
export const fetchAdminKyc = adminKycSwr.fetchList;
export const prefetchAdminKyc = adminKycSwr.prefetch;

export const getCachedAnnouncements = announcementsSwr.getSnapshot;
export const fetchAnnouncementsList = announcementsSwr.fetchList;

export interface FormattedDirectoryMember {
  id: string;
  rawName: string;
  displayName: string;
  avatarUrl: string;
  gotraDisplay: string;
  nameHasGotra: boolean;
  isVerified: boolean;
  isAdmin?: boolean;
  spouseLabel?: string;
  spouseLine?: string;
  fatherLabel: string;
  fatherLine?: string;
  nativeLine?: string;
  cityLine?: string;
  professionLine?: string;
  cleanPhone: string;
  hasPhone: boolean;
  displayPhone: string | null;
}

const addHonorific = (name: string, language: 'hi' | 'en', isFemale = false) => {
  const clean = name.trim();
  if (!clean) return '';
  if (/^(श्री|श्रीमती|स्व\.|सुश्री|डॉ\.|shri|smt|mr\.|mrs\.|ms\.|late|dr\.)\s/i.test(clean)) return clean;
  return language === 'hi' ? (isFemale ? `श्रीमती ${clean}` : `श्री ${clean}`) : isFemale ? `Smt. ${clean}` : `Shri ${clean}`;
};

// [GSA-DIR-F-HK-01.A: Elder, Married & Bidirectional Spouse Map]
function buildFamilyStatusSets(members: any[]) {
  const marriedIds = new Set<string>();
  const parentIds = new Set<string>();
  const byId = new Map<string, any>();
  const spouseById = new Map<string, any>();

  for (const m of members) byId.set(m.id, m);

  for (const m of members) {
    if (m.spouseId) {
      marriedIds.add(m.id);
      marriedIds.add(m.spouseId);
      const partner = byId.get(m.spouseId);
      if (partner) {
        spouseById.set(m.id, partner);
        spouseById.set(partner.id, m);
      }
    }
    if (m.parentId) parentIds.add(m.parentId);
  }
  return { marriedIds, parentIds, spouseById };
}

function formatDirectoryMember(
  m: any,
  language: 'hi' | 'en',
  marriedIds: Set<string>,
  parentIds: Set<string>,
  spouseById: Map<string, any>
): FormattedDirectoryMember {
  const rawName = (m.fullName || m.name || '').trim();
  const mGotraRaw = m.paternalGotra || m.gotra || 'घाँची';
  const gotraHi = utilFormatGotra(mGotraRaw, 'hi');
  const gotraEn = utilFormatGotra(mGotraRaw, 'en');
  const gotraDisplay = language === 'hi' ? gotraHi : gotraEn;

  const lowerName = rawName.toLowerCase();
  const nameHasGotra =
    (Boolean(gotraEn) && lowerName.includes(gotraEn.toLowerCase())) ||
    (Boolean(gotraHi) && rawName.includes(gotraHi));

  const isFemale =
    m.gender === 'F' ||
    m.gender === 'female' ||
    /devi|देवी|bai|बाई|ben|बेन|kumari|कुमारी/i.test(rawName);

  const spouseMember = spouseById.get(m.id);
  const isMarried = marriedIds.has(m.id) || Boolean(m.spouseName) || Boolean(spouseMember);
  const isElderOrMarried = Boolean(
    m.userId || isMarried || parentIds.has(m.id) || m.kycStatus === 'verified' || /\b(ji|devi)\b|(जी|देवी|दादा)/i.test(rawName)
  );

  const displayName = isElderOrMarried ? addHonorific(rawName, language, isFemale) : rawName;

  // For married women, prioritize husband's name as primary family identity ("धर्मपत्नी"), and show father as Pihar ("पीहर")
  const rawSpouseName = (m.spouseName || spouseMember?.fullName || '').trim();
  const spouseLine = isFemale && isMarried && rawSpouseName ? addHonorific(rawSpouseName, language, false) : undefined;
  const spouseLabel = language === 'hi' ? 'धर्मपत्नी:' : 'W/o:';

  const rawFather = (m.fatherName || '').trim();
  const fatherLine = rawFather && rawFather !== 'N/A' ? addHonorific(rawFather, language, false) : undefined;
  const fatherLabel = !isFemale
    ? language === 'hi' ? 'सुपुत्र:' : 'S/o:'
    : isMarried
      ? language === 'hi' ? 'पीहर (पिता):' : 'Pihar (D/o):'
      : language === 'hi' ? 'सुपुत्री:' : 'D/o:';

  const rawVillage = m.nativeVillage || m.village;
  const nativeLoc = rawVillage ? utilFormatVillage(rawVillage, language) : '';
  const nativeDist = m.nativeDistrict ? ` (${utilFormatDistrict(m.nativeDistrict, language)})` : '';
  const nativeLine = nativeLoc ? `${nativeLoc}${nativeDist}` : undefined;

  const rawCity = m.currentCity || m.city || spouseMember?.currentCity;
  const cityLine = rawCity ? utilFormatDistrict(rawCity, language) : undefined;
  const professionLine = m.professionDetails || m.companyName || m.profession || m.professionType || undefined;

  const rawPhone = m.phone || m.mobile || m.guarantorPhone || '';
  const cleanPhone = rawPhone.replace(/[^0-9]/g, '').slice(-10);
  const hasPhone = cleanPhone.length === 10;

  return {
    id: m.id,
    rawName,
    displayName,
    avatarUrl: getMemberAvatar(m.photoUrl, m.gender, rawName),
    gotraDisplay,
    nameHasGotra,
    isVerified: m.kycStatus === 'verified' || Boolean(m.verifiedAt),
    isAdmin: m.role === 'admin',
    spouseLabel,
    spouseLine,
    fatherLabel,
    fatherLine,
    nativeLine,
    cityLine,
    professionLine,
    cleanPhone,
    hasPhone,
    displayPhone: hasPhone ? `${cleanPhone.slice(0, 5)}-${cleanPhone.slice(5)}` : null,
  };
}

// [GSA-DIR-F-HK-01.B: SWR Fetch, Progressive Slicing & Bilingual Search Hook]
export function useDirectoryMembers(language: 'hi' | 'en', initialSearch = '') {
  const [members, setMembers] = useState<any[]>(() => memberSwr.getSnapshot() || []);
  const [isLoading, setIsLoading] = useState(!memberSwr.getSnapshot());
  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const readPref = (k: string) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
  const [selectedGotra, setSelectedGotraState] = useState(() => readPref('gsa_dir_gotra'));
  const [selectedVillage, setSelectedVillageState] = useState(() => { const v = readPref('gsa_dir_village'); return v ? utilFormatVillage(v, language) : ''; });
  const [onlyAdmins, setOnlyAdmins] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_BATCH);

  useEffect(() => {
    try { localStorage.setItem('gsa_dir_gotra', selectedGotra); localStorage.setItem('gsa_dir_village', selectedVillage); } catch {}
  }, [selectedGotra, selectedVillage]);
  useEffect(() => {
    if (selectedVillage) setSelectedVillageState((v) => v ? utilFormatVillage(v, language) : '');
  }, [language]);

  useEffect(() => {
    if (initialSearch) setSearchTerm(initialSearch);
  }, [initialSearch]);

  useEffect(() => {
    let active = true;
    const load = (force = false) => {
      const hasSnap = Boolean(memberSwr.getSnapshot());
      if (!force && hasSnap && !memberSwr.isStale()) return;
      if (!hasSnap) setIsLoading(true);
      fetchCommunityMembers(force)
        .then((list) => { if (active) setMembers(list); })
        .finally(() => { if (active) setIsLoading(false); });
    };
    load(memberSwr.isStale());
    const onUpdated = () => load(true);
    window.addEventListener('gsa:members-updated', onUpdated);
    return () => { active = false; window.removeEventListener('gsa:members-updated', onUpdated); };
  }, []);

  useEffect(() => {
    setVisibleLimit(PAGE_BATCH);
  }, [searchTerm, selectedGotra, selectedVillage, onlyAdmins]);

  const adminCount = useMemo(() => members.filter((m) => m.role === 'admin').length, [members]);

  const { marriedIds, parentIds, spouseById } = useMemo(() => buildFamilyStatusSets(members), [members]);

  const matchesVillage = (m: any, villageQuery: string) => {
    if (!villageQuery) return true;
    const raw = m.nativeVillage || m.village || '';
    const vHi = utilFormatVillage(raw, 'hi').toLowerCase();
    const vEn = utilFormatVillage(raw, 'en').toLowerCase();
    const qHi = utilFormatVillage(villageQuery, 'hi').toLowerCase();
    const qEn = utilFormatVillage(villageQuery, 'en').toLowerCase();
    return vHi === qHi || vEn === qEn || raw.toLowerCase() === villageQuery.toLowerCase();
  };

  const matchesGotra = (m: any, gotraQuery: string) => {
    if (!gotraQuery) return true;
    const raw = m.paternalGotra || m.gotra || '';
    const gHi = utilFormatGotra(raw, 'hi').toLowerCase();
    const gEn = utilFormatGotra(raw, 'en').toLowerCase();
    const qHi = utilFormatGotra(gotraQuery, 'hi').toLowerCase();
    const qEn = utilFormatGotra(gotraQuery, 'en').toLowerCase();
    return gHi === qHi || gEn === qEn || raw.toLowerCase() === gotraQuery.toLowerCase();
  };

  const availableGotras: OptionItem[] = useMemo(() => {
    if (!selectedVillage && members.length === 0) return GOTRA_OPTIONS;
    const pool = selectedVillage ? members.filter((m) => matchesVillage(m, selectedVillage)) : members;
    const byKey = new Map<string, OptionItem>();
    for (const m of pool) {
      const raw = (m.paternalGotra || m.gotra || '').replace(/\s*\([^)]*\)$/, '').trim();
      if (!raw || /^(not specified|घाँची|ghanchi|-|n\/a)$/i.test(raw)) continue;
      const en = utilFormatGotra(raw, 'en');
      const hi = utilFormatGotra(raw, 'hi');
      const key = en.toLowerCase();
      if (key && !byKey.has(key)) byKey.set(key, { value: en, en, hi });
    }
    return Array.from(byKey.values()).sort((a, b) =>
      (language === 'hi' ? a.hi : a.en).localeCompare(language === 'hi' ? b.hi : b.en, language === 'hi' ? 'hi' : 'en')
    );
  }, [members, selectedVillage, language]);

  const availableVillages: string[] = useMemo(() => {
    if (!selectedGotra && members.length === 0) return VILLAGE_OPTIONS[language];
    const pool = selectedGotra ? members.filter((m) => matchesGotra(m, selectedGotra)) : members;
    const seen = new Map<string, string>();
    for (const m of pool) {
      const raw = (m.nativeVillage || m.village || '').trim();
      if (!raw || /^(not specified|-|n\/a)$/i.test(raw)) continue;
      const enKey = utilFormatVillage(raw, 'en').toLowerCase();
      if (enKey && !seen.has(enKey)) seen.set(enKey, utilFormatVillage(raw, language));
    }
    return Array.from(seen.values()).sort((a, b) => a.localeCompare(b, language === 'hi' ? 'hi' : 'en'));
  }, [members, selectedGotra, language]);

  const setSelectedGotra = (nextGotra: string) => {
    setSelectedGotraState(nextGotra);
    if (nextGotra && selectedVillage && members.length > 0) {
      const comboExists = members.some((m) => matchesGotra(m, nextGotra) && matchesVillage(m, selectedVillage));
      if (!comboExists) setSelectedVillageState('');
    }
  };

  const setSelectedVillage = (nextVillage: string) => {
    setSelectedVillageState(nextVillage);
    if (nextVillage && selectedGotra && members.length > 0) {
      const comboExists = members.some((m) => matchesVillage(m, nextVillage) && matchesGotra(m, selectedGotra));
      if (!comboExists) setSelectedGotraState('');
    }
  };

  const filteredRaw = useMemo(() => {
    const base = members.filter((m) => (!onlyAdmins || m.role === 'admin') && matchesGotra(m, selectedGotra) && matchesVillage(m, selectedVillage));
    const pq = prepareBilingualQuery(searchTerm);
    if (!pq) return base;

    const scored: Array<{ m: any; score: number }> = [];
    for (const m of base) {
      const spouseMember = spouseById.get(m.id);
      const mGotraRaw = m.paternalGotra || m.gotra || '';
      const mVillageRaw = m.nativeVillage || m.village || '';
      const mCityRaw = m.currentCity || m.city || spouseMember?.currentCity || '';
      const score = scoreBilingualFields(pq, {
        primary: [m.fullName, m.name],
        secondary: [m.fatherName, m.spouseName, spouseMember?.fullName],
        meta: [
          utilFormatGotra(mGotraRaw, 'hi'), utilFormatGotra(mGotraRaw, 'en'),
          utilFormatVillage(mVillageRaw, 'hi'), utilFormatVillage(mVillageRaw, 'en'),
          utilFormatDistrict(mCityRaw, 'hi'), utilFormatDistrict(mCityRaw, 'en'),
          m.professionDetails, m.companyName, m.phone,
        ],
      });
      if (score > 0) scored.push({ m, score });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.map((item) => item.m);
  }, [members, searchTerm, selectedGotra, selectedVillage, onlyAdmins, spouseById]);

  const formattedMembers = useMemo(
    () => filteredRaw.slice(0, visibleLimit).map((m) => formatDirectoryMember(m, language, marriedIds, parentIds, spouseById)),
    [filteredRaw, visibleLimit, language, marriedIds, parentIds, spouseById]
  );

  const toggleOnlyAdmins = () => {
    const next = !onlyAdmins;
    if (next && !members.some((m) => m.role === 'admin' && matchesGotra(m, selectedGotra) && matchesVillage(m, selectedVillage))) {
      setSelectedGotraState('');
      setSelectedVillageState('');
      setSearchTerm('');
    }
    setOnlyAdmins(next);
  };

  const resetFilters = () => {
    setSearchTerm('');
    setSelectedGotraState('');
    setSelectedVillageState('');
    setOnlyAdmins(false);
  };

  return {
    isLoading,
    totalCount: filteredRaw.length,
    formattedMembers,
    hasMore: visibleLimit < filteredRaw.length,
    loadMore: () => setVisibleLimit((n) => n + PAGE_BATCH),
    searchTerm,
    setSearchTerm,
    selectedGotra,
    setSelectedGotra,
    selectedVillage,
    setSelectedVillage,
    onlyAdmins,
    toggleOnlyAdmins,
    adminCount,
    availableGotras,
    availableVillages,
    hasActiveFilter: Boolean(searchTerm || selectedGotra || selectedVillage || onlyAdmins),
    resetFilters,
  };
}
