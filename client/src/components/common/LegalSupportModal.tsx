// [GSA-COM-F-LGL] - Play Store Privacy Policy, Child Safety Reporting & Account Deletion Modal
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { ShieldCheck, Trash2, X, Mail, Loader2, ExternalLink, Flag, PauseCircle, RefreshCw, Download, Users } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import { APP_VERSION_CODE, APP_VERSION_NAME, LIVE_ORIGIN, PLAY_STORE_URL, TESTER_GROUP_URL, TESTER_OPT_IN_URL } from '../../lib/apiBase';

export type LegalTabType = 'privacy' | 'update' | 'safety' | 'delete';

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
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [showPermanentDelete, setShowPermanentDelete] = useState(false);
  const [versionInfo, setVersionInfo] = useState<{ latestVersionCode: number; latestVersionName: string } | null>(null);
  const [checkingVer, setCheckingVer] = useState(false);

  const checkAppVersion = async () => {
    setCheckingVer(true);
    try {
      const d = await fetch('/api/app-version').then((r) => r.json());
      if (d?.success) setVersionInfo({ latestVersionCode: d.latestVersionCode, latestVersionName: d.latestVersionName });
    } catch {} finally { setCheckingVer(false); }
  };

  React.useEffect(() => {
    if (!isOpen) return;
    setTab(initialTab); setReportText(''); setDeleteConfirmText(''); setShowPermanentDelete(false);
    if (initialTab === 'update') checkAppVersion();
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

  const handleDeactivateAccount = async () => {
    if (!user?.id || user.role === 'super_admin') {
      return showToast(isHi ? 'Super Admin खाता निष्क्रिय नहीं किया जा सकता।' : 'Super Admin cannot be deactivated.', 'error');
    }
    const ok = await confirmAction({
      variant: 'save',
      title: isHi ? 'खाता अस्थायी निष्क्रिय करें?' : 'Deactivate Account?',
      message: isHi
        ? 'आपकी प्रोफ़ाइल डायरेक्टरी व लॉगिन से अस्थायी रूप से छुप जाएगी। पारिवारिक वंशावली व डेटा सुरक्षित रहेगा — समाज एडमिन इसे कभी भी पुनः सक्रिय कर सकते हैं।'
        : 'Your profile and login will be paused safely. Family lineage stays intact and an Admin can reactivate anytime.',
      confirmText: isHi ? 'हाँ, निष्क्रिय करें' : 'Yes, Deactivate',
    });
    if (!ok) return;
    setDeleting(true);
    try {
      const res = await fetch('/api/auth/account/deactivate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: user.id }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) return showToast(data.error || 'Failed to deactivate', 'error');
      localStorage.removeItem('gsa_member_profile');
      logout();
      onClose();
      showToast(isHi ? '⏸️ आपका खाता सुरक्षित निष्क्रिय कर दिया गया है। एडमिन से इसे पुनः चालू कराया जा सकता है।' : '⏸️ Account deactivated safely.', 'success');
    } catch {
      showToast(isHi ? 'सर्वर से संपर्क नहीं हो सका' : 'Server unreachable', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      return showToast(isHi ? 'स्थायी हटाने के लिए बॉक्स में DELETE लिखें' : 'Type DELETE to confirm permanent removal', 'error');
    }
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
    { id: 'privacy', label: isHi ? 'गोपनीयता' : 'Privacy', Icon: ShieldCheck },
    { id: 'update', label: isHi ? 'अपडेट' : 'Update', Icon: RefreshCw },
    { id: 'safety', label: isHi ? 'सुरक्षा' : 'Safety', Icon: Flag },
    { id: 'delete', label: isHi ? 'खाता' : 'Account', Icon: PauseCircle },
  ];

  const hasNewUpdate = Boolean(versionInfo && versionInfo.latestVersionCode > APP_VERSION_CODE);

  return createPortal(
    <div className="fixed inset-0 z-[70] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50/80">
          <div className="flex items-center gap-2 font-black text-sm text-slate-900">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>{isHi ? 'ऐप अपडेट, सुरक्षा एवं खाता' : 'App Update, Safety & Account'}</span>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-slate-200/70 text-slate-500">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1 p-3 pb-0">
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

          {tab === 'update' && (
            <div className="space-y-3">
              <div className={`p-3.5 rounded-2xl border space-y-2 ${hasNewUpdate ? 'bg-amber-50 border-amber-300' : 'bg-emerald-50/80 border-emerald-200'}`}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-black text-xs text-slate-900">
                      {hasNewUpdate
                        ? (isHi ? `✨ नया अपडेट v${versionInfo?.latestVersionName} उपलब्ध है!` : `✨ Update v${versionInfo?.latestVersionName} Available!`)
                        : (isHi ? `✅ आपका ऐप v${APP_VERSION_NAME} (नवीनतम) पर है` : `✅ App is up to date (v${APP_VERSION_NAME})`)}
                    </p>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {isHi ? `वर्तमान वर्जन: v${APP_VERSION_NAME} (Build ${APP_VERSION_CODE})` : `Current: v${APP_VERSION_NAME} (Build ${APP_VERSION_CODE})`}
                    </p>
                  </div>
                  <button type="button" onClick={checkAppVersion} disabled={checkingVer} className="px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-[11px] font-extrabold text-slate-700 flex items-center gap-1 shrink-0">
                    <RefreshCw className={`w-3 h-3 ${checkingVer ? 'animate-spin' : ''}`} />
                    {isHi ? 'जाँचें' : 'Check'}
                  </button>
                </div>
                <a href={PLAY_STORE_URL} target="_blank" rel="noreferrer" className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm">
                  <Download className="w-4 h-4" />
                  <span>{isHi ? 'Google Play Store पर खोलें / अपडेट करें' : 'Open / Update on Google Play'}</span>
                </a>
              </div>

              <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-3.5 space-y-2">
                <p className="font-black text-xs text-blue-950">
                  {isHi ? '📲 नया ऐप Play Store से इंस्टॉल करने के 2 आसान स्टेप (Closed Testing):' : '📲 2-Step Play Store Install Guide (Closed Testing):'}
                </p>
                <p className="text-[11px] text-slate-700 leading-relaxed">
                  {isHi
                    ? 'पहले अपने फ़ोन के Play Store वाले Gmail से टेस्टिंग ग्रुप जुड़ें, फिर Play Store लिंक खोलकर सीधे इंस्टॉल करें:'
                    : 'Join the Tester Google Group first with your Play Store Gmail, then open the opt-in link to install:'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
                  <a href={TESTER_GROUP_URL} target="_blank" rel="noreferrer" className="py-2 px-3 rounded-xl bg-white hover:bg-blue-50 border border-blue-300 text-blue-800 font-extrabold text-[11px] flex items-center justify-center gap-1.5">
                    <Users className="w-3.5 h-3.5 shrink-0" />
                    <span>{isHi ? '1. टेस्टिंग ग्रुप जुड़ें (Join)' : '1. Join Tester Group'}</span>
                  </a>
                  <a href={TESTER_OPT_IN_URL} target="_blank" rel="noreferrer" className="py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-[11px] flex items-center justify-center gap-1.5">
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span>{isHi ? '2. Play Store से इंस्टॉल करें' : '2. Opt-in & Install'}</span>
                  </a>
                </div>
              </div>
            </div>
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
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 space-y-1.5 text-amber-950">
                <p className="font-black text-xs">{isHi ? 'सुरक्षित खाता निष्क्रियकरण (Deactivate)' : 'Safe Account Deactivation'}</p>
                <p className="font-medium leading-relaxed">
                  {isHi
                    ? 'गलती से डेटा न मिटे इसलिए पहले खाता निष्क्रिय करें — आपकी वंशावली व विवरण सुरक्षित रहेंगे और एडमिन पैनल से कभी भी वापस सक्रिय हो सकेंगे।'
                    : 'Deactivate safely hides your profile and pauses sign-in without losing family tree or data. An Admin can reactivate your account anytime.'}
                </p>
              </div>
              {isLoggedIn && user?.role !== 'super_admin' ? (
                <>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={handleDeactivateAccount}
                    className="w-full py-3 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs flex items-center justify-center gap-2 disabled:opacity-60 shadow-sm"
                  >
                    {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <PauseCircle className="w-4 h-4" />}
                    <span>{isHi ? 'खाता निष्क्रिय करें (सुरक्षित व पुनः सक्रिय योग्य)' : 'Deactivate Account (Safe & Reversible)'}</span>
                  </button>

                  <div className="pt-1 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setShowPermanentDelete((v) => !v)}
                      className="text-[11px] font-bold text-slate-500 hover:text-rose-600 underline"
                    >
                      {isHi ? 'स्थायी रूप से खाता व डेटा हटाना चाहते हैं?' : 'Need permanent account & data deletion?'}
                    </button>
                    {showPermanentDelete && (
                      <div className="mt-2 bg-rose-50/90 border border-rose-200 rounded-2xl p-3 space-y-2">
                        <p className="text-[11px] text-rose-900 font-semibold">
                          {isHi ? 'चेतावनी: स्थायी हटाने पर डेटा वापस नहीं मिलेगा। जारी रखने के लिए नीचे DELETE लिखें:' : 'Permanent removal cannot be undone. Type DELETE below to unlock:'}
                        </p>
                        <input
                          type="text"
                          value={deleteConfirmText}
                          onChange={(e) => setDeleteConfirmText(e.target.value)}
                          placeholder="DELETE"
                          className="w-full rounded-xl border border-rose-300 bg-white px-3 py-2 text-xs font-mono font-bold text-slate-900"
                        />
                        <button
                          type="button"
                          disabled={deleting || deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
                          onClick={handleDeleteAccount}
                          className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs flex items-center justify-center gap-1.5 disabled:opacity-45"
                        >
                          {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                          <span>{isHi ? 'स्थायी रूप से हटाएँ (Permanent Delete)' : 'Permanently Delete Account'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-xs font-semibold text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  {isHi
                    ? 'खाता निष्क्रिय करने के लिए अपने सदस्य खाते से लॉगिन करें या techorlifeindia@gmail.com पर ईमेल भेजें।'
                    : 'Log in with your member account, or email techorlifeindia@gmail.com.'}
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
