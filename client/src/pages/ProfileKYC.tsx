// [GSA-PRO-F-PG-01: Member Profile, KYC & Digital Identity Card Master Orchestrator]
import React, { useState, useEffect, useRef } from 'react';
import { CheckCircle2, Clock, AlertCircle, Globe, Edit3, User, LogOut, Camera, ShieldCheck, RefreshCw } from 'lucide-react';
import { APP_VERSION_NAME } from '../lib/apiBase';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { MemberProfileModal, MemberFormData } from '../components/directory/MemberProfileModal';
import { capitalizeWords } from '../data/locationGotraData';
import { compressImageFile } from '../utils/imageCompressor';
import { AadhaarKycCard } from '../components/profile/AadhaarKycCard';
import { PeerVouchSection } from '../components/profile/PeerVouchSection';
import { LegalSupportModal, LegalTabType } from '../components/common/LegalSupportModal';
import { APP_ASSETS } from '../constants/assets';
import { getMemberAvatar } from '../utils/avatarHelper';

export const ProfileKYC: React.FC = () => {
  // [GSA-PRO-F-PG-01.A: Language & User Auth Context]
  const { t, language, setLanguage, formatGotra, formatVillage, formatDistrict, formatNameWithGotra } = useLanguage();
  const { user, loginUser, logout } = useAuth();
  const { showToast } = useToast();

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTabType | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  const [pendingRequests, setPendingRequests] = useState<any[]>([]);
  const [auditInfo, setAuditInfo] = useState<any>(null);

  // [GSA-PRO-F-PG-01.B: Member Profile State & Auto-hydration]
  const [memberData, setMemberData] = useState<MemberFormData>(() => {
    const saved = localStorage.getItem('gsa_member_profile');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.name && user?.email && parsed.name.toLowerCase() === user.email.split('@')[0].toLowerCase()) {
          parsed.name = '';
        }
        return parsed;
      } catch (e) {}
    }
    const initialName = user?.name && user.name.toLowerCase() !== user?.email?.split('@')[0]?.toLowerCase() ? user.name : '';
    return {
      id: user?.id,
      name: initialName,
      guardianName: '',
      gotra: user?.gotra || '',
      motherGotra: '',
      village: '',
      district: '',
      state: language === 'hi' ? 'राजस्थान' : 'Rajasthan',
      city: '',
      businessAddress: '',
      occupation: '',
      phone: user?.mobile || '',
      email: user?.email || '',
      photoUrl: user?.photoUrl || '',
      status: 'pending'
    };
  });

  const isProfileEmpty = !memberData.name || !memberData.guardianName || !memberData.village || !memberData.gotra;

  const kycState: 'incomplete' | 'pending' | 'verified' = 
    (memberData.status === 'verified' || user?.kycStatus === 'verified')
      ? 'verified'
      : (isProfileEmpty ? 'incomplete' : 'pending');

  // Auto-fetch profile from backend (members & promoted DB admins)
  useEffect(() => {
    if (user?.role === 'super_admin' || user?.id === 'admin-1') return;
    const contact = user?.mobile || memberData.phone || user?.id;
    if (!contact) return;
    fetch(`/api/auth/current-user?phone=${encodeURIComponent(user?.mobile || memberData.phone || '')}&id=${encodeURIComponent(user?.id || memberData.id || '')}`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.user) {
          const u = data.user;
          setMemberData(prev => ({
            ...prev,
            id: u.id || prev.id,
            name: u.fullName || prev.name,
            guardianName: u.fatherName || prev.guardianName,
            gotra: u.paternalGotra || prev.gotra,
            motherGotra: u.nanihalGotra || prev.motherGotra,
            village: u.nativeVillage || prev.village,
            district: u.nativeDistrict || prev.district,
            city: u.currentCity || prev.city,
            businessAddress: u.currentAddress !== undefined ? u.currentAddress : prev.businessAddress,
            occupation: u.professionType || prev.occupation,
            phone: u.phone || prev.phone,
            photoUrl: u.photoUrl || prev.photoUrl,
            status: u.kycStatus === 'verified' ? 'verified' : (prev.status || 'pending')
          }));
        }
      })
      .catch(() => {});
  }, [user?.mobile, user?.id]);

  // Fetch audit trail and pending vouches
  const fetchAuditInfo = async () => {
    if (!memberData.id) return;
    try {
      const res = await fetch(`/api/vouch/audit/${memberData.id}`);
      const data = await res.json();
      if (data.success && data.data) {
        setAuditInfo(data.data);
      }
    } catch (e) {}
  };

  const fetchPendingRequests = async () => {
    const userPhone = user?.mobile || memberData.phone;
    if (!userPhone) return;
    try {
      const res = await fetch(`/api/vouch/pending?phone=${userPhone}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setPendingRequests(data.data);
      }
    } catch (e) {}
  };

  useEffect(() => {
    if (user?.role === 'super_admin' || user?.id === 'admin-1') return;
    fetchAuditInfo();
    fetchPendingRequests();
  }, [user?.role, memberData.id, user?.mobile, memberData.phone]);

  // [GSA-PRO-F-PG-01.C: Persistence & Save Handlers]
  const handleSaveMemberData = async (updated: MemberFormData, customSuccessMsg?: string) => {
    try {
      const targetId = updated.id || user?.id;
      const isUUID = targetId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetId);
      const url = isUUID ? `/api/admin/members/${targetId}` : '/api/admin/members';
      const method = isUUID ? 'PUT' : 'POST';

      const currentStatus = (memberData.status === 'verified' || user?.kycStatus === 'verified') ? 'verified' : 'pending';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...updated,
          role: 'Member',
          status: currentStatus
        })
      });
      
      const data = await response.json();
      if (data.success) {
        const savedMember = data.data || updated;
        const newMemberData: MemberFormData = {
          ...updated,
          id: savedMember.id || updated.id,
          name: savedMember.name || updated.name,
          guardianName: savedMember.guardianName || updated.guardianName,
          gotra: savedMember.gotra || updated.gotra,
          motherGotra: savedMember.motherGotra !== undefined ? savedMember.motherGotra : updated.motherGotra,
          village: savedMember.village || updated.village,
          district: savedMember.district || updated.district,
          state: savedMember.state || updated.state,
          city: savedMember.city !== undefined ? savedMember.city : updated.city,
          businessAddress: savedMember.businessAddress !== undefined ? savedMember.businessAddress : updated.businessAddress,
          occupation: savedMember.occupation !== undefined ? savedMember.occupation : updated.occupation,
          phone: savedMember.phone || updated.phone,
          photoUrl: savedMember.photoUrl !== undefined ? savedMember.photoUrl : updated.photoUrl,
          status: currentStatus
        };
        setMemberData(newMemberData);
        localStorage.removeItem('gsa_member_profile');
        if (user) {
          loginUser({
            ...user,
            id: savedMember.id || user.id,
            name: newMemberData.name || user.name,
            gotra: newMemberData.gotra || user.gotra,
            mobile: newMemberData.phone || user.mobile,
            photoUrl: newMemberData.photoUrl || user.photoUrl,
            kycStatus: currentStatus
          });
        }
        showToast(
          customSuccessMsg || (
            language === 'hi' 
              ? '✨ आपकी जानकारी सुरक्षित रूप से सहेजी गई!' 
              : '✨ Your information has been saved safely!'
          ),
          'success'
        );
        setIsEditModalOpen(false);
      } else {
        showToast(
          language === 'hi'
            ? data.error || '⚠️ बदलाव सहेजने में विफल। कृपया दोबारा प्रयास करें।'
            : data.error || '⚠️ Failed to save changes. Please try again.', 
          'error'
        );
      }
    } catch (err) {
      showToast(
        language === 'hi'
          ? '⚠️ नेटवर्क में समस्या है, कृपया बाद में प्रयास करें।'
          : '⚠️ Network issue, please try again later.', 
        'error'
      );
    }
  };

  // Direct Avatar Photo Selection Handler
  const handleAvatarFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast(language === 'hi' ? 'कृपया सही इमेज फ़ाइल चुनें' : 'Please select an image file', 'error');
      return;
    }

    setIsUploadingAvatar(true);
    try {
      const compressedDataUrl = await compressImageFile(file);
      await handleSaveMemberData(
        {
          ...memberData,
          photoUrl: compressedDataUrl
        },
        language === 'hi' ? '✨ प्रोफ़ाइल फ़ोटो सफलतापूर्वक अपडेट हो गई!' : '✨ Profile photo updated successfully!'
      );
    } catch (err) {
      showToast(
        language === 'hi' ? 'फ़ोटो अपलोड करने में विफल।' : 'Failed to upload photo.',
        'error'
      );
    } finally {
      setIsUploadingAvatar(false);
      if (avatarInputRef.current) {
        avatarInputRef.current.value = '';
      }
    }
  };

  if (user?.role === 'super_admin' || user?.id === 'admin-1') {
    return (
      <div className="max-w-xl mx-auto pb-8">
        <div className="ios-glass-card p-5 bg-white/95 border-amber-200/80 shadow-md space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <span className="text-xs font-black text-amber-900 flex items-center gap-1.5">
              <span>🚩</span>
              <span>{language === 'hi' ? 'श्री घाँची समाज • मुख्य व्यवस्थापक सत्र' : 'Shree Ghanchi Samaj • Super Admin'}</span>
            </span>
            <div className="flex items-center gap-1.5">
              <button onClick={() => setLanguage(language === 'hi' ? 'en' : 'hi')} className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-extrabold text-slate-700 flex items-center gap-1">
                <Globe className="w-3.5 h-3.5" />{language === 'hi' ? 'EN' : 'हिन्दी'}
              </button>
              <button onClick={logout} className="px-2.5 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-extrabold flex items-center gap-1">
                <LogOut className="w-3.5 h-3.5" />{language === 'hi' ? 'लॉग आउट' : 'Logout'}
              </button>
            </div>
          </div>
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-300 border-2 border-amber-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-7 h-7 text-slate-950" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900">{language === 'hi' ? 'मुख्य व्यवस्थापक (Super Admin)' : 'Super Admin'}</h2>
              <p className="text-xs font-semibold text-slate-500">ID: {user.memberId || 'GHS-SUP-001'} • {user.email || (language === 'hi' ? 'Email OTP सत्यापित' : 'Verified via Email OTP')}</p>
              <span className="inline-flex items-center gap-1 mt-1 bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full text-[11px] font-black">
                <CheckCircle2 className="w-3 h-3" />{language === 'hi' ? 'सर्वोच्च नियंत्रण अधिकार' : 'Full Control Access'}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    // [GSA-PRO-F-PG-02: Compact Smart Apple Glass Profile Layout]
    <div className="space-y-2.5 max-w-2xl mx-auto pb-4">
      
      {/* 1. Official Shree Ghanchi Samaj Digital Identity Card */}
      <div className="ios-glass-card p-3.5 sm:p-4 bg-white/95 border-amber-200/80 shadow-md space-y-2.5 relative overflow-hidden">
        {/* Soft Background Watermark Emblem */}
        <div className="absolute -right-4 -bottom-4 w-40 h-40 opacity-10 pointer-events-none overflow-hidden rounded-2xl">
          <img src={APP_ASSETS.GHANI_HERITAGE} alt="" className="w-full h-full object-cover" />
        </div>

        {/* Top Micro-Toolbar: Samaj Pass Header + Controls */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-sm">🚩</span>
            <span className="text-[11px] font-black text-amber-900 tracking-tight truncate">
              {language === 'hi' ? 'श्री घाँची समाज • डिजिटल पहचान पत्र' : 'Shree Ghanchi Samaj • Digital ID Pass'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setLanguage(language === 'hi' ? 'en' : 'hi')}
              className="px-2.5 py-1 rounded-xl text-[11px] font-extrabold text-slate-700 bg-slate-100/90 hover:bg-slate-200 border border-slate-200/80 transition-all flex items-center gap-1 shadow-2xs"
            >
              <Globe className="w-3 h-3 text-blue-600" />
              <span>{language === 'hi' ? 'EN' : 'हिन्दी'}</span>
            </button>

            <button
              onClick={() => setIsEditModalOpen(true)}
              className="px-2.5 py-1 rounded-xl text-[11px] font-extrabold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200/80 transition-all flex items-center gap-1 shadow-2xs"
            >
              <Edit3 className="w-3 h-3 text-blue-600" />
              <span>{language === 'hi' ? 'संपादित करें' : 'Edit'}</span>
            </button>

            <button
              onClick={logout}
              className="p-1.5 rounded-xl text-red-600 bg-red-50 hover:bg-red-100 border border-red-200/60 transition-all shadow-2xs"
              title={language === 'hi' ? 'लॉगआउट' : 'Logout'}
            >
              <LogOut className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Core Member Hero Identity */}
        <div className="flex items-center gap-3.5 sm:gap-4">
          <div className="relative shrink-0 group">
            <input
              type="file"
              ref={avatarInputRef}
              accept="image/*"
              className="hidden"
              onChange={handleAvatarFileSelect}
            />
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-tr from-amber-500 via-amber-400 to-amber-200 text-slate-950 flex items-center justify-center font-black text-xl sm:text-2xl shadow-md border-2 border-white overflow-hidden relative focus:outline-hidden hover:opacity-95 transition-opacity"
              title={language === 'hi' ? 'फ़ोटो अपलोड करने के लिए क्लिक करें' : 'Click to upload photo'}
            >
              {memberData.photoUrl ? (
                <img src={memberData.photoUrl} alt={memberData.name} className="w-full h-full object-cover" />
              ) : (
                <img 
                  src={getMemberAvatar(null, memberData.gender || 'M')} 
                  alt={memberData.name} 
                  className="w-full h-full object-cover" 
                />
              )}

              <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                <Camera className="w-5 h-5 text-white" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              disabled={isUploadingAvatar}
              className="absolute -bottom-1 -right-1 p-1 rounded-full bg-slate-900 text-white shadow-md hover:bg-slate-800 transition-all border-2 border-white"
              title={language === 'hi' ? 'फ़ोटो बदलें' : 'Change Photo'}
            >
              <Camera className="w-3 h-3 text-amber-300" />
            </button>

            {kycState === 'verified' && (
              <div className="absolute -top-1 -right-1 bg-emerald-500 text-white rounded-full p-0.5 border-2 border-white shadow-xs" title="KYC Verified">
                <CheckCircle2 className="w-3.5 h-3.5 text-white" />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-xl font-black text-slate-900 leading-snug truncate">
                {formatNameWithGotra(memberData.name, memberData.gotra) || (language === 'hi' ? 'सदस्य नाम दर्ज करें' : 'Enter Name')}
              </h2>
              {(() => {
                const badge = {
                  verified: { Icon: CheckCircle2, cls: 'bg-emerald-100 text-emerald-800 border-emerald-300', iconCls: 'text-emerald-600', hi: 'सत्यापित सदस्य', en: 'KYC Verified' },
                  pending: { Icon: Clock, cls: 'bg-amber-100 text-amber-800 border-amber-300', iconCls: 'text-amber-600', hi: 'सत्यापन लंबित', en: 'KYC Pending' },
                  incomplete: { Icon: AlertCircle, cls: 'bg-rose-100 text-rose-800 border-rose-300', iconCls: 'text-rose-600', hi: 'अपूर्ण', en: 'Incomplete' },
                }[kycState];
                const Icon = badge.Icon;
                return (
                  <span className={`inline-flex items-center gap-1 text-[10.5px] font-black px-2 py-0.5 rounded-full border ${badge.cls}`}>
                    <Icon className={`w-3 h-3 ${badge.iconCls}`} />
                    {language === 'hi' ? badge.hi : badge.en}
                  </span>
                );
              })()}
            </div>

            <p className="text-xs text-slate-600 font-bold mt-0.5 truncate">
              {memberData.guardianName 
                ? `${language === 'hi' ? 'पिता: श्री' : 'Father: Shri'} ${memberData.guardianName.replace(/^(श्री|shri|shree)\s*/i, '')}` 
                : (language === 'hi' ? 'पिता का नाम दर्ज करें' : 'Enter Father Name')}
            </p>

            <div className="flex items-center gap-2 mt-1.5 text-[11px] font-semibold text-slate-500">
              <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-lg border border-slate-200/80 font-mono text-[10.5px]">
                ID: {user?.memberId || 'GHS-4372'}
              </span>
            </div>
          </div>
        </div>

        {/* Compact 2-Column Bento Community Details */}
        <div className="border-t border-slate-100/90 pt-2.5">
          <div className="grid grid-cols-2 gap-1.5 text-xs">
            {[
              { icon: '🚩', hi: 'निज गोत्र', en: 'Gotra', val: formatGotra(memberData.gotra), valCls: 'text-amber-950' },
              { icon: '🪷', hi: 'नानिहाल गोत्र', en: "Mother's Gotra", val: formatGotra(memberData.motherGotra), valCls: 'text-amber-950' },
              { icon: '📍', hi: 'मूल गाँव', en: 'Village', val: formatVillage(memberData.village), valCls: 'text-slate-900' },
              { icon: '🏛️', hi: 'ज़िला', en: 'District', val: formatDistrict(memberData.district) || 'जालोर (Jalore)', valCls: 'text-slate-900' },
              { icon: '🏙️', hi: 'वर्तमान शहर', en: 'City', val: capitalizeWords(memberData.city), valCls: 'text-slate-900' },
              { icon: '💼', hi: 'व्यवसाय', en: 'Business', val: capitalizeWords(memberData.occupation), valCls: 'text-slate-900' },
            ].map((tile) => (
              <div key={tile.en} className="bg-slate-50/90 border border-slate-200/70 rounded-xl px-2.5 py-1.5 min-w-0">
                <p className="text-[10px] text-slate-500 font-semibold flex items-center gap-1 truncate">
                  <span>{tile.icon}</span>
                  <span>{language === 'hi' ? tile.hi : tile.en}</span>
                </p>
                <p className={`${tile.valCls} font-black text-[12px] truncate mt-0.5`}>
                  {tile.val || <span className="text-amber-600 italic font-semibold">{language === 'hi' ? 'दर्ज करें' : 'Add'}</span>}
                </p>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setIsEditModalOpen(true)}
              className="col-span-2 bg-slate-50/90 hover:bg-slate-100/80 border border-slate-200/70 rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2 text-left transition-colors"
            >
              <span className="text-[10.5px] text-slate-500 font-semibold flex items-center gap-1 shrink-0">
                <span>🏢</span>
                <span>{language === 'hi' ? 'पता:' : 'Address:'}</span>
              </span>
              <span className="text-[11.5px] font-bold text-slate-800 truncate">
                {memberData.businessAddress || <span className="text-amber-600 italic font-semibold">{language === 'hi' ? '(दर्ज करें)' : '(Add address)'}</span>}
              </span>
            </button>
          </div>
        </div>

        {/* Audit Proof: Who verified this member */}
        {auditInfo?.guarantorName && (
          <div className="bg-emerald-50/90 px-2.5 py-1.5 rounded-xl border border-emerald-200/80 text-[11px] flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-emerald-900 font-bold truncate">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="truncate">
                {t('guarantorLabel')}: {auditInfo.guarantorName} ({auditInfo.guarantorPhone})
              </span>
            </div>
            <div className="text-right shrink-0 leading-tight">
              <div className="text-[10px] text-emerald-800 font-bold">
                {auditInfo.verifiedAt ? new Date(auditInfo.verifiedAt).toLocaleDateString('en-IN') : (language === 'hi' ? 'सत्यापित' : 'Verified')}
              </div>
              {auditInfo.verifiedAt && (
                <div className="text-[9px] text-emerald-600 font-semibold">
                  {new Date(auditInfo.verifiedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
                </div>
              )}
            </div>
          </div>
        )}

      </div>

      {/* 2. Compact Aadhaar KYC Verification Card */}
      <AadhaarKycCard
        kycState={kycState}
        aadhaar={memberData.aadhaar}
        onOpenEditModal={() => setIsEditModalOpen(true)}
      />

      {/* 3. Peer Vouch & Member Guarantor Verification Section */}
      <PeerVouchSection
        kycState={kycState}
        userPhone={memberData.phone || user?.mobile}
        userName={memberData.name || user?.name}
        userVillage={memberData.village}
        pendingRequests={pendingRequests}
        onRefreshRequests={fetchPendingRequests}
      />

      {/* 4. Play Store App Update, Privacy Policy, Safety Reporting & Account Control */}
      <div className="ios-glass-card px-3.5 py-2.5 bg-white/95 border border-slate-200/80 flex items-center justify-between gap-2 flex-wrap">
        <button type="button" onClick={() => setLegalTab('update')} className="text-xs font-extrabold text-emerald-700 hover:underline flex items-center gap-1">
          <RefreshCw className="w-3.5 h-3.5 text-emerald-600" />
          <span>{language === 'hi' ? `ऐप अपडेट (v${APP_VERSION_NAME})` : `App Update (v${APP_VERSION_NAME})`}</span>
        </button>
        <button type="button" onClick={() => setLegalTab('privacy')} className="text-xs font-extrabold text-blue-700 hover:underline flex items-center gap-1">
          <ShieldCheck className="w-4 h-4 text-blue-600" />
          <span>{language === 'hi' ? 'गोपनीयता नीति' : 'Privacy Policy'}</span>
        </button>
        <button type="button" onClick={() => setLegalTab('safety')} className="text-xs font-extrabold text-amber-700 hover:underline">
          {language === 'hi' ? 'सुरक्षा रिपोर्ट' : 'Safety Report'}
        </button>
        <button type="button" onClick={() => setLegalTab('delete')} className="text-xs font-extrabold text-slate-600 hover:text-amber-800 hover:underline">
          {language === 'hi' ? 'खाता निष्क्रिय / हटाएँ' : 'Deactivate / Delete'}
        </button>
      </div>

      {/* 5. Common Reusable Member Profile Modal */}
      <MemberProfileModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        onSave={handleSaveMemberData}
        initialData={memberData}
      />

      <LegalSupportModal isOpen={!!legalTab} initialTab={legalTab || 'privacy'} onClose={() => setLegalTab(null)} />

    </div>
  );
};
