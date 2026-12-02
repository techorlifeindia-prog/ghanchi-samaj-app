// [GSA-PRO-F-CM-01: Common Member Information Feed & Admin Edit Modal Component]
import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { UserCheck, X, Save, Camera, Upload, Trash2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useConfirm } from '../../context/ConfirmContext';
import { GOTRA_OPTIONS, capitalizeWords, formatGotra, formatVillage, formatDistrict, formatNameWithGotra } from '../../data/locationGotraData';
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
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
      const formattedName = rawName && rawGotra
        ? formatNameWithGotra(rawName, rawGotra, language)
        : rawName;

      setName(formattedName);
      setGuardianName(initialData?.guardianName || '');
      setGotra(rawGotra ? formatGotra(rawGotra, language) : '');
      setMotherGotra(initialData?.motherGotra ? formatGotra(initialData.motherGotra, language) : '');
      setVillage(initialData?.village ? formatVillage(initialData.village, language) : '');
      setDistrict(initialData?.district ? formatDistrict(initialData.district, language) : '');
      setStateName(initialData?.state || (language === 'hi' ? 'राजस्थान' : 'Rajasthan'));
      setCity(initialData?.city || '');
      setBusinessAddress(initialData?.businessAddress || '');
      setOccupation(initialData?.occupation || '');
      setPhone(initialData?.phone || '');
      setEmail(initialData?.email || '');
      setAadhaar(initialData?.aadhaar || '');
      setPhotoUrl(initialData?.photoUrl || '');
    }
  }, [isOpen, initialData, language]);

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

    const finalName = formatNameWithGotra(name.trim(), gotra, language);

    onSave({
      id: initialData?.id || 'm_' + Date.now(),
      name: finalName,
      guardianName,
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
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/75 backdrop-blur-md p-4 overflow-y-auto">
      <div className="ios-glass-card w-full max-w-lg bg-white p-6 sm:p-7 shadow-2xl rounded-3xl border border-slate-200 space-y-4 animate-in fade-in zoom-in-95 duration-200 my-auto">
        
        {/* Header Row */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-2xl bg-blue-100 text-blue-700 font-extrabold">
              <UserCheck className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h3 className="font-black text-base text-slate-900">
                {title || (isFirstLogin
                  ? (language === 'hi' ? '🚩 स्वागत है! अपनी जानकारी दर्ज करें' : 'Welcome! Feed Member Profile')
                  : (language === 'hi' ? 'सदस्य जानकारी संपादित करें' : 'Edit Member Profile'))
                }
              </h3>
              <p className="text-[10.5px] text-slate-500 font-semibold">
                {language === 'hi' ? 'श्री घाँची समाज डिजिटल सदस्यता फ़ॉर्म' : 'Shree Ghanchi Samaj Membership Form'}
              </p>
            </div>
          </div>
          {!isFirstLogin && (
            <button onClick={onClose} className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-4 text-xs font-medium text-slate-700 pt-1">
          <LocationDatalists prefix="modal" language={language} />

          {/* Profile Photo Uploader Section */}
          <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-amber-50/70 border border-amber-200/80">
            <div className="relative shrink-0">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl overflow-hidden bg-gradient-to-tr from-amber-500 via-amber-400 to-amber-200 text-slate-950 flex items-center justify-center font-black text-xl sm:text-2xl shadow-sm border-2 border-white">
                {photoUrl ? (
                  <img src={photoUrl} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <span>{name ? name.trim().charAt(0).toUpperCase() : '👤'}</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-1 -right-1 p-1 rounded-full bg-slate-900 text-white shadow-md hover:bg-slate-800 transition-all border-2 border-white"
                title={language === 'hi' ? 'फ़ोटो चुनें' : 'Choose Photo'}
              >
                <Camera className="w-3 h-3 text-amber-300" />
              </button>
            </div>

            <div className="flex-1 min-w-0 space-y-1">
              <p className="font-extrabold text-xs text-slate-900">
                {language === 'hi' ? 'प्रोफ़ाइल फ़ोटो' : 'Profile Photo'}
              </p>
              <p className="text-[10.5px] text-slate-500 font-medium">
                {language === 'hi' ? 'अपनी साफ़ तस्वीर अपलोड करें (पासपोर्ट या सेल्फ़ी)' : 'Upload your clear photo (portrait or selfie)'}
              </p>
              <div className="flex items-center gap-2 pt-0.5">
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  className="hidden"
                  onChange={handlePhotoUpload}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingPhoto}
                  className="px-2.5 py-1 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[10.5px] font-bold flex items-center gap-1 shadow-2xs transition-all"
                >
                  <Upload className="w-3 h-3" />
                  <span>
                    {isUploadingPhoto 
                      ? (language === 'hi' ? 'प्रोसेसिंग...' : 'Processing...') 
                      : (photoUrl ? (language === 'hi' ? 'फ़ोटो बदलें' : 'Change') : (language === 'hi' ? 'फ़ोटो अपलोड करें' : 'Upload Photo'))
                    }
                  </span>
                </button>
                {photoUrl && (
                  <button
                    type="button"
                    onClick={() => setPhotoUrl('')}
                    className="px-2 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-[10.5px] font-bold flex items-center gap-1 border border-rose-200 transition-all"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{language === 'hi' ? 'हटाएं' : 'Remove'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Identity, Location & Contact Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-4">
            {[
              { labelHi: 'पूरा नाम', labelEn: 'Full Name', val: name, set: setName, phHi: 'उदा: विक्रम घाँची...', phEn: 'e.g. Vikram Ghanchi...', cap: true, required: true },
              { labelHi: 'पिता / संरक्षक का नाम', labelEn: 'Father / Guardian Name', val: guardianName, set: setGuardianName, phHi: 'उदा: श्री मोहनलालजी...', phEn: 'e.g. Shri Mohanlalji...', cap: true },
            ].map((f) => (
              <div key={f.labelEn} className="ios-field-group">
                <label className="ios-field-label">{language === 'hi' ? f.labelHi : f.labelEn}</label>
                <input
                  type="text"
                  autoCapitalize={f.cap ? 'words' : undefined}
                  value={f.val}
                  onChange={(e) => f.set(f.cap ? capitalizeWords(e.target.value) : e.target.value)}
                  placeholder={language === 'hi' ? f.phHi : f.phEn}
                  className="ios-field-input"
                  required={f.required}
                />
              </div>
            ))}

            {[
              {
                labelHi: 'निज गोत्र', labelEn: 'Paternal Gotra', emptyHi: '-- गोत्र चुनें --', emptyEn: '-- Select Gotra --',
                val: gotra, onChange: (val: string) => {
                  setGotra(val);
                  if (name.trim()) setName(formatNameWithGotra(name.trim(), val, language));
                },
              },
              {
                labelHi: 'माता का गोत्र', labelEn: "Mother's Gotra", emptyHi: '-- ननिहाल गोत्र चुनें --', emptyEn: '-- Select Mother Gotra --',
                val: motherGotra, onChange: setMotherGotra,
              },
            ].map((s) => (
              <div key={s.labelEn} className="ios-field-group">
                <label className="ios-field-label text-amber-800">{language === 'hi' ? s.labelHi : s.labelEn}</label>
                <select value={formatGotra(s.val, language)} onChange={(e) => s.onChange(e.target.value)} className="ios-field-select">
                  <option value="">{language === 'hi' ? s.emptyHi : s.emptyEn}</option>
                  {GOTRA_OPTIONS.map((g: any) => (
                    <option key={g.value} value={language === 'hi' ? g.hi : g.en}>{language === 'hi' ? g.hi : g.en}</option>
                  ))}
                </select>
              </div>
            ))}

            {[
              { labelHi: 'मूल गाँव', labelEn: 'Native Village', list: 'modal-village-options', val: village, set: setVillage, phHi: 'उदा: बागरा, आकोली...', phEn: 'e.g. Bagra, Aakoli...' },
              { labelHi: 'ज़िला', labelEn: 'District', list: 'modal-district-options', val: district, set: setDistrict, phHi: 'उदा: जालोर, जोधपुर...', phEn: 'e.g. Jalore, Jodhpur...' },
              { labelHi: 'राज्य', labelEn: 'State', list: 'modal-state-options', val: stateName, set: setStateName, phHi: 'उदा: राजस्थान, गुजरात...', phEn: 'e.g. Rajasthan, Gujarat...' },
              { labelHi: 'हाल (वर्तमान शहर)', labelEn: 'Current City (Hal)', list: 'modal-city-options', val: city, set: setCity, phHi: 'उदा: जोधपुर, सूरत...', phEn: 'e.g. Jodhpur, Surat...' },
            ].map((loc) => (
              <div key={loc.list} className="ios-field-group">
                <label className="ios-field-label">{language === 'hi' ? loc.labelHi : loc.labelEn}</label>
                <input
                  type="text"
                  autoCapitalize="words"
                  list={loc.list}
                  value={loc.val}
                  onChange={(e) => loc.set(capitalizeWords(e.target.value))}
                  placeholder={language === 'hi' ? loc.phHi : loc.phEn}
                  className="ios-field-input"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-3 gap-y-4">
            {[
              { labelHi: 'व्यवसाय', labelEn: 'Occupation', type: 'text', val: occupation, set: (v: string) => setOccupation(capitalizeWords(v)), phHi: 'उदा: व्यापार', phEn: 'e.g. Business', cap: 'words' },
              { labelHi: 'फ़ोन नंबर', labelEn: 'Phone', type: 'tel', val: phone, set: setPhone, phHi: '98290XXXXX', phEn: '98290XXXXX' },
              { labelHi: 'ईमेल (Email)', labelEn: 'Email', type: 'email', val: email, set: setEmail, phHi: 'member@gmail.com', phEn: 'member@gmail.com' },
            ].map((c) => (
              <div key={c.labelEn} className="ios-field-group">
                <label className="ios-field-label">{language === 'hi' ? c.labelHi : c.labelEn}</label>
                <input
                  type={c.type}
                  autoCapitalize={c.cap}
                  value={c.val}
                  onChange={(e) => c.set(e.target.value)}
                  placeholder={language === 'hi' ? c.phHi : c.phEn}
                  className="ios-field-input"
                />
              </div>
            ))}
          </div>

          <div className="ios-field-group">
            <label className="ios-field-label">{language === 'hi' ? 'व्यवसाय / दुकान का पता (वैकल्पिक)' : 'Business / Shop Address (Optional)'}</label>
            <input
              type="text"
              value={businessAddress}
              onChange={(e) => setBusinessAddress(e.target.value)}
              placeholder={language === 'hi' ? 'उदा: प्लॉट 12, इंडस्ट्रियल एरिया, हैदराबाद' : 'e.g. Plot 12, Industrial Area, Hyderabad'}
              className="ios-field-input"
            />
          </div>

          <div className="ios-field-group">
            <label className="ios-field-label text-slate-700 flex items-center justify-between">
              <span>{language === 'hi' ? 'आधार कार्ड नंबर (KYC सत्यापन हेतु)' : 'Aadhaar Card Number (For KYC)'}</span>
              <span className="text-[10px] text-slate-400 font-normal">{language === 'hi' ? 'सुरक्षित एवं मास्क' : 'Encrypted & Masked'}</span>
            </label>
            <input
              type="text"
              maxLength={12}
              value={aadhaar}
              onChange={(e) => setAadhaar(e.target.value.replace(/\D/g, ''))}
              placeholder={language === 'hi' ? '12-अंकों का आधार नंबर दर्ज करें (वैकल्पिक)' : '12-digit Aadhaar Number (Optional)'}
              className="ios-field-input font-mono"
            />
          </div>

          <button type="submit" className="ios-btn-primary w-full py-3.5 rounded-xl text-xs font-extrabold shadow-md hover:scale-[1.01] transition-all flex items-center justify-center gap-2 mt-4">
            <Save className="w-4 h-4" />
            {language === 'hi' ? 'जानकारी दर्ज करके सहेजें' : 'Save Member Information'}
          </button>
        </form>

      </div>
    </div>,
    document.body
  );
};
