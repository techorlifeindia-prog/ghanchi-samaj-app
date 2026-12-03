// [GSA-ATH-F-CM-03: Smart Real 4-Digit Email OTP Login Form]
import React, { useState, useRef } from 'react';
import { Mail, Loader2, CheckCircle2, ArrowRight } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export const EmailAuthForm: React.FC<{ onSuccess?: () => void }> = ({ onSuccess }) => {
  const { language } = useLanguage();
  const { loginUser } = useAuth();
  const { showToast } = useToast();
  const isHi = language === 'hi';

  const [email, setEmail] = useState('');
  const [digits, setDigits] = useState(['', '', '', '']);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'email', target: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) return showToast(data.error || 'OTP भेजने में त्रुटि', 'error');
      setSent(true); setDigits(['', '', '', '']);
      showToast(data.message || 'ईमेल पर 4-अंकीय OTP भेजा गया!', 'success');
    } catch { showToast('सर्वर से संपर्क नहीं हो सका', 'error'); } finally { setLoading(false); }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const otp = digits.join('');
    if (otp.length !== 4) return showToast(isHi ? '4-अंकीय OTP दर्ज करें' : 'Enter 4-digit OTP', 'error');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'email', target: email.trim(), otp }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) return showToast(data.error || 'गलत OTP!', 'error');
      loginUser(data.user);
      showToast(isHi ? '🎉 ईमेल सत्यापित!' : '🎉 Verified!', 'success');
      onSuccess?.();
    } catch { showToast('सत्यापन विफल', 'error'); } finally { setLoading(false); }
  };

  return !sent ? (
    <form onSubmit={handleSend} className="space-y-4">
      <div className="relative">
        <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className="w-full bg-slate-50 border border-slate-200 rounded-2xl pl-10 pr-4 py-3 text-sm font-bold text-slate-900" required autoFocus />
      </div>
      <button type="submit" disabled={loading} className="w-full ios-btn-primary py-3.5 rounded-2xl text-xs font-black flex items-center justify-center gap-2">
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <><span>{isHi ? '4-अंकीय OTP मंगाएं' : 'Send 4-Digit OTP'}</span><ArrowRight className="w-4 h-4" /></>}
      </button>
    </form>
  ) : (
    <form onSubmit={handleVerify} className="space-y-4">
      <div className="bg-blue-50 p-2.5 rounded-xl border border-blue-200 flex justify-between text-xs font-bold text-blue-900">
        <span className="truncate">📧 {email}</span>
        <button type="button" onClick={() => setSent(false)} className="underline ml-2">{isHi ? 'बदलें' : 'Change'}</button>
      </div>
      <div className="grid grid-cols-4 gap-2 max-w-[230px] mx-auto">
        {digits.map((d, i) => (
          <input key={i} ref={(el) => (refs.current[i] = el)} type="text" inputMode="numeric" maxLength={1} value={d} onChange={(e) => { const v = e.target.value.replace(/\D/g, ''); const n = [...digits]; n[i] = v; setDigits(n); if (v && i < 3) refs.current[i + 1]?.focus(); }} className="h-12 text-center text-lg font-black bg-slate-50 border border-slate-300 rounded-xl" />
        ))}
      </div>
      <button type="submit" disabled={loading} className="w-full ios-btn-primary py-3.5 rounded-2xl text-xs font-black flex items-center justify-center gap-2">
        <CheckCircle2 className="w-4 h-4" /><span>{isHi ? 'सत्यापित करें' : 'Verify'}</span>
      </button>
    </form>
  );
};
