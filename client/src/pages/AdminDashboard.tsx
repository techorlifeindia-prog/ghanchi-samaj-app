// [GSA-ADM-F-PG-01: Admin Web Portal & Control Center Page Component]
import React, { useState, useEffect } from 'react';
import { ShieldCheck, Home, User } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth, getActorHeaders } from '../context/AuthContext';
import { useConfirm } from '../context/ConfirmContext';
import { useToast } from '../context/ToastContext';
import { AdminOverviewTab } from '../components/admin/AdminOverviewTab';
import { AdminKycTab } from '../components/admin/AdminKycTab';
import { AdminMembersTab } from '../components/admin/AdminMembersTab';
import { AdminAnnouncementsTab, AnnouncementPayload } from '../components/admin/AdminAnnouncementsTab';
import { AdminVillagesTab } from '../components/admin/AdminVillagesTab';
import { AdminBulkSpreadsheetModal } from '../components/admin/AdminBulkSpreadsheetModal';
import { AdminEditMemberModal } from '../components/admin/AdminEditMemberModal';
import { fetchMasterLocations } from '../data/locationGotraData';
import {
  invalidateCommunityMembersCache,
  getCachedAdminMembers, fetchAdminMembers,
  getCachedAdminKyc, fetchAdminKyc,
  getCachedAnnouncements, fetchAnnouncementsList,
} from '../hooks/useDirectoryMembers';

export interface AdminMember {
  id: string;
  memberCode?: string;
  name: string;
  guardianName?: string;
  gotra: string;
  motherGotra?: string;
  dob?: string;
  age?: number;
  bloodGroup?: string;
  village?: string;
  district?: string;
  state?: string;
  city: string;
  pincode?: string;
  education?: string;
  occupation?: string;
  businessAddress?: string;
  phone: string;
  email?: string;
  photoUrl?: string;
  gender?: 'M' | 'F';
  status: 'verified' | 'pending';
  addedBy?: string;
  createdAt?: string;
  verifiedAt?: string;
  isActive?: boolean;
  appRole?: 'admin' | 'member';
  role: string;
}

export const AdminDashboard: React.FC<{
  onNavigate?: (tab: string) => void;
  onManageFamily?: (member: AdminMember) => void;
  aiMemberDraft?: any;
  onClearAiDraft?: () => void;
}> = ({ onNavigate, onManageFamily, aiMemberDraft, onClearAiDraft }) => {
  // [GSA-ADM-F-PG-01.A: Portal State & Datasets]
  const { language } = useLanguage();
  const { user, role } = useAuth();
  const { confirmAction } = useConfirm();
  const { showToast } = useToast();
  const isSuperAdmin = role === 'super_admin';
  const ADMIN_TABS = ['overview', 'kyc', 'members', 'villages', 'announcements'] as const;
  type AdminTabKey = typeof ADMIN_TABS[number];
  const getInitialAdminTab = (): AdminTabKey => {
    try {
      const fullHash = window.location.hash.replace('#', '');
      if (fullHash.startsWith('admin/')) {
        const sub = fullHash.split('/')[1] as AdminTabKey;
        if (ADMIN_TABS.includes(sub)) return sub;
      }
      const saved = localStorage.getItem('gsa_admin_subtab') as AdminTabKey;
      if (saved && ADMIN_TABS.includes(saved)) return saved;
    } catch (e) {}
    return 'overview';
  };

  const [adminTab, setAdminTabState] = useState<AdminTabKey>(getInitialAdminTab);

  const setAdminTab = (tab: AdminTabKey) => {
    setAdminTabState(tab);
    try {
      localStorage.setItem('gsa_admin_subtab', tab);
      window.location.hash = `admin/${tab}`;
    } catch (e) {}
  };

  useEffect(() => {
    const handleHashChange = () => {
      const fullHash = window.location.hash.replace('#', '');
      if (fullHash.startsWith('admin/')) {
        const sub = fullHash.split('/')[1] as AdminTabKey;
        if (ADMIN_TABS.includes(sub)) {
          setAdminTabState(sub);
          localStorage.setItem('gsa_admin_subtab', sub);
        }
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);
  
  const [kycQueue, setKycQueue] = useState<any[]>(() => getCachedAdminKyc() || []);
  const [membersList, setMembersList] = useState<AdminMember[]>(() => getCachedAdminMembers() || []);
  const [isLoading, setIsLoading] = useState(() => !getCachedAdminMembers());
  const [editingMember, setEditingMember] = useState<AdminMember | null>(null);
  const [isBulkSheetOpen, setIsBulkSheetOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [announcements, setAnnouncements] = useState<any[]>(() => getCachedAnnouncements() || []);

  useEffect(() => {
    if (!aiMemberDraft) return;
    setAdminTabState('members');
    const existing = aiMemberDraft.duplicateOf?.id
      ? membersList.find((m) => m.id === aiMemberDraft.duplicateOf.id)
      : undefined;
    setEditingMember(existing ? {
      ...existing,
      city: existing.city || aiMemberDraft.city || '',
      phone: existing.phone || aiMemberDraft.phone || '',
      occupation: existing.occupation || aiMemberDraft.occupation || '',
      motherGotra: existing.motherGotra || aiMemberDraft.motherGotra || '',
    } : {
      id: 'new',
      name: aiMemberDraft.name || '',
      guardianName: aiMemberDraft.guardianName || '',
      gotra: aiMemberDraft.gotra || 'Borana',
      motherGotra: aiMemberDraft.motherGotra || '',
      village: aiMemberDraft.village || '',
      district: aiMemberDraft.district || '',
      city: aiMemberDraft.city || '',
      phone: aiMemberDraft.phone || '',
      gender: aiMemberDraft.gender === 'F' ? 'F' : 'M',
      age: aiMemberDraft.age,
      occupation: aiMemberDraft.occupation || '',
      status: 'verified',
      role: 'Member',
    });
    onClearAiDraft?.();
  }, [aiMemberDraft, membersList]);

  useEffect(() => {
    let active = true;
    const loadAll = (force = false) => {
      Promise.all([
        fetchAdminMembers(force).then((d) => { if (active && Array.isArray(d)) setMembersList(d); }),
        fetchAdminKyc(force).then((d) => { if (active && Array.isArray(d)) setKycQueue(d); }),
        fetchAnnouncementsList(force).then((d) => { if (active && Array.isArray(d)) setAnnouncements(d); }),
        fetchMasterLocations(force),
      ])
        .catch(() => {})
        .finally(() => { if (active) setIsLoading(false); });
    };
    loadAll(false);

    const onUpdated = () => loadAll(true);
    window.addEventListener('gsa:members-updated', onUpdated);
    return () => { active = false; window.removeEventListener('gsa:members-updated', onUpdated); };
  }, []);

  const handleKycAction = async (id: string, status: 'verified' | 'rejected') => {
    try {
      const res = await fetch(`/api/admin/kyc-queue/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        setKycQueue((prev) => prev.filter((item) => item.id !== id));
        showToast(language === 'hi' ? (status === 'verified' ? 'KYC स्वीकृत!' : 'KYC अस्वीकृत!') : `KYC ${status}!`, status === 'verified' ? 'success' : 'info');
      }
    } catch {
      showToast('Error updating KYC', 'error');
    }
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    setIsSaving(true);
    try {
      const isNew = editingMember.id === 'new';
      const url = isNew ? `/api/admin/members` : `/api/admin/members/${editingMember.id}`;
      const method = isNew ? 'POST' : 'PUT';
      
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', ...getActorHeaders(user, role) },
        body: JSON.stringify({ ...editingMember, actorRole: role, actorName: user?.name || (isSuperAdmin ? 'Super Admin' : 'Admin') })
      });
      const data = await response.json();
      
      if (data.success) {
        if (isNew) {
          setMembersList(prev => [...prev, data.data]);
        } else {
          setMembersList(prev => prev.map(m => m.id === editingMember.id ? data.data : m));
        }
        setEditingMember(null);
        invalidateCommunityMembersCache();
        showToast(language === 'hi' ? 'सदस्य का विवरण सहेजा गया!' : 'Member details saved!', 'success');
      } else {
        showToast(data.error || 'Failed to save', 'error');
      }
    } catch (err) {
      showToast('Server error while saving.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteMember = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/members/${id}`, {
        method: 'DELETE',
        headers: { 'x-actor-role': role },
      });
      const data = await res.json();
      if (!res.ok) return showToast(data.error || 'Delete denied', 'error');
    } catch (err) {
      console.error(err);
    }
    setMembersList(prev => prev.filter(m => m.id !== id));
    invalidateCommunityMembersCache();
    if (editingMember?.id === id) setEditingMember(null);
    showToast(language === 'hi' ? '🗑️ सदस्य हटा दिया गया।' : '🗑️ Member deleted.', 'success');
  };

  const handleToggleAdminRole = async (member: AdminMember) => {
    if (!isSuperAdmin) return;
    const nextRole = member.appRole === 'admin' ? 'member' : 'admin';
    const isPromoting = nextRole === 'admin';
    const ok = await confirmAction({
      variant: isPromoting ? 'save' : 'delete',
      title: language === 'hi' ? (isPromoting ? 'सदस्य को एडमिन बनाएं?' : 'एडमिन अधिकार हटाएं?') : (isPromoting ? 'Make Member Admin?' : 'Remove Admin Role?'),
      message: language === 'hi'
        ? (isPromoting ? `क्या आप "${member.name}" को समाज एडमिन बनाना चाहते हैं? वे अपने OTP लॉगिन से डैशबोर्ड खोल सकेंगे।` : `क्या आप "${member.name}" से एडमिन अधिकार वापस लेना चाहते हैं?`)
        : `${isPromoting ? 'Grant' : 'Revoke'} admin access for "${member.name}"?`,
      confirmText: language === 'hi' ? (isPromoting ? 'हाँ, एडमिन बनाएं' : 'हाँ, हटाएं') : 'Confirm',
    });
    if (!ok) return;

    try {
      const res = await fetch(`/api/admin/members/${member.id}/role`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: nextRole, actorRole: role }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) return showToast(data.error || 'Failed to update role', 'error');
      setMembersList((prev) => prev.map((m) => (m.id === member.id ? { ...m, appRole: nextRole, role: data.data.role } : m)));
      invalidateCommunityMembersCache();
      window.dispatchEvent(new CustomEvent('gsa:members-updated'));
      showToast(language === 'hi' ? (isPromoting ? `🛡️ ${member.name} को एडमिन बनाया गया!` : `${member.name} का एडमिन अधिकार हटाया गया।`) : 'Role updated!', 'success');
    } catch {
      showToast(language === 'hi' ? 'भूमिका अपडेट नहीं हो सकी' : 'Role update failed', 'error');
    }
  };

  const handleToggleMemberActive = async (member: AdminMember) => {
    const nextActive = member.isActive === false;
    try {
      const res = await fetch(`/api/admin/members/${member.id}/active`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-actor-role': role },
        body: JSON.stringify({ isActive: nextActive, actorRole: role }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) return showToast(data.error || 'Failed to update status', 'error');
      setMembersList((prev) => prev.map((m) => (m.id === member.id ? { ...m, isActive: nextActive } : m)));
      invalidateCommunityMembersCache();
      showToast(
        language === 'hi'
          ? (nextActive ? `▶️ ${member.name} का खाता पुनः सक्रिय हो गया!` : `⏸️ ${member.name} का खाता निष्क्रिय किया गया।`)
          : (nextActive ? `▶️ ${member.name} reactivated!` : `⏸️ ${member.name} deactivated.`),
        'success'
      );
    } catch {
      showToast(language === 'hi' ? 'स्थिति अपडेट नहीं हो सकी' : 'Status update failed', 'error');
    }
  };

  const handleCreateAnnouncement = async (payload: AnnouncementPayload) => {
    try {
      const res = await fetch('/api/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success && data.data) {
        setAnnouncements((prev) => [data.data, ...prev]);
        showToast(language === 'hi' ? '📢 नई सूचना प्रकाशित हो गई!' : '📢 Announcement published!', 'success');
      }
    } catch {
      showToast(language === 'hi' ? 'सूचना सेव नहीं हो सकी' : 'Failed to publish', 'error');
    }
  };

  const handleUpdateAnnouncement = async (id: string, payload: AnnouncementPayload) => {
    try {
      const res = await fetch(`/api/announcements/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success && data.data) {
        setAnnouncements((prev) => prev.map((a) => (a.id === id ? data.data : a)));
        showToast(language === 'hi' ? '✅ सूचना अपडेट हो गई!' : '✅ Announcement updated!', 'success');
      }
    } catch {
      showToast(language === 'hi' ? 'सूचना अपडेट नहीं हो सकी' : 'Update failed', 'error');
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    try {
      await fetch(`/api/announcements/${id}`, { method: 'DELETE' });
      setAnnouncements((prev) => prev.filter((a) => a.id !== id));
      showToast(language === 'hi' ? '🗑️ सूचना हटाई गई' : '🗑️ Announcement deleted', 'info');
    } catch {
      showToast(language === 'hi' ? 'हटाने में समस्या आई' : 'Delete failed', 'error');
    }
  };

  return (
    <div className="flex flex-col h-[calc(100dvh-1rem-env(safe-area-inset-top,0px))] lg:h-[calc(100vh-116px)] max-w-6xl mx-auto ios-glass-card overflow-hidden">
      {/* Compact Unified Admin Header & Navigation Pills */}
      <div className="shrink-0 px-2.5 py-2 sm:p-3.5 border-b border-slate-200/60 space-y-2 bg-white/70">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <ShieldCheck className="w-4.5 h-4.5 text-blue-600 shrink-0" />
            <h2 className="text-sm sm:text-lg font-black text-slate-900 truncate">
              {language === 'hi' ? 'कंट्रोल सेंटर' : 'Admin Control'}
            </h2>
            <span className={`text-[9.5px] font-black px-2 py-0.5 rounded-full border shrink-0 ${isSuperAdmin ? 'bg-amber-100 text-amber-900 border-amber-300' : 'bg-blue-50 text-blue-800 border-blue-200'}`}>
              {isSuperAdmin ? 'Super Admin' : (language === 'hi' ? 'एडमिन' : 'Admin')}
            </span>
          </div>

          {onNavigate && (
            <div className="flex lg:hidden items-center gap-1.5 shrink-0">
              <button type="button" onClick={() => onNavigate('home')} className="px-2.5 py-1 rounded-xl bg-blue-600 text-white text-[11px] font-black flex items-center gap-1 shadow-xs">
                <Home className="w-3 h-3" /><span>{language === 'hi' ? 'होम' : 'Home'}</span>
              </button>
              <button type="button" onClick={() => onNavigate('profile')} className="p-1.5 rounded-xl bg-amber-100 border border-amber-300 text-slate-900" title={language === 'hi' ? 'प्रोफ़ाइल / लॉगआउट' : 'Profile / Logout'}>
                <User className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-5 sm:flex items-center gap-1 p-1 bg-slate-100 rounded-2xl border border-slate-200">
          {([
            ['overview', language === 'hi' ? 'डैशबोर्ड' : 'Overview'],
            ['kyc', 'KYC'],
            ['members', language === 'hi' ? 'सदस्य' : 'Members'],
            ['villages', language === 'hi' ? 'गाँव-गोत्र' : 'Masters'],
            ['announcements', language === 'hi' ? 'घोषणाएं' : 'Notices'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setAdminTab(key)}
              className={`px-2 sm:px-3.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all flex items-center justify-center gap-1 ${
                adminTab === key ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="truncate">{label}</span>
              {key === 'kyc' && kycQueue.length > 0 && (
                <span className="w-4 h-4 bg-amber-500 text-slate-950 rounded-full text-[10px] font-extrabold flex items-center justify-center shrink-0">
                  {kycQueue.length}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-hidden flex flex-col bg-slate-50/30">
        {adminTab === 'overview' && <AdminOverviewTab membersList={membersList} />}
        {adminTab === 'kyc' && <AdminKycTab kycQueue={kycQueue} onApprove={(id) => handleKycAction(id, 'verified')} onReject={(id) => handleKycAction(id, 'rejected')} />}
        {adminTab === 'members' && (
          <AdminMembersTab
            membersList={membersList}
            isLoading={isLoading}
            isSuperAdmin={isSuperAdmin}
            onEdit={(m) => setEditingMember(m)}
            onManageFamily={onManageFamily}
            onDelete={handleDeleteMember}
            onToggleAdminRole={handleToggleAdminRole}
            onToggleActive={handleToggleMemberActive}
            onAddNew={() => setEditingMember({ id: 'new', name: '', gotra: 'Borana', city: 'Jodhpur', phone: '', status: 'verified', role: 'Member', village: '' })}
            onOpenBulkSheet={() => setIsBulkSheetOpen(true)}
            onAutoMergeDuplicates={async () => {
              const ok = await confirmAction({
                variant: 'save',
                title: language === 'hi' ? 'डुप्लिकेट सदस्य मर्ज करें?' : 'Merge Duplicate Members?',
                message: language === 'hi' ? 'एक ही सदस्य की अलग-अलग दुकानें एक प्रोफ़ाइल में जोड़कर डुप्लिकेट कार्ड सुरक्षित रूप से मर्ज किए जाएँगे।' : 'Consolidate multi-shop entries into one verified profile per member?',
                confirmText: language === 'hi' ? 'हाँ, मर्ज करें' : 'Yes, Merge',
              });
              if (!ok) return;
              try {
                const res = await fetch('/api/admin/businesses/consolidate', { method: 'POST', headers: { 'x-actor-role': role } });
                const data = await res.json();
                if (!data.success) throw new Error(data.error || 'Merge failed');
                invalidateCommunityMembersCache();
                window.dispatchEvent(new CustomEvent('gsa:members-updated'));
                showToast(
                  language === 'hi'
                    ? `✨ ${data.mergedMembers || 0} डुप्लिकेट मर्ज और ${data.addedShops || 0} व्यवसाय जोड़े गए!`
                    : `✨ Merged ${data.mergedMembers || 0} duplicates & added ${data.addedShops || 0} shops!`,
                  'success'
                );
              } catch (err: any) {
                showToast(err?.message || 'Merge failed', 'error');
              }
            }}
          />
        )}
        {adminTab === 'villages' && (
          <AdminVillagesTab
            isSuperAdmin={isSuperAdmin}
            actorRole={role}
            membersList={membersList}
            onLocationsChanged={() => {
              fetch('/api/admin/members').then((r) => r.json()).then((d) => {
                if (d.success) setMembersList(d.data);
              }).catch(() => {});
            }}
          />
        )}
        {adminTab === 'announcements' && (
          <AdminAnnouncementsTab
            announcements={announcements}
            onCreate={handleCreateAnnouncement}
            onUpdate={handleUpdateAnnouncement}
            onDelete={handleDeleteAnnouncement}
          />
        )}
      </div>

      <AdminEditMemberModal
        member={editingMember}
        existingMembers={membersList}
        isSuperAdmin={isSuperAdmin}
        onClose={() => setEditingMember(null)}
        onSave={handleSaveMember}
        onChange={(updated) => setEditingMember(updated)}
        onSelectExisting={(existing) => setEditingMember(existing)}
        isSaving={isSaving}
      />

      {isSuperAdmin && (
        <AdminBulkSpreadsheetModal
          isOpen={isBulkSheetOpen}
          onClose={() => setIsBulkSheetOpen(false)}
          existingMembers={membersList}
          actorRole={role}
          onSynced={async () => {
            invalidateCommunityMembersCache();
            const res = await fetch('/api/admin/members').then((r) => r.json()).catch(() => null);
            if (res?.success) setMembersList(res.data);
          }}
        />
      )}
    </div>
  );
};
