"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.computeOwnFamilyScope = computeOwnFamilyScope;
exports.resolveActorFamilyScope = resolveActorFamilyScope;
exports.assertCanMutateFamilyTargets = assertCanMutateFamilyTargets;
exports.processAiChat = processAiChat;
exports.executeAiAction = executeAiAction;
// [GSA-BOT-B-SVC: Groq LLM + Live PostgreSQL Hybrid AI Intent Engine]
const node_https_1 = __importDefault(require("node:https"));
const drizzle_orm_1 = require("drizzle-orm");
const db_1 = require("./db");
const schema_1 = require("../shared/schema");
const storage_1 = require("./storage");
const adminKycStorage_1 = require("./adminKycStorage");
const locationStorage_1 = require("./locationStorage");
// [GSA-BOT-B-SVC-00: Own-Family Graph Scope Resolver (Admin = All, Member = Connected Lineage Only)]
function computeOwnFamilyScope(allMembers, allUsers, allRelations, actorRole = 'member', actorUserId, actorPhone) {
    if (ADMIN_ROLES.includes(actorRole)) {
        return { isAdmin: true, selfMember: null, familyIds: new Set(allMembers.map((m) => m.id)) };
    }
    const cleanPhone = (0, adminKycStorage_1.cleanPhoneNum)(actorPhone);
    const phoneUsers = cleanPhone
        ? allUsers.filter((u) => (0, adminKycStorage_1.cleanPhoneNum)(u.phoneNumber) === cleanPhone).map((u) => u.id)
        : [];
    const selfCandidates = allMembers.filter((m) => ((0, adminKycStorage_1.isUuid)(actorUserId) && m.userId === actorUserId) || (m.userId && phoneUsers.includes(m.userId)));
    const selfMember = selfCandidates.find((m) => Boolean(m.parentId || m.spouseId)) || selfCandidates[0] || null;
    const familyIds = new Set();
    if (!selfMember)
        return { isAdmin: false, selfMember: null, familyIds };
    const byId = new Map(allMembers.map((m) => [m.id, m]));
    const queue = [selfMember.id];
    familyIds.add(selfMember.id);
    const enqueue = (id) => {
        if (id && byId.has(id) && !familyIds.has(id)) {
            familyIds.add(id);
            queue.push(id);
        }
    };
    while (queue.length > 0) {
        const cur = queue.shift();
        const node = byId.get(cur);
        if (!node)
            continue;
        enqueue(node.parentId);
        enqueue(node.spouseId);
        for (const m of allMembers) {
            if (m.parentId === cur || m.spouseId === cur || (node.parentId && m.parentId === node.parentId))
                enqueue(m.id);
        }
        for (const r of allRelations) {
            if (r.fromMemberId === cur)
                enqueue(r.toMemberId);
            if (r.toMemberId === cur)
                enqueue(r.fromMemberId);
        }
    }
    return { isAdmin: false, selfMember, familyIds };
}
async function resolveActorFamilyScope(actorRole = 'member', actorUserId, actorPhone) {
    const [allMembers, allUsers, allRelations] = await Promise.all([
        db_1.db.select().from(schema_1.memberProfiles),
        db_1.db.select().from(schema_1.users),
        db_1.db.select().from(schema_1.familyRelations),
    ]);
    return computeOwnFamilyScope(allMembers, allUsers, allRelations, actorRole, actorUserId, actorPhone);
}
function assertCanMutateFamilyTargets(scope, targetIds, allowSelfCreation = false) {
    if (scope.isAdmin)
        return;
    if (!scope.selfMember) {
        if (allowSelfCreation)
            return;
        throw new Error('केवल अपने परिवार के सदस्य ही जोड़े या अपडेट किए जा सकते हैं — कृपया पहले अपनी प्रोफ़ाइल जोड़ें।');
    }
    const cleanTargets = targetIds.filter((id) => Boolean(id));
    if (cleanTargets.length === 0 || cleanTargets.some((id) => !scope.familyIds.has(id))) {
        throw new Error('आप केवल अपने परिवार के सदस्यों को ही जोड़ या अपडेट कर सकते हैं — अन्य सदस्य के लिए Admin से संपर्क करें।');
    }
}
const toSkeleton = (s) => s.toLowerCase().replace(/[aeiou\s\-_.]/g, '');
function postJsonIPv4(urlStr, headers, bodyObj, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
        const u = new URL(urlStr);
        const body = JSON.stringify(bodyObj);
        const req = node_https_1.default.request({
            hostname: u.hostname,
            port: u.port || 443,
            path: u.pathname + u.search,
            method: 'POST',
            family: 4,
            headers: { ...headers, 'Content-Length': Buffer.byteLength(body) },
            timeout: timeoutMs,
        }, (res) => {
            const chunks = [];
            res.on('data', (c) => chunks.push(Buffer.from(c)));
            res.on('end', () => resolve({ status: res.statusCode || 0, text: Buffer.concat(chunks).toString('utf8') }));
        });
        req.on('timeout', () => req.destroy(new Error(`HTTPS timeout (${timeoutMs}ms)`)));
        req.on('error', reject);
        req.write(body);
        req.end();
    });
}
const ADMIN_ROLES = ['admin', 'super_admin'];
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const ORLIFE_AI_HUB_URL = (process.env.AI_HUB_URL || 'https://api.orlifeindia.com/ai-hub/v1/chat/completions').trim();
const GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-20b';
const STOP_WORDS = /\b(ki|ka|ke|ko|se|me|mein|hai|he|ho|gai|gayi|hua|hui|abhi|kitne|kitni|total|members|member|details|number|mobile|status|update|karo|kare|batao|btayo|dikhao|search|find|add|new|user|sagai|shadi|vivah|married|engaged|unmarried|gotra|gav|gaon|village|patti|kyc|notice|please)\b/gi;
// [GSA-BOT-B-SVC-01: Live Database Context Builder]
function buildLiveContext(msg, activeMembers, userById, allBusinesses, locData, matList, notices, scope) {
    const bizByMember = new Map();
    const addBiz = (mid, b) => {
        if (!mid)
            return;
        const list = bizByMember.get(mid) || [];
        if (!list.some((x) => x.id === b.id))
            list.push(b);
        bizByMember.set(mid, list);
    };
    for (const b of allBusinesses) {
        const ids = [b.memberId, ...String(b.partnerIds || '').split(',').map((s) => s.trim())].filter(Boolean);
        for (const pid of ids)
            addBiz(pid, b);
    }
    const verifiedCount = activeMembers.filter((m) => (m.userId && userById.get(m.userId)?.kycStatus === 'verified') || Boolean(m.verifiedAt)).length;
    const gotraCounts = locData.gotras.map((g) => {
        const cnt = activeMembers.filter((m) => [g.nameEn.toLowerCase(), g.nameHi].includes((m.paternalGotra || '').trim().toLowerCase()) || (m.paternalGotra || '').trim() === g.nameHi).length;
        return `${g.nameHi}(${g.nameEn}):${cnt}`;
    }).join(', ');
    const villageCounts = locData.villages.map((v) => {
        const cnt = activeMembers.filter((m) => [v.nameEn.toLowerCase(), v.nameHi.toLowerCase()].includes((m.nativeVillage || '').trim().toLowerCase())).length;
        return `${v.nameHi}(${v.nameEn}):${cnt}`;
    }).join(', ');
    const pattiSummary = locData.pattis.map((p) => {
        const vCount = locData.villages.filter((v) => v.pattiId === p.id).length;
        return `${p.nameHi}:${vCount} villages`;
    }).join(', ');
    const words = msg.toLowerCase().replace(STOP_WORDS, ' ').split(/\s+/).filter((w) => w.length >= 2);
    const matchingMembers = words.length
        ? activeMembers.filter((m) => {
            const hay = `${m.fullName} ${m.paternalGotra} ${m.nativeVillage} ${m.fatherName}`.toLowerCase();
            const haySkel = toSkeleton(hay);
            return words.some((w) => hay.includes(w) || (w.length >= 4 && haySkel.includes(toSkeleton(w))));
        }).slice(0, 15)
        : activeMembers.slice(0, 12);
    const toTitle = (s) => String(s || '').trim().toLowerCase().replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
    const self = scope?.selfMember;
    const relationOf = (m) => {
        if (!self)
            return '';
        if (m.id === self.id)
            return 'self';
        if (m.id === self.parentId)
            return 'parent';
        if (m.id === self.spouseId || m.spouseId === self.id)
            return 'spouse';
        if (m.parentId === self.id)
            return 'child';
        if (self.parentId && m.parentId === self.parentId)
            return 'sibling';
        return 'relative';
    };
    const formatMemberSummary = (m, includeRelation = false) => {
        const phone = m.userId ? userById.get(m.userId)?.phoneNumber || '' : '';
        const shops = bizByMember.get(m.id) || [];
        const shopText = shops.map((s) => `${s.businessName}${s.city ? ` (${s.city})` : ''}`).join('; ');
        const biz = shopText || [m.companyName, m.professionType].filter(Boolean).join(' - ') || '';
        const city = String(m.currentCity || '').trim() || shops.map((s) => s.city).find(Boolean) || '';
        const rel = includeRelation ? relationOf(m) : '';
        return `{id:"${m.id}"${rel ? `,relation:"${rel}"` : ''},name:"${toTitle(m.fullName)}",father:"${toTitle(m.fatherName || '')}",gotra:"${toTitle(m.paternalGotra || '')}",village:"${toTitle(m.nativeVillage || '')}",city:"${city}",business:"${biz}"${m.age ? `,age:${m.age}` : ''},phone:"${phone}",gender:"${m.gender || 'M'}"}`;
    };
    const memberLines = matchingMembers.map((m) => formatMemberSummary(m)).join('\n');
    const noticeLines = notices.slice(0, 5).map((n) => `• ${n.title} (${n.eventDate || ''}, ${n.location || ''}): ${n.details || ''}`).join('\n');
    const matLines = matList.slice(0, 8).map((p) => `${p.name} (${p.age}y, ${p.gotra}, ${p.city})`).join('; ');
    const ownFamilyLines = scope && !scope.isAdmin && scope.familyIds.size > 0
        ? activeMembers.filter((m) => scope.familyIds.has(m.id)).map((m) => formatMemberSummary(m, true)).join('\n')
        : '';
    const selfMemberLine = self ? formatMemberSummary(self, true) : 'None';
    return `LIVE DB STATS:
- Total Members: ${activeMembers.length} (Verified: ${verifiedCount}, Pending: ${activeMembers.length - verifiedCount})
- Pattis (${locData.pattis.length}): ${pattiSummary || 'None'}
- Gotras (${locData.gotras.length}): ${gotraCounts}
- Villages (${locData.villages.length}): ${villageCounts}
- Available Matrimony Profiles (${matList.length}): ${matLines || 'None'}
- Active Notices (${notices.length}):\n${noticeLines || 'None'}
- Relevant Members:\n${memberLines || 'None'}${scope && !scope.isAdmin ? `\n- Self Member (Logged-in User): ${selfMemberLine}\n- User's Own Family Members:\n${ownFamilyLines || 'None'}` : ''}`;
}
// [GSA-BOT-B-SVC-02: Groq LLM Caller (JSON Structured Response)]
async function queryGroqAI(userMsg, contextText, isAdmin, language, history = []) {
    const apiKey = (process.env.GROQ_API_KEY || '').trim();
    const targetUrl = apiKey ? GROQ_URL : ORLIFE_AI_HUB_URL;
    if (!targetUrl)
        return null;
    const systemPrompt = `You are "श्री घाँची समाज AI सहायक", an accurate assistant for Kshatriya Ghanchi Samaj App.
Reply in concise, warm ${language === 'hi' ? 'Hindi/Hinglish' : 'English'} using ONLY the exact numbers and records in LIVE DB STATS below. Never invent members, phone numbers, or counts.

${contextText}

USER ROLE: ${isAdmin ? 'ADMIN / SUPER_ADMIN (allowed to propose ADD_MEMBER or UPDATE_STATUS for ANY member in Samaj)' : 'MEMBER (allowed to propose ADD_MEMBER or UPDATE_STATUS ONLY for their OWN family in User\'s Own Family Members / Self Member; politely refuse adding/editing unrelated outsiders)'}

Return STRICT valid JSON only:
{
  "intent": "ANSWER" | "ADD_MEMBER" | "UPDATE_STATUS",
  "reply": "Short helpful reply for user",
  "memberId": "UUID from Relevant Members if UPDATE_STATUS",
  "memberName": "Full name if ADD_MEMBER or UPDATE_STATUS",
  "targetStatus": "engaged" | "married" | "unmarried",
  "memberData": { "name": "", "guardianName": "", "gotra": "", "village": "", "city": "", "phone": "", "gender": "M|F", "age": null, "motherGotra": "", "nanihalPlace": "", "occupation": "" }
}
Rules:
- Language: reply MUST be written strictly in ${language === 'hi' ? 'natural Hindi Devanagari script (e.g. "आपका नाम Bheru है।", NOT Roman Hindi sentences)' : 'English'}, keeping "reply" concise (max 2-3 short sentences).
- CRITICAL Script Purity: NEVER mix Devanagari and English/Latin letters inside the SAME word (for example, NEVER write "बheru" or "बabulal"). Keep names stored in English cleanly in Title Case (e.g. "Bheru", "Nenaram") OR in pure Devanagari ("भेरू"), never half-and-half!
- Formatting: do NOT wrap names in raw Markdown stars unless bolding a short label cleanly.
- If the user asks about themselves, their business, or their children/family ("mera name kya he?", "meri vayapar kya he?", "mere bacche?", "meri puri jankari batao"), answer naturally using "Self Member (Logged-in User)" (name, father, gotra, village, city, business) and relation tags ("child", "spouse", "parent", "sibling") in "User's Own Family Members". Avoid robotic labels like "लिंग पुरुष" unless specifically asked.
- Preserve exact spelling: copy user-typed names character-for-character in Title Case (e.g. "jayntilal" -> "Jayntilal", "जयंतीलाल" -> "जयंतीलाल", never alter letters).
- Use intent="ADD_MEMBER" when admin asks to add someone OR gives profile details with a name + father/son ("ke bete", "पुत्र"), age ("उम्र"), phone, or nanihal to register a member. Otherwise set intent="ANSWER".
- When adding a member, ALWAYS match guardian/father in Relevant Members: copy the father's exact paternalGotra into "gotra" and nativeVillage into "village".
- NEVER put "ननिहाल/nanihal/naniyal" words into "gotra" or "village"! Everything after "ननिहाल/nanihal/naniyal" (e.g. "ननिहाल राठौड़ संथु") MUST go strictly into "motherGotra" ("राठौड़") and "nanihalPlace" ("संथु"), never putting literal word "ननिहाल" inside nanihalPlace.
- Extract any 10-digit mobile number into "phone", city after "हॉल/हाल/city" into "city", and business/shop name into "occupation".
- Only use UPDATE_STATUS if admin wants to change marital status of an existing member from Relevant Members (match exact id & name).
- For ADD_MEMBER or UPDATE_STATUS, ask the admin to confirm in "reply" — never say it is already added/updated before confirmation.
- For counts, villages, pattis, gotras, notices, matrimony, or general Samaj questions (like 2-gotra rule), use intent="ANSWER".`;
    const priorTurns = history.slice(-6).filter((h) => h?.text?.trim()).map((h) => ({
        role: h.sender === 'user' ? 'user' : 'assistant',
        content: h.text.trim(),
    }));
    const groqFallbacks = ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'].filter((m) => m !== GROQ_MODEL);
    const targets = apiKey
        ? [
            { url: GROQ_URL, auth: apiKey, model: GROQ_MODEL },
            ...groqFallbacks.map((m) => ({ url: GROQ_URL, auth: apiKey, model: m })),
            ...(ORLIFE_AI_HUB_URL ? [{ url: ORLIFE_AI_HUB_URL, auth: '', model: GROQ_MODEL }] : []),
        ]
        : ORLIFE_AI_HUB_URL ? [{ url: ORLIFE_AI_HUB_URL, auth: '', model: GROQ_MODEL }] : [];
    let lastErr;
    for (const t of targets) {
        const reqHeaders = { 'Content-Type': 'application/json' };
        if (t.auth)
            reqHeaders.Authorization = `Bearer ${t.auth}`;
        try {
            const res = await postJsonIPv4(t.url, reqHeaders, {
                model: t.model,
                ...(t.auth && t.model.includes('gpt-oss') ? { reasoning_effort: 'low' } : {}),
                messages: [{ role: 'system', content: systemPrompt }, ...priorTurns, { role: 'user', content: userMsg }],
                temperature: 0.2,
                max_tokens: 2400,
            }, 15000);
            if (res.status < 200 || res.status >= 300)
                throw new Error(`HTTP ${res.status}: ${res.text.slice(0, 120)}`);
            const data = JSON.parse(res.text);
            const raw = String(data?.choices?.[0]?.message?.content || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/```json|```/gi, '').trim();
            if (!raw || /team se check karke/i.test(raw))
                throw new Error('Off-domain or empty response');
            const match = raw.match(/\{[\s\S]*\}/);
            if (match) {
                try {
                    return JSON.parse(match[0]);
                }
                catch { }
            }
            if (raw.trimStart().startsWith('{')) {
                const replyMatch = raw.match(/"reply"\s*:\s*"((?:[^"\\]|\\.)*)/);
                if (replyMatch?.[1]) {
                    const cleanPartial = replyMatch[1]
                        .replace(/\\n/g, '\n')
                        .replace(/\\"/g, '"')
                        .replace(/\s+\S*$/, '')
                        .replace(/\s*\([^)]*$/, '')
                        .replace(/[\s,;:-]+$/, '')
                        .trim();
                    if (cleanPartial)
                        return { intent: 'ANSWER', reply: cleanPartial };
                }
            }
            return { intent: 'ANSWER', reply: raw };
        }
        catch (err) {
            lastErr = new Error(`${t.url}: ${err?.code || err?.message || err}`);
            console.warn('[AI Chat] Endpoint retry/fallback:', lastErr.message);
        }
    }
    throw lastErr || new Error('No AI endpoint configured');
}
// [GSA-BOT-B-SVC-03: Deterministic Fallback Rule Engine]
function runRuleFallback(msg, activeMembers, userById, allBusinesses, locData, matList, allNotices, scope, isAdmin, isHi) {
    const self = scope?.selfMember;
    const toTitle = (s) => String(s || '').trim().toLowerCase().replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
    if (self && /(mera|meri|mere|my|नाम|name|pita|पिता|bacch|बच्च|vyapar|vayapar|business|dukan|jankari|जानकारी)/i.test(msg)) {
        const shops = allBusinesses.filter((b) => b.memberId === self.id || String(b.partnerIds || '').split(',').map((s) => s.trim()).includes(self.id));
        if (/(vyapar|vayapar|business|dukan|व्यापार|व्यवसाय)/i.test(msg)) {
            const list = shops.map((s) => `${s.businessName}${s.city ? ` (${s.city})` : ''}`).join(', ') || self.companyName || self.professionType;
            return { text: list ? (isHi ? `आपका व्यवसाय: **${list}**।` : `Your business: **${list}**.`) : (isHi ? 'आपके प्रोफ़ाइल में अभी कोई व्यवसाय दर्ज नहीं है।' : 'No business linked yet.') };
        }
        if (/(bacch|बच्च|son|daughter|child)/i.test(msg)) {
            const kids = activeMembers.filter((m) => m.parentId === self.id);
            return {
                text: kids.length
                    ? (isHi ? `आपके बच्चे:\n${kids.map((k) => `• **${toTitle(k.fullName)}** (${k.age ? `${k.age} वर्ष` : k.paternalGotra})`).join('\n')}` : `Your children: ${kids.map((k) => toTitle(k.fullName)).join(', ')}`)
                    : (isHi ? 'वंशावली में आपके बच्चे अभी लिंक नहीं हैं।' : 'No children linked yet.'),
            };
        }
        const shopNames = shops.map((s) => s.businessName).filter(Boolean).join(', ');
        const city = String(self.currentCity || '').trim() || shops.map((s) => s.city).find(Boolean) || '';
        const parts = [
            `नाम: **${toTitle(self.fullName)}**`,
            self.fatherName ? `सुपुत्र: ${toTitle(self.fatherName)}` : '',
            self.paternalGotra ? `गोत्र: ${self.paternalGotra}` : '',
            self.nativeVillage ? `गाँव: ${self.nativeVillage}` : '',
            city ? `शहर: ${city}` : '',
            shopNames ? `व्यापार: ${shopNames}` : '',
        ].filter(Boolean);
        return { text: parts.join(' • ') };
    }
    if (/(\d{10}|उम्र|umr|ननिहाल|bete|beti|बेट|पुत्र|add|jodo|जोड़)/i.test(msg)) {
        return {
            text: isHi
                ? '⚠️ AI सेवा अभी व्यस्त रही, इसलिए विवरण प्रोसेस नहीं हो पाया — कृपया एक बार पुनः भेजें।'
                : '⚠️ AI service was temporarily busy — please retry once.',
        };
    }
    const q = msg.toLowerCase();
    const mg = locData.gotras.find((g) => q.includes(g.nameEn.toLowerCase()) || msg.includes(g.nameHi));
    if (mg) {
        const cnt = activeMembers.filter((m) => [mg.nameEn.toLowerCase(), mg.nameHi].includes((m.paternalGotra || '').trim().toLowerCase()) || (m.paternalGotra || '').trim() === mg.nameHi).length;
        return { text: isHi ? `🛡️ **${mg.nameHi} (${mg.nameEn})** गोत्र के **${cnt} सदस्य** दर्ज हैं।` : `🛡️ **${mg.nameEn}**: **${cnt} members**.` };
    }
    const mv = locData.villages.find((v) => q.includes(v.nameEn.toLowerCase()) || msg.includes(v.nameHi));
    if (mv) {
        const cnt = activeMembers.filter((m) => [mv.nameEn.toLowerCase(), mv.nameHi.toLowerCase()].includes((m.nativeVillage || '').trim().toLowerCase())).length;
        return { text: isHi ? `🏡 **${mv.nameHi} (${mv.nameEn})** गाँव में **${cnt} सदस्य** हैं।` : `🏡 **${mv.nameEn}**: **${cnt} members**.` };
    }
    if (/(रिश्त|विवाह|बायोडाटा|matrimon)/i.test(msg)) {
        return { text: isHi ? `💍 वैवाहिक मंच पर अभी **${matList.length} सक्रिय रिश्ते** उपलब्ध हैं।` : `💍 **${matList.length} active matches** available.` };
    }
    if (/(सूचना|नोटिस|घोषणा|notice|event)/i.test(msg)) {
        const listText = allNotices.slice(0, 4).map((n) => `• ${n.title}${n.eventDate ? ` (${n.eventDate})` : ''}`).join('\n');
        return { text: allNotices.length ? (isHi ? `📢 ताज़ा सूचनाएँ (${allNotices.length}):\n${listText}` : `📢 Notices:\n${listText}`) : '📢 कोई सूचना नहीं।' };
    }
    const verified = activeMembers.filter((m) => (m.userId && userById.get(m.userId)?.kycStatus === 'verified') || Boolean(m.verifiedAt)).length;
    return {
        text: isHi
            ? `📊 कुल सदस्य: **${activeMembers.length}** (${verified} सत्यापित, ${activeMembers.length - verified} लंबित)\n• पट्टी: **${locData.pattis.length}** | गाँव: **${locData.villages.length}** | गोत्र: **${locData.gotras.length}** | रिश्ते: **${matList.length}**`
            : `📊 Total: **${activeMembers.length}** (${verified} verified) | Villages: **${locData.villages.length}** | Matches: **${matList.length}**${isAdmin ? '' : ''}`,
    };
}
// [GSA-BOT-B-SVC-04: Public Chat & Confirmed Action Handlers]
async function processAiChat(query, actorRole = 'member', language = 'hi', history = [], actorUserId, actorPhone) {
    const msg = (query || '').trim();
    const isHi = language === 'hi';
    const isAdmin = ADMIN_ROLES.includes(actorRole);
    const recentHistoryText = history.slice(-6).map((h) => h?.text || '').join(' ');
    const combinedSearchText = `${msg} ${recentHistoryText}`.trim();
    const [allMembers, allUsers, allRelations, allBusinesses, locData, matList, allNotices] = await Promise.all([
        db_1.db.select().from(schema_1.memberProfiles),
        db_1.db.select().from(schema_1.users),
        db_1.db.select().from(schema_1.familyRelations),
        db_1.db.select().from(schema_1.memberBusinesses),
        locationStorage_1.locationStorage.getAllLocations(),
        storage_1.storage.getMatrimonialProfiles(),
        db_1.db.select().from(schema_1.announcements).orderBy((0, drizzle_orm_1.desc)(schema_1.announcements.createdAt)),
    ]);
    const activeMembers = allMembers.filter((m) => !/(admin|एडमिन)/i.test(m.fullName || ''));
    const userById = new Map(allUsers.map((u) => [u.id, u]));
    const scope = computeOwnFamilyScope(allMembers, allUsers, allRelations, actorRole, actorUserId, actorPhone);
    const contextText = buildLiveContext(combinedSearchText, activeMembers, userById, allBusinesses, locData, matList, allNotices, scope);
    try {
        const ai = await queryGroqAI(msg, contextText, isAdmin, language, history);
        if (ai) {
            if (ai.intent === 'ADD_MEMBER' && ai.memberData?.name?.trim()) {
                const md = ai.memberData;
                const gKey = String(md.guardianName || '').trim().toLowerCase();
                const gSkel = toSkeleton(gKey);
                const vKey = String(md.village || '').trim().toLowerCase();
                const findFather = (pool) => gKey.length >= 3
                    ? pool.find((m) => (m.fullName || '').toLowerCase().includes(gKey) && (!vKey || (m.nativeVillage || '').toLowerCase().includes(vKey)))
                        || pool.find((m) => (m.fullName || '').toLowerCase().includes(gKey))
                        || (gSkel.length >= 4 ? pool.find((m) => toSkeleton(m.fullName || '').includes(gSkel)) : undefined)
                    : undefined;
                const ownFamilyPool = activeMembers.filter((m) => scope.familyIds.has(m.id));
                const fatherMatch = scope.isAdmin ? findFather(activeMembers) : (findFather(ownFamilyPool) || (!gKey ? scope.selfMember : undefined));
                if (!scope.isAdmin) {
                    const externalGuardian = gKey.length >= 3 ? findFather(activeMembers) : undefined;
                    if (!scope.selfMember || (externalGuardian && !scope.familyIds.has(externalGuardian.id)) || !fatherMatch) {
                        return {
                            text: isHi
                                ? '🔒 आप AI से केवल अपने परिवार (वंशावली) के सदस्य ही जोड़ सकते हैं — किसी अन्य परिवार के सदस्य जोड़ने के लिए Admin से संपर्क करें।'
                                : '🔒 You can only add members to your own family tree. Contact Admin for other families.',
                        };
                    }
                }
                const nanihalMatch = combinedSearchText.match(/(?:ननिहाल|nanihal|naniyal)\s+([^\s,]+)(?:\s+([^\s,]+))?/i);
                const isNanihalWord = (s) => /^(ननिहाल|nanihal|naniyal)$/i.test(String(s || '').trim());
                const mGotraRaw = (!isNanihalWord(md.motherGotra) && md.motherGotra) || nanihalMatch?.[1] || '';
                const matchedNanihalGotra = locData.gotras.find((g) => [g.nameEn.toLowerCase(), g.nameHi].includes(String(mGotraRaw).trim().toLowerCase()));
                const cleanMotherGotra = matchedNanihalGotra ? `${matchedNanihalGotra.nameHi} (${matchedNanihalGotra.nameEn})` : String(mGotraRaw).trim();
                const cleanNanihalPlace = String((!isNanihalWord(md.nanihalPlace) && md.nanihalPlace) || nanihalMatch?.[2] || '').trim();
                const isNanihalLeak = (val, target) => Boolean(val && target && (String(val).trim().toLowerCase() === target.toLowerCase() || target.toLowerCase().includes(String(val).trim().toLowerCase())));
                const resolvedGotra = fatherMatch?.paternalGotra
                    || (!isNanihalLeak(md.gotra, cleanMotherGotra) && !isNanihalLeak(md.gotra, mGotraRaw) ? md.gotra : '')
                    || '';
                const resolvedVillage = fatherMatch?.nativeVillage
                    || (!isNanihalLeak(md.village, cleanNanihalPlace) ? md.village : '')
                    || '';
                const resolvedPhone = (0, adminKycStorage_1.cleanPhoneNum)(md.phone) || (0, adminKycStorage_1.cleanPhoneNum)((combinedSearchText.match(/\b\d{10}\b/) || [])[0] || '');
                const parsedAge = md.age !== null && md.age !== undefined ? parseInt(String(md.age), 10) : NaN;
                const resolvedGuardian = fatherMatch?.fullName || md.guardianName || '';
                const dupMatch = activeMembers.find((m) => (0, adminKycStorage_1.isSameMemberIdentity)({ ...m, phone: m.userId ? (0, adminKycStorage_1.cleanPhoneNum)(userById.get(m.userId)?.phoneNumber) : '' }, { name: md.name.trim(), fatherName: resolvedGuardian, village: resolvedVillage, gotra: resolvedGotra, phone: resolvedPhone }));
                return {
                    text: dupMatch
                        ? (isHi
                            ? `⚠️ "${dupMatch.fullName}" पहले से दर्ज हैं — आप नीचे से इन्हें एडिट कर सकते हैं।`
                            : `⚠️ "${dupMatch.fullName}" already exists in the directory.`)
                        : (ai.reply || (isHi ? 'नया सदस्य विवरण तैयार है — कृपया पुष्टि करें:' : 'Please confirm new member details:')),
                    actionCard: {
                        type: 'ADD_MEMBER_CONFIRMATION',
                        memberName: md.name.trim(),
                        payload: {
                            name: md.name.trim(),
                            guardianName: resolvedGuardian,
                            parentId: fatherMatch?.id || undefined,
                            gotra: resolvedGotra,
                            village: resolvedVillage,
                            district: md.district || fatherMatch?.nativeDistrict || '',
                            city: md.city || fatherMatch?.currentCity || '',
                            phone: resolvedPhone,
                            gender: md.gender === 'F' ? 'F' : 'M',
                            ...(dupMatch ? {
                                duplicateOf: {
                                    id: dupMatch.id,
                                    name: dupMatch.fullName,
                                    guardianName: dupMatch.fatherName || '',
                                    gotra: dupMatch.paternalGotra || '',
                                    village: dupMatch.nativeVillage || '',
                                },
                            } : {}),
                            ...(cleanMotherGotra ? { motherGotra: cleanMotherGotra } : {}),
                            ...(cleanNanihalPlace ? { nanihalPlace: cleanNanihalPlace } : {}),
                            ...(md.occupation ? { occupation: String(md.occupation).trim(), companyName: String(md.occupation).trim() } : {}),
                            ...(!Number.isNaN(parsedAge) && parsedAge > 0 ? { age: parsedAge } : {}),
                        },
                    },
                };
            }
            if (ai.intent === 'UPDATE_STATUS') {
                const target = (ai.memberId && activeMembers.find((m) => m.id === ai.memberId)) ||
                    (ai.memberName && activeMembers.find((m) => (m.fullName || '').toLowerCase().includes(String(ai.memberName).toLowerCase())));
                if (target && !scope.isAdmin && !scope.familyIds.has(target.id)) {
                    return {
                        text: isHi
                            ? `🔒 आप केवल अपने परिवार के सदस्यों की जानकारी अपडेट कर सकते हैं — "${target.fullName}" आपके परिवार से लिंक नहीं हैं।`
                            : `🔒 You can only update members in your own family tree.`,
                    };
                }
                if (target) {
                    return {
                        text: ai.reply || (isHi ? `"${target.fullName}" का स्टेटस अपडेट करने की पुष्टि करें:` : `Confirm status update for "${target.fullName}":`),
                        actionCard: {
                            type: 'UPDATE_STATUS_CONFIRMATION',
                            memberId: target.id,
                            memberName: target.fullName,
                            targetStatus: ai.targetStatus || 'engaged',
                        },
                    };
                }
            }
            if (ai.reply)
                return { text: String(ai.reply) };
        }
    }
    catch (err) {
        console.warn('[AI Chat] Groq fallback:', err?.message);
    }
    return runRuleFallback(msg, activeMembers, userById, allBusinesses, locData, matList, allNotices, scope, isAdmin, isHi);
}
async function executeAiAction(action, payload, actorRole, actorUserId, actorPhone) {
    const scope = await resolveActorFamilyScope(actorRole, actorUserId, actorPhone);
    if (action === 'ADD_MEMBER') {
        if (!payload?.name?.trim())
            throw new Error('सदस्य का नाम आवश्यक है।');
        assertCanMutateFamilyTargets(scope, [payload?.parentId]);
        const created = await storage_1.storage.createAdminMember({ ...payload, actorRole });
        return { message: `✅ "${created.name}" सफलतापूर्वक डेटाबेस में जोड़ दिए गए हैं!`, data: created };
    }
    if (action === 'UPDATE_STATUS') {
        const memberId = payload?.memberId;
        if (!(0, adminKycStorage_1.isUuid)(memberId))
            throw new Error('वैध सदस्य ID नहीं मिली।');
        assertCanMutateFamilyTargets(scope, [memberId]);
        await storage_1.storage.updateFamilyMember(memberId, { maritalStatus: payload?.targetStatus || 'engaged' });
        return { message: `✅ "${payload?.memberName}" का स्टेटस सफलतापूर्वक अपडेट हो गया है!` };
    }
    throw new Error('अमान्य AI कार्रवाई।');
}
