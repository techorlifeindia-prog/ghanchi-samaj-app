// [GSA-ATH-F-PG] - Heritage Mockup Styled Apple Glassmorphism Login Page (Real 4-Digit OTP + Super Admin)
import React, { useState, useEffect, useRef } from 'react';
import { Mail, MessageSquare, Loader2, CheckCircle2, RotateCw, Globe, Users, Lock, QrCode } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { SamajEmblem } from '../components/common/SamajEmblem';
import { LegalSupportModal, LegalTabType } from '../components/common/LegalSupportModal';
import { APP_VERSION_NAME } from '../lib/apiBase';

type LoginTab = 'whatsapp' | 'email';
const EMPTY_OTP = ['', '', '', ''];

export const LoginPage: React.FC = () => {
  // [GSA-ATH-F-PG-01: Unified Real 4-Digit OTP & Tab State]
  const { language, setLanguage, t } = useLanguage();
  const { loginUser } = useAuth();
  const { showToast } = useToast();
  const isHi = language === 'hi';

  const [activeTab, setActiveTab] = useState<LoginTab>('whatsapp');
  const [target, setTarget] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpDigits, setOtpDigits] = useState<string[]>(EMPTY_OTP);
  const [timer, setTimer] = useState(30);
  const [isLoading, setIsLoading] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTabType | null>(null);
  const [qrInviteBanner, setQrInviteBanner] = useState<{ mode: 'invite' | 'join'; guarantor?: string; refPhone?: string; name?: string } | null>(null);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const qrMode = params.get('qr');
    const token = params.get('token') || '';
    const phone = (params.get('phone') || '').replace(/\D/g, '').slice(-10);
    const refPhone = (params.get('ref') || '').replace(/\D/g, '').slice(-10);
    const refName = params.get('name') || '';

    if (qrMode === 'invite' && token) {
      setActiveTab('whatsapp');
      if (phone.length === 10) setTarget(phone);
      fetch(`/api/vouch/invite-info?token=${encodeURIComponent(token)}&phone=${encodeURIComponent(phone)}`)
        .then((r) => r.json())
        .then((d) => {
          if (d.success && d.invite) {
            if (d.invite.targetPhone) setTarget(d.invite.targetPhone);
            setQrInviteBanner({ mode: 'invite', guarantor: d.invite.guarantorName, name: d.invite.targetName });
          } else {
            showToast(d.error || (isHi ? 'यह QR आमंत्रण समाप्त हो चुका है' : 'Invite QR expired'), 'error');
          }
        })
        .catch(() => {});
    } else if (qrMode === 'join') {
      setActiveTab('whatsapp');
      setQrInviteBanner({ mode: 'join', refPhone: refPhone.length === 10 ? refPhone : '', guarantor: refName });
    }
  }, []);

  useEffect(() => {
    if (!otpSent || timer <= 0) return;
    const id = setInterval(() => setTimer((p) => p - 1), 1000);
    return () => clearInterval(id);
  }, [otpSent, timer]);

  const switchTab = (tab: LoginTab) => {
    setActiveTab(tab);
    setTarget('');
    setOtpSent(false);
    setOtpDigits(EMPTY_OTP);
  };

  // [GSA-ATH-F-PG-02: Real Backend 4-Digit OTP Send & Verify]
  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const isEmail = activeTab === 'email';
    if (isEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target.trim())) {
      return showToast(isHi ? 'कृपया सही ईमेल पता दर्ज करें' : 'Please enter a valid email address', 'error');
    }
    if (!isEmail && target.replace(/\D/g, '').length !== 10) {
      return showToast(isHi ? 'कृपया 10-अंकों का सही WhatsApp नंबर दर्ज करें' : 'Please enter a valid 10-digit WhatsApp number', 'error');
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: activeTab, target: target.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return showToast(data.error || (isHi ? 'OTP भेजने में समस्या आई' : 'Failed to send OTP'), 'error');
      }
      setOtpDigits(EMPTY_OTP);
      setOtpSent(true);
      setTimer(30);
      showToast(data.message || (isHi ? '✨ 4-अंकीय OTP भेज दिया गया है!' : '✨ 4-digit OTP sent!'), 'success');
      setTimeout(() => otpRefs.current[0]?.focus(), 50);
    } catch {
      showToast(isHi ? 'सर्वर से संपर्क नहीं हो सका' : 'Server unreachable', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = otpDigits.join('');
    if (code.length !== 4) {
      return showToast(isHi ? 'कृपया 4-अंकीय OTP दर्ज करें' : 'Please enter the 4-digit OTP', 'error');
    }
    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: activeTab,
          target: target.trim(),
          otp: code,
          ref: qrInviteBanner?.mode === 'join' ? qrInviteBanner.refPhone : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.user) {
        return showToast(data.error || (isHi ? 'गलत या समाप्त OTP!' : 'Invalid or expired OTP!'), 'error');
      }

      if (window.location.search) {
        window.history.replaceState({}, '', `${window.location.pathname}${window.location.hash || ''}`);
      }

      const startTab = data.user.role === 'super_admin' ? 'admin' : 'home';
      localStorage.setItem('gsa_active_tab', startTab);
      window.location.hash = startTab;
      loginUser({
        id: data.user.id || '',
        name: data.user.name || '',
        email: data.user.email || (activeTab === 'email' ? target.trim().toLowerCase() : undefined),
        mobile: data.user.mobile || (activeTab === 'whatsapp' ? target.trim() : undefined),
        role: data.user.role || 'member',
        gotra: data.user.gotra || '',
        memberId: data.user.memberId || '',
        kycStatus: data.user.kycStatus || 'pending',
        photoUrl: data.user.photoUrl || '',
      });
      showToast(isHi ? '🎉 सत्यापन सफल! क्षत्रिय घाँची समाज में स्वागत है।' : '🎉 Verified! Welcome to Kshatriya Ghanchi Samaj.', 'success');
    } catch {
      showToast(isHi ? 'सत्यापन नहीं हो सका, पुनः प्रयास करें' : 'Verification failed', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDigitChange = (idx: number, val: string) => {
    const clean = val.replace(/\D/g, '');
    if (clean.length > 1) {
      const pasted = EMPTY_OTP.map((_, i) => clean[i] || '');
      setOtpDigits(pasted);
      otpRefs.current[Math.min(clean.length - 1, 3)]?.focus();
      return;
    }
    const next = [...otpDigits];
    next[idx] = clean;
    setOtpDigits(next);
    if (clean && idx < 3) otpRefs.current[idx + 1]?.focus();
  };

  const handleDigitKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[idx] && idx > 0) otpRefs.current[idx - 1]?.focus();
  };

  const tabs: { id: LoginTab; label: string; icon: any; activeCls: string; iconColor: string }[] = [
    { id: 'whatsapp', label: t('loginTabWhatsApp'), icon: MessageSquare, activeCls: 'bg-emerald-600 text-white shadow-sm font-black scale-102', iconColor: 'text-emerald-600' },
    { id: 'email', label: t('loginTabEmail'), icon: Mail, activeCls: 'bg-slate-900 text-white shadow-sm font-black scale-102', iconColor: 'text-blue-600' },
  ];

  const isEmail = activeTab === 'email';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between items-center p-3 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:p-6 relative overflow-hidden selection:bg-amber-400 selection:text-slate-950">
      <div className="absolute top-[-10%] left-[-10%] w-[450px] h-[450px] rounded-full bg-amber-400/20 blur-[130px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] rounded-full bg-blue-500/15 blur-[140px] pointer-events-none" />

      <header className="w-full max-w-lg flex justify-end items-center z-10 py-1">
        <button type="button" onClick={() => setLanguage(isHi ? 'en' : 'hi')} className="px-3.5 py-1.5 rounded-full bg-white/90 hover:bg-white text-slate-800 text-xs font-bold border border-slate-200/80 shadow-xs flex items-center gap-1.5 active:scale-95">
          <Globe className="w-3.5 h-3.5 text-blue-600" /><span>{isHi ? 'English' : 'हिन्दी'}</span>
        </button>
      </header>

      <main className="w-full max-w-md my-auto z-10 flex flex-col items-center">
        <div className="flex flex-col items-center text-center mb-3">
          <SamajEmblem size="xl" variant="ghani" className="shadow-md transition-transform duration-300 hover:scale-105" />
          <h1 className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight mt-2.5">
            {isHi ? 'श्री क्षत्रिय घाँची समाज' : 'Shree Kshatriya Ghanchi Samaj'}
          </h1>
          <p className="text-xs sm:text-[13px] text-slate-600 italic font-semibold mt-1">{t('mockupTagline')}</p>
          <div className="flex items-center justify-center gap-2.5 my-2.5 text-amber-500">
            <div className="w-14 h-[1.5px] bg-gradient-to-r from-transparent to-amber-400" /><span className="text-xs">◆</span><div className="w-14 h-[1.5px] bg-gradient-to-l from-transparent to-amber-400" />
          </div>
        </div>

        <div className="glass-panel w-full p-5 sm:p-6 bg-white/95 shadow-xl rounded-3xl border border-white/90 space-y-4">
          <div className="w-full bg-slate-900 text-white py-2.5 px-4 rounded-2xl flex items-center justify-center gap-2 shadow-sm">
            <Users className="w-4 h-4 text-amber-400" />
            <span className="text-xs sm:text-sm font-extrabold tracking-wide">{t('mockupCardBanner')}</span>
          </div>

          {qrInviteBanner && (
            <div className={`rounded-2xl px-3 py-2 text-[11px] font-bold border flex items-center gap-2 ${qrInviteBanner.mode === 'invite' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-950'}`}>
              <QrCode className="w-4 h-4 shrink-0" />
              <span className="leading-snug">
                {qrInviteBanner.mode === 'invite'
                  ? (isHi ? `अधिकृत Smart QR (${qrInviteBanner.guarantor || 'सत्यापित सदस्य'} द्वारा) — OTP डालते ही तुरंत Verified खाता!` : `Authorized QR by ${qrInviteBanner.guarantor} — Instant Verified on OTP!`)
                  : (isHi ? `समाज जुड़ें QR${qrInviteBanner.guarantor ? ` (${qrInviteBanner.guarantor} के संदर्भ से)` : ''} — OTP के बाद Pending सत्यापन सुरक्षित खाता बनेगा।` : `Samaj Join QR${qrInviteBanner.guarantor ? ` (Ref: ${qrInviteBanner.guarantor})` : ''} — Pending verification signup.`)}
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-1.5 bg-slate-100/90 p-1 rounded-2xl text-xs font-bold border border-slate-200/80">
            {tabs.map(({ id, label, icon: Icon, activeCls, iconColor }) => {
              const active = activeTab === id;
              return (
                <button key={id} type="button" onClick={() => switchTab(id)} className={`py-2 px-1.5 rounded-xl flex items-center justify-center gap-1.5 transition-all ${active ? activeCls : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'}`}>
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-white' : iconColor}`} />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>

          {!otpSent ? (
            <form onSubmit={handleSendOtp} className="space-y-4 pt-1">
              {isEmail ? (
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none"><Mail className="w-4 h-4 text-blue-600" /></div>
                  <input type="email" value={target} onChange={(e) => setTarget(e.target.value)} placeholder={isHi ? 'ईमेल पता दर्ज करें' : 'Enter Email Address'} className="w-full bg-slate-50 border border-slate-200 rounded-2xl pl-10 pr-4 py-3 text-base text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-xs placeholder:text-xs sm:placeholder:text-sm" required />
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 bg-slate-100 border border-slate-200 text-slate-800 px-3 py-3 rounded-2xl text-xs font-black shrink-0"><span>🇮🇳</span><span>+91</span></div>
                  <input type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} readOnly={qrInviteBanner?.mode === 'invite' && target.length === 10} value={target} onChange={(e) => setTarget(e.target.value.replace(/\D/g, ''))} placeholder={isHi ? '10-अंकों का व्हाट्सएप नंबर' : 'WhatsApp Mobile Number'} className={`w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-base text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-xs tracking-wide placeholder:text-xs sm:placeholder:text-sm ${qrInviteBanner?.mode === 'invite' ? 'opacity-80 cursor-not-allowed' : ''}`} required />
                </div>
              )}

              <button type="submit" disabled={isLoading} className={`w-full py-3.5 rounded-2xl text-xs font-black text-white shadow-md flex items-center justify-center gap-2 active:scale-98 disabled:opacity-60 ${isEmail ? 'bg-slate-900 hover:bg-slate-800 shadow-slate-900/20' : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/25'}`}>
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : (
                  <>
                    {isEmail ? <Mail className="w-4 h-4 text-amber-400" /> : <MessageSquare className="w-4 h-4" />}
                    <span>{isHi ? (isEmail ? '4-अंकीय OTP मंगाएं' : 'WhatsApp पर OTP मंगाएं') : 'Send 4-Digit OTP'}</span>
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4 pt-1">
              <div className={`p-2.5 rounded-xl border flex justify-between items-center text-xs ${isEmail ? 'bg-blue-50 border-blue-200 text-blue-900' : 'bg-emerald-50 border-emerald-200 text-emerald-900'}`}>
                <span className="font-bold truncate">{isEmail ? `📧 ${target}` : `📱 +91 ${target}`}</span>
                <button type="button" onClick={() => { setOtpSent(false); setOtpDigits(EMPTY_OTP); }} className="font-bold underline shrink-0 ml-2">{isHi ? 'बदलें' : 'Change'}</button>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 text-center mb-2">{isHi ? '4-अंकीय OTP कोड दर्ज करें' : 'Enter 4-Digit OTP Code'}</label>
                <div className="grid grid-cols-4 gap-2.5 max-w-[250px] mx-auto">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => (otpRefs.current[idx] = el)}
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={4}
                      value={digit}
                      onChange={(e) => handleDigitChange(idx, e.target.value)}
                      onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                      className={`w-full h-12 text-center text-lg font-black text-slate-900 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 shadow-xs ${isEmail ? 'focus:ring-blue-500' : 'focus:ring-emerald-500'}`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500 px-1">
                {timer > 0 ? (
                  <span>{isHi ? `पुनः OTP (${timer}s)` : `Resend in ${timer}s`}</span>
                ) : (
                  <button type="button" disabled={isLoading} onClick={() => handleSendOtp()} className={`font-bold hover:underline flex items-center gap-1 ${isEmail ? 'text-blue-700' : 'text-emerald-700'}`}>
                    <RotateCw className="w-3 h-3" /><span>{isHi ? 'पुनः OTP भेजें' : 'Resend OTP'}</span>
                  </button>
                )}
                <span className="text-[10.5px] text-slate-400">🔒 5 Min Valid</span>
              </div>

              <button type="submit" disabled={isLoading} className={`w-full py-3.5 rounded-2xl text-xs font-black text-white shadow-md flex items-center justify-center gap-2 active:scale-98 disabled:opacity-60 ${isEmail ? 'bg-slate-900 hover:bg-slate-800' : 'bg-emerald-600 hover:bg-emerald-700'}`}>
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className={`w-4 h-4 ${isEmail ? 'text-emerald-400' : ''}`} />}
                <span>{isHi ? 'सत्यापित करके प्रवेश करें' : 'Verify & Enter'}</span>
              </button>
            </form>
          )}

          <div className="pt-2 text-center space-y-2">
            <div className="flex items-center justify-center gap-3">
              <div className="flex-1 h-px bg-slate-200" /><span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">or</span><div className="flex-1 h-px bg-slate-200" />
            </div>
            <div className="flex items-center justify-center gap-2 text-amber-600 font-black text-xs sm:text-sm tracking-wide pt-1">
              <div className="w-8 h-[1.5px] bg-gradient-to-r from-transparent to-amber-500" /><span>{t('samajSlogan')}</span><div className="w-8 h-[1.5px] bg-gradient-to-l from-transparent to-amber-500" />
            </div>
          </div>
        </div>
      </main>

      <footer className="w-full text-center text-[11px] text-slate-400 font-medium z-10 py-2 space-y-1">
        <span className="flex items-center justify-center gap-1.5">
          <Lock className="w-3 h-3 text-emerald-600" /><span>{t('simpleTrustBadge')} • © 2026 {t('appTitle')}</span>
        </span>
        <div className="flex items-center justify-center gap-3 flex-wrap">
          <button type="button" onClick={() => setLegalTab('update')} className="text-[10.5px] font-bold text-emerald-700 hover:underline">
            {isHi ? `🔄 ऐप अपडेट / Play Store (v${APP_VERSION_NAME})` : `🔄 App Update / Play Store (v${APP_VERSION_NAME})`}
          </button>
          <span className="text-slate-300">•</span>
          <button type="button" onClick={() => setLegalTab('privacy')} className="text-[10.5px] font-bold text-blue-600 hover:underline">
            {isHi ? 'गोपनीयता नीति (Privacy Policy)' : 'Privacy Policy'}
          </button>
        </div>
      </footer>
      <LegalSupportModal isOpen={Boolean(legalTab)} initialTab={legalTab || 'privacy'} onClose={() => setLegalTab(null)} />
    </div>
  );
};
