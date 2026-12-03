"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.issueRealOtp = issueRealOtp;
exports.verifyRealOtp = verifyRealOtp;
// [GSA-SRV-B-OTP: Real 4-Digit Email & WhatsApp OTP Delivery Service]
const nodemailer_1 = __importDefault(require("nodemailer"));
const otpStore = new Map();
const PLAY_REVIEW_EMAIL = (process.env.PLAY_REVIEW_EMAIL || 'playreview@samaj.khatahisab.in').trim().toLowerCase();
const PLAY_REVIEW_OTP = process.env.PLAY_REVIEW_OTP || '4242';
const normalizeKey = (type, target) => type === 'email' ? target.trim().toLowerCase() : target.replace(/\D/g, '').slice(-10);
const formatWaPhone = (mobile, withPlus) => {
    const digits = mobile.replace(/\D/g, '').slice(-10);
    return `${withPlus ? '+' : ''}91${digits}`;
};
async function deliverEmailOtp(to, otp) {
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    if (!user || !pass)
        throw new Error('ईमेल OTP सेवा अभी सेट नहीं है।');
    const transporter = nodemailer_1.default.createTransport({ service: 'gmail', auth: { user, pass } });
    await transporter.sendMail({
        from: `"श्री घाँची समाज" <${user}>`,
        to,
        subject: `${otp} - श्री घाँची समाज लॉगिन OTP`,
        html: `
      <div style="font-family:Arial,sans-serif;max-width:440px;margin:auto;padding:20px;border:1px solid #e2e8f0;border-radius:16px">
        <h2 style="margin:0 0 8px;color:#0f172a">🚩 श्री घाँची समाज ऐप</h2>
        <p style="margin:0 0 14px;color:#475569;font-size:14px">आपका 4-अंकीय सुरक्षित लॉगिन OTP:</p>
        <div style="background:#fef3c7;border:1px solid #f59e0b;border-radius:12px;padding:14px;text-align:center;font-size:28px;font-weight:900;letter-spacing:10px;color:#0f172a">${otp}</div>
        <p style="margin:14px 0 0;color:#64748b;font-size:12px">यह OTP 5 मिनट तक मान्य है। इसे किसी के साथ साझा न करें।</p>
      </div>
    `,
    });
}
async function postAoc(endpoint, body) {
    const baseUrl = (process.env.AOC_BASE_URL || '').replace(/\/+$/, '');
    const apiKey = process.env.AOC_API_KEY || '';
    if (!baseUrl || !apiKey)
        throw new Error('WhatsApp/SMS सेवा कॉन्फ़िगर नहीं है।');
    const res = await fetch(`${baseUrl}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: apiKey },
        body: JSON.stringify(body),
    });
    const text = await res.text();
    let data = {};
    try {
        data = JSON.parse(text);
    }
    catch {
        data = { raw: text };
    }
    if (!res.ok || data?.error || data?.status === 'error' || data?.status === 'FAILED' || data?.success === false) {
        throw new Error(data?.message || data?.error || `HTTP ${res.status}`);
    }
    return data;
}
async function deliverWhatsappOtp(mobile, otp) {
    const sender = process.env.AOC_WA_SENDER || '';
    const smsSender = process.env.AOC_SMS_SENDER || 'ORLIFE';
    const msgText = `आपका श्री घाँची समाज लॉगिन OTP ${otp} है। यह 5 मिनट तक मान्य है।`;
    const attempts = [
        () => postAoc('/v1/whatsapp', { from: formatWaPhone(sender, true), to: formatWaPhone(mobile, true), type: 'template', templateName: 'auth_otp', campaignName: 'otp_campaign', otp, components: { body: { params: [otp] } } }),
        () => postAoc('/v1/whatsapp', { from: formatWaPhone(sender, true), to: formatWaPhone(mobile, true), type: 'template', templateName: 'otp', campaignName: 'otp_campaign', otp, components: { body: { params: [otp] } } }),
        () => postAoc('/v1/messages', { recipient_type: 'individual', from: formatWaPhone(sender, false), to: formatWaPhone(mobile, false), type: 'text', text: { body: msgText } }),
        () => postAoc('/v1/sms', { sender: smsSender, to: formatWaPhone(mobile, true), text: msgText, type: 'TRANS' }),
    ];
    let lastErr = '';
    for (const run of attempts) {
        try {
            return await run();
        }
        catch (e) {
            lastErr = e.message;
        }
    }
    throw new Error(`WhatsApp OTP भेजने में समस्या आई: ${lastErr}`);
}
async function issueRealOtp(type, target) {
    const key = normalizeKey(type, target);
    if (type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(key)) {
        throw new Error('कृपया सही ईमेल पता दर्ज करें।');
    }
    if (type === 'whatsapp' && key.length !== 10) {
        throw new Error('कृपया 10-अंकों का सही WhatsApp नंबर दर्ज करें।');
    }
    if (type === 'email' && PLAY_REVIEW_OTP !== 'disabled' && key === PLAY_REVIEW_EMAIL) {
        otpStore.set(key, { otp: PLAY_REVIEW_OTP, expires: Date.now() + 60 * 60 * 1000, attempts: 0, sentAt: Date.now() });
        console.log(`[OTP Service] Issued Play Store review OTP for ${key}`);
        return;
    }
    const prev = otpStore.get(key);
    if (prev && Date.now() - prev.sentAt < 25_000) {
        throw new Error('कृपया कुछ सेकंड बाद पुनः OTP मंगाएं।');
    }
    const otp = Math.floor(1000 + Math.random() * 9000).toString();
    if (type === 'email')
        await deliverEmailOtp(key, otp);
    else
        await deliverWhatsappOtp(key, otp);
    otpStore.set(key, { otp, expires: Date.now() + 5 * 60 * 1000, attempts: 0, sentAt: Date.now() });
    console.log(`[OTP Service] Delivered 4-digit ${type} OTP to ${key}`);
}
function verifyRealOtp(type, target, code) {
    const key = normalizeKey(type, target);
    if (type === 'email' && PLAY_REVIEW_OTP !== 'disabled' && key === PLAY_REVIEW_EMAIL && String(code || '').trim() === PLAY_REVIEW_OTP) {
        otpStore.delete(key);
        return;
    }
    const entry = otpStore.get(key);
    if (!entry)
        throw new Error('OTP समाप्त हो चुका है या भेजा नहीं गया। कृपया नया OTP मंगाएं।');
    if (Date.now() > entry.expires) {
        otpStore.delete(key);
        throw new Error('OTP की समय-सीमा समाप्त हो गई। कृपया नया OTP मंगाएं।');
    }
    if (entry.otp !== String(code || '').trim()) {
        entry.attempts += 1;
        if (entry.attempts >= 5) {
            otpStore.delete(key);
            throw new Error('अधिक गलत प्रयास! कृपया नया OTP मंगाएं।');
        }
        throw new Error(`गलत OTP! कृपया सही 4-अंकीय कोड दर्ज करें (${5 - entry.attempts} प्रयास शेष)।`);
    }
    otpStore.delete(key);
}
