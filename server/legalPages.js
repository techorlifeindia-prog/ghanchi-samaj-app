"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CHILD_SAFETY_HTML = exports.DELETE_ACCOUNT_HTML = exports.PRIVACY_POLICY_HTML = void 0;
// [GSA-SRV-B-LGL] - Public HTML Privacy Policy & Account Deletion Pages for Google Play Store
const pageShell = (title, body) => `<!DOCTYPE html>
<html lang="hi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${title} — Kshatriya Ghanchi Samaj</title>
  <style>
    body{font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0f172a;margin:0;padding:24px;line-height:1.65}
    .card{max-width:720px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:20px;padding:28px;box-shadow:0 6px 24px rgba(15,23,42,.05)}
    h1{margin:0 0 6px;font-size:22px;color:#0f172a} h2{margin:20px 0 8px;font-size:16px;color:#b45309}
    .tag{display:inline-block;background:#fef3c7;color:#92400e;font-weight:700;font-size:12px;padding:4px 10px;border-radius:99px;margin-bottom:14px}
    ul{padding-left:20px} li{margin:6px 0} a{color:#2563eb;font-weight:600}
  </style>
</head>
<body><div class="card">${body}</div></body></html>`;
exports.PRIVACY_POLICY_HTML = pageShell('Privacy Policy', `<span class="tag">🚩 Kshatriya Ghanchi Samaj (क्षत्रिय घाँची समाज)</span>
  <h1>Privacy Policy / गोपनीयता नीति</h1>
  <p><strong>Effective Date:</strong> December 2026 | <strong>Package ID:</strong> in.kshatriyaghanchi.app</p>
  <h2>1. Information We Collect</h2>
  <ul>
    <li><strong>Account & OTP Authentication:</strong> Mobile number (WhatsApp OTP) or Email address used solely for secure 4-digit OTP sign-in.</li>
    <li><strong>Community Profile & Family Tree:</strong> Name, Father/Guardian name, Gotra, Mother's Gotra, Native Village, District, Occupation, Business Address, and optional Family Tree / Matrimony details submitted by you.</li>
    <li><strong>Optional Profile Photo & Verification:</strong> Uploaded profile photo and optional community verification status.</li>
  </ul>
  <h2>2. How We Use Information</h2>
  <ul>
    <li>Displaying community directory, 2-Gotra compatible matrimony listings, family lineage, and community businesses to verified members.</li>
    <li>Sending login OTPs and official Samaj announcements.</li>
    <li>We <strong>never sell</strong> personal data to advertisers or unrelated third parties.</li>
  </ul>
  <h2>3. Data Retention & Account Deletion</h2>
  <p>Members may delete their account anytime inside the app (Profile → Privacy & Delete Account) or via <a href="/delete-account">/delete-account</a>.</p>
  <h2>4. Contact</h2>
  <p>Email: <a href="mailto:techorlifeindia@gmail.com">techorlifeindia@gmail.com</a></p>`);
exports.DELETE_ACCOUNT_HTML = pageShell('Delete Account', `<span class="tag">🚩 Kshatriya Ghanchi Samaj (क्षत्रिय घाँची समाज)</span>
  <h1>Account & Data Deletion / खाता व डेटा हटाएँ</h1>
  <h2>Option 1: Instant In-App Deletion (तुरंत ऐप से हटाएँ)</h2>
  <ol>
    <li>Open the <strong>Kshatriya Ghanchi Samaj</strong> app and sign in.</li>
    <li>Tap <strong>Profile (प्रोफ़ाइल)</strong> → <strong>Privacy & Delete Account</strong> → <strong>Delete Account</strong>.</li>
    <li>Confirm deletion to permanently remove your member profile, photo, and contact records.</li>
  </ol>
  <h2>Option 2: Request Deletion by Email</h2>
  <p>Send an email from your registered email/phone to <a href="mailto:techorlifeindia@gmail.com">techorlifeindia@gmail.com</a> with subject <code>Delete Account - Kshatriya Ghanchi Samaj</code>. Requests are processed within 48 hours.</p>`);
exports.CHILD_SAFETY_HTML = pageShell('Child Safety Standards (CSAE Policy)', `<span class="tag">🚩 Kshatriya Ghanchi Samaj (क्षत्रिय घाँची समाज)</span>
  <h1>Child Safety Standards &amp; CSAE Policy</h1>
  <p><strong>App Name:</strong> Kshatriya Ghanchi Samaj | <strong>Package ID:</strong> in.kshatriyaghanchi.app | <strong>Intended Audience:</strong> 18+ Community Members</p>
  <h2>1. Zero Tolerance Against CSAE / CSAM</h2>
  <p>Kshatriya Ghanchi Samaj strictly prohibits Child Sexual Abuse and Exploitation (CSAE) and Child Sexual Abuse Material (CSAM) in any form across profiles, matrimony listings, family trees, or business directories.</p>
  <h2>2. In-App Reporting &amp; Moderation</h2>
  <ul>
    <li>Users can report any safety concern or inappropriate profile directly in-app via <strong>Profile → Privacy &amp; Safety Report</strong>.</li>
    <li>All reported content is reviewed promptly by designated Super Admin / Admin moderators and violating accounts or content are permanently removed.</li>
  </ul>
  <h2>3. Compliance &amp; Reporting to Authorities</h2>
  <p>We comply with all applicable regional and national child safety laws, including reporting confirmed CSAM/CSAE incidents to NCMEC and appropriate law enforcement authorities.</p>
  <h2>4. Child Safety Point of Contact</h2>
  <p>Dedicated Contact Email: <a href="mailto:orlifeindia@gmail.com">orlifeindia@gmail.com</a> | Support: <a href="mailto:techorlifeindia@gmail.com">techorlifeindia@gmail.com</a></p>`);
