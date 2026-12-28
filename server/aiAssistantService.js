"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.computeOwnFamilyScope = computeOwnFamilyScope;
exports.resolveActorFamilyScope = resolveActorFamilyScope;
exports.assertCanMutateFamilyTargets = assertCanMutateFamilyTargets;
exports.processAiChat = processAiChat;
exports.executeAiAction = executeAiAction;
// [GSA-BOT-B-SVC: Groq LLM + Live PostgreSQL Hybrid AI Intent Engine]
const drizzle_orm_1 = require("drizzle-orm");
const db_1 = require("./db");
const schema_1 = require("../shared/schema");
const storage_1 = require("./storage");
const adminKycStorage_1 = require("./adminKycStorage");
const locationStorage_1 = require("./locationStorage");
const types_1 = require("../shared/types");
// [GSA-BOT-B-SVC-00: Own-Family Graph Scope Resolver (Admin = All, Member = Connected Lineage Only)]
function computeOwnFamilyScope(allMembers, allUsers, allRelations, actorRole = 'member', actorUserId, actorPhone) {
    const cleanPhone = (0, adminKycStorage_1.cleanPhoneNum)(actorPhone);
    const phoneUsers = cleanPhone
        ? allUsers.filter((u) => (0, adminKycStorage_1.cleanPhoneNum)(u.phoneNumber) === cleanPhone).map((u) => u.id)
        : [];
    const selfCandidates = allMembers.filter((m) => ((0, adminKycStorage_1.isUuid)(actorUserId) && m.userId === actorUserId) || (m.userId && phoneUsers.includes(m.userId)));
    const selfMember = selfCandidates.find((m) => Boolean(m.parentId || m.spouseId)) || selfCandidates[0] || null;
    if (ADMIN_ROLES.includes(actorRole)) {
        return { isAdmin: true, selfMember, familyIds: new Set(allMembers.map((m) => m.id)) };
    }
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
async function postJsonIPv4(urlStr, headers, bodyObj, timeoutMs = 7000) {
    const res = await fetch(urlStr, {
        method: 'POST',
        headers,
        body: JSON.stringify(bodyObj),
        signal: AbortSignal.timeout(timeoutMs),
    });
    return { status: res.status, text: await res.text() };
}
const ADMIN_ROLES = ['admin', 'super_admin'];
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const ORLIFE_AI_HUB_URL = (process.env.AI_HUB_URL || 'https://api.orlifeindia.com/ai-hub/v1/chat/completions').trim();
const GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-20b';
const STOP_WORDS = /\b(ki|ka|ke|ko|se|me|mein|hai|he|ho|gai|gayi|hua|hui|abhi|kitne|kitni|total|members|member|details|number|mobile|status|update|karo|kare|batao|btayo|dikhao|search|find|add|new|user|sagai|shadi|vivah|married|engaged|unmarried|gotra|gav|gaon|village|patti|kyc|notice|please)\b/gi;
// [GSA-BOT-B-SVC-01: Live Database Context Builder]
function buildLiveContext(msg, activeMembers, userById, allBusinesses, directoryBusinesses, locData, matList, notices, scope) {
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
            const hay = `${m.fullName} ${m.paternalGotra} ${m.nativeVillage} ${m.currentCity || ''} ${m.fatherName}`.toLowerCase();
            const haySkel = (0, types_1.toBilingualConsonantSkeleton)(hay);
            return words.some((w) => {
                const wSk = (0, types_1.toBilingualConsonantSkeleton)(w);
                return hay.includes(w) || (wSk.length >= 3 && haySkel.includes(wSk));
            });
        }).slice(0, 15)
        : activeMembers.slice(0, 12);
    const toTitle = (s) => String(s || '').trim().toLowerCase().replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
    const self = scope?.selfMember;
    const memberById = new Map(activeMembers.map((m) => [m.id, m]));
    const selfParent = self?.parentId ? memberById.get(self.parentId) : null;
    const selfSecondParent = selfParent
        ? (selfParent.spouseId ? memberById.get(selfParent.spouseId) : activeMembers.find((x) => x.spouseId === selfParent.id)) || null
        : null;
    const selfParentIds = new Set([selfParent?.id, selfSecondParent?.id].filter(Boolean));
    const selfMother = [selfParent, selfSecondParent].find((p) => p?.gender === 'F') || null;
    const selfFather = [selfParent, selfSecondParent].find((p) => p?.gender !== 'F') || null;
    const selfSpouse = self ? (self.spouseId ? memberById.get(self.spouseId) : activeMembers.find((x) => x.spouseId === self.id)) || null : null;
    const relationOf = (m) => {
        if (!self)
            return '';
        if (m.id === self.id)
            return 'self';
        if (m.id === selfMother?.id)
            return 'mother';
        if (m.id === selfFather?.id)
            return 'father';
        if (m.id === selfSpouse?.id)
            return 'spouse';
        if (m.parentId === self.id || (selfSpouse && m.parentId === selfSpouse.id))
            return m.gender === 'F' ? 'daughter' : 'son';
        if (m.parentId && selfParentIds.has(m.parentId))
            return m.gender === 'F' ? 'sister' : 'brother';
        return 'relative';
    };
    const toMemberCode = (m, u) => (!m?.id && u?.role === 'super_admin' ? 'GHS-SUP-001' : `GHS-${String(u?.id || m?.userId || m?.id || '').slice(0, 4).toUpperCase()}`);
    const formatMemberSummary = (m, includeRelation = false) => {
        const u = m.userId ? userById.get(m.userId) : undefined;
        const phone = u?.phoneNumber || '';
        const shops = bizByMember.get(m.id) || [];
        const shopText = shops.map((s) => `${s.businessName}${s.city ? ` (${s.city})` : ''}`).join('; ');
        const biz = shopText || [m.companyName, m.professionType].filter(Boolean).join(' - ') || '';
        const city = String(m.currentCity || '').trim() || shops.map((s) => s.city).find(Boolean) || '';
        const rel = includeRelation ? relationOf(m) : '';
        const spouseTxt = m.id === self?.id && selfSpouse ? toTitle(selfSpouse.fullName) : '';
        const fPar = m.id === self?.id && selfFather?.parentId ? memberById.get(selfFather.parentId) : null;
        const fPar2 = fPar ? (fPar.spouseId ? memberById.get(fPar.spouseId) : activeMembers.find((x) => x.spouseId === fPar.id)) || null : null;
        const fGpIds = new Set([fPar?.id, fPar2?.id].filter(Boolean));
        const kakaTxt = m.id === self?.id && selfFather
            ? activeMembers.filter((x) => x.id !== selfFather.id && x.parentId && fGpIds.has(x.parentId) && (x.gender || 'M') !== 'F').map((x) => toTitle(x.fullName)).join(', ')
            : '';
        const dadaTxt = m.id === self?.id ? toTitle(fPar?.gender !== 'F' ? (fPar?.fullName || selfFather?.fatherName || '') : '') : '';
        const motherTxt = m.id === self?.id && selfMother ? toTitle(selfMother.fullName) : '';
        return `{id:"${m.id}",memberCode:"${toMemberCode(m, u)}"${rel ? `,relation:"${rel}"` : ''},name:"${toTitle(m.fullName)}",father:"${toTitle(m.fatherName || '')}"${motherTxt ? `,mother:"${motherTxt}"` : ''}${spouseTxt ? `,spouse:"${spouseTxt}"` : ''}${dadaTxt ? `,dada:"${dadaTxt}"` : ''}${kakaTxt ? `,kaka:"${kakaTxt}"` : ''},gotra:"${toTitle(m.paternalGotra || '')}",village:"${toTitle(m.nativeVillage || '')}",city:"${city}",business:"${biz}"${m.age ? `,age:${m.age}` : ''},phone:"${phone}",gender:"${m.gender || 'M'}"}`;
    };
    const memberLines = matchingMembers.map((m) => formatMemberSummary(m)).join('\n');
    const noticeLines = notices.slice(0, 5).map((n) => `• ${n.title} (${n.eventDate || ''}, ${n.location || ''}): ${n.details || ''}`).join('\n');
    const matLines = matList.slice(0, 8).map((p) => `${p.name} (${p.age}y, ${p.gotra}, ${p.city})`).join('; ');
    const ownFamilyLines = scope && !scope.isAdmin && scope.familyIds.size > 0
        ? activeMembers.filter((m) => scope.familyIds.has(m.id)).map((m) => formatMemberSummary(m, true)).join('\n')
        : '';
    const selfMemberLine = self ? formatMemberSummary(self, true) : 'None';
    const cityBizCounts = new Map();
    for (const b of directoryBusinesses) {
        const c = String(b.city || '').trim();
        if (c)
            cityBizCounts.set(c, (cityBizCounts.get(c) || 0) + 1);
    }
    const topBizCities = Array.from(cityBizCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([c, n]) => `${c}:${n}`).join(', ');
    return `LIVE DB STATS:
- Total Members: ${activeMembers.length} (Verified: ${verifiedCount}, Pending: ${activeMembers.length - verifiedCount})
- Total Samaj Businesses: ${directoryBusinesses.length} (Top Cities: ${topBizCities || 'None'})
- Pattis (${locData.pattis.length}): ${pattiSummary || 'None'}
- Gotras (${locData.gotras.length}): ${gotraCounts}
- Villages (${locData.villages.length}): ${villageCounts}
- Available Matrimony Profiles (${matList.length}): ${matLines || 'None'}
- Active Notices (${notices.length}):\n${noticeLines || 'None'}
- Relevant Members:\n${memberLines || 'None'}${scope?.selfMember ? `\n- Self Member (Logged-in User): ${selfMemberLine}` : scope?.isAdmin ? `\n- Self Member (Logged-in User): {name:"मुख्य व्यवस्थापक (Super Admin)",memberCode:"GHS-SUP-001",role:"Super Admin"}` : ''}${scope && !scope.isAdmin ? `\n- User's Own Family Members:\n${ownFamilyLines || 'None'}` : ''}`;
}
// [GSA-BOT-B-SVC-02: Groq LLM Caller (JSON Structured Response)]
async function queryGroqAI(userMsg, contextText, isAdmin, language, history = []) {
    const apiKey = (process.env.GROQ_API_KEY || '').trim();
    const targetUrl = apiKey ? GROQ_URL : ORLIFE_AI_HUB_URL;
    if (!targetUrl)
        return null;
    const systemPrompt = `You are "सारथी (Sarthi)", the dedicated AI assistant for Shree Kshatriya Ghanchi Samaj App.
NEVER call yourself Rani, OrLife, or anything else. Always refer to yourself as "सारथी" ("Sarthi").
Reply in concise, warm ${language === 'hi' ? 'Hindi/Hinglish' : 'English'} using ONLY the exact numbers and records in LIVE DB STATS below. Never invent members, phone numbers, or counts.

${contextText}

USER ROLE: ${isAdmin ? 'ADMIN / SUPER_ADMIN (allowed to propose ADD_MEMBER or UPDATE_STATUS for ANY member in Samaj)' : 'MEMBER (allowed to propose ADD_MEMBER or UPDATE_STATUS ONLY for their OWN family in User\'s Own Family Members / Self Member; politely refuse adding/editing unrelated outsiders)'}

Return STRICT valid JSON only:
{
  "intent": "ANSWER" | "ADD_MEMBER" | "UPDATE_STATUS" | "UPDATE_PROFILE",
  "reply": "Short helpful reply for user",
  "memberId": "UUID from Relevant Members / Self Member / Own Family Members",
  "memberName": "Full name if ADD_MEMBER, UPDATE_STATUS or UPDATE_PROFILE",
  "targetStatus": "engaged" | "married" | "unmarried",
  "updates": { "age": null, "bloodGroup": "", "education": "", "city": "", "motherGotra": "", "occupation": "" },
  "memberData": { "name": "", "guardianName": "", "gotra": "", "village": "", "city": "", "phone": "", "gender": "M|F", "age": null, "motherGotra": "", "nanihalPlace": "", "occupation": "" }
}
Rules:
- Language: reply MUST be written strictly in ${language === 'hi' ? 'natural Hindi Devanagari script (e.g. "आपका नाम Bheru है।", NOT Roman Hindi sentences)' : 'English'}, keeping "reply" concise (max 2-3 short sentences).
- CRITICAL Script Purity: NEVER mix Devanagari and English/Latin letters inside the SAME word (e.g., NEVER write "बheru") and NEVER distort English DB names into odd Hindi spellings (e.g., write "Madhav" cleanly, NEVER "मद्धव"!). Keep English DB names in exact Title Case ("Madhav", "Bheru", "Gaurv", "Nenaram").
- Formatting: do NOT wrap names in raw Markdown stars unless bolding a short label cleanly, NEVER output Markdown pipe tables (| col | col |) — use compact bullet lines (•), and NEVER invent or guess sequential phone numbers like 9876543210!
- If the user asks about themselves, their business, ID, or family ("mera name kya he?", "meri id?", "meri vayapar kya he?", "mere bacche?", "meri puri jankari batao"), answer naturally using "Self Member (Logged-in User)" (use its exact "memberCode" field for ID — NEVER expose internal UUIDs or invent sample IDs!). Avoid robotic labels like "लिंग पुरुष" unless specifically asked.
- Use intent="UPDATE_PROFILE" whenever the user asks to update age ("उम्र/age 35"), blood group, education, city, occupation, or nanihal for themselves ("meri / मेरी / apni" -> use Self Member's id & name!) or their family member. Put ONLY the fields being updated inside "updates". Never refuse updating age/profile for Self Member!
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
    const groqFallbacks = ['openai/gpt-oss-120b'].filter((m) => m !== GROQ_MODEL);
    const targets = apiKey
        ? [
            { url: GROQ_URL, auth: apiKey, model: GROQ_MODEL, timeoutMs: 7000 },
            ...groqFallbacks.map((m) => ({ url: GROQ_URL, auth: apiKey, model: m, timeoutMs: 7000 })),
            ...(ORLIFE_AI_HUB_URL ? [{ url: ORLIFE_AI_HUB_URL, auth: '', model: GROQ_MODEL, timeoutMs: 5000 }] : []),
        ]
        : ORLIFE_AI_HUB_URL ? [{ url: ORLIFE_AI_HUB_URL, auth: '', model: GROQ_MODEL, timeoutMs: 5000 }] : [];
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
            }, t.timeoutMs);
            if (res.status < 200 || res.status >= 300)
                throw new Error(`HTTP ${res.status}: ${res.text.slice(0, 120)}`);
            const data = JSON.parse(res.text);
            const raw = String(data?.choices?.[0]?.message?.content || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/```json|```/gi, '').trim();
            if (!raw || /team se check karke|\brani\b|orlife\s+se/i.test(raw))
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
function tryBuildSelfUpdateCard(msg, history, activeMembers, scope, isHi) {
    const prevUserMsgs = history.filter((h) => h.sender === 'user').slice(-2).map((h) => h.text || '');
    const isPronounFollowUp = /^(mer[aei]|my|apn[aei]|खुद|मेरी|मेरा)\s*\??$/i.test(msg.trim());
    const sourceText = isPronounFollowUp && prevUserMsgs.length ? `${prevUserMsgs[prevUserMsgs.length - 1]} ${msg}` : msg;
    const wantsUpdate = /(update|upadte|updat|अपडेट|बदलो|करो|कर दो|karo|set|dal|डाल|add|भर)/i.test(sourceText) || isPronounFollowUp || /^(age|उम्र|आयु)\s*\d+/i.test(msg.trim());
    if (!wantsUpdate || /(\d{10}|नया सदस्य|new member)/i.test(sourceText))
        return null;
    const updates = {};
    const ageMatch = sourceText.match(/(?:age|umr[a]?|umar|उम्र|आयु)[^0-9]{0,20}(\d{1,3})|\b(\d{1,3})\s*(?:saal|साल|वर्ष|yrs|years)\b/i);
    const rawAge = ageMatch ? parseInt(ageMatch[1] || ageMatch[2], 10) : NaN;
    if (!Number.isNaN(rawAge) && rawAge >= 1 && rawAge <= 115)
        updates.age = rawAge;
    const bgMatch = sourceText.match(/(?:blood\s*group|ब्लड\s*ग्रुप|रक्त\s*समूह|bg)[^A-Za-z0-9]{0,16}(AB|A|B|O)\s*(\+|-|pos(?:itive)?|neg(?:ative)?)/i);
    if (bgMatch) {
        const sign = bgMatch[2].startsWith('-') || /neg/i.test(bgMatch[2]) ? '-' : '+';
        updates.bloodGroup = `${bgMatch[1].toUpperCase()}${sign}`;
    }
    const eduMatch = sourceText.match(/(?:education|shiksha|शिक्षा|पढ़ाई|padhai|qualification)[^A-Za-z0-9\u0900-\u097F]{0,12}([^\n,?!]{2,60})/i);
    if (eduMatch) {
        const val = eduMatch[1].replace(/\b(karo|kar|do|hai|he|update|अपडेट|करो|कर दो)\b/gi, '').trim();
        if (val.length >= 2)
            updates.education = val;
    }
    if (Object.keys(updates).length === 0)
        return null;
    const toTitle = (s) => String(s || '').trim().toLowerCase().replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
    let target = /(mer[aei]|my|apn[aei]|मेरी|मेरा)/i.test(sourceText) ? scope.selfMember : null;
    if (!target) {
        const words = sourceText.toLowerCase().split(/\s+/).filter((w) => w.length >= 3 && !/^(age|umr|umra|umar|blood|group|shiksha|education|update|upadte|karo|ki|ka|ke)$/.test(w));
        const pool = scope.isAdmin ? activeMembers : activeMembers.filter((m) => scope.familyIds.has(m.id));
        target = pool.find((m) => words.some((w) => (m.fullName || '').toLowerCase().includes(w))) || null;
    }
    if (!target && /^(age|उम्र|आयु)\s*\d+/i.test(msg.trim()) && scope.selfMember) {
        // Wait for target only if ambiguous; otherwise ask clearly
        return { text: isHi ? `किस सदस्य की उम्र ${updates.age} वर्ष अपडेट करनी है? ("मेरी" या सदस्य का नाम लिखें)` : `Whose age should be updated to ${updates.age}?` };
    }
    if (!target)
        return null;
    const targetName = toTitle(target.fullName);
    return {
        text: isHi ? `**${targetName}** की प्रोफ़ाइल अपडेट करने के लिए पुष्टि करें:` : `Confirm profile update for **${targetName}**:`,
        actionCard: {
            type: 'UPDATE_PROFILE_CONFIRMATION',
            memberId: target.id,
            memberName: targetName,
            payload: { memberId: target.id, memberName: targetName, ...updates },
        },
    };
}
function tryAnswerBusinessOrTreeQuery(msg, history, activeMembers, allBusinesses, directoryBusinesses, locData, scope, isHi) {
    if (/(?:\badd\b|jodo|जोड़|karna\s+h[aei]|करना\s+है)/i.test(msg))
        return null;
    const toTitle = (s) => String(s || '').trim().toLowerCase().replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
    const prevUserMsgs = history.filter((h) => h.sender === 'user').slice(-6).map((h) => h.text || '');
    const wordCount = msg.trim().split(/\s+/).filter(Boolean).length;
    const isShortFollowUp = wordCount <= 6 && /(?:^(?:or|aur|और|ab|अब)\b|samaj|समाज|naam|नाम|list|dikhao|बताओ|batao|phone|mobile|number|फ़ोन|फोन|मोबाइल|नंबर|sabhi|baki|puri|unke|unki|unka|inke|inki|vyapar|vayapar|व्यापार|व्यवसाय|dukan|dukane|दुकान|दुकानें|bandu|bandhu|बंधु|sadasya|सदस्य|\bke\b|\bka\b|\bki\b)/i.test(msg.trim());
    const combined = isShortFollowUp && prevUserMsgs.length ? `${prevUserMsgs.join(' ')} ${msg}` : msg;
    // A. Named Family Member Grandparent / Parent / Spouse Query (e.g. "madhav ki dadi", "motaramji ki patni")
    const relMatch = msg.match(/([A-Za-z\u0900-\u097F]{3,})\s+(?:k[aei]|के|की|का)\s+(dadi|दादी|dada|दादा|mata|माता|माँ|maa|pita|पिता|bhai|भाई|bahan|बहन|patni|पत्नी|wife)/i);
    if (relMatch && !/^(mer[aei]|apn[aei]|samaj|hamar|kaka|काका|chacha|चाचा)/i.test(relMatch[1])) {
        const qName = relMatch[1].toLowerCase();
        const qSkel = (0, types_1.toBilingualConsonantSkeleton)(qName);
        const pool = scope.isAdmin ? activeMembers : activeMembers.filter((m) => scope.familyIds.has(m.id));
        const target = pool.find((m) => (m.fullName || '').toLowerCase().includes(qName) || (qSkel.length >= 3 && (0, types_1.toBilingualConsonantSkeleton)(m.fullName).includes(qSkel)));
        if (target) {
            const byId = new Map(activeMembers.map((m) => [m.id, m]));
            const tParent = target.parentId ? byId.get(target.parentId) : null;
            const tSpouse = target.spouseId ? byId.get(target.spouseId) : activeMembers.find((x) => x.spouseId === target.id);
            const tP2 = tParent ? (tParent.spouseId ? byId.get(tParent.spouseId) : activeMembers.find((x) => x.spouseId === tParent.id)) : null;
            const relWord = relMatch[2].toLowerCase();
            const tName = toTitle(target.fullName);
            if (/dadi|दादी|dada|दादा/.test(relWord)) {
                const gp1 = tParent?.parentId ? byId.get(tParent.parentId) : null;
                const gp2 = gp1 ? (gp1.spouseId ? byId.get(gp1.spouseId) : activeMembers.find((x) => x.spouseId === gp1.id)) : null;
                const wantF = /dadi|दादी/.test(relWord);
                const found = [gp1, gp2].find((g) => g && (wantF ? g.gender === 'F' : g.gender !== 'F'));
                if (found)
                    return { text: isHi ? `**${tName}** की ${wantF ? 'दादी' : 'दादा'} का नाम **${toTitle(found.fullName)}** है।` : `${tName}'s ${wantF ? 'grandmother' : 'grandfather'} is **${toTitle(found.fullName)}**.` };
                if (!wantF && tParent?.fatherName)
                    return { text: isHi ? `**${tName}** के दादा का नाम **${toTitle(tParent.fatherName)}** है।` : `${tName}'s grandfather is **${toTitle(tParent.fatherName)}**.` };
            }
            if (/mata|माता|माँ|maa|pita|पिता/.test(relWord)) {
                const wantF = /mata|माता|माँ|maa/.test(relWord);
                const found = [tParent, tP2].find((p) => p && (wantF ? p.gender === 'F' : p.gender !== 'F'));
                const nm = found ? toTitle(found.fullName) : (!wantF ? toTitle(target.fatherName || '') : '');
                if (nm)
                    return { text: isHi ? `**${tName}** के ${wantF ? 'माता' : 'पिता'} का नाम **${nm}** है।` : `${tName}'s ${wantF ? 'mother' : 'father'} is **${nm}**.` };
            }
            if (/bhai|भाई|bahan|बहन/.test(relWord)) {
                const pIds = new Set([tParent?.id, tP2?.id].filter(Boolean));
                const wantF = /bahan|बहन/.test(relWord);
                const sibs = activeMembers.filter((m) => m.id !== target.id && m.parentId && pIds.has(m.parentId) && (wantF ? m.gender === 'F' : m.gender !== 'F'));
                if (sibs.length)
                    return { text: isHi ? `**${tName}** के ${wantF ? 'बहनें' : 'भाई'}: **${sibs.map((s) => toTitle(s.fullName)).join(', ')}**` : `${tName}'s ${wantF ? 'sisters' : 'brothers'}: **${sibs.map((s) => toTitle(s.fullName)).join(', ')}**` };
            }
            if (/patni|पत्नी|wife|पति/.test(relWord)) {
                const spName = tSpouse ? toTitle(tSpouse.fullName) : (String(target.spouseName || '').trim() ? toTitle(target.spouseName) : '');
                return {
                    text: spName
                        ? `**${tName}** की पत्नी का नाम **${spName}** है।`
                        : `**${tName}** की पत्नी अभी वंशावली में लिंक नहीं हैं।`,
                };
            }
        }
    }
    // B. Cross-Filter: Village (e.g. Bakra / Bagra / Akoli) x City (e.g. Hyderabad) -> Bandhu Count & Samaj Businesses (930+)
    const asksOwnVillage = Boolean(scope?.selfMember?.nativeVillage) && /(?:mer[aei]|apn[aei]|my)\s+(?:gav|gaon|गाँव)/i.test(msg);
    const isSelfAsk = /(^|\s)(mer[aei]|apn[aei]|my)\b/i.test(msg) && !asksOwnVillage;
    const blockList = /(gotra|गोत्र|risht|रिश्त|shadi|शादी|notice|सूचना|bacch|बच्च|dadi|dada|mata|pita|bhai|bahan|\bid\b|आईडी|profile|प्रोफ़ाइल|add|जोड़|update|अपडेट|umr|उम्र)/i;
    if (!isSelfAsk && !blockList.test(msg)) {
        const canon = (s) => String(s || '').toLowerCase().replace(/(.)\1+/g, '$1');
        const stripFillers = (text) => text
            .toLowerCase()
            .replace(STOP_WORDS, ' ')
            .split(/[\s,?!.।"'“”‘’]+/)
            .filter((w) => w.length >= 3 && !/^(dukan|dukane|दुकान|दुकानें|samaj|समाज|vyapar|vayapar|व्यापार|व्यवसाय|business|shop|kitni|kitne|कितने|कितनी|naam|नाम|list|लिस्ट|batao|बताओ|बताइए|dikhao|दिखाओ|unke|unka|unki|inke|inki|phone|mobile|number|फ़ोन|फोन|मोबाइल|नंबर|sabhi|सभी|puri|पूरी|baki|बाकी|kya|क्या|hai|hain|हैं|bandu|bandhu|बंधु|nivasi|निवासी|log|लोग|member|sadasya|सदस्य|gav|gaon|गाँव|वर्तमान|vartaman|रहते|rahte|rahete|जहाँ|कहाँ|कौन|kaun|shahar|शहर|wale|वाले|aur)$/.test(w));
        const bizCities = Array.from(new Set(directoryBusinesses.map((b) => String(b.city || '').trim()).filter(Boolean)));
        const memCities = Array.from(new Set(activeMembers.map((m) => String(m.currentCity || '').trim()).filter(Boolean)));
        const allKnownCities = Array.from(new Set([...bizCities, ...memCities]));
        const aliasMap = { delhi: 'दिल्ली', mumbai: 'मुंबई', pune: 'पुणे', surat: 'सूरत', bangalore: 'बैंगलोर', bengaluru: 'बैंगलोर', chennai: 'चेन्नई', jalore: 'जालोर', hyderabad: 'हैदराबाद' };
        const vKey = (s) => (0, types_1.toBilingualConsonantSkeleton)(canon(s)).replace(/y/g, '');
        const detectLocation = (text) => {
            const toks = stripFillers(text);
            const findVillage = (strictOnly) => locData.villages.find((v) => toks.some((t) => {
                const ct = canon(t);
                const cSk = vKey(ct);
                if (canon(v.nameEn).includes(ct) || canon(v.nameHi).includes(ct))
                    return true;
                if (cSk.length >= 3 && (vKey(v.nameEn) === cSk || vKey(v.nameHi) === cSk))
                    return true;
                if (!strictOnly && cSk.length >= 4 && !/(bkr|bgr)/.test(cSk) && vKey(v.nameEn).slice(0, 3) === cSk.slice(0, 3))
                    return true;
                return false;
            }));
            const village = findVillage(true) || findVillage(false);
            const remToks = toks.filter((t) => {
                if (!village)
                    return true;
                const ct = canon(t);
                const cSk = vKey(ct);
                return !(canon(village.nameEn).includes(ct) || canon(village.nameHi).includes(ct) || vKey(village.nameEn) === cSk || (!/(bkr|bgr)/.test(cSk) && cSk.length >= 4 && vKey(village.nameEn).slice(0, 3) === cSk.slice(0, 3)));
            });
            const city = allKnownCities.find((c) => remToks.some((tok) => {
                const alias = aliasMap[canon(tok)] || tok;
                const tokSk = (0, types_1.toBilingualConsonantSkeleton)(alias);
                return c.toLowerCase().includes(tok) || c.toLowerCase().includes(alias) || (tokSk.length >= 4 && (0, types_1.toBilingualConsonantSkeleton)(c).includes(tokSk));
            }));
            return { village, city, remToks };
        };
        const curLoc = detectLocation(msg);
        if (asksOwnVillage && !curLoc.village && scope?.selfMember?.nativeVillage) {
            const sv = canon(scope.selfMember.nativeVillage);
            const sSk = vKey(sv);
            curLoc.village = locData.villages.find((v) => canon(v.nameEn) === sv || vKey(v.nameEn) === sSk || vKey(v.nameHi) === sSk);
        }
        let histVillage;
        let histCity;
        let histCityTokens = [];
        if (isShortFollowUp || asksOwnVillage || (curLoc.village && !curLoc.city && wordCount <= 5)) {
            for (let i = prevUserMsgs.length - 1; i >= 0; i--) {
                const pLoc = detectLocation(prevUserMsgs[i]);
                if (!histVillage && pLoc.village)
                    histVillage = pLoc.village;
                if (!histCity && pLoc.city) {
                    histCity = pLoc.city;
                    histCityTokens = pLoc.remToks;
                }
                if (histVillage && histCity)
                    break;
            }
        }
        const matchedVillage = curLoc.village || (isShortFollowUp ? histVillage : undefined);
        const matchedCityLabel = curLoc.city || ((isShortFollowUp || asksOwnVillage || (curLoc.village && wordCount <= 5)) ? histCity : undefined);
        const cityTokens = curLoc.city ? curLoc.remToks : (curLoc.village ? histCityTokens : (curLoc.remToks.length ? curLoc.remToks : histCityTokens));
        const asksDirKeyword = asksOwnVillage || /(dukan|dukane|दुकान|दुकानें|vyapar|vayapar|व्यापार|व्यवसाय|business|shop|bandu|bandhu|बंधु|nivasi|निवासी|kitne|kitni|sadasya|सदस्य|rahte|rahete|रहते|gav|gaon|गाँव)/i.test(combined);
        const hasLocationFollowUp = Boolean((curLoc.village || curLoc.city) && (wordCount <= 8 || /^(or|aur|और)\b/i.test(msg.trim())));
        if (asksDirKeyword || hasLocationFollowUp) {
            const matchesVillage = (val) => {
                if (!matchedVillage)
                    return true;
                const cv = canon(val || '');
                const vSk = (0, types_1.toBilingualConsonantSkeleton)(cv);
                return Boolean(cv && (cv.includes(canon(matchedVillage.nameEn)) || cv.includes(canon(matchedVillage.nameHi)) || (vSk.length >= 3 && (vSk === (0, types_1.toBilingualConsonantSkeleton)(canon(matchedVillage.nameEn)) || vSk === (0, types_1.toBilingualConsonantSkeleton)(canon(matchedVillage.nameHi))))));
            };
            const matchesCity = (val) => {
                if (!matchedCityLabel && !cityTokens.length)
                    return true;
                const c = String(val || '').trim();
                if (!c)
                    return false;
                if (matchedCityLabel) {
                    return c.toLowerCase() === matchedCityLabel.toLowerCase() || (0, types_1.toBilingualConsonantSkeleton)(c) === (0, types_1.toBilingualConsonantSkeleton)(matchedCityLabel);
                }
                const cSk = (0, types_1.toBilingualConsonantSkeleton)(c);
                return cityTokens.some((tok) => {
                    const alias = aliasMap[canon(tok)] || tok;
                    const tokSk = (0, types_1.toBilingualConsonantSkeleton)(alias);
                    return c.toLowerCase().includes(tok) || c.toLowerCase().includes(alias) || (tokSk.length >= 4 && cSk.includes(tokSk));
                });
            };
            const memberCityOf = (m) => {
                if (String(m.currentCity || '').trim())
                    return m.currentCity;
                const s = allBusinesses.find((b) => b.memberId === m.id || String(b.partnerIds || '').split(',').map((x) => x.trim()).includes(m.id));
                return s?.city || '';
            };
            const intentText = curLoc.village || curLoc.city ? msg : combined;
            const explicitMembers = /(bandu|bandhu|बंधु|nivasi|निवासी|log|लोग|member|sadasya|सदस्य)/i.test(intentText);
            const explicitShops = /(dukan|dukane|दुकान|दुकानें|vyapar|vayapar|व्यापार|व्यवसाय|business|shop)/i.test(intentText);
            const wantsPhones = /(phone|mobile|number|फ़ोन|फोन|मोबाइल|नंबर|contact)/i.test(combined);
            const canShowPhones = scope.isAdmin || Boolean(scope.selfMember);
            if (matchedVillage || matchedCityLabel || cityTokens.length > 0) {
                const mList = activeMembers.filter((m) => matchesVillage(m.nativeVillage) && matchesCity(memberCityOf(m)));
                const bList = directoryBusinesses.filter((b) => matchesVillage(b.nativeVillage) && matchesCity(b.city));
                if (matchedVillage || matchedCityLabel || bList.length > 0 || mList.length > 0) {
                    if (wantsPhones && !canShowPhones) {
                        return { text: isHi ? '🔒 फ़ोन नंबर देखने के लिए कृपया अपने खाते से लॉगिन करें।' : '🔒 Please sign in to view contact numbers.' };
                    }
                    const asksVillageBreakdown = Boolean(matchedCityLabel && !matchedVillage) && /(kitn[aei]|कितने|किन|kon|kaun|कौन)\s+(?:gav|gaon|गाँव)/i.test(msg);
                    if (asksVillageBreakdown && mList.length > 0) {
                        const byVillage = new Map();
                        for (const m of mList) {
                            const rawV = String(m.nativeVillage || '').trim() || (isHi ? 'अन्य' : 'Other');
                            const mv = locData.villages.find((v) => canon(v.nameEn) === canon(rawV) || vKey(v.nameEn) === vKey(rawV));
                            const label = mv ? `${mv.nameHi} (${mv.nameEn})` : rawV;
                            byVillage.set(label, (byVillage.get(label) || 0) + 1);
                        }
                        const sorted = Array.from(byVillage.entries()).sort((a, b) => b[1] - a[1]);
                        const bullets = sorted.slice(0, 12).map(([v, cnt]) => `• **${v}:** ${cnt} बंधु`).join('\n');
                        return {
                            text: `🏘️ **${matchedCityLabel}** में कुल **${sorted.length} गाँवों** के **${mList.length} समाज बंधु** हैं:\n${bullets}`,
                        };
                    }
                    const showMembers = explicitMembers || (!explicitShops && Boolean(matchedVillage || matchedCityLabel));
                    const showShops = explicitShops || (!explicitMembers && bList.length > 0);
                    const wantsList = /(naam|नाम|list|लिस्ट|dikhao|दिखाओ|kaun|कौन|sabhi|सभी|puri|पूरी)/i.test(msg);
                    const vText = matchedVillage ? `${matchedVillage.nameHi} (${matchedVillage.nameEn})` : '';
                    const cText = matchedCityLabel || '';
                    const scopeTitle = [vText, cText].filter(Boolean).join(' • ') || bList[0]?.city || '';
                    if (wantsPhones && showShops) {
                        const bTop = bList.slice(0, 22).map((b) => `• **${b.title || b.businessName}** (${b.ownerName || '—'}) — 📞 ${b.phone || 'उपलब्ध नहीं'}`).join('\n');
                        return {
                            text: bList.length
                                ? `📞 **${scopeTitle} (${bList.length} दुकानें):**\n${bTop}${bList.length > 22 ? `\n...तथा ${bList.length - 22} और ('व्यापार' टैब में देखें)` : ''}`
                                : `🏪 **${scopeTitle}** में अभी कोई दुकान/व्यवसाय दर्ज नहीं है।`,
                        };
                    }
                    if (showMembers && showShops) {
                        const mCap = wantsList ? 12 : 10;
                        const shopByOwner = new Map();
                        for (const b of bList) {
                            const key = (0, types_1.toBilingualConsonantSkeleton)(b.ownerName || '');
                            const title = b.title || b.businessName || '';
                            if (key && title) {
                                const list = shopByOwner.get(key) || [];
                                if (!list.includes(title))
                                    list.push(title);
                                shopByOwner.set(key, list);
                            }
                        }
                        const bullets = mList.slice(0, mCap).map((m) => {
                            const directShops = allBusinesses
                                .filter((b) => (b.memberId === m.id || String(b.partnerIds || '').split(',').map((x) => x.trim()).includes(m.id)) && (!matchedCityLabel || matchesCity(b.city)))
                                .map((b) => b.businessName)
                                .filter(Boolean);
                            const matchedOwnerShops = Array.from(new Set([...(shopByOwner.get((0, types_1.toBilingualConsonantSkeleton)(m.fullName)) || []), ...directShops]));
                            const bizTag = matchedOwnerShops.length ? ` (${matchedOwnerShops.join(', ')})` : '';
                            return `• **${toTitle(m.fullName)}**${bizTag}`;
                        });
                        const head = `📍 **${scopeTitle}** (${mList.length} ${mList.length === 1 ? 'बंधु' : 'बंधु'} • ${bList.length} ${bList.length === 1 ? 'दुकान' : 'दुकानें'})`;
                        const extra = mList.length > mCap ? `\n...तथा ${mList.length - mCap} और` : '';
                        return { text: bullets.length ? `${head}\n${bullets.join('\n')}${extra}` : head };
                    }
                    if (showMembers) {
                        if (!mList.length)
                            return { text: `👥 **${scopeTitle}** में अभी कोई समाज बंधु दर्ज नहीं है।` };
                        const mCap = wantsList ? 15 : 10;
                        const bullets = mList.slice(0, mCap).map((m) => `• **${toTitle(m.fullName)}**`).join('\n');
                        return {
                            text: `👥 **${scopeTitle} (${mList.length} समाज बंधु):**\n${bullets}${mList.length > mCap ? `\n...तथा ${mList.length - mCap} और` : ''}`,
                        };
                    }
                    if (showShops) {
                        if (!bList.length)
                            return { text: `🏪 **${scopeTitle}** में अभी कोई दुकान/व्यवसाय दर्ज नहीं है।` };
                        const bCap = wantsList ? 15 : 8;
                        const bullets = bList.slice(0, bCap).map((b) => `• **${b.title || b.businessName}** (${b.ownerName || '—'})`).join('\n');
                        return {
                            text: `🏪 **${scopeTitle} (${bList.length} ${bList.length === 1 ? 'दुकान' : 'दुकानें'}):**\n${bullets}${bList.length > bCap ? `\n...तथा ${bList.length - bCap} और ('व्यापार' टैब में देखें)` : ''}`,
                        };
                    }
                }
            }
            if (!matchedVillage && !matchedCityLabel && explicitShops && !explicitMembers) {
                return { text: isHi ? `🏪 समाज डायरेक्टरी में कुल **${directoryBusinesses.length} व्यवसाय/दुकानें** दर्ज हैं।` : `🏪 Total **${directoryBusinesses.length} businesses** registered.` };
            }
        }
    }
    return null;
}
// [GSA-BOT-B-SVC-03: Deterministic Self/Family Resolver & Rule Fallback Engine]
function tryAnswerSelfOrFamily(msg, activeMembers, userById, allBusinesses, scope, isHi) {
    const self = scope?.selfMember;
    if (!self && scope?.isAdmin && /(m[ae]r[aei]|mr[ae]a?|my|apn[aei]|मेरा|मेरी)/i.test(msg) && /(naam|name|नाम|\bid\b|आईडी|kaun|कौन)/i.test(msg)) {
        return { text: isHi ? 'आप **मुख्य व्यवस्थापक (Super Admin)** हैं (ID: **GHS-SUP-001**)।' : 'You are **Super Admin** (ID: **GHS-SUP-001**).' };
    }
    const hasThirdPartyRel = /([A-Za-z\u0900-\u097F]{3,})\s+(?:k[aei]|के|की|का)\s+(?:patni|पत्नी|wife|mata|माता|pita|पिता|bhai|भाई|bahan|बहन|dada|दादा|dadi|दादी)/i.test(msg);
    if (!self || hasThirdPartyRel || /(\d{10}|जोड़|add|update|status|सगाई|शादी|sagai|shadi|married|engaged|बदलो|नया सदस्य)/i.test(msg))
        return null;
    const hasSelfPronoun = /(^|\s)(m[ae]r[aei]|mr[ae]a?|my|apn[aei])\b/i.test(msg);
    const isShortSelfShortcut = /^(pita|पिता|mata|माता|माँ|maa|patni|पत्नी|pati|पति|wife|spouse|dada|दादा|dadi|दादी|nana|नाना|nani|नानी|kaka|काका|chacha|चाचा|tau|ताऊ|uncle|anckul|ankul|अंकल|अंकुल|kaki|काकी|chachi|चाची|tai|ताई|aunt|bua|बुआ|bhai|भाई|bahan|बहन|bacch[ae]|बच्चे|vyapar|vayapar|pending|id|आईडी)(\s+(ka|ki|ke))?(\s+(name|naam|नाम|jankari|जानकारी|code|कोड))?\s*\??$/i.test(msg.trim());
    const asksTopic = /(mata|माता|माँ|maa|mother|pita|पिता|father|patni|पत्नी|pati|पति|wife|spouse|जीवनसाथी|dada|दादा|dadi|दादी|grandfather|grandmother|kaka|काका|chacha|चाचा|tau|ताऊ|uncle|anckul|ankul|अंकल|अंकुल|kaki|काकी|chachi|चाची|tai|ताई|aunt|bua|बुआ|bhai|भाई|brother|bahan|बहन|sister|bacch|बच्च|beta|beti|बेटा|बेटी|son|daughter|child|vyapar|vayapar|business|dukan|pending|अधूर|jankari|जानकारी|naam|name|नाम|\bid\b|आईडी|member\s*code)/i.test(msg);
    if ((!hasSelfPronoun && !isShortSelfShortcut) || !asksTopic)
        return null;
    const toTitle = (s) => String(s || '').trim().toLowerCase().replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
    const byId = new Map(activeMembers.map((m) => [m.id, m]));
    const p1 = self.parentId ? byId.get(self.parentId) : null;
    const p2 = p1 ? (p1.spouseId ? byId.get(p1.spouseId) : activeMembers.find((x) => x.spouseId === p1.id)) || null : null;
    const parentIds = new Set([p1?.id, p2?.id].filter(Boolean));
    const motherRec = [p1, p2].find((p) => p?.gender === 'F') || null;
    const fatherRec = [p1, p2].find((p) => p?.gender !== 'F') || null;
    const motherName = motherRec ? toTitle(motherRec.fullName) : '';
    const fatherName = toTitle(self.fatherName || fatherRec?.fullName || '');
    const spouseRec = (self.spouseId ? byId.get(self.spouseId) : activeMembers.find((x) => x.spouseId === self.id)) || null;
    const siblings = activeMembers.filter((m) => m.id !== self.id && m.parentId && parentIds.has(m.parentId));
    const brothers = siblings.filter((m) => (m.gender || 'M') !== 'F');
    const sisters = siblings.filter((m) => m.gender === 'F');
    const kids = activeMembers.filter((m) => m.parentId === self.id || (spouseRec && m.parentId === spouseRec.id));
    const shops = allBusinesses.filter((b) => b.memberId === self.id || String(b.partnerIds || '').split(',').map((s) => s.trim()).includes(self.id));
    const bizList = shops.map((s) => `${s.businessName}${s.city ? ` (${s.city})` : ''}`).join(', ') || [self.companyName, self.professionType].filter(Boolean).join(' - ');
    const city = String(self.currentCity || '').trim() || shops.map((s) => s.city).find(Boolean) || '';
    const userRec = self.userId ? userById.get(self.userId) : null;
    const memberCode = `GHS-${String(userRec?.id || self.userId || self.id || '').slice(0, 4).toUpperCase()}`;
    const missing = [];
    if (!String(self.photoUrl || '').trim())
        missing.push(isHi ? 'प्रोफ़ाइल फ़ोटो' : 'Profile Photo');
    if (!self.age && !self.dob)
        missing.push(isHi ? 'उम्र / जन्म तिथि' : 'Age / DOB');
    if (!String(self.educationQualification || '').trim())
        missing.push(isHi ? 'शिक्षा' : 'Education');
    if (!String(self.bloodGroup || '').trim())
        missing.push(isHi ? 'ब्लड ग्रुप' : 'Blood Group');
    if (!spouseRec && !String(self.spouseName || '').trim())
        missing.push(isHi ? 'पत्नी लिंक (Spouse)' : 'Spouse Link');
    if (!String(self.nanihalGotra || '').trim())
        missing.push(isHi ? 'ननिहाल गोत्र' : 'Nanihal Gotra');
    const asksPending = /(pending|अधूर|बकाया|खाली|missing)/i.test(msg);
    const asksAll = /(puri|पूरी|sab|सब|jankari|जानकारी|detail|profile|प्रोफ़ाइल)/i.test(msg) || asksPending;
    if (!asksAll) {
        if (/(kaki|काकी|chachi|चाची|tai|ताई|aunt)/i.test(msg)) {
            const gp1 = fatherRec?.parentId ? byId.get(fatherRec.parentId) : null;
            const gp2 = gp1 ? (gp1.spouseId ? byId.get(gp1.spouseId) : activeMembers.find((x) => x.spouseId === gp1.id)) || null : null;
            const gpIds = new Set([gp1?.id, gp2?.id].filter(Boolean));
            const uncles = fatherRec && gpIds.size > 0
                ? activeMembers.filter((m) => m.id !== fatherRec.id && m.parentId && gpIds.has(m.parentId) && (m.gender || 'M') !== 'F')
                : [];
            const kakiNames = uncles.map((u) => {
                const sp = u.spouseId ? byId.get(u.spouseId) : activeMembers.find((x) => x.spouseId === u.id);
                return sp ? toTitle(sp.fullName) : (String(u.spouseName || '').trim() ? toTitle(u.spouseName) : '');
            }).filter(Boolean);
            return {
                text: kakiNames.length
                    ? `${isHi ? 'आपकी काकी / चाची:' : 'Your aunt(s):'} **${kakiNames.join(', ')}**`
                    : (isHi ? 'वंशावली में आपकी काकी/चाची अभी लिंक नहीं हैं।' : 'Aunt (Kaki) not linked yet.'),
            };
        }
        if (/(kaka|काका|chacha|चाचा|tau|ताऊ|uncle|anckul|ankul|अंकल|अंकुल|bua|बुआ)/i.test(msg)) {
            const gp1 = fatherRec?.parentId ? byId.get(fatherRec.parentId) : null;
            const gp2 = gp1 ? (gp1.spouseId ? byId.get(gp1.spouseId) : activeMembers.find((x) => x.spouseId === gp1.id)) || null : null;
            const gpIds = new Set([gp1?.id, gp2?.id].filter(Boolean));
            const wantBua = /(bua|बुआ)/i.test(msg);
            const list = fatherRec && gpIds.size > 0
                ? activeMembers.filter((m) => m.id !== fatherRec.id && m.parentId && gpIds.has(m.parentId) && (wantBua ? m.gender === 'F' : (m.gender || 'M') !== 'F'))
                : [];
            return {
                text: list.length
                    ? `${wantBua ? (isHi ? 'आपकी बुआ:' : 'Your aunt(s):') : (isHi ? 'आपके काका / चाचा:' : 'Your uncle(s):')} **${list.map((u) => toTitle(u.fullName)).join(', ')}**`
                    : (isHi ? `वंशावली में आपके ${wantBua ? 'बुआ' : 'काका/चाचा'} अभी लिंक नहीं हैं।` : `No ${wantBua ? 'aunt' : 'uncle'} linked yet.`),
            };
        }
        if (/(dada|दादा|dadi|दादी|grandfather|grandmother)/i.test(msg)) {
            const wantDadi = /(dadi|दादी|grandmother)/i.test(msg);
            const gp1 = fatherRec?.parentId ? byId.get(fatherRec.parentId) : (motherRec?.parentId ? byId.get(motherRec.parentId) : null);
            const gp2 = gp1 ? (gp1.spouseId ? byId.get(gp1.spouseId) : activeMembers.find((x) => x.spouseId === gp1.id)) || null : null;
            const gp = [gp1, gp2].find((g) => g && (wantDadi ? g.gender === 'F' : g.gender !== 'F'));
            const gpName = gp ? toTitle(gp.fullName) : (!wantDadi && fatherRec?.fatherName ? toTitle(fatherRec.fatherName) : '');
            return {
                text: gpName
                    ? (isHi ? `${wantDadi ? 'आपकी दादी' : 'आपके दादा'} का नाम **${gpName}** है।` : `Your ${wantDadi ? 'grandmother' : 'grandfather'} is **${gpName}**.`)
                    : (isHi ? `वंशावली में आपकी ${wantDadi ? 'दादी' : 'दादा'} अभी लिंक नहीं हैं।` : `Grandparent not linked yet.`),
            };
        }
        if (/(mata|माता|माँ|maa|mother)/i.test(msg)) {
            return { text: motherName ? (isHi ? `आपकी माता का नाम **${motherName}** है।` : `Your mother's name is **${motherName}**.`) : (isHi ? 'आपकी माता का नाम अभी वंशावली में लिंक नहीं है।' : 'Mother not linked yet.') };
        }
        if (/(pita|पिता|father)/i.test(msg)) {
            return { text: fatherName ? (isHi ? `आपके पिता का नाम **${fatherName}** है।` : `Your father's name is **${fatherName}**.`) : (isHi ? 'पिता का नाम दर्ज नहीं है।' : 'Father name not recorded.') };
        }
        if (/(bhai|भाई|brother|bahan|बहन|sister)/i.test(msg)) {
            if (!siblings.length)
                return { text: isHi ? 'वंशावली में आपके भाई-बहन अभी लिंक नहीं हैं।' : 'No siblings linked yet.' };
            const lines = [
                brothers.length ? `${isHi ? 'भाई' : 'Brothers'}: **${brothers.map((b) => `${toTitle(b.fullName)}${b.age ? ` (${b.age} वर्ष)` : ''}`).join(', ')}**` : `${isHi ? 'भाई' : 'Brothers'}: ${isHi ? 'कोई दर्ज नहीं' : 'None'}`,
                sisters.length ? `${isHi ? 'बहनें' : 'Sisters'}: **${sisters.map((s) => `${toTitle(s.fullName)}${s.age ? ` (${s.age} वर्ष)` : ''}`).join(', ')}**` : '',
            ].filter(Boolean);
            return { text: lines.join('\n') };
        }
        if (/(bacch|बच्च|son|daughter|child|beta|beti|बेटा|बेटी)/i.test(msg)) {
            return {
                text: kids.length
                    ? `${isHi ? 'आपके बच्चे:' : 'Your children:'}\n${kids.map((k) => `• **${toTitle(k.fullName)}** (${k.gender === 'F' ? (isHi ? 'पुत्री' : 'Daughter') : (isHi ? 'पुत्र' : 'Son')}${k.age ? `, ${k.age} वर्ष` : ''})`).join('\n')}`
                    : (isHi ? 'वंशावली में आपके बच्चे अभी लिंक नहीं हैं।' : 'No children linked yet.'),
            };
        }
        if (/(patni|पत्नी|wife|spouse|जीवनसाथी)/i.test(msg)) {
            const sp = spouseRec ? toTitle(spouseRec.fullName) : String(self.spouseName || '').trim();
            return { text: sp ? (isHi ? `आपकी जीवनसाथी: **${sp}**।` : `Your spouse: **${sp}**.`) : (isHi ? 'प्रोफ़ाइल/वंशावली में पत्नी अभी लिंक नहीं हैं।' : 'Spouse not linked yet.') };
        }
        if (/(vyapar|vayapar|business|dukan|व्यापार|व्यवसाय)/i.test(msg)) {
            return { text: bizList ? (isHi ? `आपका व्यवसाय: **${bizList}**।` : `Your business: **${bizList}**.`) : (isHi ? 'प्रोफ़ाइल में अभी कोई व्यवसाय दर्ज नहीं है।' : 'No business linked yet.') };
        }
        if (/(naam|name|नाम)/i.test(msg)) {
            return { text: isHi ? `आपका नाम **${toTitle(self.fullName)}** (ID: **${memberCode}**, गोत्र: ${self.paternalGotra || '—'}) है।` : `Your name is **${toTitle(self.fullName)}** (ID: **${memberCode}**).` };
        }
        if (/(\bid\b|आईडी|member\s*code|डिजिटल\s*id)/i.test(msg)) {
            return { text: isHi ? `आपकी समाज डिजिटल ID: **${memberCode}**` : `Your Samaj Digital ID: **${memberCode}**` };
        }
    }
    const spouseDisplay = spouseRec ? toTitle(spouseRec.fullName) : (String(self.spouseName || '').trim() ? toTitle(self.spouseName) : '');
    const lines = [
        `👤 **${toTitle(self.fullName)}** • **${memberCode}** (${self.paternalGotra || '—'}${self.nativeVillage ? `, ${toTitle(self.nativeVillage)}` : ''})`,
        fatherName || motherName ? `👪 ${fatherName ? `पिता: **${fatherName}**` : ''}${fatherName && motherName ? ' • ' : ''}${motherName ? `माता: **${motherName}**` : ''}` : '',
        spouseDisplay ? `💍 जीवनसाथी: **${spouseDisplay}**` : '',
        brothers.length || sisters.length ? `🤝 ${brothers.length ? `भाई: ${brothers.map((b) => toTitle(b.fullName)).join(', ')}` : ''}${brothers.length && sisters.length ? ' • ' : ''}${sisters.length ? `बहन: ${sisters.map((s) => toTitle(s.fullName)).join(', ')}` : ''}` : '',
        kids.length ? `🧒 बच्चे: ${kids.map((k) => toTitle(k.fullName)).join(', ')}` : '',
        city || bizList ? `💼 ${city ? `शहर: **${city}**` : ''}${city && bizList ? ' • ' : ''}${bizList ? `व्यापार: **${bizList}**` : ''}` : '',
        userRec?.phoneNumber ? `📞 मोबाइल: ${userRec.phoneNumber}` : '',
        missing.length ? `⚠️ **अधूरी जानकारी (${missing.length}):** ${missing.join(', ')}` : '✅ आपकी मुख्य जानकारी पूर्ण है!',
    ].filter(Boolean);
    return { text: lines.join('\n') };
}
function tryBuildAddMemberCard(msg, history, activeMembers, userById, locData, scope, isHi) {
    if (!/(?:\badd\b|jodo|जोड़)/i.test(msg))
        return null;
    const toTitle = (s) => String(s || '').trim().toLowerCase().replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
    const escapeRe = (v) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Only inherit context from non-add turns since the previous add attempt so stale "meri beti"/"add karo" history never leaks into a new command
    const allUserHistory = history.filter((h) => h.sender === 'user').map((h) => h.text || '');
    const prevUserMsgs = [];
    for (let i = allUserHistory.length - 1; i >= 0 && prevUserMsgs.length < 2; i--) {
        if (/(?:\badd\b|jodo|जोड़)/i.test(allUserHistory[i]))
            break;
        prevUserMsgs.unshift(allUserHistory[i]);
    }
    const recentCtx = `${prevUserMsgs.join(' ')} ${msg}`;
    const phone = (0, adminKycStorage_1.cleanPhoneNum)((msg.match(/\b\d{10}\b/) || [])[0] || '');
    const ageMatch = msg.match(/(?:age|umr[a]?|umar|उम्र)[^0-9]{0,12}(\d{1,3})|\b(\d{1,3})\s*(?:saal|साल|वर्ष)\b/i);
    const age = ageMatch ? parseInt(ageMatch[1] || ageMatch[2], 10) : undefined;
    const words = msg.replace(/[,\-?!.|"']/g, ' ').split(/\s+/).filter(Boolean);
    const isGotraMatch = (g, w) => [g.nameEn.toLowerCase(), g.nameHi.toLowerCase()].includes(w.toLowerCase()) || (0, types_1.toBilingualConsonantSkeleton)(g.nameEn) === (0, types_1.toBilingualConsonantSkeleton)(w);
    const isVillageMatch = (v, w) => [v.nameEn.toLowerCase(), v.nameHi.toLowerCase()].includes(w.toLowerCase()) || (/[\u0900-\u097F]/.test(w) && (0, types_1.toBilingualConsonantSkeleton)(v.nameEn) === (0, types_1.toBilingualConsonantSkeleton)(w));
    const matchedGotra = locData.gotras.find((g) => words.some((w) => isGotraMatch(g, w)));
    const matchedVillage = locData.villages.find((v) => words.some((w) => isVillageMatch(v, w)));
    const matchedLocTokens = words.filter((w) => (matchedGotra && isGotraMatch(matchedGotra, w)) || (matchedVillage && isVillageMatch(matchedVillage, w)));
    // Find spouse or parent context from current message or immediately prior question (e.g. "motaramji ki patni" -> "add karo shanti devi rathore santhu", "meri beti" -> selfMember)
    const spouseCtx = recentCtx.match(/([A-Za-z\u0900-\u097F]{3,})\s+(?:k[aei]|के|की|का)\s+(?:patni|पत्नी|wife)/i);
    const childCtx = recentCtx.match(/([A-Za-z\u0900-\u097F]{3,})\s+(?:k[aei]|के|की|का)\s+(?:putr[a]?|पुत्र|bet[aei]|बेटा|बेटी|son|daughter)/i);
    const pool = scope.isAdmin ? activeMembers : activeMembers.filter((m) => scope.familyIds.has(m.id));
    const findMember = (q) => q ? pool.find((m) => (m.fullName || '').toLowerCase().includes(q.toLowerCase()) || (0, types_1.toBilingualConsonantSkeleton)(m.fullName).includes((0, types_1.toBilingualConsonantSkeleton)(q))) : undefined;
    const spouseTarget = spouseCtx && !/^(mer[aei]|apn[aei])$/i.test(spouseCtx[1]) ? findMember(spouseCtx[1]) : undefined;
    const isSelfChild = /(?:mer[aei]|apn[aei]|my)\s+(?:bet[aei]|बेटा|बेटी|putr[ai]?|पुत्र|पुत्री|son|daughter|bacch[aei]?)/i.test(recentCtx);
    const explicitFather = childCtx && !/^(mer[aei]|apn[aei])$/i.test(childCtx[1]) ? findMember(childCtx[1]) : undefined;
    const fatherTarget = explicitFather || (!spouseTarget && isSelfChild ? scope.selfMember || undefined : undefined);
    const extractName = (src) => {
        let s = src
            .replace(/\b\d{10}\b/g, ' ')
            .replace(/(?:age|umr[a]?|umar|उम्र)[^0-9]{0,12}\d{1,3}|\b\d{1,3}\s*(?:saal|साल|वर्ष)\b/gi, ' ')
            .replace(/\b(add|karo|karp|krdo|kardo|kro|karna|karne|karni|karva|karwa|kr|kar|do|hai|he|hu|hoon|meri|mera|mere|apni|apna|apne|my|kaka|chacha|kaki|chachi|tau|mama|bua|dada|dadi|jodo|jod|jodna|dalo|daalo|likho|banao|new|nayi|naya|member|sadasya|patni|wife|putr|putri|beta|beti|son|daughter|naam|name|ko|ki|ka|ke|se|plz|pls|please)\b/gi, ' ')
            .replace(/(?:नया|नई|सदस्य|जोड़ो|जोड़ना|जोड़|करो|करना|मेरी|मेरा|मेरे|अपनी|काका|चाचा|काकी|चाची|पत्नी|पुत्र|पुत्री|बेटा|बेटी|नाम|की|के|का|को|है|हैं)/g, ' ');
        if (spouseTarget && spouseCtx?.[1])
            s = s.replace(new RegExp(escapeRe(spouseCtx[1]), 'gi'), ' ');
        if (childCtx?.[1] && !/^(mer[aei]|apn[aei])$/i.test(childCtx[1]))
            s = s.replace(new RegExp(escapeRe(childCtx[1]), 'gi'), ' ');
        for (const tok of matchedLocTokens)
            s = s.replace(new RegExp(`(?:^|\\s)${escapeRe(tok)}(?=\\s|$)`, 'gi'), ' ');
        if (matchedGotra)
            s = s.replace(new RegExp(`(?:${escapeRe(matchedGotra.nameEn)}|${escapeRe(matchedGotra.nameHi)})`, 'gi'), ' ');
        if (matchedVillage)
            s = s.replace(new RegExp(`(?:${escapeRe(matchedVillage.nameEn)}|${escapeRe(matchedVillage.nameHi)})`, 'gi'), ' ');
        return toTitle(s.replace(/[,\-?!.|"']/g, ' ').replace(/\s+/g, ' ').trim());
    };
    let finalName = extractName(msg);
    if (finalName.length < 2 && prevUserMsgs.length > 0) {
        for (let i = prevUserMsgs.length - 1; i >= 0; i--) {
            const prev = prevUserMsgs[i];
            if (!/(?:\badd\b|jodo|जोड़|\bpatni\b|\bkaki\b)/i.test(prev) && /(?:name|naam|नाम|\bhe\b|\bhai\b|^[A-Za-z\u0900-\u097F\s]{2,25}$)/i.test(prev)) {
                const cand = extractName(prev);
                if (cand.length >= 2) {
                    finalName = cand;
                    break;
                }
            }
        }
    }
    if (finalName.length < 2)
        return null;
    const isFemale = Boolean(spouseTarget) || /(devi|देवी|ben|बेन|kumari|कुमारी|bai|बाई|beti|बेटी|putri|पुत्री|daughter|patni|पत्नी|wife)/i.test(recentCtx);
    const resolvedGotra = matchedGotra?.nameEn || fatherTarget?.paternalGotra || spouseTarget?.paternalGotra || '';
    const resolvedVillage = matchedVillage?.nameEn || fatherTarget?.nativeVillage || spouseTarget?.nativeVillage || '';
    const resolvedGuardian = fatherTarget ? toTitle(fatherTarget.fullName) : '';
    const dupMatch = activeMembers.find((m) => (0, adminKycStorage_1.isSameMemberIdentity)({ ...m, phone: m.userId ? (0, adminKycStorage_1.cleanPhoneNum)(userById.get(m.userId)?.phoneNumber) : '' }, { name: finalName, fatherName: resolvedGuardian || (spouseTarget ? toTitle(spouseTarget.fullName) : ''), village: resolvedVillage, gotra: resolvedGotra, phone }));
    return {
        text: dupMatch
            ? (isHi ? `⚠️ "${dupMatch.fullName}" पहले से दर्ज हैं — आप नीचे से इन्हें एडिट कर सकते हैं।` : `⚠️ "${dupMatch.fullName}" already exists.`)
            : (isHi ? `नया सदस्य विवरण तैयार है — कृपया पुष्टि करें:` : `Confirm new member details:`),
        actionCard: {
            type: 'ADD_MEMBER_CONFIRMATION',
            memberName: finalName,
            payload: {
                name: finalName,
                guardianName: resolvedGuardian,
                ...(fatherTarget ? { parentId: fatherTarget.id } : {}),
                ...(spouseTarget ? { spouseId: spouseTarget.id, spouseName: toTitle(spouseTarget.fullName) } : {}),
                gotra: resolvedGotra,
                village: resolvedVillage,
                district: fatherTarget?.nativeDistrict || '',
                city: fatherTarget?.currentCity || spouseTarget?.currentCity || '',
                phone,
                gender: isFemale ? 'F' : 'M',
                ...(age && age > 0 ? { age } : {}),
                ...(dupMatch ? {
                    duplicateOf: {
                        id: dupMatch.id,
                        name: dupMatch.fullName,
                        guardianName: dupMatch.fatherName || '',
                        gotra: dupMatch.paternalGotra || '',
                        village: dupMatch.nativeVillage || '',
                    },
                } : {}),
            },
        },
    };
}
function runRuleFallback(msg, activeMembers, userById, allBusinesses, locData, matList, allNotices, scope, isAdmin, isHi, history = []) {
    const addCard = tryBuildAddMemberCard(msg, history, activeMembers, userById, locData, scope, isHi);
    if (addCard)
        return addCard;
    const selfReply = tryAnswerSelfOrFamily(msg, activeMembers, userById, allBusinesses, scope, isHi);
    if (selfReply)
        return selfReply;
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
    if (/^(hi+|hello+|hey+|hlo|namaste|नमस्ते|प्रणाम|राम\s*राम|ram\s*ram|जय\s*(?:श्री|साँवला|सांवला)[^a-z0-9]{0,12})[!.\s?]*$/i.test(msg)) {
        return {
            text: isHi
                ? 'जय साँवलाजी री! 🙏 मैं **सारथी** हूँ — श्री घाँची समाज का AI सहायक। बताइए, सदस्य, परिवार, व्यापार, गाँव या विवाह से जुड़ी क्या मदद करूँ?'
                : 'Jai Sanwlaji Ri! 🙏 I am **Sarthi**, your Ghanchi Samaj AI assistant. How can I help you today?',
        };
    }
    if (/^(?:(?:aapka|apka|tumhara|your)\s+(?:name|naam|नाम)|who\s+are\s+you|aap\s+kaun\s*(?:ho|hai|hain)?|आप\s*कौन\s*(?:हैं|हो)|तुम्हारा\s*नाम)[\s?]*$/i.test(msg)) {
        return {
            text: isHi
                ? 'मैं **सारथी** हूँ — श्री क्षत्रिय घाँची समाज ऐप का AI सहायक।'
                : 'I am **Sarthi**, the AI Assistant for Shree Kshatriya Ghanchi Samaj App.',
        };
    }
    const recentHistoryText = history.slice(-6).map((h) => h?.text || '').join(' ');
    const combinedSearchText = `${msg} ${recentHistoryText}`.trim();
    const [allMembers, allUsers, allRelations, allBusinesses, directoryBusinesses, locData, matList, allNotices] = await Promise.all([
        db_1.db.select().from(schema_1.memberProfiles),
        db_1.db.select().from(schema_1.users),
        db_1.db.select().from(schema_1.familyRelations),
        db_1.db.select().from(schema_1.memberBusinesses),
        storage_1.storage.getAllBusinesses(),
        locationStorage_1.locationStorage.getAllLocations(),
        storage_1.storage.getMatrimonialProfiles(),
        db_1.db.select().from(schema_1.announcements).orderBy((0, drizzle_orm_1.desc)(schema_1.announcements.createdAt)),
    ]);
    const activeMembers = allMembers.filter((m) => !/(admin|एडमिन)/i.test(m.fullName || ''));
    const userById = new Map(allUsers.map((u) => [u.id, u]));
    const scope = computeOwnFamilyScope(allMembers, allUsers, allRelations, actorRole, actorUserId, actorPhone);
    const directUpdateCard = tryBuildSelfUpdateCard(msg, history, activeMembers, scope, isHi);
    if (directUpdateCard)
        return directUpdateCard;
    const directBizOrTreeReply = tryAnswerBusinessOrTreeQuery(msg, history, activeMembers, allBusinesses, directoryBusinesses, locData, scope, isHi);
    if (directBizOrTreeReply)
        return directBizOrTreeReply;
    const directSelfReply = tryAnswerSelfOrFamily(msg, activeMembers, userById, allBusinesses, scope, isHi);
    if (directSelfReply)
        return directSelfReply;
    if (!/(?:ननिहाल|nanihal|naniyal)/i.test(msg)) {
        const fastAdd = tryBuildAddMemberCard(msg, history, activeMembers, userById, locData, scope, isHi);
        const p = fastAdd?.actionCard?.payload;
        if (fastAdd && (scope.isAdmin || p?.parentId || p?.spouseId))
            return fastAdd;
    }
    const contextText = buildLiveContext(combinedSearchText, activeMembers, userById, allBusinesses, directoryBusinesses, locData, matList, allNotices, scope);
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
            if (ai.intent === 'UPDATE_PROFILE' && ai.updates && typeof ai.updates === 'object') {
                const cleanUpdates = {};
                if (ai.updates.age)
                    cleanUpdates.age = parseInt(String(ai.updates.age), 10);
                if (ai.updates.bloodGroup)
                    cleanUpdates.bloodGroup = String(ai.updates.bloodGroup).trim();
                if (ai.updates.education)
                    cleanUpdates.education = String(ai.updates.education).trim();
                if (ai.updates.city)
                    cleanUpdates.city = String(ai.updates.city).trim();
                if (ai.updates.motherGotra)
                    cleanUpdates.motherGotra = String(ai.updates.motherGotra).trim();
                if (ai.updates.occupation)
                    cleanUpdates.occupation = String(ai.updates.occupation).trim();
                const target = (ai.memberId && activeMembers.find((m) => m.id === ai.memberId))
                    || (ai.memberName && activeMembers.find((m) => (m.fullName || '').toLowerCase().includes(String(ai.memberName).toLowerCase())))
                    || (/(mer[aei]|my|apn[aei]|मेरी|मेरा)/i.test(msg) ? scope.selfMember : null);
                if (target && !scope.isAdmin && !scope.familyIds.has(target.id)) {
                    return { text: isHi ? `🔒 आप केवल अपने परिवार की जानकारी अपडेट कर सकते हैं।` : `🔒 You can only update your own family.` };
                }
                if (target && Object.keys(cleanUpdates).length > 0) {
                    return {
                        text: ai.reply || (isHi ? `"${target.fullName}" की जानकारी अपडेट करने की पुष्टि करें:` : `Confirm update for "${target.fullName}":`),
                        actionCard: {
                            type: 'UPDATE_PROFILE_CONFIRMATION',
                            memberId: target.id,
                            memberName: target.fullName,
                            payload: { memberId: target.id, memberName: target.fullName, ...cleanUpdates },
                        },
                    };
                }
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
    return runRuleFallback(msg, activeMembers, userById, allBusinesses, locData, matList, allNotices, scope, isAdmin, isHi, history);
}
async function executeAiAction(action, payload, actorRole, actorUserId, actorPhone, actorName) {
    const scope = await resolveActorFamilyScope(actorRole, actorUserId, actorPhone);
    if (action === 'ADD_MEMBER') {
        if (!payload?.name?.trim())
            throw new Error('सदस्य का नाम आवश्यक है।');
        assertCanMutateFamilyTargets(scope, [payload?.parentId, payload?.spouseId]);
        const created = await storage_1.storage.createAdminMember({
            ...payload,
            actorRole,
            actorName,
            addedBy: actorName ? `AI सारथी (${actorName})` : 'AI सारथी',
        });
        if ((0, adminKycStorage_1.isUuid)(payload?.spouseId) && created?.id) {
            await storage_1.storage.linkFamilySpouse(created.id, payload.spouseId, 'Married').catch(() => { });
        }
        return { message: `✅ "${created.name}" सफलतापूर्वक डेटाबेस में जोड़ दिए गए हैं!`, data: created };
    }
    if (action === 'UPDATE_PROFILE') {
        const memberId = payload?.memberId;
        if (!(0, adminKycStorage_1.isUuid)(memberId))
            throw new Error('वैध सदस्य ID नहीं मिली।');
        assertCanMutateFamilyTargets(scope, [memberId]);
        await storage_1.storage.updateAdminMember(memberId, { ...payload, actorRole });
        return { message: `✅ "${payload?.memberName || 'सदस्य'}" की जानकारी सफलतापूर्वक अपडेट हो गई है!`, data: { memberId, ...payload } };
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
