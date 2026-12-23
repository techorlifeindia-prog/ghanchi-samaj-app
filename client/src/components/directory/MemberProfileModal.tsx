// [GSA-PRO-F-CM-01: Common Member Information Feed & Admin Edit Modal Component]
import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { UserCheck, X, Save, Camera, Upload, Trash2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useConfirm } from '../../context/ConfirmContext';
import { GOTRA_OPTIONS, capitalizeWords, formatGotra, formatVillage, formatDistrict } from '../../data/locationGotraData';
import { stripGotraFromName } from '@shared/types';
import { LocationDatalists } from '../common/LocationDatalists';
import { compressImageFile } from '../../utils/imageCompressor';

export interface MemberFormData {
  id?: string;
  name: string;
  guardianName: string;
  gotra: string;
  motherGotra: string;
  village: string;
  district?: string;
  state?: string;
  city: string;
  businessAddress?: string;
  occupation: string;
  phone: string;
  email?: string;
  aadhaar?: string;
  photoUrl?: string;
  gender?: string;
  status?: 'verified' | 'pending';
  role?: string;
}

interface MemberProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: MemberFormData) => void;
  initialData?: Partial<MemberFormData>;
  title?: string;
  isFirstLogin?: boolean;
}

export const MemberProfileModal: React.FC<MemberProfileModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialData,
  title,
  isFirstLogin = false
}) => {
  // [GSA-PRO-F-CM-01.A: State Hooks & Defaults]
  const { language } = useLanguage();
  const { confirmAction } = useConfirm();
  const defaultState = initialData?.state || (language === 'hi' ? 'राजस्थान' : 'Rajasthan');

  const [name, setName] = useState(initialData?.name || '');
  const [guardianName, setGuardianName] = useState(initialData?.guardianName || '');
  const [gotra, setGotra] = useState(initialData?.gotra || '');
  const [motherGotra, setMotherGotra] = useState(initialData?.motherGotra || '');
  const [village, setVillage] = useState(initialData?.village || '');
  const [district, setDistrict] = useState(initialData?.district || '');
  const [stateName, setStateName] = useState(defaultState);
  const [city, setCity] = useState(initialData?.city || '');
  const [businessAddress, setBusinessAddress] = useState(initialData?.businessAddress || '');
  const [occupation, setOccupation] = useState(initialData?.occupation || '');
  const [phone, setPhone] = useState(initialData?.phone || '');
  const [email, setEmail] = useState(initialData?.email || '');
  const [aadhaar, setAadhaar] = useState(initialData?.aadhaar || '');
  const [photoUrl, setPhotoUrl] = useState(initialData?.photoUrl || '');
  const [initSnap, setInitSnap] = useState('');
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const curSnap = JSON.stringify([
    name.trim(), guardianName.trim(), formatGotra(gotra, 'en'), formatGotra(motherGotra, 'en'),
    village.trim(), district.trim(), stateName.trim(), city.trim(), businessAddress.trim(),
    occupation.trim(), phone.trim(), email.trim(), aadhaar.trim(), photoUrl,
  ]);
  const hasChanges = Boolean(initSnap && curSnap !== initSnap);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    setIsUploadingPhoto(true);
    try {
      const compressed = await compressImageFile(file);
      setPhotoUrl(compressed);
    } catch (err) {
      console.error('Image upload error:', err);
    } finally {
      setIsUploadingPhoto(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  useEffect(() => {
    if (isOpen) {
      const rawName = initialData?.name || '';
      const rawGotra = initialData?.gotra || '';
      const cName = stripGotraFromName(rawName, [rawGotra]);
      const cGuard = stripGotraFromName(initialData?.guardianName || '', [rawGotra]);
      const cGotra = rawGotra ? formatGotra(rawGotra, language) : '';
      const cMother = initialData?.motherGotra ? formatGotra(initialData.motherGotra, language) : '';
      const cVil = initialData?.village ? formatVillage(initialData.village, language) : '';
      const cDist = initialData?.district ? formatDistrict(initialData.district, language) : '';
      const cState = initialData?.state || (language === 'hi' ? 'राजस्थान' : 'Rajasthan');
      const cCity = initialData?.city || '';
      const cAddr = initialData?.businessAddress || '';
      const cOcc = initialData?.occupation || '';
      const cPhone = initialData?.phone || '';
      const cEmail = initialData?.email || '';
      const cAadhaar = initialData?.aadhaar || '';
      const cPhoto = initialData?.photoUrl || '';
      setName(cName);
      setGuardianName(cGuard);
      setGotra(cGotra);
      setMotherGotra(cMother);
      setVillage(cVil);
      setDistrict(cDist);
      setStateName(cState);
      setCity(cCity);
      setBusinessAddress(cAddr);
      setOccupation(cOcc);
      setPhone(cPhone);
      setEmail(cEmail);
      setAadhaar(cAadhaar);
      setPhotoUrl(cPhoto);
      setInitSnap(JSON.stringify([
        cName.trim(), cGuard.trim(), formatGotra(cGotra, 'en'), formatGotra(cMother, 'en'),
        cVil.trim(), cDist.trim(), cState.trim(), cCity.trim(), cAddr.trim(),
        cOcc.trim(), cPhone.trim(), cEmail.trim(), cAadhaar.trim(), cPhoto,
      ]));
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const confirmed = await confirmAction({
      variant: 'save',
      title: language === 'hi' ? 'प्रोफ़ाइल विवरण सुरक्षित करें?' : 'Save Profile Details?',
      message:
        language === 'hi'
          ? 'क्या आप अपनी प्रोफ़ाइल व समाज परिचय की जानकारी डेटाबेस में सुरक्षित करना चाहते हैं?'
          : 'Confirm saving your updated member profile information?',
      confirmText: language === 'hi' ? 'हाँ, सुरक्षित करें' : 'Yes, Save',
    });
    if (!confirmed) return;

    const finalName = stripGotraFromName(name.trim(), [gotra]);

    onSave({
      id: initialData?.id || 'm_' + Date.now(),
      name: finalName,
      guardianName: stripGotraFromName(guardianName, [gotra]),
      gotra: formatGotra(gotra, 'en'),
      motherGotra: formatGotra(motherGotra, 'en'),
      village,
      district,
      state: stateName,
      city: capitalizeWords(city.trim()),
      businessAddress: businessAddress.trim(),
      occupation: capitalizeWords(occupation.trim()),
      phone,
      email,
      aadhaar,
      photoUrl,
      status: initialData?.status || 'pending',
      role: initialData?.role || (language === 'hi' ? 'सदस्य' : 'Member')
    });
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/75 backdrop-blur-md p-2.5 sm:p-4">
      <div className="ios-glass-card w-full max-w-lg max-h-[92dvh] flex flex-col overflow-hidden bg-white shadow-2xl rounded-3xl border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
        {/* Compact Sticky Header */}
        <div className="shrink-0 flex items-center justify-between border-b border-slate-100 px-4 py-2.5 bg-white">
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-1.5 rounded-xl bg-blue-100 text-blue-700 shrink-0"><UserCheck className="w-4 h-4 text-blue-600" /></div>
            <h3 className="font-black text-sm sm:text-base text-slate-900 truncate">
              {title || (isFirstLogin ? (language === 'hi' ? '🚩 स्वागत है! जानकारी दर्ज करें' : 'Welcome! Feed Profile') : (language === 'hi' ? 'सदस्य जानकारी संपादित करें' : 'Edit Member Profile'))}
            </h3>
          </div>
          {!isFirstLogin && (
            <button type="button" onClick={onClose} className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 shrink-0"><X className="w-4 h-4" /></button>
          )}
        </div>

        {/* Scrollable Compact Form Body */}
        <form id="member-profile-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-3.5 py-2.5 space-y-2.5 text-xs font-medium text-slate-700">
          <LocationDatalists prefix="modal" language={language} />
          <input type="file" ref={fileInputRef} accept="image/*" className="hidden" onChange={handlePhotoUpload} />

          {/* Compact Single-Row Photo Strip */}
          <div className="flex items-center justify-between gap-2.5 px-2.5 py-1.5 rounded-2xl bg-amber-50/75 border border-amber-200/80">
            <div className="flex items-center gap-2.5 min-w-0">
              <button type="button" onClick={() => fileInputRef.current?.click()} className="relative shrink-0 w-10 h-10 rounded-xl overflow-hidden bg-gradient-to-tr from-amber-500 to-amber-200 text-slate-950 flex items-center justify-center font-black text-base border border-white shadow-xs">
                {photoUrl ? <img src={photoUrl} alt="Profile" className="w-full h-full object-cover" /> : <span>{name ? name.trim().charAt(0).toUpperCase() : '👤'}</span>}
                <span className="absolute -bottom-0.5 -right-0.5 p-0.5 rounded-full bg-slate-900 text-amber-300 border border-white"><Camera className="w-2.5 h-2.5" /></span>
              </button>
              <div className="min-w-0">
                <p className="font-extrabold text-[11.5px] text-slate-900 truncate">{language === 'hi' ? 'प्रोफ़ाइल फ़ोटो' : 'Profile Photo'}</p>
                <p className="text-[10px] text-slate-500 truncate">{language === 'hi' ? 'पासपोर्ट / सेल्फ़ी तस्वीर' : 'Clear portrait or selfie'}</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button type="button" onClick={() => fileInputRef.current?.click()} disabled={isUploadingPhoto} className="px-2.5 py-1 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[10.5px] font-bold flex items-center gap-1 shadow-2xs">
                <Upload className="w-3 h-3" /><span>{isUploadingPhoto ? '...' : (photoUrl ? (language === 'hi' ? 'बदलें' : 'Change') : (language === 'hi' ? 'अपलोड' : 'Upload'))}</span>
              </button>
              {photoUrl && (
                <button type="button" onClick={() => setPhotoUrl('')} className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200" title={language === 'hi' ? 'हटाएं' : 'Remove'}><Trash2 className="w-3.5 h-3.5" /></button>
              )}
            </div>
          </div>

          {/* Compact 2-Column Mobile Grid */}
          <div className="grid grid-cols-2 gap-x-2.5 gap-y-2.5 pt-0.5">
            {[
              { labelHi: 'पूरा नाम *', labelEn: 'Full Name *', val: name, set: setName, phHi: 'उदा: विक्रम...', phEn: 'Vikram...', cap: true, required: true },
              { labelHi: 'पिता / संरक्षक', labelEn: 'Father / Guardian', val: guardianName, set: setGuardianName, phHi: 'श्री मोहनलालजी...', phEn: 'Mohanlalji...', cap: true },
            ].map((f) => (
              <div key={f.labelEn} className="ios-field-group">
                <label className="ios-field-label">{language === 'hi' ? f.labelHi : f.labelEn}</label>
                <input type="text" autoCapitalize={f.cap ? 'words' : undefined} value={f.val} onChange={(e) => f.set(f.cap ? capitalizeWords(e.target.value) : e.target.value)} placeholder={language === 'hi' ? f.phHi : f.phEn} className="ios-field-input !py-1.5 !px-2.5 !text-xs" required={f.required} />
              </div>
            ))}

            {[
              {
                labelHi: 'निज गोत्र', labelEn: 'Paternal Gotra', emptyHi: '-- चुनें --', emptyEn: '-- Select --',
                val: gotra, onChange: (val: string) => { setGotra(val); if (name.trim()) setName(stripGotraFromName(name.trim(), [val])); },
              },
              { labelHi: 'माता का गोत्र', labelEn: "Mother's Gotra", emptyHi: '-- चुनें --', emptyEn: '-- Select --', val: motherGotra, onChange: setMotherGotra },
            ].map((s) => (
              <div key={s.labelEn} className="ios-field-group">
                <label className="ios-field-label text-amber-800">{language === 'hi' ? s.labelHi : s.labelEn}</label>
                <select value={formatGotra(s.val, language)} onChange={(e) => s.onChange(e.target.value)} className="ios-field-select !py-1.5 !px-2 !text-xs">
                  <option value="">{language === 'hi' ? s.emptyHi : s.emptyEn}</option>
                  {GOTRA_OPTIONS.map((g: any) => <option key={g.value} value={language === 'hi' ? g.hi : g.en}>{language === 'hi' ? g.hi : g.en}</option>)}
                </select>
              </div>
            ))}

            {[
              { labelHi: 'मूल गाँव', labelEn: 'Village', list: 'modal-village-options', val: village, set: setVillage, phHi: 'आकोली...', phEn: 'Akoli...' },
              { labelHi: 'ज़िला', labelEn: 'District', list: 'modal-district-options', val: district, set: setDistrict, phHi: 'जालोर...', phEn: 'Jalore...' },
              { labelHi: 'राज्य', labelEn: 'State', list: 'modal-state-options', val: stateName, set: setStateName, phHi: 'राजस्थान...', phEn: 'Rajasthan...' },
              { labelHi: 'वर्तमान शहर', labelEn: 'Current City', list: 'modal-city-options', val: city, set: setCity, phHi: 'जोधपुर...', phEn: 'Jodhpur...' },
            ].map((loc) => (
              <div key={loc.list} className="ios-field-group">
                <label className="ios-field-label">{language === 'hi' ? loc.labelHi : loc.labelEn}</label>
                <input type="text" autoCapitalize="words" list={loc.list} value={loc.val} onChange={(e) => loc.set(capitalizeWords(e.target.value))} placeholder={language === 'hi' ? loc.phHi : loc.phEn} className="ios-field-input !py-1.5 !px-2.5 !text-xs" />
              </div>
            ))}

            {[
              { labelHi: 'व्यवसाय', labelEn: 'Occupation', type: 'text', val: occupation, set: (v: string) => setOccupation(capitalizeWords(v)), phHi: 'व्यापार', phEn: 'Business', cap: 'words' },
              { labelHi: 'फ़ोन नंबर', labelEn: 'Phone', type: 'tel', val: phone, set: setPhone, phHi: '98290XXXXX', phEn: '98290XXXXX' },
              { labelHi: 'ईमेल', labelEn: 'Email', type: 'email', val: email, set: setEmail, phHi: 'member@gmail.com', phEn: 'member@gmail.com' },
            ].map((c) => (
              <div key={c.labelEn} className="ios-field-group">
                <label className="ios-field-label">{language === 'hi' ? c.labelHi : c.labelEn}</label>
                <input type={c.type} autoCapitalize={c.cap} value={c.val} onChange={(e) => c.set(e.target.value)} placeholder={language === 'hi' ? c.phHi : c.phEn} className="ios-field-input !py-1.5 !px-2.5 !text-xs" />
              </div>
            ))}

            <div className="ios-field-group">
              <label className="ios-field-label">{language === 'hi' ? 'आधार नंबर (KYC)' : 'Aadhaar (KYC)'}</label>
              <input type="text" maxLength={12} value={aadhaar} onChange={(e) => setAadhaar(e.target.value.replace(/\D/g, ''))} placeholder={language === 'hi' ? '12 अंक (वैकल्पिक)' : '12 digits (Opt)'} className="ios-field-input !py-1.5 !px-2.5 !text-xs font-mono" />
            </div>

            <div className="ios-field-group col-span-2">
              <label className="ios-field-label">{language === 'hi' ? 'व्यवसाय / दुकान का पता (वैकल्पिक)' : 'Business / Shop Address (Optional)'}</label>
              <input type="text" value={businessAddress} onChange={(e) => setBusinessAddress(e.target.value)} placeholder={language === 'hi' ? 'प्लॉट 12, इंडस्ट्रियल एरिया...' : 'Plot 12, Industrial Area...'} className="ios-field-input !py-1.5 !px-2.5 !text-xs" />
            </div>
          </div>
        </form>

        {/* Always-Visible Sticky Bottom Save / Update Footer */}
        <div className="shrink-0 px-3.5 py-2.5 border-t border-slate-200/80 bg-white/95 backdrop-blur-md flex items-center justify-between gap-2">
          <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full border truncate ${hasChanges || isFirstLogin ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
            {isFirstLogin
              ? (language === 'hi' ? '● विवरण भरें' : '● Fill Details')
              : hasChanges
                ? (language === 'hi' ? '● बदलाव तैयार' : '● Unsaved Changes')
                : (language === 'hi' ? '✓ पहले से अपडेट' : '✓ Up to Date')}
          </span>
          <button
            type="submit"
            form="member-profile-form"
            disabled={isUploadingPhoto}
            className={`px-4 py-2 rounded-xl text-xs font-black shadow-sm flex items-center gap-1.5 transition-all shrink-0 disabled:opacity-50 ${
              hasChanges || isFirstLogin
                ? 'apple-gradient-gold text-slate-950 border border-amber-300 hover:brightness-105'
                : 'bg-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isFirstLogin ? (language === 'hi' ? 'जानकारी सहेजें' : 'Save Details') : (hasChanges ? (language === 'hi' ? 'बदलाव अपडेट करें' : 'Save Updates') : (language === 'hi' ? 'अपडेट करें' : 'Update'))}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
