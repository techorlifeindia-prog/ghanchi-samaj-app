// [GSA-DIR-F-HK-01: Directory Data Fetch, SWR Cache & Progressive Filter Hook]
import { useState, useEffect, useMemo } from 'react';
import { getMemberAvatar } from '../utils/avatarHelper';
import {
  formatGotra as utilFormatGotra,
  formatVillage as utilFormatVillage,
  formatDistrict as utilFormatDistrict,
} from '../data/locationGotraData';

const CACHE_TTL_MS = 60_000;
const PAGE_BATCH = 40;
let cachedMembers: any[] | null = null;
let cacheTime = 0;
let inflightFetch: Promise<any[]> | null = null;

if (typeof window !== 'undefined') {
  window.addEventListener('gsa:members-updated', () => {
    cachedMembers = null;
    cacheTime = 0;
  });
}

export async function fetchCommunityMembers(force = false): Promise<any[]> {
  if (!force && cachedMembers && Date.now() - cacheTime < CACHE_TTL_MS) {
    return cachedMembers;
  }
  if (!force && inflightFetch) return inflightFetch;

  inflightFetch = fetch('/api/members')
    .then((res) => (res.ok ? res.json() : null))
    .then((json) => {
      if (!json?.data) return cachedMembers || [];
      const communityMembers = (json.data || []).filter((m: any) => {
        const name = (m.fullName || m.name || '').toLowerCase();
        const role = (m.role || '').toLowerCase();
        return !name.includes('admin') && !name.includes('एडमिन') && role !== 'admin';
      });
      cachedMembers = communityMembers;
      cacheTime = Date.now();
      return communityMembers;
    })
    .catch((err) => {
      console.error('Failed to fetch directory members:', err);
      return cachedMembers || [];
    })
    .finally(() => {
      inflightFetch = null;
    });

  return inflightFetch;
}

export const invalidateCommunityMembersCache = () => {
  cachedMembers = null;
  cacheTime = 0;
};

export const prefetchCommunityMembers = () => {
  fetchCommunityMembers().catch(() => {});
};

export interface FormattedDirectoryMember {
  id: string;
  rawName: string;
  displayName: string;
  avatarUrl: string;
  gotraDisplay: string;
  nameHasGotra: boolean;
  isVerified: boolean;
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
export function useDirectoryMembers(language: 'hi' | 'en') {
  const [members, setMembers] = useState<any[]>(() => cachedMembers || []);
  const [isLoading, setIsLoading] = useState(!cachedMembers);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGotra, setSelectedGotra] = useState('');
  const [selectedVillage, setSelectedVillage] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_BATCH);

  useEffect(() => {
    let active = true;
    const load = (force = false) => {
      if (!cachedMembers) setIsLoading(true);
      fetchCommunityMembers(force)
        .then((list) => { if (active) setMembers(list); })
        .finally(() => { if (active) setIsLoading(false); });
    };
    load(Boolean(cachedMembers && Date.now() - cacheTime >= CACHE_TTL_MS));
    const onUpdated = () => load(true);
    window.addEventListener('gsa:members-updated', onUpdated);
    return () => { active = false; window.removeEventListener('gsa:members-updated', onUpdated); };
  }, []);

  useEffect(() => {
    setVisibleLimit(PAGE_BATCH);
  }, [searchTerm, selectedGotra, selectedVillage]);

  const { marriedIds, parentIds, spouseById } = useMemo(() => buildFamilyStatusSets(members), [members]);

  const filteredRaw = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return members.filter((m) => {
      const mGotraRaw = m.paternalGotra || m.gotra || '';
      const mGotraHi = utilFormatGotra(mGotraRaw, 'hi').toLowerCase();
      const mGotraEn = utilFormatGotra(mGotraRaw, 'en').toLowerCase();
      const mVillageRaw = m.nativeVillage || m.village || '';
      const mVillageHi = utilFormatVillage(mVillageRaw, 'hi').toLowerCase();
      const mVillageEn = utilFormatVillage(mVillageRaw, 'en').toLowerCase();

      if (selectedGotra) {
        const selHi = utilFormatGotra(selectedGotra, 'hi').toLowerCase();
        const selEn = utilFormatGotra(selectedGotra, 'en').toLowerCase();
        if (mGotraHi !== selHi && mGotraEn !== selEn && mGotraRaw.toLowerCase() !== selectedGotra.toLowerCase()) {
          return false;
        }
      }

      if (selectedVillage) {
        const selVHi = utilFormatVillage(selectedVillage, 'hi').toLowerCase();
        const selVEn = utilFormatVillage(selectedVillage, 'en').toLowerCase();
        if (mVillageHi !== selVHi && mVillageEn !== selVEn && mVillageRaw.toLowerCase() !== selectedVillage.toLowerCase()) {
          return false;
        }
      }

      if (q) {
        const spouseMember = spouseById.get(m.id);
        const mCityRaw = m.currentCity || m.city || spouseMember?.currentCity || '';
        const searchable = [
          m.fullName,
          m.name,
          m.fatherName,
          m.spouseName,
          spouseMember?.fullName,
          mGotraHi,
          mGotraEn,
          mVillageHi,
          mVillageEn,
          utilFormatDistrict(mCityRaw, 'hi'),
          utilFormatDistrict(mCityRaw, 'en'),
          m.professionDetails,
          m.companyName,
          m.phone,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!searchable.includes(q)) return false;
      }

      return true;
    });
  }, [members, searchTerm, selectedGotra, selectedVillage, spouseById]);

  const formattedMembers = useMemo(
    () => filteredRaw.slice(0, visibleLimit).map((m) => formatDirectoryMember(m, language, marriedIds, parentIds, spouseById)),
    [filteredRaw, visibleLimit, language, marriedIds, parentIds, spouseById]
  );

  const resetFilters = () => {
    setSearchTerm('');
    setSelectedGotra('');
    setSelectedVillage('');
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
    hasActiveFilter: Boolean(searchTerm || selectedGotra || selectedVillage),
    resetFilters,
  };
}
