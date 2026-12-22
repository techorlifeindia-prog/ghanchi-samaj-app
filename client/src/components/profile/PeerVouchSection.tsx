// [GSA-PRO-F-CM-02: Peer Vouch & Member Guarantor Verification Component]
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Share2, HeartHandshake, Send, X, Check, ShieldAlert, BookUser, QrCode, ArrowLeft } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { pickPhoneContact, isContactPickerSupported } from '../../lib/contactPicker';
import { SmartQrBox } from '../common/SmartQrBox';

export const InviteMemberModal: React.FC<{ isOpen: boolean; onClose: () => void; userPhone?: string }> = ({ isOpen, onClose, userPhone }) => {
  const { t, language } = useLanguage();
  const { showToast } = useToast();
  const [targetPhone, setTargetPhone] = useState('');
  const [targetName, setTargetName] = useState('');
  const [targetVillage, setTargetVillage] = useState('');
  const [isInviting, setIsInviting] = useState(false);
  const [qrInvite, setQrInvite] = useState<{ url: string; shareText: string; phone: string; name: string } | null>(null);

  if (!isOpen) return null;

  const resetAndClose = () => {
    setQrInvite(null);
    setTargetPhone('');
    setTargetName('');
    setTargetVillage('');
    onClose();
  };

  const handlePickInviteContact = async () => {
    if (!isContactPickerSupported()) {
      return showToast(language === 'hi' ? '📱 कॉन्टैक्ट चयन मोबाइल ऐप में उपलब्ध है' : 'Contact picker works on mobile app', 'info');
    }
    const picked = await pickPhoneContact();
    if (!picked) return;
    if (picked.phone) setTargetPhone(picked.phone);
    if (picked.name && !targetName.trim()) setTargetName(picked.name);
    if (picked.phone) showToast(language === 'hi' ? `📇 ${picked.name || picked.phone} का नंबर भर दिया गया` : `📇 Filled ${picked.phone}`, 'success');
  };

  const issueInvite = async (mode: 'qr' | 'whatsapp') => {
    if (targetPhone.length < 10) return showToast(language === 'hi' ? 'कृपया 10-अंकों का सही मोबाइल नंबर दर्ज करें' : 'Please enter a valid 10-digit mobile number', 'error');
    if (!userPhone) return showToast(language === 'hi' ? 'आपका मोबाइल नंबर उपलब्ध नहीं है' : 'Your phone is not available', 'error');
    setIsInviting(true);
    try {
      const res = await fetch('/api/vouch/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ guarantorPhone: userPhone, targetPhone: targetPhone.trim(), targetName: targetName.trim(), targetVillage: targetVillage.trim() }),
      });
      const data = await res.json();
      if (data.success && data.shareText) {
        if (mode === 'qr' && data.inviteUrl) {
          setQrInvite({ url: data.inviteUrl, shareText: data.shareText, phone: targetPhone.trim(), name: targetName.trim() });
          showToast(language === 'hi' ? '📱 फ़ोन-लॉक्ड Smart QR तैयार! सामने वाले फ़ोन से स्कैन कराएँ।' : '📱 Phone-locked Smart QR ready!', 'success');
        } else {
          showToast(language === 'hi' ? '✨ आमंत्रण व सत्यापन तैयार! WhatsApp खुल रहा है...' : '✨ Invite ready! Opening WhatsApp...', 'success');
          window.open(`https://api.whatsapp.com/send?phone=91${targetPhone.trim()}&text=${encodeURIComponent(data.shareText)}`, '_blank');
          resetAndClose();
        }
      } else {
        showToast(data.error || 'आमंत्रण भेजने में विफल।', 'error');
      }
    } catch {
      showToast('नेटवर्क समस्या, कृपया पुनः प्रयास करें।', 'error');
    }
    setIsInviting(false);
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/75 backdrop-blur-md p-4 overflow-y-auto">
      <div className="ios-glass-card w-full max-w-md bg-white p-5 sm:p-6 shadow-2xl rounded-3xl border border-slate-200 space-y-4 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-amber-100 text-amber-800">{qrInvite ? <QrCode className="w-5 h-5 text-amber-700" /> : <Share2 className="w-5 h-5 text-amber-600" />}</div>
            <div>
              <h3 className="font-extrabold text-sm text-slate-900">{qrInvite ? (language === 'hi' ? 'फ़ोन-लॉक्ड Smart QR आमंत्रण' : 'Phone-Locked Smart QR') : t('inviteMemberTitle')}</h3>
              <p className="text-[10.5px] text-slate-500 font-medium">100% मोबाइल नंबर लॉक्ड सत्यापन</p>
            </div>
          </div>
          <button onClick={resetAndClose} className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"><X className="w-4 h-4" /></button>
        </div>

        {qrInvite ? (
          <div className="flex flex-col items-center text-center space-y-3 py-1">
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-3 py-1.5 rounded-full text-[11px] font-black">
              🔒 {qrInvite.name ? `${qrInvite.name} • ` : ''}{qrInvite.phone} (तुरंत Verified)
            </div>
            <SmartQrBox value={qrInvite.url} size={200} />
            <p className="text-[11.5px] text-slate-600 font-semibold max-w-xs leading-relaxed">
              {language === 'hi'
                ? 'सामने खड़े समाज बंधु के फ़ोन कैमरे से यह QR स्कैन कराएँ — OTP डालते ही खाता तुरंत सत्यापित हो जाएगा।'
                : 'Have the member scan this QR with their phone camera — once OTP is verified, they are instantly verified.'}
            </p>
            <div className="grid grid-cols-2 gap-2 w-full pt-1">
              <button type="button" onClick={() => setQrInvite(null)} className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold flex items-center justify-center gap-1">
                <ArrowLeft className="w-3.5 h-3.5" /><span>{language === 'hi' ? 'बदलें' : 'Back'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  window.open(`https://api.whatsapp.com/send?phone=91${qrInvite.phone}&text=${encodeURIComponent(qrInvite.shareText)}`, '_blank');
                  resetAndClose();
                }}
                className="ios-btn-gold py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1"
              >
                <Share2 className="w-3.5 h-3.5" /><span>{language === 'hi' ? 'WhatsApp भी भेजें' : 'Send WhatsApp'}</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); issueInvite('whatsapp'); }} className="space-y-3 text-xs">
            <div className="ios-field-group">
              <label className="ios-field-label font-bold text-slate-800">{language === 'hi' ? 'आगे वाले सदस्य का मोबाइल नंबर *' : 'Target Member Mobile Number *'}</label>
              <div className="flex gap-1.5 items-stretch">
                <input type="tel" maxLength={10} required value={targetPhone} onChange={(e) => setTargetPhone(e.target.value.replace(/\D/g, ''))} placeholder="98290XXXXX" className="ios-field-input font-mono flex-1" />
                <button type="button" onClick={handlePickInviteContact} className="px-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 font-extrabold text-[11.5px] flex items-center gap-1.5 shrink-0 shadow-2xs active:scale-95" title={language === 'hi' ? 'फ़ोन कॉन्टैक्ट्स से नंबर व नाम चुनें' : 'Pick Number & Name from Contacts'}>
                  <BookUser className="w-4 h-4 text-amber-700" /><span>{language === 'hi' ? 'कॉन्टैक्ट' : 'Contacts'}</span>
                </button>
              </div>
            </div>
            <div className="ios-field-group">
              <label className="ios-field-label">{language === 'hi' ? 'सदस्य का नाम (वैकल्पिक)' : 'Member Name (Optional)'}</label>
              <input type="text" value={targetName} onChange={(e) => setTargetName(e.target.value)} placeholder={language === 'hi' ? 'उदा: मांगीलाल जी' : 'e.g. Mangilal Ji'} className="ios-field-input" />
            </div>
            <div className="ios-field-group">
              <label className="ios-field-label">{language === 'hi' ? 'मूल गाँव (वैकल्पिक)' : 'Native Village (Optional)'}</label>
              <input type="text" value={targetVillage} onChange={(e) => setTargetVillage(e.target.value)} placeholder={language === 'hi' ? 'उदा: आकोली, बागरा' : 'e.g. Aakoli, Bagra'} className="ios-field-input" />
            </div>
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200/80 text-[11px] text-amber-900 font-medium leading-relaxed">{t('vouchDisclaimer')}</div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button type="button" onClick={() => issueInvite('qr')} disabled={isInviting || targetPhone.length < 10} className="py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black shadow-md flex items-center justify-center gap-1.5 disabled:opacity-45">
                <QrCode className="w-4 h-4 text-amber-300" /><span>{language === 'hi' ? 'QR दिखाएँ' : 'Show QR'}</span>
              </button>
              <button type="submit" disabled={isInviting || targetPhone.length < 10} className="ios-btn-gold py-3 rounded-xl text-xs font-black shadow-md flex items-center justify-center gap-1.5 disabled:opacity-45">
                <Share2 className="w-4 h-4" /><span>{isInviting ? 'तैयार...' : (language === 'hi' ? 'WhatsApp भेजें' : 'WhatsApp')}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
};

interface PeerVouchSectionProps {
  kycState: 'incomplete' | 'pending' | 'verified';
  userPhone?: string;
  userName?: string;
  userVillage?: string;
  pendingRequests: any[];
  onRefreshRequests: () => void;
}

export const PeerVouchSection: React.FC<PeerVouchSectionProps> = ({
  kycState,
  userPhone,
  userName,
  userVillage,
  pendingRequests,
  onRefreshRequests
}) => {
  const { t, language } = useLanguage();
  const { showToast } = useToast();

  const [guarantorInputPhone, setGuarantorInputPhone] = useState('');
  const [isRequestingVouch, setIsRequestingVouch] = useState(false);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);

  const handleRequestVouch = async () => {
    if (guarantorInputPhone.length < 10) {
      showToast(
        language === 'hi' 
          ? 'कृपया 10 अंकों का सही मोबाइल नंबर दर्ज करें' 
          : 'Please enter a valid 10-digit mobile number', 
        'error'
      );
      return;
    }
    const myPhone = userPhone;
    if (!myPhone) {
      showToast(
        language === 'hi' 
          ? 'सत्यापन के लिए पहले अपनी प्रोफ़ाइल में फ़ोन नंबर दर्ज करें' 
          : 'Please enter phone number in profile first', 
        'error'
      );
      return;
    }

    setIsRequestingVouch(true);
    try {
      const res = await fetch('/api/vouch/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requesterPhone: myPhone,
          requesterName: userName || 'समाज सदस्य',
          requesterVillage: userVillage || '',
          guarantorPhone: guarantorInputPhone.trim()
        })
      });
      const data = await res.json();
      if (data.success) {
        showToast(
          language === 'hi'
            ? `✨ ${data.guarantorName} जी को सत्यापन अनुरोध भेज दिया गया है!`
            : `✨ Verification request sent to ${data.guarantorName}!`,
          'success'
        );
        const waMsg = encodeURIComponent(
          `जय श्री घाँची समाज! 🙏\nमैंने (${userName || 'समाज बंधु'}, गाँव: ${userVillage || 'घाँची समाज'}) श्री घाँची समाज ऐप में आपको सत्यापन संदर्भ (Guarantor) चुना है।\n\nकृपया ऐप खोलकर प्रोफ़ाइल में 'प्रमाणित करें' दबाकर मेरी सदस्यता सत्यापित करें।\nधन्यवाद!`
        );
        window.open(`https://api.whatsapp.com/send?phone=91${guarantorInputPhone.trim()}&text=${waMsg}`, '_blank');
        setGuarantorInputPhone('');
      } else {
        showToast(data.error || 'सत्यापन अनुरोध विफल रहा।', 'error');
      }
    } catch (e: any) {
      showToast('नेटवर्क समस्या, कृपया दोबारा प्रयास करें।', 'error');
    }
    setIsRequestingVouch(false);
  };

  const handleRespondVouch = async (vouchId: string, action: 'approve' | 'reject') => {
    try {
      const res = await fetch('/api/vouch/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vouchId, action })
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message || 'कार्रवाई सफल!', 'success');
        onRefreshRequests();
      } else {
        showToast(data.error || 'कार्रवाई विफल।', 'error');
      }
    } catch (e) {
      showToast('नेटवर्क समस्या', 'error');
    }
  };

  const handlePickGuarantorContact = async () => {
    if (!isContactPickerSupported()) {
      showToast(language === 'hi' ? '📱 कॉन्टैक्ट चयन मोबाइल ऐप में उपलब्ध है' : 'Contact picker works on mobile app', 'info');
      return;
    }
    const picked = await pickPhoneContact();
    if (!picked) return;
    if (picked.phone) setGuarantorInputPhone(picked.phone);
    if (picked.phone) {
      showToast(language === 'hi' ? `📇 ${picked.name || picked.phone} का नंबर भर दिया गया` : `📇 Filled ${picked.phone}`, 'success');
    }
  };

  return (
    <>
      {/* 1. Pending Vouch Approvals Received by this Verified Member */}
      {pendingRequests.length > 0 && (
        <div className="ios-glass-card p-4 sm:p-5 space-y-3 bg-blue-50/95 border-blue-200 shadow-md">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-blue-600" />
            <h4 className="font-extrabold text-xs sm:text-sm text-blue-900">
              {t('vouchPendingRequests')} ({pendingRequests.length})
            </h4>
          </div>
          <div className="space-y-2">
            {pendingRequests.map((req) => (
              <div key={req.id} className="bg-white p-3 rounded-2xl border border-blue-100 flex items-center justify-between gap-3 flex-wrap shadow-sm">
                <div>
                  <p className="text-xs font-black text-slate-900">
                    {req.targetName || 'समाज सदस्य'} {req.targetVillage ? `(${req.targetVillage})` : ''}
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono">
                    मो: {req.targetPhone}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleRespondVouch(req.id, 'approve')}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1 shadow-sm"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{language === 'hi' ? 'प्रमाणित करें' : 'Approve'}</span>
                  </button>
                  <button
                    onClick={() => handleRespondVouch(req.id, 'reject')}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. Peer Vouch & Share Actions Based on Verification State */}
      {kycState === 'verified' ? (
        <div className="ios-glass-card p-3 bg-gradient-to-r from-amber-500/10 via-amber-400/5 to-white border-amber-300 shadow-sm">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-xl bg-amber-500 text-slate-950 shadow-xs shrink-0">
                <Share2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h4 className="font-extrabold text-xs sm:text-sm text-slate-900 truncate">
                  {language === 'hi' ? 'समाज बंधु जोड़ें व सत्यापित करें' : t('inviteMemberTitle')}
                </h4>
                <p className="text-[10.5px] text-slate-600 font-medium truncate">
                  {language === 'hi' ? 'मोबाइल नंबर लॉक्ड WhatsApp आमंत्रण भेजें' : 'Send phone-locked WhatsApp invite'}
                </p>
              </div>
            </div>
            <button
              onClick={() => setIsInviteModalOpen(true)}
              className="ios-btn-gold px-3 py-2 rounded-xl text-[11.5px] font-black shadow-sm flex items-center gap-1 hover:scale-102 transition-all shrink-0"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{language === 'hi' ? 'जोड़ें' : 'Invite'}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="ios-glass-card p-4 sm:p-5 space-y-3 bg-white/95 border-amber-200/80 shadow-md">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-100 text-amber-800 shrink-0">
              <HeartHandshake className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <h4 className="font-extrabold text-xs sm:text-sm text-slate-900">
                {t('peerVouchTitle')}
              </h4>
              <p className="text-[11px] text-slate-500 font-medium leading-tight">
                {t('peerVouchDesc')}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <div className="flex gap-1.5 flex-1">
              <input
                type="tel"
                maxLength={10}
                value={guarantorInputPhone}
                onChange={(e) => setGuarantorInputPhone(e.target.value.replace(/\D/g, ''))}
                placeholder={t('enterGuarantorPhone')}
                className="ios-field-input text-xs font-mono flex-1"
              />
              <button
                type="button"
                onClick={handlePickGuarantorContact}
                className="px-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 font-extrabold text-[11px] flex items-center gap-1 shrink-0 active:scale-95"
                title={language === 'hi' ? 'फ़ोन कॉन्टैक्ट्स से चुनें' : 'Pick from Contacts'}
              >
                <BookUser className="w-4 h-4 text-amber-700" />
                <span className="hidden xs:inline">{language === 'hi' ? 'कॉन्टैक्ट' : 'Contacts'}</span>
              </button>
            </div>
            <button
              onClick={handleRequestVouch}
              disabled={isRequestingVouch || guarantorInputPhone.length < 10}
              className="ios-btn-gold px-4 py-2.5 rounded-xl text-xs font-black shadow-md flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isRequestingVouch ? 'भेज रहा है...' : t('btnRequestVouch')}</span>
            </button>
          </div>
        </div>
      )}

      {/* 3. Modal: Invite & Vouch For New Member */}
      <InviteMemberModal isOpen={isInviteModalOpen} onClose={() => setIsInviteModalOpen(false)} userPhone={userPhone} />
    </>
  );
};
