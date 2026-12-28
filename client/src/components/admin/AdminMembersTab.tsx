// [GSA-ADM-F-CM-03: Admin Member Management & Search Table Component]
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Search, UserPlus, CheckCircle2, AlertCircle, Edit3, Trash2, ShieldCheck, GitFork, Grid3X3, ChevronDown, PauseCircle, PlayCircle, Copy } from 'lucide-react';
import { toBilingualConsonantSkeleton, isSameFatherSkeleton, prepareBilingualQuery, scoreBilingualFields } from '@shared/types';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { formatGotra, formatVillage, formatDistrict, formatCity } from '../../data/locationGotraData';
import { getMemberAvatar } from '../../utils/avatarHelper';
import { AdminMember } from '../../pages/AdminDashboard';
import { ConfirmModal } from '../common/ConfirmModal';
import { ActionMenu, ActionMenuItem } from '../common/ActionMenu';

interface AdminMembersTabProps {
  membersList: AdminMember[];
  isLoading: boolean;
  isSuperAdmin?: boolean;
  onEdit: (member: AdminMember) => void;
  onManageFamily?: (member: AdminMember) => void;
  onDelete: (id: string) => void;
  onToggleAdminRole?: (member: AdminMember) => void;
  onToggleActive?: (member: AdminMember) => void;
  onAddNew: () => void;
  onOpenBulkSheet?: () => void;
  onAutoMergeDuplicates?: () => void;
}

const cleanVal = (v?: string) => {
  const s = (v || '').trim();
  return !s || ['n/a', 's/o n/a', '-', 'not specified'].includes(s.toLowerCase()) ? '' : s;
};

const formatGuardian = (text: string, lang: 'hi' | 'en') => {
  if (!text || lang !== 'hi') return text;
  if (/^s\/o\s+/i.test(text)) return `सुपुत्र: ${text.replace(/^s\/o\s+/i, '')}`;
  if (/^d\/o\s+/i.test(text)) return `पुत्री: ${text.replace(/^d\/o\s+/i, '')}`;
  if (/^w\/o\s+/i.test(text)) return `धर्मपत्नी: ${text.replace(/^w\/o\s+/i, '')}`;
  return text;
};

const displayNameWithoutGotra = (name: string, gotra?: string) => {
  const gHi = formatGotra(gotra, 'hi');
  const gEn = formatGotra(gotra, 'en');
  let out = name.trim();
  [gHi, gEn].filter(Boolean).forEach((g) => {
    out = out.replace(new RegExp(`\\s+${g}$`, 'i'), '').trim();
  });
  return out || name;
};

export const AdminMembersTab: React.FC<AdminMembersTabProps> = ({ membersList, isLoading, isSuperAdmin = false, onEdit, onManageFamily, onDelete, onToggleAdminRole, onToggleActive, onAddNew, onOpenBulkSheet, onAutoMergeDuplicates }) => {
  const { language } = useLanguage();
  const { showToast } = useToast();
  const isHi = language === 'hi';
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedVillage, setSelectedVillage] = useState(() => { try { return localStorage.getItem('gsa_adm_village') || ''; } catch { return ''; } });
  const [villageOpen, setVillageOpen] = useState(false);
  const [villageQuery, setVillageQuery] = useState('');
  const villageMenuRef = useRef<HTMLDivElement>(null);
  const [onlyDuplicates, setOnlyDuplicates] = useState(false);
  const [onlyInactive, setOnlyInactive] = useState(false);
  const [onlyAdmins, setOnlyAdmins] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(50);
  const [memberToDelete, setMemberToDelete] = useState<string | null>(null);

  useEffect(() => { try { localStorage.setItem('gsa_adm_village', selectedVillage); } catch {} }, [selectedVillage]);
  useEffect(() => { setVisibleLimit(50); }, [searchTerm, selectedVillage, onlyDuplicates, onlyInactive, onlyAdmins]);
  useEffect(() => {
    if (!villageOpen) return;
    const onDown = (e: MouseEvent) => { if (!villageMenuRef.current?.contains(e.target as Node)) setVillageOpen(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [villageOpen]);

  const villageOptions = useMemo(() => {
    const counts = new Map<string, { label: string; count: number }>();
    for (const m of membersList) {
      const raw = cleanVal(m.village);
      if (!raw) continue;
      const enKey = (formatVillage(raw, 'en') || raw).trim().toLowerCase();
      const label = formatVillage(raw, language) || raw;
      const cur = counts.get(enKey);
      if (cur) cur.count++;
      else counts.set(enKey, { label, count: 1 });
    }
    return Array.from(counts.entries()).map(([key, v]) => ({ key, ...v })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }, [membersList, language]);

  const inactiveCount = useMemo(() => membersList.filter((m) => m.isActive === false).length, [membersList]);
  const adminCount = useMemo(() => membersList.filter((m) => m.appRole === 'admin').length, [membersList]);

  const renderActions = (m: AdminMember) => {
    const isDeactivated = m.isActive === false;
    const moreItems: ActionMenuItem[] = [
      ...(onToggleActive
        ? [{
            label: isDeactivated ? (isHi ? 'पुनः सक्रिय करें' : 'Reactivate') : (isHi ? 'निष्क्रिय करें' : 'Deactivate'),
            icon: isDeactivated ? <PlayCircle className="w-3.5 h-3.5 text-emerald-600" /> : <PauseCircle className="w-3.5 h-3.5 text-amber-600" />,
            onClick: () => onToggleActive(m),
          }]
        : []),
      ...(isSuperAdmin
        ? [
            ...(onToggleAdminRole
              ? [{
                  label: m.appRole === 'admin' ? (isHi ? 'एडमिन हटाएं' : 'Remove Admin') : (isHi ? 'एडमिन बनाएं' : 'Make Admin'),
                  icon: <ShieldCheck className={`w-3.5 h-3.5 ${m.appRole === 'admin' ? 'text-amber-600' : 'text-slate-500'}`} />,
                  onClick: () => onToggleAdminRole(m),
                }]
              : []),
            {
              label: isHi ? 'सदस्य हटाएं' : 'Delete Member',
              icon: <Trash2 className="w-3.5 h-3.5" />,
              onClick: () => setMemberToDelete(m.id),
              variant: 'danger' as const,
            },
          ]
        : []),
    ];

    return (
      <div className="flex items-center justify-end gap-1 shrink-0 relative">
        {isDeactivated && onToggleActive && (
          <button
            type="button"
            onClick={() => onToggleActive(m)}
            className="px-2 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black flex items-center gap-1 shadow-2xs"
            title={isHi ? 'खाता पुनः सक्रिय करें' : 'Reactivate Account'}
          >
            <PlayCircle className="w-3.5 h-3.5" />
            <span>{isHi ? 'सक्रिय करें' : 'Activate'}</span>
          </button>
        )}
        {onManageFamily && (
          <button type="button" onClick={() => onManageFamily(m)} className="px-2 py-1.5 rounded-lg bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-200 text-[10px] font-black flex items-center gap-1" title={isHi ? 'परिवार / वंशावली जोड़ें' : 'Manage Family Tree'}>
            <GitFork className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isHi ? 'वंशावली' : 'Tree'}</span>
          </button>
        )}
        <button type="button" onClick={() => onEdit(m)} className="p-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-100" title={isHi ? 'संपादित करें' : 'Edit'}>
          <Edit3 className="w-3.5 h-3.5" />
        </button>
        <ActionMenu size="sm" title={isHi ? 'अन्य विकल्प' : 'More actions'} items={moreItems} />
      </div>
    );
  };

  const { duplicateIds, dupSortKey } = useMemo(() => {
    const groups = new Map<string, string[]>();
    const phoneGroups = new Map<string, string[]>();
    for (const m of membersList) {
      const n = toBilingualConsonantSkeleton(m.name);
      if (n.length < 3) continue;
      const p = (m.phone || '').replace(/\D/g, '').slice(-10);
      if (p.length === 10) {
        const pb = phoneGroups.get(p);
        if (pb) pb.push(m.id);
        else phoneGroups.set(p, [m.id]);
      }
      const f = toBilingualConsonantSkeleton(m.guardianName);
      if (f.length < 2) continue;
      const v = toBilingualConsonantSkeleton(formatVillage(m.village, 'en') || m.village);
      const g = toBilingualConsonantSkeleton(formatGotra(m.gotra, 'en') || m.gotra);
      const key = `${n}|${v || g}`;
      const bucket = groups.get(key);
      if (bucket) bucket.push(m.id);
      else groups.set(key, [m.id]);
    }
    const dups = new Set<string>();
    const sortKeys = new Map<string, string>();
    const byId = new Map(membersList.map((m) => [m.id, m]));

    const markDup = (id1: string, id2: string, gk: string) => {
      dups.add(id1);
      dups.add(id2);
      if (!sortKeys.has(id1)) sortKeys.set(id1, gk);
      if (!sortKeys.has(id2)) sortKeys.set(id2, gk);
    };

    groups.forEach((ids, k) => {
      if (ids.length < 2) return;
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          const m1 = byId.get(ids[i]);
          const m2 = byId.get(ids[j]);
          const g1 = toBilingualConsonantSkeleton(formatGotra(m1?.gotra, 'en') || m1?.gotra);
          const g2 = toBilingualConsonantSkeleton(formatGotra(m2?.gotra, 'en') || m2?.gotra);
          if (g1 && g2 && g1 !== g2) continue;
          const f1 = toBilingualConsonantSkeleton(m1?.guardianName);
          const f2 = toBilingualConsonantSkeleton(m2?.guardianName);
          if (isSameFatherSkeleton(f1, f2)) markDup(ids[i], ids[j], `${k}|${f1 < f2 ? f1 : f2}`);
        }
      }
    });

    phoneGroups.forEach((ids, p) => {
      if (ids.length < 2) return;
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          const n1 = toBilingualConsonantSkeleton(byId.get(ids[i])?.name);
          const n2 = toBilingualConsonantSkeleton(byId.get(ids[j])?.name);
          if (n1 === n2 || (Math.min(n1.length, n2.length) >= 4 && (n1.startsWith(n2) || n2.startsWith(n1)))) {
            markDup(ids[i], ids[j], `phone|${p}`);
          }
        }
      }
    });
    return { duplicateIds: dups, dupSortKey: sortKeys };
  }, [membersList]);

  const filteredMembers = useMemo(() => {
    const vFiltered = selectedVillage
      ? membersList.filter((m) => (formatVillage(cleanVal(m.village), 'en') || cleanVal(m.village)).toLowerCase() === selectedVillage)
      : membersList;
    const base = onlyAdmins
      ? vFiltered.filter((m) => m.appRole === 'admin')
      : onlyInactive
        ? vFiltered.filter((m) => m.isActive === false)
        : onlyDuplicates
          ? vFiltered.filter((m) => duplicateIds.has(m.id)).sort((a, b) => (dupSortKey.get(a.id) || '').localeCompare(dupSortKey.get(b.id) || ''))
          : vFiltered;
    const pq = prepareBilingualQuery(searchTerm);
    if (!pq) return base;
    const rawQ = searchTerm.trim().toLowerCase();
    return base
      .map((m) => {
        const codeMatch = rawQ.length >= 4 && ((m.memberCode || '').toLowerCase().includes(rawQ) || m.id.toLowerCase().includes(rawQ)) ? 100 : 0;
        const score = codeMatch || scoreBilingualFields(pq, {
          primary: [m.name],
          secondary: [m.guardianName, m.village, formatVillage(m.village, 'hi')],
          meta: [m.gotra, formatGotra(m.gotra, 'hi'), m.city, m.occupation, m.role, m.phone, m.email, m.addedBy, m.memberCode, m.id],
        });
        return { m, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.m);
  }, [membersList, searchTerm, selectedVillage, onlyDuplicates, onlyInactive, duplicateIds, dupSortKey]);

  const visibleMembers = useMemo(() => filteredMembers.slice(0, visibleLimit), [filteredMembers, visibleLimit]);
  const hasMoreMembers = visibleLimit < filteredMembers.length;

  const statusBadge = (status: string, iconOnly = false) =>
    status === 'verified' ? (
      iconOnly ? (
        <span title={isHi ? 'सत्यापित' : 'Verified'} className="inline-flex items-center shrink-0"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /></span>
      ) : (
        <span className="ios-badge-verified px-1.5 py-0.5 rounded-md text-[9.5px] font-bold inline-flex items-center gap-0.5">
          <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
          {isHi ? 'सत्यापित' : 'Verified'}
        </span>
      )
    ) : iconOnly ? (
      <span title={isHi ? 'लंबित' : 'Pending'} className="inline-flex items-center shrink-0"><AlertCircle className="w-3.5 h-3.5 text-amber-500" /></span>
    ) : (
      <span className="bg-amber-100 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded-md text-[9.5px] font-bold inline-flex items-center gap-0.5">
        <AlertCircle className="w-2.5 h-2.5 text-amber-600" />
        {isHi ? 'लंबित' : 'Pending'}
      </span>
    );

  const getMemberCode = (m: AdminMember) => m.memberCode || `GHS-${m.id.slice(0, 4).toUpperCase()}`;
  const formatAuditTime = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true });
  };
  const renderAuditTag = (m: AdminMember) => {
    const text = [formatAuditTime(m.createdAt), m.addedBy && `${isHi ? 'द्वारा' : 'By'}: ${m.addedBy}`].filter(Boolean).join(' • ');
    return text ? <span className="text-[9.5px] text-slate-400 font-medium inline-flex items-center shrink-0">🕒 {text}</span> : null;
  };
  const copyMemberId = (m: AdminMember) => {
    const code = getMemberCode(m);
    navigator.clipboard?.writeText(code).catch(() => {});
    showToast(isHi ? `📋 ID कॉपी हुई: ${code}` : `📋 Copied ID: ${code}`, 'info');
  };
  const renderIdChip = (m: AdminMember) => (
    <button
      type="button"
      onClick={() => copyMemberId(m)}
      title={`${m.id} (${isHi ? 'कॉपी करने के लिए दबाएँ' : 'Tap to copy ID'})`}
      className="bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 px-1.5 py-0.2 rounded-md text-[9px] font-mono font-bold inline-flex items-center gap-0.5 shrink-0 active:scale-95 transition-colors"
    >
      <span>{getMemberCode(m)}</span>
      <Copy className="w-2.5 h-2.5 opacity-70" />
    </button>
  );

  const toolbarMenuItems = [
    isSuperAdmin && onOpenBulkSheet && { label: isHi ? 'Bulk Excel शीट' : 'Bulk Excel Sheet', icon: <Grid3X3 className="w-3.5 h-3.5 text-emerald-600" />, onClick: onOpenBulkSheet },
    adminCount > 0 && { label: onlyAdmins ? (isHi ? '✓ सभी सदस्य दिखाएँ' : '✓ Show All') : (isHi ? `🛡️ एडमिन (${adminCount})` : `🛡️ Admins (${adminCount})`), onClick: () => { setOnlyInactive(false); setOnlyDuplicates(false); setOnlyAdmins((a) => !a); } },
    duplicateIds.size > 0 && { label: onlyDuplicates ? (isHi ? '✓ सभी सदस्य दिखाएँ' : '✓ Show All') : (isHi ? `🔁 डुप्लीकेट (${duplicateIds.size})` : `🔁 Duplicates (${duplicateIds.size})`), onClick: () => { setOnlyInactive(false); setOnlyAdmins(false); setOnlyDuplicates((d) => !d); } },
    onlyDuplicates && duplicateIds.size > 0 && onAutoMergeDuplicates && { label: isHi ? '⚡ डुप्लीकेट मर्ज करें' : '⚡ Auto-Merge Dups', onClick: onAutoMergeDuplicates },
    inactiveCount > 0 && { label: onlyInactive ? (isHi ? '✓ सक्रिय दिखाएँ' : '✓ Show Active') : (isHi ? `⏸️ निष्क्रिय (${inactiveCount})` : `⏸️ Inactive (${inactiveCount})`), onClick: () => { setOnlyDuplicates(false); setOnlyAdmins(false); setOnlyInactive((v) => !v); } },
  ].filter(Boolean) as ActionMenuItem[];

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="shrink-0 border-b border-slate-200/60 p-2 sm:p-3.5 bg-white/40 flex items-center gap-1.5">
        <div className="relative flex-1 min-w-0">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder={isHi ? 'नाम, गोत्र, गाँव...' : 'Search...'} className="w-full bg-white border border-slate-200 rounded-xl pl-8 pr-11 py-1.5 text-[11px] sm:text-xs placeholder:text-[10.5px] sm:placeholder:text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs" />
          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-black bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-md">{filteredMembers.length}</span>
        </div>
        <div ref={villageMenuRef} className="relative shrink-0">
          <button type="button" onClick={() => { setVillageOpen((v) => !v); setVillageQuery(''); }} className={`border rounded-xl px-2 py-2 text-[11px] font-bold w-24 sm:w-36 flex items-center justify-between gap-1 shadow-2xs ${selectedVillage ? 'bg-blue-50 border-blue-300 text-blue-800' : 'bg-white border-slate-200 text-slate-800'}`}>
            <span className="truncate">🏡 {villageOptions.find((v) => v.key === selectedVillage)?.label || (isHi ? 'सभी गाँव' : 'Villages')}</span>
            <ChevronDown className="w-3 h-3 shrink-0 opacity-60" />
          </button>
          {villageOpen && (() => {
            const vq = prepareBilingualQuery(villageQuery);
            const list = vq ? villageOptions.filter((v) => scoreBilingualFields(vq, { primary: [v.label, v.key] }) > 0) : villageOptions;
            return (
              <div className="absolute right-0 top-full mt-1 w-52 bg-white rounded-2xl shadow-2xl border border-slate-200 p-1.5 z-50 space-y-1">
                <input type="text" autoFocus value={villageQuery} onChange={(e) => setVillageQuery(e.target.value)} placeholder={isHi ? '🔍 गाँव खोजें...' : '🔍 Find village...'} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                <div className="max-h-56 overflow-y-auto space-y-0.5 text-xs">
                  <button type="button" onClick={() => { setSelectedVillage(''); setVillageOpen(false); }} className={`w-full text-left px-2.5 py-1.5 rounded-xl font-bold flex justify-between ${!selectedVillage ? 'bg-blue-600 text-white' : 'hover:bg-slate-100 text-slate-800'}`}>
                    <span>🏡 {isHi ? 'सभी गाँव' : 'All Villages'}</span><span>{membersList.length}</span>
                  </button>
                  {list.map((v) => (
                    <button key={v.key} type="button" onClick={() => { setSelectedVillage(v.key); setVillageOpen(false); }} className={`w-full text-left px-2.5 py-1.5 rounded-xl font-bold flex justify-between ${selectedVillage === v.key ? 'bg-blue-600 text-white' : 'hover:bg-slate-100 text-slate-700'}`}>
                      <span className="truncate">{v.label}</span><span className="opacity-75">{v.count}</span>
                    </button>
                  ))}
                  {list.length === 0 && <p className="text-[11px] text-slate-400 text-center py-2">{isHi ? 'कोई गाँव नहीं मिला' : 'No village match'}</p>}
                </div>
              </div>
            );
          })()}
        </div>
        <button type="button" onClick={onAddNew} title={isHi ? 'नया सदस्य जोड़ें' : 'Add Member'} className="ios-btn-primary p-2 sm:px-3 rounded-xl text-xs font-bold flex items-center gap-1 shadow-sm shrink-0">
          <UserPlus className="w-4 h-4" />
          <span className="hidden sm:inline">{isHi ? 'नया सदस्य' : 'Add'}</span>
        </button>
        <ActionMenu size="sm" title={isHi ? 'अन्य विकल्प' : 'More tools'} items={toolbarMenuItems} />
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 sm:p-4 space-y-2.5">
        {isLoading ? (
          <div className="flex justify-center items-center py-10">
            <div className="animate-spin w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full" />
          </div>
        ) : (
          <>
            <div className="block md:hidden space-y-1.5">
              {visibleMembers.map((m) => {
                const guardian = formatGuardian(cleanVal(m.guardianName), language);
                const metaItems = [
                  cleanVal(m.village) && `🏡 ${formatVillage(m.village, language)}`,
                  cleanVal(m.district) && `🗺️ ${formatDistrict(m.district, language)}`,
                  cleanVal(m.city) && `📍 ${formatCity(m.city, language)}`,
                  cleanVal(m.occupation) && `🏪 ${m.occupation}`,
                  cleanVal(m.phone) && `📱 ${m.phone}`,
                ].filter(Boolean) as string[];

                return (
                  <div key={m.id} className="bg-white/95 px-2.5 py-2 rounded-2xl border border-slate-200/90 shadow-2xs space-y-1.5">
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={getMemberAvatar(m.photoUrl, m.gender)}
                          alt={m.name}
                          className="w-8 h-8 rounded-full object-cover shrink-0 border border-blue-200"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 flex-wrap">
                            <h4 className="font-extrabold text-slate-900 text-[13px] leading-normal truncate">{displayNameWithoutGotra(m.name, m.gotra)}</h4>
                            {cleanVal(m.gotra) && (
                              <span className="ios-badge-gotra text-[9px] font-extrabold px-1.5 py-0.2 rounded-md shrink-0">
                                {formatGotra(m.gotra, language)}
                              </span>
                            )}
                            {statusBadge(m.status, true)}
                            {renderIdChip(m)}
                            {renderAuditTag(m)}
                            {m.isActive === false && (
                              <span className="bg-slate-200 text-slate-800 border border-slate-300 px-1.5 py-0.2 rounded-md text-[9px] font-black shrink-0">
                                ⏸️ {isHi ? 'निष्क्रिय' : 'Inactive'}
                              </span>
                            )}
                            {duplicateIds.has(m.id) && (
                              <span className="bg-rose-50 text-rose-700 border border-rose-200 px-1 py-0.2 rounded-md text-[9px] font-extrabold shrink-0">
                                🔁
                              </span>
                            )}
                            {m.appRole === 'admin' && (
                              <span className="bg-amber-100 text-amber-900 border border-amber-300 px-1.5 py-0.2 rounded-md text-[9px] font-black shrink-0">
                                🛡️ {isHi ? 'एडमिन' : 'Admin'}
                              </span>
                            )}
                          </div>
                          <p className="text-[10.5px] text-slate-500 font-semibold truncate leading-normal">
                            {guardian || (m.role === 'Member' && isHi ? 'समाज सदस्य' : m.role)}
                          </p>
                        </div>
                      </div>

                      {renderActions(m)}
                    </div>

                    {metaItems.length > 0 && (
                      <div className="text-[10.5px] text-slate-600 font-semibold pt-1 border-t border-slate-100 flex flex-wrap gap-x-2.5 gap-y-0.5 leading-normal">
                        {metaItems.map((txt) => <span key={txt} className="truncate">{txt}</span>)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="hidden md:block ios-glass-card overflow-visible">
              <table className="w-full text-xs text-left text-slate-700">
                <thead className="text-[11px] font-extrabold uppercase bg-slate-100 text-slate-800">
                  <tr>
                    <th className="p-3">{isHi ? 'सदस्य का नाम' : 'Member Name'}</th>
                    <th className="p-3">{isHi ? 'गोत्र' : 'Gotra'}</th>
                    <th className="p-3">{isHi ? 'मूल गाँव / शहर' : 'Village / City'}</th>
                    <th className="p-3">{isHi ? 'संपर्क' : 'Contact'}</th>
                    <th className="p-3">{isHi ? 'स्थिति' : 'Status'}</th>
                    <th className="p-3 text-right">{isHi ? 'कार्रवाई' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {visibleMembers.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/50">
                      <td className="p-3">
                        <div className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                          <span>{displayNameWithoutGotra(m.name, m.gotra)}</span>
                          {renderIdChip(m)}
                          {m.appRole === 'admin' && <span className="bg-amber-100 text-amber-900 border border-amber-300 px-1.5 py-0.2 rounded text-[9.5px] font-black">🛡️ Admin</span>}
                        </div>
                        {(cleanVal(m.guardianName) || m.createdAt || m.addedBy) && (
                          <div className="text-[10px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2">
                            {cleanVal(m.guardianName) && <span>{formatGuardian(m.guardianName || '', language)}</span>}
                            {renderAuditTag(m)}
                          </div>
                        )}
                      </td>
                      <td className="p-3">
                        <span className="ios-badge-gotra text-[11px] font-extrabold px-2 py-0.5 rounded-full">
                          {formatGotra(m.gotra, language) || '-'}
                        </span>
                      </td>
                      <td className="p-3">{formatVillage(cleanVal(m.village), language) || formatCity(cleanVal(m.city), language) || '-'}</td>
                      <td className="p-3">
                        <div className="font-mono text-slate-900">{cleanVal(m.phone) || '-'}</div>
                        {m.email && <div className="text-[10px] text-blue-600 truncate max-w-[140px]">{m.email}</div>}
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-1">
                          {statusBadge(m.status)}
                          {m.isActive === false && <span className="bg-slate-200 text-slate-800 px-1.5 py-0.5 rounded text-[9.5px] font-black">⏸️ {isHi ? 'निष्क्रिय' : 'Inactive'}</span>}
                        </div>
                      </td>
                      <td className="p-3 text-right">{renderActions(m)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {hasMoreMembers && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((n) => n + 50)}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-extrabold text-blue-700 shadow-2xs flex items-center gap-1.5"
                >
                  <ChevronDown className="w-4 h-4" />
                  <span>{isHi ? `और देखें (${visibleMembers.length}/${filteredMembers.length})` : `Load More (${visibleMembers.length}/${filteredMembers.length})`}</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <ConfirmModal
        isOpen={!!memberToDelete}
        title={isHi ? 'सदस्य को हटाएं?' : 'Delete Member?'}
        message={isHi ? 'क्या आप वाकई इस सदस्य को हटाना चाहते हैं? यह डेटा वापस नहीं लाया जा सकेगा।' : 'Are you sure you want to delete this member? This action cannot be undone.'}
        confirmText={isHi ? 'हाँ, हटाएं' : 'Yes, Delete'}
        cancelText={isHi ? 'रद्द करें' : 'Cancel'}
        onConfirm={() => { if (memberToDelete) onDelete(memberToDelete); setMemberToDelete(null); }}
        onCancel={() => setMemberToDelete(null)}
      />
    </div>
  );
};
