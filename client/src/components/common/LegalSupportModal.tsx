// [GSA-COM-F-LGL] - Play Store Privacy Policy, Child Safety Reporting & Account Deletion Modal
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { ShieldCheck, Trash2, X, Mail, Loader2, ExternalLink, Flag } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import { LIVE_ORIGIN } from '../../lib/apiBase';

export type LegalTabType = 'privacy' | 'safety' | 'delete';

interface LegalSupportModalProps {
  isOpen: boolean;
  initialTab?: LegalTabType;
  onClose: () => void;
}

export const LegalSupportModal: React.FC<LegalSupportModalProps> = ({
  isOpen,
  initialTab = 'privacy',
  onClose,
}) => {
  const { language } = useLanguage();
  const { user, logout, isLoggedIn } = useAuth();
  const { showToast } = useToast();
  const { confirmAction } = useConfirm();
  const isHi = language === 'hi';

  const [tab, setTab] = useState<LegalTabType>(initialTab);
  const [deleting, setDeleting] = useState(false);
  const [reportText, setReportText] = useState('');
  const [reporting, setReporting] = useState(false);

  React.useEffect(() => {
    if (isOpen) { setTab(initialTab); setReportText(''); }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const handleSafetyReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportText.trim()) return;
    setReporting(true);
    try {
      const res = await fetch('/api/safety-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reporterId: user?.id || 'guest', category: 'child_safety_or_abuse', details: reportText.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        setReportText('');
        showToast(isHi ? 'सुरक्षा शिकायत दर्ज हो गई है। मॉडरेटर शीघ्र जांच करेंगे।' : 'Safety concern reported. Moderators will review promptly.', 'success');
      }
    } catch {
      showToast(isHi ? 'रिपोर्ट भेजने में समस्या आई' : 'Failed to submit report', 'error');
    } finally {
      setReporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user?.id || user.role === 'super_admin') {
      return showToast(
        isHi ? 'Super Admin खाता ऐप से नहीं हटाया जा सकता। संपर्क: techorlifeindia@gmail.com' : 'Super Admin cannot self-delete. Contact techorlifeindia@gmail.com',
        'error'
      );
    }
    const ok = await confirmAction({
      variant: 'delete',
      title: isHi ? 'खाता स्थायी रूप से हटाएँ?' : 'Delete Account Permanently?',
      message: isHi
        ? 'आपकी प्रोफ़ाइल, पारिवारिक वंशावली और सत्यापन विवरण स्थायी रूप से हटा दिए जाएंगे।'
        : 'Your profile, family links, and verification details will be permanently deleted.',
      confirmText: isHi ? 'हाँ, खाता हटाएँ' : 'Yes, Delete',
    });
    if (!ok) return;

    setDeleting(true);
    try {
      const res = await fetch('/api/auth/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: user.id, email: user.email, phone: user.mobile }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return showToast(data.error || (isHi ? 'खाता हटाने में समस्या आई' : 'Failed to delete account'), 'error');
      }
      localStorage.removeItem('gsa_member_profile');
      logout();
      onClose();
      showToast(isHi ? 'आपका खाता सफलतापूर्वक हटा दिया गया है।' : 'Your account has been deleted.', 'success');
    } catch {
      showToast(isHi ? 'सर्वर से संपर्क नहीं हो सका' : 'Server unreachable', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const privacyPoints = isHi
    ? [
        'यह ऐप क्षत्रिय घाँची समाज के सदस्यों के लिए पारिवारिक वंशावली, सदस्य डायरेक्टरी, विवाह परिचय और व्यापार नेटवर्क हेतु बनाया गया है।',
        'हम केवल आपके द्वारा दिया गया विवरण (नाम, WhatsApp/ईमेल OTP लॉगिन, गोत्र, मूल गाँव, परिवार/व्यवसाय विवरण और वैकल्पिक KYC) सुरक्षित PostgreSQL डेटाबेस में संग्रहीत करते हैं।',
        'आपका डेटा किसी भी तृतीय-पक्ष (Third-Party) को बेचा या विज्ञापन के लिए साझा नहीं किया जाता।',
        'आप कभी भी अपनी प्रोफ़ाइल संपादित कर सकते हैं या अपना खाता व डेटा स्थायी रूप से हटा सकते हैं।',
      ]
    : [
        'This app connects Kshatriya Ghanchi Samaj members for family lineage, directory, matrimony, and community business networking.',
        'We only store information you voluntarily submit (name, WhatsApp/email OTP login, gotra, native village, family/business details, and optional KYC) in our secured database.',
        'Your personal data is never sold or shared with third-party advertisers.',
        'You can update your profile anytime or permanently delete your account and associated data.',
      ];

  const tabs: { id: LegalTabType; label: string; Icon: React.ElementType }[] = [
    { id: 'privacy', label: isHi ? 'गोपनीयता नीति' : 'Privacy', Icon: ShieldCheck },
    { id: 'safety', label: isHi ? 'सुरक्षा रिपोर्ट' : 'Safety Report', Icon: Flag },
    { id: 'delete', label: isHi ? 'खाता हटाएँ' : 'Delete Account', Icon: Trash2 },
  ];

  return createPortal(
    <div className="fixed inset-0 z-[70] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50/80">
          <div className="flex items-center gap-2 font-black text-sm text-slate-900">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>{isHi ? 'गोपनीयता, सुरक्षा एवं खाता' : 'Privacy, Safety & Account'}</span>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-slate-200/70 text-slate-500">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 p-3 pb-0">
          {tabs.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`py-2 px-2 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 border ${
                tab === id ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-600 border-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>

        <div className="p-4 overflow-y-auto space-y-3 text-xs text-slate-700 leading-relaxed">
          {tab === 'privacy' && (
            <>
              <ul className="space-y-2 list-disc pl-4 font-medium">
                {privacyPoints.map((pt) => <li key={pt}>{pt}</li>)}
              </ul>
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-1.5">
                <p className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-blue-600" />
                  <span>{isHi ? 'संपर्क एवं सहायता:' : 'Support Contact:'} techorlifeindia@gmail.com</span>
                </p>
                <a href={`${LIVE_ORIGIN}/privacy-policy`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-blue-600 font-bold hover:underline">
                  <span>{LIVE_ORIGIN}/privacy-policy</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </>
          )}

          {tab === 'safety' && (
            <form onSubmit={handleSafetyReport} className="space-y-3">
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 space-y-1 text-amber-950">
                <p className="font-black text-xs">{isHi ? 'बाल सुरक्षा एवं सामग्री मानक (CSAE Policy)' : 'Child Safety Standards (CSAE Zero Tolerance)'}</p>
                <p className="font-medium">
                  {isHi
                    ? 'क्षत्रिय घाँची समाज में किसी भी प्रकार के बाल शोषण या आपत्तिजनक सामग्री पर शून्य सहनशीलता है। संदिग्ध प्रोफ़ाइल या सुरक्षा चिंता की रिपोर्ट तुरंत यहाँ भेजें।'
                    : 'Kshatriya Ghanchi Samaj maintains zero tolerance against CSAE or abusive content. Report any child safety concern or profile directly here.'}
                </p>
                <a href={`${LIVE_ORIGIN}/child-safety`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-blue-700 font-bold hover:underline">
                  <span>{LIVE_ORIGIN}/child-safety</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <textarea
                rows={3}
                value={reportText}
                onChange={(e) => setReportText(e.target.value)}
                placeholder={isHi ? 'रिपोर्ट या सुरक्षा चिंता का विवरण लिखें (प्रोफ़ाइल नाम / ID)...' : 'Describe the safety concern or profile to report...'}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
                required
              />
              <button type="submit" disabled={reporting} className="w-full py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs flex items-center justify-center gap-2 disabled:opacity-60">
                {reporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Flag className="w-4 h-4 text-amber-400" />}
                <span>{isHi ? 'सुरक्षा रिपोर्ट भेजें' : 'Submit Safety Concern'}</span>
              </button>
            </form>
          )}

          {tab === 'delete' && (
            <div className="space-y-3">
              <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3.5 space-y-1.5 text-rose-950">
                <p className="font-black text-xs">{isHi ? 'खाता व डेटा हटाने की प्रक्रिया' : 'Permanent Account Deletion'}</p>
                <p className="font-medium">
                  {isHi
                    ? 'नीचे बटन दबाने पर आपकी सदस्य प्रोफ़ाइल, फ़ोटो, और संपर्क विवरण डेटाबेस से स्थायी रूप से हटा दिए जाएंगे।'
                    : 'Clicking below permanently removes your member profile, photo, and contact details from our database.'}
                </p>
              </div>
              {isLoggedIn && user?.role !== 'super_admin' ? (
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteAccount}
                  className="w-full py-3 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  <span>{isHi ? 'मेरा खाता स्थायी रूप से हटाएँ' : 'Permanently Delete My Account'}</span>
                </button>
              ) : (
                <p className="text-xs font-semibold text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  {isHi
                    ? 'खाता हटाने के लिए अपने सदस्य खाते से लॉगिन करें या techorlifeindia@gmail.com पर ईमेल भेजें।'
                    : 'Log in with your member account to self-delete, or email techorlifeindia@gmail.com.'}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
