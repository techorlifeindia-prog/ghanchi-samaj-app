// [GSA-ADM-F-CM-04: Admin 100% Complete Member Edit & Create Modal Component]
import React, { useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Save, Camera, BookUser } from 'lucide-react';
import { pickPhoneContact, isContactPickerSupported } from '../../lib/contactPicker';
import { useLanguage } from '../../context/LanguageContext';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import { AdminMember } from '../../pages/AdminDashboard';
import { GOTRA_OPTIONS, toCanonicalGotra, capitalizeWords, isSameSamajMember } from '../../data/locationGotraData';
import { LocationDatalists, VillageInput } from '../common/LocationDatalists';
import { compressImageFile } from '../../utils/imageCompressor';
import { getMemberAvatar } from '../../utils/avatarHelper';

interface AdminEditMemberModalProps {
  member: AdminMember | null;
  existingMembers?: AdminMember[];
  isSuperAdmin?: boolean;
  onClose: () => void;
  onSave: (e: React.FormEvent) => void;
  onChange: (updated: AdminMember) => void;
  onSelectExisting?: (existing: AdminMember) => void;
  isSaving: boolean;
}

export const AdminEditMemberModal: React.FC<AdminEditMemberModalProps> = ({ member, existingMembers = [], isSuperAdmin = false, onClose, onSave, onChange, onSelectExisting, isSaving }) => {
  const { language } = useLanguage();
  const { confirmAction } = useConfirm();
  const { showToast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const isHi = language === 'hi';

  if (!member) return null;

  const duplicateMatch = member.id === 'new' && (member.name.trim().length >= 3 || (member.phone || '').replace(/\D/g, '').length >= 10)
    ? existingMembers.find((m) => m.id !== member.id && isSameSamajMember(m, member))
    : undefined;

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 400, 0.85);
      onChange({ ...member, photoUrl: compressed });
      showToast(isHi ? 'फ़ोटो तैयार है' : 'Photo ready', 'success');
    } catch {
      showToast(isHi ? 'फ़ोटो लोड नहीं हो सकी' : 'Photo error', 'error');
    }
  };

  const handleConfirmSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirmAction({
      variant: 'save',
      title: isHi ? 'एडमिन रिकॉर्ड सुरक्षित करें?' : 'Save Member Record?',
      message: isHi ? `क्या आप "${member.name}" का पूरा विवरण डेटाबेस में सुरक्षित करना चाहते हैं?` : `Save all details for "${member.name}"?`,
      confirmText: isHi ? 'हाँ, सुरक्षित करें' : 'Yes, Save',
    });
    if (ok) onSave(e);
  };

  const renderInput = (label: string, value: string, onUpdate: (v: string) => void, opts?: { type?: string; list?: string; placeholder?: string; required?: boolean; cap?: boolean; span2?: boolean }) => (
    <div key={label} className={`ios-field-group ${opts?.span2 ? 'sm:col-span-2' : ''}`}>
      <label className="ios-field-label">{label}</label>
      <input
        type={opts?.type || 'text'}
        list={opts?.list}
        autoCapitalize={opts?.cap ? 'words' : undefined}
        value={value}
        onChange={(e) => onUpdate(opts?.cap ? capitalizeWords(e.target.value) : e.target.value)}
        placeholder={opts?.placeholder}
        className="ios-field-input"
        required={opts?.required}
      />
    </div>
  );

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-3 sm:p-4">
      <div className="ios-glass-card w-full max-w-lg bg-white shadow-2xl rounded-3xl border border-slate-200 flex flex-col max-h-[92vh] overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 sm:px-6 shrink-0 bg-white">
          <h3 className="font-extrabold text-sm sm:text-base text-slate-900">
            {member.id === 'new' ? (isHi ? '➕ नया समाज सदस्य जोड़ें' : '➕ Add New Member') : (isHi ? '✏️ सदस्य की संपूर्ण जानकारी संपादित करें' : '✏️ Edit Full Member Details')}
          </h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"><X className="w-4 h-4" /></button>
        </div>

        <form onSubmit={handleConfirmSave} className="flex flex-col flex-1 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 sm:px-6 space-y-3 text-xs font-medium text-slate-700">
            <LocationDatalists prefix="admin" language={language} />

            {duplicateMatch && (
              <div className="bg-amber-50 border border-amber-300 rounded-2xl p-2.5 flex items-center justify-between gap-2 text-amber-950">
                <div className="min-w-0">
                  <div className="font-extrabold text-[11.5px]">⚠️ {isHi ? 'यह सदस्य पहले से दर्ज हैं!' : 'Possible duplicate found!'}</div>
                  <div className="text-[11px] font-semibold text-amber-900 truncate">
                    {duplicateMatch.name} {duplicateMatch.guardianName ? `(${duplicateMatch.guardianName})` : ''} {duplicateMatch.village ? `• ${duplicateMatch.village}` : ''}
                  </div>
                </div>
                {onSelectExisting && (
                  <button type="button" onClick={() => onSelectExisting(duplicateMatch)} className="bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-black px-2.5 py-1.5 rounded-xl shrink-0">
                    {isHi ? 'इसी को एडिट करें' : 'Edit Existing'}
                  </button>
                )}
              </div>
            )}

            {/* Photo Bar */}
            <div className="flex items-center gap-3 bg-amber-50/60 p-2.5 rounded-2xl border border-amber-200/70">
              <div className="relative shrink-0">
                <img src={getMemberAvatar(member.photoUrl, member.gender)} alt={member.name} className="w-12 h-12 rounded-xl object-cover border border-white shadow-xs" />
                <button type="button" onClick={() => fileRef.current?.click()} className="absolute -bottom-1 -right-1 w-5 h-5 bg-amber-500 text-slate-950 rounded-full border border-white flex items-center justify-center">
                  <Camera className="w-3 h-3" />
                </button>
                <input ref={fileRef} type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] font-black text-amber-900 block">{isHi ? 'प्रोफ़ाइल फ़ोटो' : 'Profile Photo'}</span>
                <span className="text-[10px] text-slate-500">{isHi ? 'कैमरा आइकन दबाकर फ़ोटो बदलें' : 'Tap camera to change photo'}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {renderInput(isHi ? 'पूरा नाम *' : 'Full Name *', member.name, (v) => onChange({ ...member, name: v }), { cap: true, required: true })}
              {renderInput(isHi ? 'पिता / पति का नाम' : 'Father / Spouse Name', member.guardianName || '', (v) => onChange({ ...member, guardianName: v }), { cap: true })}

              <div className="ios-field-group">
                <label className="ios-field-label">{isHi ? 'लिंग (Gender)' : 'Gender'}</label>
                <select value={member.gender || 'M'} onChange={(e) => onChange({ ...member, gender: e.target.value as 'M' | 'F' })} className="ios-field-select">
                  <option value="M">{isHi ? 'पुरुष (Male)' : 'Male'}</option>
                  <option value="F">{isHi ? 'महिला (Female)' : 'Female'}</option>
                </select>
              </div>
              {renderInput(isHi ? 'जन्म तिथि (DOB)' : 'Date of Birth', member.dob || '', (v) => onChange({ ...member, dob: v }), { type: 'date' })}

              <div className="ios-field-group">
                <label className="ios-field-label text-amber-800">{isHi ? 'निज गोत्र' : 'Gotra'}</label>
                <select value={toCanonicalGotra(member.gotra) || member.gotra} onChange={(e) => onChange({ ...member, gotra: e.target.value })} className="ios-field-select">
                  {GOTRA_OPTIONS.map((g) => <option key={g.value} value={g.value}>{isHi ? `${g.hi} (${g.en})` : g.en}</option>)}
                </select>
              </div>
              <div className="ios-field-group">
                <label className="ios-field-label">{isHi ? 'मामा / नानिहाल गोत्र' : 'Mother Gotra'}</label>
                <select value={toCanonicalGotra(member.motherGotra) || member.motherGotra || ''} onChange={(e) => onChange({ ...member, motherGotra: e.target.value })} className="ios-field-select">
                  <option value="">{isHi ? '-- चुनें --' : '-- Select --'}</option>
                  {GOTRA_OPTIONS.map((g) => <option key={g.value} value={g.value}>{isHi ? `${g.hi} (${g.en})` : g.en}</option>)}
                </select>
              </div>

              <div className="ios-field-group">
                <label className="ios-field-label">{isHi ? 'मोबाइल नंबर' : 'Mobile Number'}</label>
                <div className="flex gap-1.5 items-stretch">
                  <input
                    type="tel"
                    maxLength={10}
                    value={member.phone === 'N/A' ? '' : (member.phone || '')}
                    onChange={(e) => onChange({ ...member, phone: e.target.value.replace(/\D/g, '') })}
                    placeholder="9829012345"
                    className="ios-field-input font-mono flex-1"
                  />
                  {isContactPickerSupported() && (
                    <button
                      type="button"
                      onClick={async () => {
                        const c = await pickPhoneContact();
                        if (!c) return;
                        onChange({
                          ...member,
                          phone: c.phone || member.phone,
                          name: !member.name?.trim() && c.name ? c.name : member.name,
                        });
                        if (c.phone) showToast(isHi ? `📇 ${c.name || c.phone} चुना गया` : `📇 Selected ${c.phone}`, 'success');
                      }}
                      className="px-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 font-bold text-xs flex items-center shrink-0 active:scale-95"
                      title={isHi ? 'कॉन्टैक्ट से नंबर चुनें' : 'Pick from Contacts'}
                    >
                      <BookUser className="w-4 h-4 text-amber-700" />
                    </button>
                  )}
                </div>
              </div>
              {renderInput(isHi ? 'ईमेल (Email)' : 'Email Address', member.email || '', (v) => onChange({ ...member, email: v }), { type: 'email', placeholder: 'member@gmail.com' })}

              <div className="ios-field-group">
                <label className="ios-field-label">{isHi ? 'मूल गाँव' : 'Native Village'}</label>
                <VillageInput value={member.village || ''} onChange={(val) => onChange({ ...member, village: val })} language={language} placeholder={isHi ? 'गाँव चुनें या लिखें...' : 'Select or type village...'} className="ios-field-input" />
              </div>
              {renderInput(isHi ? 'मूल ज़िला' : 'Native District', member.district || '', (v) => onChange({ ...member, district: v }), { list: 'admin-district-options', cap: true })}

              {renderInput(isHi ? 'हाल (वर्तमान शहर)' : 'Current City', member.city || '', (v) => onChange({ ...member, city: v }), { list: 'admin-city-options', cap: true })}
              {renderInput(isHi ? 'राज्य / पिनकोड' : 'State', member.state || (isHi ? 'राजस्थान' : 'Rajasthan'), (v) => onChange({ ...member, state: v }), { list: 'admin-state-options', cap: true })}

              {renderInput(isHi ? 'शिक्षा (Education)' : 'Education', member.education || '', (v) => onChange({ ...member, education: v }), { placeholder: isHi ? 'उदा: B.Com, ग्रेजुएट' : 'e.g. Graduate' })}
              {renderInput(isHi ? 'व्यवसाय / फर्म का नाम' : 'Occupation / Business', member.occupation || '', (v) => onChange({ ...member, occupation: v }), { placeholder: isHi ? 'उदा: Chamunda Industries' : 'Business / Shop Name', cap: true })}

              <div className="ios-field-group sm:col-span-2">
                <label className="ios-field-label">{isHi ? 'पूरा पता / व्यापार स्थान (Full Address)' : 'Full Residence / Business Address'}</label>
                <textarea
                  rows={2}
                  value={member.businessAddress || ''}
                  onChange={(e) => onChange({ ...member, businessAddress: e.target.value })}
                  placeholder={isHi ? 'दुकान/मकान नं., गली, एरिया, शहर, पिनकोड...' : 'Shop/House no., Street, Area, City, Pincode...'}
                  className="ios-field-input resize-none"
                />
              </div>

              {isSuperAdmin && (
                <div className="ios-field-group">
                  <label className="ios-field-label text-amber-800">{isHi ? 'ऐप भूमिका' : 'App Role'}</label>
                  <select value={member.appRole || 'member'} onChange={(e) => { const n = e.target.value as 'admin' | 'member'; onChange({ ...member, appRole: n, role: n === 'admin' ? 'Admin' : 'Member' }); }} className="ios-field-select">
                    <option value="member">{isHi ? 'समाज सदस्य (Member)' : 'Member'}</option>
                    <option value="admin">{isHi ? '🛡️ समाज एडमिन (Admin)' : '🛡️ Samaj Admin'}</option>
                  </select>
                </div>
              )}

              <div className={`ios-field-group ${isSuperAdmin ? '' : 'sm:col-span-2'}`}>
                <label className="ios-field-label">{isHi ? 'सत्यापन स्थिति' : 'Verification Status'}</label>
                <select value={member.status} onChange={(e) => onChange({ ...member, status: e.target.value as 'verified' | 'pending' })} className="ios-field-select">
                  <option value="verified">{isHi ? 'सत्यापित (Verified)' : 'Verified'}</option>
                  <option value="pending">{isHi ? 'लंबित (Pending)' : 'Pending'}</option>
                </select>
              </div>
            </div>
          </div>

          <div className="px-4 py-3 sm:px-6 border-t border-slate-100 shrink-0 bg-slate-50/50">
            <button type="submit" disabled={isSaving} className="ios-btn-primary w-full py-2.5 rounded-xl text-xs font-bold shadow-md flex items-center justify-center gap-2">
              <Save className="w-4 h-4" />
              {isSaving ? (isHi ? 'सहेजा जा रहा है...' : 'Saving...') : (isHi ? 'सभी विवरण सुरक्षित करें' : 'Save All Details')}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
