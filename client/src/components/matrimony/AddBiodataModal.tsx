// [GSA-MAT-F-CM-03: Add Matrimonial Biodata Modal Component]
import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Heart, Camera, ShieldCheck, User } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth, getActorHeaders } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import { compressImageFile } from '../../utils/imageCompressor';
import { getMemberAvatar } from '../../utils/avatarHelper';
import { GOTRA_OPTIONS, formatGotra } from '../../data/locationGotraData';
import { MatrimonyProfileItem } from './BiodataModal';

export interface BiodataPrefill {
  id?: string;
  memberId?: string;
  name?: string;
  gender?: 'male' | 'female';
  dob?: string;
  age?: string;
  height?: string;
  gotra?: string;
  nanihal?: string;
  fatherName?: string;
  motherName?: string;
  education?: string;
  profession?: string;
  company?: string;
  city?: string;
  village?: string;
  phone?: string;
  horoscopeManglik?: string;
  availableForMarriage?: boolean;
  status?: string;
  photo?: string;
}

interface AddBiodataModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newProfile: MatrimonyProfileItem) => void;
  defaultGotra?: string;
  initialPrefill?: BiodataPrefill | null;
}

const resolveGotraHi = (val: string | undefined, fallback: string): string => {
  const hi = formatGotra(val, 'hi') || formatGotra(fallback, 'hi');
  return GOTRA_OPTIONS.some((g) => g.hi === hi) ? hi : 'भाटी';
};

const buildFormState = (defaultGotra: string, p?: BiodataPrefill | null) => ({
  memberId: p?.memberId || '',
  name: p?.name || '',
  gender: (p?.gender === 'female' ? 'female' : 'male') as 'male' | 'female',
  dob: p?.dob || '',
  age: p?.age || '25',
  height: p?.height || "5'6\"",
  gotra: resolveGotraHi(p?.gotra, defaultGotra),
  nanihal: p?.nanihal ? resolveGotraHi(p.nanihal, 'सोलंकी') : 'सोलंकी',
  fatherName: p?.fatherName || '',
  motherName: p?.motherName || '',
  education: p?.education && p.education !== 'N/A' ? p.education : '',
  profession: p?.profession && p.profession !== 'N/A' ? p.profession : '',
  company: p?.company || '',
  city: p?.city || 'जोधपुर (Jodhpur)',
  village: p?.village || '',
  phone: p?.phone || '',
  horoscopeManglik: p?.horoscopeManglik || 'no',
  availableForMarriage: p?.availableForMarriage !== false,
  status: p?.status || 'Never Married',
});

export const AddBiodataModal: React.FC<AddBiodataModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  defaultGotra = 'भाटी',
  initialPrefill = null,
}) => {
  // [GSA-MAT-F-CM-03.A: Form State & Prefill Sync]
  const { language } = useLanguage();
  const { user, role } = useAuth();
  const { showToast } = useToast();
  const { confirmAction } = useConfirm();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isEdit = Boolean(initialPrefill?.id);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string>(initialPrefill?.photo || '');
  const [formData, setFormData] = useState(() => buildFormState(defaultGotra, initialPrefill));

  useEffect(() => {
    if (!isOpen) return;
    setFormData(buildFormState(defaultGotra, initialPrefill));
    setPhotoPreview(initialPrefill?.photo || '');
  }, [isOpen, defaultGotra, initialPrefill]);

  const fieldCls = 'w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 font-bold focus:ring-2 focus:ring-rose-500 shadow-2xs';
  const gridFields: Array<{
    key: 'fatherName' | 'motherName' | 'education' | 'profession' | 'city' | 'village' | 'phone';
    hi: string; en: string; phHi: string; phEn: string; type?: string; required?: boolean;
  }> = [
    { key: 'fatherName', hi: 'पिता का नाम *', en: 'Father Name *', phHi: 'श्री नेनारामजी', phEn: 'Shri Nenaramji', required: true },
    { key: 'motherName', hi: 'माता का नाम', en: 'Mother Name', phHi: 'श्रीमती सजना देवी', phEn: 'Smt. Sajana Devi' },
    { key: 'education', hi: 'उच्चतम शिक्षा', en: 'Highest Education', phHi: 'उदा. B.Tech / CA / MBA / B.Com', phEn: 'e.g. B.Tech / CA / MBA' },
    { key: 'profession', hi: 'व्यवसाय / नौकरी', en: 'Profession / Occupation', phHi: 'उदा. सॉफ्टवेयर इंजीनियर / बिज़नेस', phEn: 'e.g. Software Engineer / Business' },
    { key: 'city', hi: 'वर्तमान निवास शहर', en: 'Current City', phHi: 'जोधपुर / पाली / अहमदाबाद', phEn: 'जोधपुर / पाली / अहमदाबाद' },
    { key: 'village', hi: 'मूल गाँव / कस्बा', en: 'Native Village', phHi: 'उदा. सोजत रोड / देसूरी', phEn: 'e.g. Sojat Road / Desuri' },
    { key: 'phone', hi: 'संपर्क नंबर (WhatsApp/Phone)', en: 'Contact Phone', phHi: '98290XXXXX', phEn: '98290XXXXX', type: 'tel' },
  ];

  if (!isOpen) return null;

  // [GSA-MAT-F-CM-03.B: Photo Upload Handler with Compression]
  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      showToast(language === 'hi' ? 'फ़ोटो कंप्रेस की जा रही है...' : 'Compressing photo...', 'info');
      const compressedDataUrl = await compressImageFile(file, 600, 0.85);
      setPhotoPreview(compressedDataUrl);
      showToast(language === 'hi' ? 'फ़ोटो तैयार है' : 'Photo ready', 'success');
    } catch (err) {
      console.error('Failed to compress photo:', err);
      showToast(language === 'hi' ? 'फ़ोटो प्रोसेस नहीं हो सकी' : 'Failed to process photo', 'error');
    }
  };

  // [GSA-MAT-F-CM-03.C: Form Submission Handler]
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      showToast(language === 'hi' ? 'कृपया प्रत्याशी का नाम भरें' : 'Please enter candidate name', 'error');
      return;
    }
    if (!formData.fatherName.trim()) {
      showToast(language === 'hi' ? 'कृपया पिता का नाम भरें' : 'Please enter father name', 'error');
      return;
    }

    const confirmed = await confirmAction({
      variant: 'save',
      title: language === 'hi' ? (isEdit ? 'बायोडाटा अपडेट करें?' : 'बायोडाटा सुरक्षित करें?') : (isEdit ? 'Update Biodata Profile?' : 'Save Biodata Profile?'),
      message:
        language === 'hi'
          ? `क्या आप "${formData.name.trim()}" का वैवाहिक बायोडाटा ${isEdit ? 'अपडेट' : 'समाज पोर्टल पर सुरक्षित और लाइव'} करना चाहते हैं?`
          : `${isEdit ? 'Update' : 'Save and publish'} matrimonial biodata for "${formData.name.trim()}"?`,
      confirmText: language === 'hi' ? (isEdit ? 'हाँ, अपडेट करें' : 'हाँ, सुरक्षित करें') : (isEdit ? 'Yes, Update' : 'Yes, Save'),
    });
    if (!confirmed) return;

    setIsSubmitting(true);
    try {
      const payload = {
        ...formData,
        photo: getMemberAvatar(photoPreview, formData.gender, formData.name),
      };

      const res = await fetch(isEdit ? `/api/matrimony/${initialPrefill!.id}` : '/api/matrimony', {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', ...getActorHeaders(user, role) },
        body: JSON.stringify(payload),
      });

      const result = await res.json();
      if (result.success && result.data) {
        showToast(
          language === 'hi'
            ? (isEdit ? '✨ बायोडाटा सफलतापूर्वक अपडेट हो गया!' : '✨ बायोडाटा सफलतापूर्वक जुड़ गया और लाइव हो गया!')
            : (isEdit ? '✨ Biodata updated successfully!' : '✨ Biodata added successfully and is now live!'),
          'success'
        );
        onSuccess(result.data);
        onClose();
      } else {
        throw new Error(result.error || 'Failed to submit biodata');
      }
    } catch (err: any) {
      console.error('Error saving biodata:', err);
      showToast(err.message || 'बायोडाटा सुरक्षित नहीं हो सका', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    // [GSA-MAT-F-CM-03.D: Modal Dialog Layout]
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-white/95 border border-amber-200/90 shadow-2xl rounded-3xl w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden">
        
        {/* Modal Header */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-rose-50 via-amber-50 to-rose-50 border-b border-amber-200/70 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-rose-500 text-white flex items-center justify-center shadow-xs">
              <Heart className="w-4 h-4 fill-white" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black text-slate-900 tracking-tight">
                {language === 'hi' ? (isEdit ? 'वैवाहिक बायोडाटा संपादित करें' : 'वैवाहिक बायोडाटा जोड़ें') : (isEdit ? 'Edit Matrimonial Biodata' : 'Add Matrimonial Biodata')}
              </h2>
              <p className="text-[10px] text-slate-500 font-semibold">
                {language === 'hi' ? 'श्री घाँची समाज • 2-गोत्र परिहार आधारित' : 'Shree Ghanchi Samaj • Verified Matrimony'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-white hover:bg-slate-100 text-slate-500 border border-slate-200 flex items-center justify-center transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
          {initialPrefill && !isEdit && (
            <div className="px-3 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] font-bold">
              {language === 'hi'
                ? '✨ वंशावली से नाम, आयु व परिवार अपने-आप भर दिए गए हैं — अब फ़ोटो, पढ़ाई व ऊंचाई जोड़ें।'
                : '✨ Family details auto-filled from Family Tree — just add photo, education & height.'}
            </div>
          )}
          
          {/* Photo & Gender Strip */}
          <div className="flex flex-col sm:flex-row items-center gap-4 bg-amber-50/60 p-3.5 rounded-2xl border border-amber-200/70">
            <div className="relative group shrink-0">
              <div className="w-20 h-20 rounded-2xl overflow-hidden bg-slate-100 border-2 border-amber-300 shadow-xs flex items-center justify-center">
                {photoPreview ? (
                  <img src={photoPreview} alt="Preview" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-9 h-9 text-slate-400" />
                )}
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-1.5 -right-1.5 w-7 h-7 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-full border-2 border-white flex items-center justify-center shadow-xs transition-all active:scale-95"
                title={language === 'hi' ? 'फ़ोटो अपलोड करें' : 'Upload Photo'}
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoSelect}
                className="hidden"
              />
            </div>

            <div className="w-full space-y-2">
              <div className="flex items-center gap-2">
                <label className="text-[11px] font-bold text-slate-700">
                  {language === 'hi' ? 'प्रत्याशी:' : 'Candidate:'}
                </label>
                <div className="flex items-center gap-2">
                  {(['male', 'female'] as const).map((g) => (
                    <label key={g} className="inline-flex items-center gap-1 font-bold text-slate-800 cursor-pointer">
                      <input
                        type="radio"
                        name="gender"
                        value={g}
                        checked={formData.gender === g}
                        onChange={() => setFormData({ ...formData, gender: g })}
                        className="text-amber-600 focus:ring-amber-500"
                      />
                      <span>{g === 'male' ? (language === 'hi' ? 'वर (Groom)' : 'Groom') : (language === 'hi' ? 'वधु (Bride)' : 'Bride')}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                  {language === 'hi' ? 'प्रत्याशी का पूरा नाम *' : 'Full Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder={language === 'hi' ? 'उदा. राहुल भाटी' : 'e.g. Rahul Bhati'}
                  className={fieldCls}
                />
              </div>
            </div>
          </div>

          {/* Age, Height & Gotras */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { key: 'age' as const, hi: 'आयु (वर्ष)', en: 'Age (Yrs)', type: 'number', min: '18', max: '60', ph: '' },
              { key: 'height' as const, hi: 'ऊंचाई', en: 'Height', type: 'text', ph: '5\'6"' },
            ].map((f) => (
              <div key={f.key}>
                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                  {language === 'hi' ? f.hi : f.en}
                </label>
                <input
                  type={f.type}
                  min={f.min}
                  max={f.max}
                  placeholder={f.ph}
                  value={formData[f.key]}
                  onChange={(e) => setFormData({ ...formData, [f.key]: e.target.value })}
                  className={fieldCls}
                />
              </div>
            ))}

            {[
              { key: 'gotra' as const, hi: 'निज गोत्र', en: 'Paternal Gotra' },
              { key: 'nanihal' as const, hi: 'मामा / नानिहाल गोत्र', en: 'Nanihal Gotra' },
            ].map((s) => (
              <div key={s.key}>
                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                  {language === 'hi' ? s.hi : s.en}
                </label>
                <select
                  value={formData[s.key]}
                  onChange={(e) => setFormData({ ...formData, [s.key]: e.target.value })}
                  className={fieldCls}
                >
                  {GOTRA_OPTIONS.map((g) => (
                    <option key={g.value} value={g.hi}>
                      {language === 'hi' ? g.hi : g.en}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          {/* Family, Career, Location, Kundli & Contact */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {gridFields.slice(0, 6).map((f) => (
              <div key={f.key}>
                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                  {language === 'hi' ? f.hi : f.en}
                </label>
                <input
                  type={f.type || 'text'}
                  required={f.required}
                  value={formData[f.key]}
                  onChange={(e) => setFormData({ ...formData, [f.key]: e.target.value })}
                  placeholder={language === 'hi' ? f.phHi : f.phEn}
                  className={fieldCls}
                />
              </div>
            ))}

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                {language === 'hi' ? 'मांगलिक विवरण (Kundli)' : 'Manglik Status'}
              </label>
              <select
                value={formData.horoscopeManglik}
                onChange={(e) => setFormData({ ...formData, horoscopeManglik: e.target.value })}
                className={fieldCls}
              >
                <option value="no">{language === 'hi' ? 'मांगलिक नहीं (Non-Manglik)' : 'No (Non-Manglik)'}</option>
                <option value="yes">{language === 'hi' ? 'मांगलिक है (Manglik)' : 'Yes (Manglik)'}</option>
                <option value="anshik">{language === 'hi' ? 'आंशिक मांगलिक (Anshik)' : 'Anshik Manglik'}</option>
              </select>
            </div>

            {gridFields.slice(6).map((f) => (
              <div key={f.key}>
                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                  {language === 'hi' ? f.hi : f.en}
                </label>
                <input
                  type={f.type || 'text'}
                  value={formData[f.key]}
                  onChange={(e) => setFormData({ ...formData, [f.key]: e.target.value })}
                  placeholder={language === 'hi' ? f.phHi : f.phEn}
                  className={fieldCls}
                />
              </div>
            ))}
          </div>

          {/* Visibility Toggle in Edit Mode */}
          {isEdit && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-amber-50/80 border border-amber-200">
              <span className="text-[11px] font-bold text-slate-800">
                {language === 'hi' ? 'वैवाहिक मंच पर दृश्यता' : 'Matrimony Visibility'}
              </span>
              <button
                type="button"
                onClick={() => setFormData({ ...formData, availableForMarriage: !formData.availableForMarriage })}
                className={`text-[11px] font-black px-2.5 py-1 rounded-xl border transition-colors ${formData.availableForMarriage ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-slate-200 text-slate-800 border-slate-300'}`}
              >
                {formData.availableForMarriage ? (language === 'hi' ? '👁️ मंच पर दिख रहा है' : '👁️ Visible') : (language === 'hi' ? '🙈 मंच से छुपा है' : '🙈 Hidden')}
              </button>
            </div>
          )}

          {/* Submit Actions */}
          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-all active:scale-95"
            >
              {language === 'hi' ? (initialPrefill && !isEdit ? 'बाद में भरें' : 'रद्द करें') : (initialPrefill && !isEdit ? 'Skip for Now' : 'Cancel')}
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl text-xs font-black text-slate-950 bg-gradient-to-tr from-amber-400 via-amber-300 to-amber-200 hover:from-amber-500 hover:to-amber-400 border border-amber-300 shadow-xs flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-50"
            >
              {isSubmitting ? (
                <span>{language === 'hi' ? 'सेव हो रहा है...' : 'Saving...'}</span>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 text-emerald-800" />
                  <span>{language === 'hi' ? (isEdit ? 'बदलाव सुरक्षित करें' : 'बायोडाटा सबमिट करें') : (isEdit ? 'Save Changes' : 'Submit Biodata')}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
