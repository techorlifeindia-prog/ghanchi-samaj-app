// [GSA-ADM-F-CM-03: Admin Member Management & Search Table Component]
import React, { useState, useMemo, useEffect } from 'react';
import { Search, UserPlus, CheckCircle2, AlertCircle, Edit3, Trash2, ShieldCheck, GitFork, Grid3X3, ChevronDown } from 'lucide-react';
import { toBilingualConsonantSkeleton } from '@shared/types';
import { useLanguage } from '../../context/LanguageContext';
import { formatGotra, formatVillage, formatDistrict, formatCity } from '../../data/locationGotraData';
import { getMemberAvatar } from '../../utils/avatarHelper';
import { AdminMember } from '../../pages/AdminDashboard';
import { ConfirmModal } from '../common/ConfirmModal';

interface AdminMembersTabProps {
  membersList: AdminMember[];
  isLoading: boolean;
  isSuperAdmin?: boolean;
  onEdit: (member: AdminMember) => void;
  onManageFamily?: (member: AdminMember) => void;
  onDelete: (id: string) => void;
  onToggleAdminRole?: (member: AdminMember) => void;
  onAddNew: () => void;
  onOpenBulkSheet?: () => void;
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

export const AdminMembersTab: React.FC<AdminMembersTabProps> = ({ membersList, isLoading, isSuperAdmin = false, onEdit, onManageFamily, onDelete, onToggleAdminRole, onAddNew, onOpenBulkSheet }) => {
  const { language } = useLanguage();
  const isHi = language === 'hi';
  const [searchTerm, setSearchTerm] = useState('');
  const [onlyDuplicates, setOnlyDuplicates] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(50);
  const [memberToDelete, setMemberToDelete] = useState<string | null>(null);

  useEffect(() => { setVisibleLimit(50); }, [searchTerm, onlyDuplicates]);

  const renderActions = (m: AdminMember) => (
    <div className="flex items-center justify-end gap-1 shrink-0">
      {isSuperAdmin && onToggleAdminRole && (
        <button
          type="button"
          onClick={() => onToggleAdminRole(m)}
          className={`px-2 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 transition-colors ${m.appRole === 'admin' ? 'bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200' : 'bg-slate-100 text-slate-700 hover:bg-amber-50 hover:text-amber-800'}`}
          title={m.appRole === 'admin' ? (isHi ? 'एडमिन हटाएं' : 'Remove Admin') : (isHi ? 'एडमिन बनाएं' : 'Make Admin')}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>{m.appRole === 'admin' ? (isHi ? 'एडमिन' : 'Admin') : (isHi ? '+ एडमिन' : '+ Admin')}</span>
        </button>
      )}
      {onManageFamily && (
        <button type="button" onClick={() => onManageFamily(m)} className="px-2 py-1 rounded-lg bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-200 text-[10px] font-black flex items-center gap-1" title={isHi ? 'परिवार / वंशावली जोड़ें' : 'Manage Family Tree'}>
          <GitFork className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{isHi ? 'वंशावली' : 'Tree'}</span>
        </button>
      )}
      <button type="button" onClick={() => onEdit(m)} className="p-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100" title={isHi ? 'संपादित करें' : 'Edit'}>
        <Edit3 className="w-3.5 h-3.5" />
      </button>
      {isSuperAdmin && (
        <button type="button" onClick={() => setMemberToDelete(m.id)} className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100" title={isHi ? 'हटाएं' : 'Delete'}>
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );

  const duplicateIds = useMemo(() => {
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
      const key = `${n}|${v || toBilingualConsonantSkeleton(m.gotra)}`;
      const bucket = groups.get(key);
      if (bucket) bucket.push(m.id);
      else groups.set(key, [m.id]);
    }
    const dups = new Set<string>();
    const byId = new Map(membersList.map((m) => [m.id, m]));
    groups.forEach((ids) => {
      if (ids.length < 2) return;
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          const f1 = toBilingualConsonantSkeleton(byId.get(ids[i])?.guardianName);
          const f2 = toBilingualConsonantSkeleton(byId.get(ids[j])?.guardianName);
          if (f1 === f2 || (Math.min(f1.length, f2.length) >= 2 && (f1.includes(f2) || f2.includes(f1)))) {
            dups.add(ids[i]);
            dups.add(ids[j]);
          }
        }
      }
    });
    phoneGroups.forEach((ids) => {
      if (ids.length < 2) return;
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          const n1 = toBilingualConsonantSkeleton(byId.get(ids[i])?.name);
          const n2 = toBilingualConsonantSkeleton(byId.get(ids[j])?.name);
          if (n1 === n2 || (Math.min(n1.length, n2.length) >= 4 && (n1.startsWith(n2) || n2.startsWith(n1)))) {
            dups.add(ids[i]);
            dups.add(ids[j]);
          }
        }
      }
    });
    return dups;
  }, [membersList]);

  const filteredMembers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const base = onlyDuplicates ? membersList.filter((m) => duplicateIds.has(m.id)) : membersList;
    if (!q) return base;
    return base.filter((m) =>
      [m.name, m.gotra, formatGotra(m.gotra, 'hi'), m.village, m.city, m.role, m.phone, m.email]
        .some((f) => (f || '').toLowerCase().includes(q))
    );
  }, [membersList, searchTerm, onlyDuplicates, duplicateIds]);

  const visibleMembers = useMemo(() => filteredMembers.slice(0, visibleLimit), [filteredMembers, visibleLimit]);
  const hasMoreMembers = visibleLimit < filteredMembers.length;

  const statusBadge = (status: string) =>
    status === 'verified' ? (
      <span className="ios-badge-verified px-1.5 py-0.5 rounded-md text-[9.5px] font-bold inline-flex items-center gap-0.5">
        <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
        {isHi ? 'सत्यापित' : 'Verified'}
      </span>
    ) : (
      <span className="bg-amber-100 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded-md text-[9.5px] font-bold inline-flex items-center gap-0.5">
        <AlertCircle className="w-2.5 h-2.5 text-amber-600" />
        {isHi ? 'लंबित' : 'Pending'}
      </span>
    );

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="shrink-0 border-b border-slate-200/60 p-2.5 sm:p-4 bg-white/40 flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={isHi ? 'नाम, गोत्र या गाँव खोजें...' : 'Search name, gotra or village...'}
            className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-12 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
          />
          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-black bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-md">
            {filteredMembers.length}
          </span>
        </div>
        {duplicateIds.size > 0 && (
          <button
            type="button"
            onClick={() => setOnlyDuplicates((d) => !d)}
            className={`px-2.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1 shadow-2xs shrink-0 border transition-colors ${onlyDuplicates ? 'bg-rose-600 text-white border-rose-600' : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'}`}
            title={isHi ? 'डुप्लीकेट सदस्य अलग देखें' : 'Show Duplicate Members'}
          >
            <span>🔁 {duplicateIds.size}</span>
            <span className="hidden sm:inline">{isHi ? 'डुप्लीकेट' : 'Duplicates'}</span>
          </button>
        )}
        {isSuperAdmin && onOpenBulkSheet && (
          <button
            type="button"
            onClick={onOpenBulkSheet}
            className="px-2.5 sm:px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 shadow-sm shrink-0"
            title={isHi ? 'Excel से बल्क सदस्य अपलोड करें (केवल Super Admin)' : 'Bulk Spreadsheet Manager (Super Admin Only)'}
          >
            <Grid3X3 className="w-4 h-4" />
            <span className="hidden sm:inline">{isHi ? 'Bulk Excel' : 'Bulk Sheet'}</span>
          </button>
        )}
        <button onClick={onAddNew} className="ios-btn-primary px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm shrink-0">
          <UserPlus className="w-4 h-4" />
          <span>{isHi ? 'नया सदस्य' : 'Add'}</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 sm:p-4 space-y-2.5">
        {isLoading ? (
          <div className="flex justify-center items-center py-10">
            <div className="animate-spin w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full" />
          </div>
        ) : (
          <>
            <div className="block md:hidden space-y-2.5">
              {visibleMembers.map((m) => {
                const guardian = formatGuardian(cleanVal(m.guardianName), language);
                const metaItems = [
                  cleanVal(m.village) && `🏡 ${formatVillage(m.village, language)}`,
                  cleanVal(m.district) && `🗺️ ${formatDistrict(m.district, language)}`,
                  cleanVal(m.city) && `📍 ${formatCity(m.city, language)}`,
                  cleanVal(m.phone) && `📱 ${m.phone}`,
                ].filter(Boolean) as string[];

                return (
                  <div key={m.id} className="bg-white/95 p-3 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={getMemberAvatar(m.photoUrl, m.gender)}
                          alt={m.name}
                          className="w-9 h-9 rounded-full object-cover shrink-0 border border-blue-200"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="font-extrabold text-slate-900 text-sm leading-tight truncate">{displayNameWithoutGotra(m.name, m.gotra)}</h4>
                            {cleanVal(m.gotra) && (
                              <span className="ios-badge-gotra text-[9.5px] font-extrabold px-1.5 py-0.5 rounded-md shrink-0">
                                {formatGotra(m.gotra, language)}
                              </span>
                            )}
                            {statusBadge(m.status)}
                            {duplicateIds.has(m.id) && (
                              <span className="bg-rose-50 text-rose-700 border border-rose-200 px-1.5 py-0.5 rounded-md text-[9.5px] font-extrabold shrink-0">
                                🔁 {isHi ? 'डुप्लीकेट' : 'Dup'}
                              </span>
                            )}
                            {m.appRole === 'admin' && (
                              <span className="bg-amber-100 text-amber-900 border border-amber-300 px-1.5 py-0.5 rounded-md text-[9.5px] font-black shrink-0">
                                🛡️ {isHi ? 'एडमिन' : 'Admin'}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 font-semibold truncate mt-0.5">
                            {guardian || (m.role === 'Member' && isHi ? 'समाज सदस्य' : m.role)}
                          </p>
                        </div>
                      </div>

                      {renderActions(m)}
                    </div>

                    {metaItems.length > 0 && (
                      <div className="text-[11px] text-slate-700 font-semibold bg-slate-50/90 px-2.5 py-1.5 rounded-xl border border-slate-100 flex flex-wrap gap-x-3 gap-y-1">
                        {metaItems.map((txt) => <span key={txt} className="truncate">{txt}</span>)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="hidden md:block ios-glass-card overflow-hidden">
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
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{displayNameWithoutGotra(m.name, m.gotra)}</span>
                          {m.appRole === 'admin' && <span className="bg-amber-100 text-amber-900 border border-amber-300 px-1.5 py-0.2 rounded text-[9.5px] font-black">🛡️ Admin</span>}
                        </div>
                        {cleanVal(m.guardianName) && <div className="text-[10px] text-slate-500 mt-0.5">{formatGuardian(m.guardianName || '', language)}</div>}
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
                      <td className="p-3">{statusBadge(m.status)}</td>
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
