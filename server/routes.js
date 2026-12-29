"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerRoutes = registerRoutes;
const http_1 = require("http");
const storage_1 = require("./storage");
const locationStorage_1 = require("./locationStorage");
const chatRelayStorage_1 = require("./chatRelayStorage");
const aiAssistantService_1 = require("./aiAssistantService");
const otpService_1 = require("./otpService");
const legalPages_1 = require("./legalPages");
async function registerRoutes(app) {
    // [GSA-SRV-B-ROUTES-01: API Endpoints]
    // API Auth Send Real 4-Digit OTP (Email / WhatsApp)
    app.post("/api/auth/send-otp", async (req, res) => {
        try {
            const { type, target } = req.body || {};
            const channel = type === "email" ? "email" : "whatsapp";
            await (0, otpService_1.issueRealOtp)(channel, String(target || ""));
            res.json({ success: true, message: channel === "email" ? "ईमेल पर 4-अंकीय OTP भेज दिया गया है।" : "WhatsApp पर 4-अंकीय OTP भेज दिया गया है।" });
        }
        catch (err) {
            res.status(400).json({ success: false, error: err.message || "OTP भेजने में समस्या आई।" });
        }
    });
    // API Auth Verify Real 4-Digit OTP & Login/Auto-Register User in DB
    app.post("/api/auth/verify-otp", async (req, res) => {
        try {
            const { type, target, otp, ref } = req.body || {};
            const channel = type === "email" ? "email" : "whatsapp";
            (0, otpService_1.verifyRealOtp)(channel, String(target || ""), String(otp || ""));
            const user = await storage_1.storage.findOrCreateUserByAuth(channel, String(target || ""));
            if (ref && channel === "whatsapp" && user?.kycStatus !== "verified") {
                storage_1.storage.createVouchRequest(String(target || ""), user?.name || "नया सदस्य", "", String(ref)).catch(() => { });
            }
            return res.json({ success: true, user });
        }
        catch (err) {
            return res.status(401).json({ success: false, error: err.message || "अमान्य OTP।" });
        }
    });
    // API Auth Get Current User info by phone, email or memberId
    app.get("/api/auth/current-user", async (req, res) => {
        try {
            const contact = (req.query.phone || req.query.email || req.query.id);
            if (!contact) {
                return res.status(400).json({ success: false, error: "Identifier required" });
            }
            const memberInfo = await storage_1.storage.getMemberByContact(contact);
            if (memberInfo) {
                return res.json({ success: true, user: memberInfo });
            }
            res.json({ success: false, error: "Member profile not found" });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    // Self-service Account Deactivation, Deletion & Play Store Public Legal URLs
    app.post("/api/auth/account/deactivate", async (req, res) => {
        try {
            const id = String(req.body?.id || "");
            if (!id || id === "admin-1") {
                return res.status(400).json({ success: false, error: "वैध सदस्य ID आवश्यक है।" });
            }
            const data = await storage_1.storage.setMemberActive(id, false);
            res.json({ success: true, data });
        }
        catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });
    app.delete("/api/auth/account", async (req, res) => {
        try {
            const id = String(req.body?.id || req.query?.id || "");
            if (!id || id === "admin-1") {
                return res.status(400).json({ success: false, error: "वैध सदस्य ID आवश्यक है।" });
            }
            const deleted = await storage_1.storage.deleteMember(id);
            res.json({ success: deleted });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.get("/privacy-policy", (_req, res) => res.type("html").send(legalPages_1.PRIVACY_POLICY_HTML));
    app.get("/delete-account", (_req, res) => res.type("html").send(legalPages_1.DELETE_ACCOUNT_HTML));
    app.get("/child-safety", (_req, res) => res.type("html").send(legalPages_1.CHILD_SAFETY_HTML));
    app.post("/api/safety-report", (req, res) => {
        const { reporterId, category, details } = req.body || {};
        console.warn(`[SAFETY REPORT] reporter=${reporterId || "guest"} category=${category || "concern"} details=${String(details || "").slice(0, 500)}`);
        res.json({ success: true, message: "आपकी शिकायत दर्ज कर ली गई है।" });
    });
    // API Community Real-time Stats
    app.get("/api/community/stats", async (_req, res) => {
        try {
            const stats = await storage_1.storage.getCommunityStats();
            res.json({ success: true, stats });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.get("/api/members/pass/:id", async (req, res) => {
        try {
            const viewerId = String(req.headers["x-actor-id"] || req.query.viewerId || "").trim();
            const pass = await storage_1.storage.getPublicMemberPass(req.params.id, viewerId);
            if (!pass) {
                return res.status(404).json({ success: false, error: "डिजिटल ID पास रिकॉर्ड नहीं मिला।" });
            }
            res.json({ success: true, pass });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    // API Directory Search
    app.get("/api/members", async (req, res) => {
        try {
            const query = req.query.q;
            const gotra = req.query.gotra;
            const members = await storage_1.storage.getMemberProfiles(query, gotra);
            res.json({ success: true, count: members.length, data: members });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    const actorFromReq = (req) => ({
        role: String(req.headers["x-actor-role"] || req.body?.actorRole || "member"),
        userId: req.headers["x-actor-id"] ? String(req.headers["x-actor-id"]) : req.body?.actorUserId ? String(req.body.actorUserId) : undefined,
        phone: req.headers["x-actor-phone"] ? String(req.headers["x-actor-phone"]) : req.body?.actorPhone ? String(req.body.actorPhone) : undefined,
        name: req.headers["x-actor-name"] ? decodeURIComponent(String(req.headers["x-actor-name"])) : req.body?.actorName ? String(req.body.actorName) : undefined,
    });
    // API Matrimonial Profiles
    app.get("/api/matrimony", async (req, res) => {
        try {
            const includeHidden = req.query.includeHidden === "1";
            let profiles = await storage_1.storage.getMatrimonialProfiles(includeHidden);
            if (includeHidden) {
                const actor = actorFromReq(req);
                const scope = await (0, aiAssistantService_1.resolveActorFamilyScope)(actor.role, actor.userId, actor.phone);
                profiles = profiles.filter((p) => p.availableForMarriage !== false || scope.isAdmin || scope.familyIds.has(p.memberId));
            }
            res.json({ success: true, count: profiles.length, data: profiles });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.post("/api/matrimony", async (req, res) => {
        try {
            const profile = await storage_1.storage.createMatrimonialProfile(req.body);
            res.json({ success: true, data: profile });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    const withMatrimonyAuth = async (req, res, fn) => {
        try {
            const actor = actorFromReq(req);
            const existing = await storage_1.storage.getMatrimonialProfileById(req.params.id);
            if (!existing)
                return res.status(404).json({ success: false, error: "वैवाहिक प्रोफ़ाइल नहीं मिली।" });
            (0, aiAssistantService_1.assertCanMutateFamilyTargets)(await (0, aiAssistantService_1.resolveActorFamilyScope)(actor.role, actor.userId, actor.phone), [existing.memberId]);
            res.json({ success: true, ...(await fn(actor)) });
        }
        catch (err) {
            res.status(err.message?.includes("केवल") || err.message?.includes("अपनी") ? 403 : 500).json({ success: false, error: err.message });
        }
    };
    app.put("/api/matrimony/:id", (req, res) => withMatrimonyAuth(req, res, async (actor) => ({ data: await storage_1.storage.updateMatrimonialProfile(req.params.id, { ...req.body, actorRole: actor.role }) })));
    app.delete("/api/matrimony/:id", (req, res) => withMatrimonyAuth(req, res, async () => { await storage_1.storage.deleteMatrimonialProfile(req.params.id); return {}; }));
    // API Family Tree
    app.get("/api/family-tree/:familyId", async (req, res) => {
        try {
            const { familyId } = req.params;
            const tree = await storage_1.storage.getFamilyTree(familyId);
            res.json({ success: true, data: tree });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.post("/api/family-tree", async (req, res) => {
        try {
            const actor = actorFromReq(req);
            const scope = await (0, aiAssistantService_1.resolveActorFamilyScope)(actor.role, actor.userId, actor.phone);
            const isSelfAdd = req.body?.relationType === "self";
            (0, aiAssistantService_1.assertCanMutateFamilyTargets)(scope, [req.body?.focusId, req.body?.parentId], isSelfAdd);
            const member = await storage_1.storage.addFamilyMember({ ...req.body, actorRole: actor.role, actorUserId: actor.userId, actorPhone: actor.phone, actorName: actor.name });
            res.json({ success: true, data: member });
        }
        catch (err) {
            const code = err.message?.includes("केवल") || err.message?.includes("अपनी") ? 403 : 500;
            res.status(code).json({ success: false, error: err.message });
        }
    });
    app.post("/api/family-tree/link-spouse", async (req, res) => {
        try {
            const actor = actorFromReq(req);
            const scope = await (0, aiAssistantService_1.resolveActorFamilyScope)(actor.role, actor.userId, actor.phone);
            const { memberId, partnerId, maritalStatus } = req.body || {};
            (0, aiAssistantService_1.assertCanMutateFamilyTargets)(scope, [memberId]);
            const result = await storage_1.storage.linkFamilySpouse(memberId, partnerId, maritalStatus);
            res.json({ success: true, data: result });
        }
        catch (err) {
            const code = err.message?.includes("केवल") || err.message?.includes("अपनी") ? 403 : 400;
            res.status(code).json({ success: false, error: err.message });
        }
    });
    app.post("/api/family-tree/unlink-spouse", async (req, res) => {
        try {
            const actor = actorFromReq(req);
            const scope = await (0, aiAssistantService_1.resolveActorFamilyScope)(actor.role, actor.userId, actor.phone);
            const { memberId, nextStatus } = req.body || {};
            (0, aiAssistantService_1.assertCanMutateFamilyTargets)(scope, [memberId]);
            const dbStatus = String(nextStatus || '').toLowerCase().includes('divorc') ? 'Divorced' : 'Never Married';
            const unlinked = await storage_1.storage.unlinkFamilySpouse(memberId, dbStatus);
            await storage_1.storage.updateFamilyMember(memberId, { maritalStatus: dbStatus });
            res.json({ success: true, data: { memberId, unlinked } });
        }
        catch (err) {
            const code = err.message?.includes("केवल") || err.message?.includes("अपनी") ? 403 : 400;
            res.status(code).json({ success: false, error: err.message });
        }
    });
    app.post("/api/family-tree/link-relation", async (req, res) => {
        try {
            const actor = actorFromReq(req);
            const scope = await (0, aiAssistantService_1.resolveActorFamilyScope)(actor.role, actor.userId, actor.phone);
            const { focusId, targetId, relationType, commonFatherName } = req.body || {};
            (0, aiAssistantService_1.assertCanMutateFamilyTargets)(scope, [focusId]);
            const result = await storage_1.storage.linkFamilyRelation(focusId, targetId, relationType, commonFatherName);
            res.json({ success: true, data: result });
        }
        catch (err) {
            const code = err.message?.includes("केवल") || err.message?.includes("अपनी") ? 403 : 400;
            res.status(code).json({ success: false, error: err.message });
        }
    });
    app.put("/api/family-tree/:id", async (req, res) => {
        try {
            const { id } = req.params;
            const actor = actorFromReq(req);
            const scope = await (0, aiAssistantService_1.resolveActorFamilyScope)(actor.role, actor.userId, actor.phone);
            (0, aiAssistantService_1.assertCanMutateFamilyTargets)(scope, [id]);
            const updated = await storage_1.storage.updateFamilyMember(id, { ...req.body, actorRole: actor.role });
            res.json({ success: true, data: updated });
        }
        catch (err) {
            const code = err.message?.includes("केवल") || err.message?.includes("अपनी") ? 403 : 500;
            res.status(code).json({ success: false, error: err.message });
        }
    });
    app.delete("/api/family-tree/:id", async (req, res) => {
        try {
            const { id } = req.params;
            const actor = actorFromReq(req);
            const scope = await (0, aiAssistantService_1.resolveActorFamilyScope)(actor.role, actor.userId, actor.phone);
            (0, aiAssistantService_1.assertCanMutateFamilyTargets)(scope, [id]);
            const deleted = await storage_1.storage.deleteFamilyMember(id);
            res.json({ success: deleted });
        }
        catch (err) {
            const code = err.message?.includes("केवल") || err.message?.includes("अपनी") ? 403 : 500;
            res.status(code).json({ success: false, error: err.message });
        }
    });
    // API Real AI Chat & Action Execution
    app.post("/api/ai/chat", async (req, res) => {
        try {
            const { message, actorRole, language, history, actorUserId, actorPhone } = req.body || {};
            const result = await (0, aiAssistantService_1.processAiChat)(String(message || ""), String(actorRole || "member"), language === "en" ? "en" : "hi", Array.isArray(history) ? history : [], actorUserId ? String(actorUserId) : undefined, actorPhone ? String(actorPhone) : undefined);
            res.json({ success: true, ...result });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.post("/api/ai/execute", async (req, res) => {
        try {
            const actor = actorFromReq(req);
            const { action, payload } = req.body || {};
            const result = await (0, aiAssistantService_1.executeAiAction)(action, payload, actor.role, actor.userId, actor.phone, actor.name);
            res.json({ success: true, ...result });
        }
        catch (err) {
            const code = err.message?.includes("केवल") || err.message?.includes("Admin") ? 403 : 400;
            res.status(code).json({ success: false, error: err.message });
        }
    });
    // API AI Assistant Status Update Mutation (Legacy fallback)
    app.post("/api/update-marital-status", async (req, res) => {
        try {
            const { memberName, status } = req.body;
            if (!memberName || !status) {
                return res.status(400).json({ success: false, error: "memberName and status required" });
            }
            const updated = await storage_1.storage.updateMaritalStatus(memberName, status);
            res.json({ success: true, updated, memberName, status });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    // API Masked Aadhaar Verification
    app.post("/api/kyc/verify-aadhaar", async (req, res) => {
        try {
            const { userId, maskedAadhaar } = req.body;
            const result = await storage_1.storage.verifyAadhaar(userId || "user-1", maskedAadhaar || "XXXX-XXXX-1042");
            res.json({ success: true, data: result });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    // API Admin KYC Queue
    app.get("/api/admin/kyc-queue", async (req, res) => {
        try {
            const kycList = await storage_1.storage.getPendingKYC();
            res.json({ success: true, data: kycList });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.put("/api/admin/kyc-queue/:id", async (req, res) => {
        try {
            const { id } = req.params;
            const { status } = req.body; // 'verified' | 'rejected'
            const updated = await storage_1.storage.updateKYCStatus(id, status);
            res.json({ success: updated });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    // API Admin Members
    app.get("/api/businesses", async (_req, res) => {
        try {
            const data = await storage_1.storage.getAllBusinesses();
            res.json({ success: true, data });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.post("/api/businesses", async (req, res) => {
        try {
            const actor = actorFromReq(req);
            const result = await storage_1.storage.saveMemberBusiness({ ...req.body, actorRole: actor.role });
            res.json(result);
        }
        catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });
    app.put("/api/businesses/:id", async (req, res) => {
        try {
            const result = await storage_1.storage.saveMemberBusiness({ ...req.body, id: req.params.id });
            res.json(result);
        }
        catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });
    app.delete("/api/businesses/:id", async (req, res) => {
        try {
            const isExtra = req.query.extra === "1" || req.body?.isExtraShop === true;
            const deleted = await storage_1.storage.deleteMemberBusiness(req.params.id, isExtra);
            res.json({ success: deleted });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.patch("/api/admin/members/:id/active", async (req, res) => {
        try {
            const actorRole = String(req.headers["x-actor-role"] || req.body?.actorRole || "");
            if (actorRole !== "super_admin" && actorRole !== "admin") {
                return res.status(403).json({ success: false, error: "केवल Admin या Super Admin ही खाता स्थिति बदल सकता है।" });
            }
            const data = await storage_1.storage.setMemberActive(req.params.id, req.body?.isActive !== false);
            res.json({ success: true, data });
        }
        catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });
    app.post("/api/admin/businesses/consolidate", async (req, res) => {
        try {
            const actorRole = String(req.headers["x-actor-role"] || "");
            if (actorRole !== "super_admin" && actorRole !== "admin") {
                return res.status(403).json({ success: false, error: "केवल Admin या Super Admin ही मर्ज कर सकता है।" });
            }
            const result = await storage_1.storage.consolidateMultiShopMembers();
            res.json({ success: true, ...result });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.post("/api/admin/lineage/sync", async (req, res) => {
        try {
            if (req.headers["x-actor-role"] !== "super_admin") {
                return res.status(403).json({ success: false, error: "केवल Super Admin ही सिंक कर सकता है।" });
            }
            const result = await storage_1.storage.syncLinkedLineage();
            res.json({ success: true, ...result });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.get("/api/admin/members", async (req, res) => {
        try {
            const members = await storage_1.storage.getAdminMembers();
            res.json({ success: true, data: members });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.post("/api/admin/members", async (req, res) => {
        try {
            const actor = actorFromReq(req);
            const newMember = await storage_1.storage.createAdminMember({ ...req.body, actorRole: req.body?.actorRole || actor.role, actorName: req.body?.actorName || actor.name });
            res.json({ success: true, data: newMember });
        }
        catch (err) {
            const code = err.message?.includes("पहले से दर्ज") ? 409 : 500;
            res.status(code).json({ success: false, error: err.message });
        }
    });
    app.post("/api/admin/members/bulk-sync", async (req, res) => {
        try {
            if (req.headers["x-actor-role"] !== "super_admin") {
                return res.status(403).json({ success: false, error: "केवल Super Admin ही Bulk Excel अपलोड कर सकता है।" });
            }
            const actor = actorFromReq(req);
            const items = (Array.isArray(req.body?.items) ? req.body.items : []).map((x) => ({
                ...x,
                addedBy: x?.addedBy || (actor.name ? `Bulk Excel (${actor.name})` : 'Bulk Excel'),
            }));
            const result = await storage_1.storage.bulkSyncAdminMembers(items);
            res.json({ success: true, ...result });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.put("/api/admin/members/:id", async (req, res) => {
        try {
            const { id } = req.params;
            const updated = await storage_1.storage.updateAdminMember(id, req.body);
            if (!updated) {
                return res.status(404).json({ success: false, error: "Member not found" });
            }
            res.json({ success: true, data: updated });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.put("/api/admin/members/:id/role", async (req, res) => {
        try {
            if (req.body?.actorRole !== "super_admin") {
                return res.status(403).json({ success: false, error: "केवल Super Admin ही एडमिन बना या हटा सकता है।" });
            }
            const nextRole = req.body?.role === "admin" ? "admin" : "member";
            const data = await storage_1.storage.setMemberRole(req.params.id, nextRole);
            res.json({ success: true, data });
        }
        catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });
    app.delete("/api/admin/members/:id", async (req, res) => {
        try {
            if (req.headers["x-actor-role"] === "admin") {
                return res.status(403).json({ success: false, error: "केवल Super Admin ही सदस्य को हटा सकता है।" });
            }
            const { id } = req.params;
            const deleted = await storage_1.storage.deleteMember(id);
            res.json({ success: deleted });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    // Announcements CRUD (Synced between Admin Panel & Home Page)
    app.get("/api/announcements", async (_req, res) => {
        try {
            const rows = await storage_1.storage.getAnnouncements();
            res.json({ success: true, data: rows });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.post("/api/announcements", async (req, res) => {
        try {
            if (!req.body?.title?.trim())
                return res.status(400).json({ success: false, error: "Title required" });
            const created = await storage_1.storage.createAnnouncement(req.body);
            res.json({ success: true, data: created });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.put("/api/announcements/:id", async (req, res) => {
        try {
            if (!req.body?.title?.trim())
                return res.status(400).json({ success: false, error: "Title required" });
            const updated = await storage_1.storage.updateAnnouncement(req.params.id, req.body);
            if (!updated)
                return res.status(404).json({ success: false, error: "Announcement not found" });
            res.json({ success: true, data: updated });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.delete("/api/announcements/:id", async (req, res) => {
        try {
            await storage_1.storage.deleteAnnouncement(req.params.id);
            res.json({ success: true });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    // [GSA-SRV-B-VOUCH: Peer Vouch & Mobile-Locked Verification API Routes]
    app.get("/api/vouch/invite-info", async (req, res) => {
        try {
            const token = String(req.query.token || "").trim();
            const phone = req.query.phone ? String(req.query.phone) : undefined;
            const invite = await storage_1.storage.getInviteByToken(token, phone);
            if (!invite) {
                return res.status(404).json({ success: false, error: "यह आमंत्रण QR अमान्य या समाप्त हो चुका है।" });
            }
            res.json({ success: true, invite });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.post("/api/vouch/invite", async (req, res) => {
        try {
            const { guarantorPhone, targetPhone, targetName, targetVillage } = req.body;
            if (!guarantorPhone || !targetPhone) {
                return res.status(400).json({ success: false, error: "कृपया दोनों मोबाइल नंबर दर्ज करें।" });
            }
            const result = await storage_1.storage.createVouchInvite(guarantorPhone, targetPhone, targetName, targetVillage);
            res.json(result);
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.post("/api/vouch/request", async (req, res) => {
        try {
            const { requesterPhone, requesterName, requesterVillage, guarantorPhone } = req.body;
            if (!requesterPhone || !guarantorPhone) {
                return res.status(400).json({ success: false, error: "कृपया मोबाइल नंबर सही से दर्ज करें।" });
            }
            const result = await storage_1.storage.createVouchRequest(requesterPhone, requesterName, requesterVillage, guarantorPhone);
            res.json(result);
        }
        catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });
    app.get("/api/vouch/pending", async (req, res) => {
        try {
            const { phone } = req.query;
            if (!phone || typeof phone !== 'string') {
                return res.json({ success: true, data: [] });
            }
            const pending = await storage_1.storage.getPendingVouchRequestsForUser(phone);
            res.json({ success: true, data: pending });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.post("/api/vouch/respond", async (req, res) => {
        try {
            const { vouchId, action } = req.body;
            if (!vouchId || !action) {
                return res.status(400).json({ success: false, error: "अवैध अनुरोध।" });
            }
            const result = await storage_1.storage.respondToVouchRequest(vouchId, action);
            res.json(result);
        }
        catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });
    app.get("/api/vouch/audit/:memberId", async (req, res) => {
        try {
            const { memberId } = req.params;
            const audit = await storage_1.storage.getVerificationAudit(memberId);
            res.json({ success: true, data: audit });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    // [GSA-SRV-B-LOC: Patti / Para & Master Village Management Routes]
    app.get("/api/locations/villages", async (_req, res) => {
        try {
            const data = await locationStorage_1.locationStorage.getAllLocations();
            res.json({ success: true, data });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.post("/api/admin/pattis", async (req, res) => {
        try {
            res.json({ success: true, data: await locationStorage_1.locationStorage.createPatti(req.body) });
        }
        catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });
    app.put("/api/admin/pattis/:id", async (req, res) => {
        try {
            const data = await locationStorage_1.locationStorage.updatePatti(req.params.id, req.body);
            if (!data)
                return res.status(404).json({ success: false, error: "Patti not found" });
            res.json({ success: true, data });
        }
        catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });
    app.delete("/api/admin/pattis/:id", async (req, res) => {
        try {
            if (req.headers["x-actor-role"] !== "super_admin") {
                return res.status(403).json({ success: false, error: "केवल Super Admin ही पट्टी हटा सकता है।" });
            }
            res.json({ success: await locationStorage_1.locationStorage.deletePatti(req.params.id) });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.post("/api/admin/villages", async (req, res) => {
        try {
            res.json({ success: true, data: await locationStorage_1.locationStorage.createVillage(req.body) });
        }
        catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });
    app.put("/api/admin/villages/:id", async (req, res) => {
        try {
            const data = await locationStorage_1.locationStorage.updateVillage(req.params.id, req.body);
            if (!data)
                return res.status(404).json({ success: false, error: "Village not found" });
            res.json({ success: true, data });
        }
        catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });
    app.delete("/api/admin/villages/:id", async (req, res) => {
        try {
            if (req.headers["x-actor-role"] !== "super_admin") {
                return res.status(403).json({ success: false, error: "केवल Super Admin ही गाँव हटा सकता है।" });
            }
            res.json({ success: await locationStorage_1.locationStorage.deleteVillage(req.params.id) });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.post("/api/admin/gotras", async (req, res) => {
        try {
            res.json({ success: true, data: await locationStorage_1.locationStorage.createGotra(req.body) });
        }
        catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });
    app.put("/api/admin/gotras/:id", async (req, res) => {
        try {
            const data = await locationStorage_1.locationStorage.updateGotra(req.params.id, req.body);
            if (!data)
                return res.status(404).json({ success: false, error: "Gotra not found" });
            res.json({ success: true, data });
        }
        catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });
    app.delete("/api/admin/gotras/:id", async (req, res) => {
        try {
            if (req.headers["x-actor-role"] !== "super_admin") {
                return res.status(403).json({ success: false, error: "केवल Super Admin ही गोत्र हटा सकता है।" });
            }
            res.json({ success: await locationStorage_1.locationStorage.deleteGotra(req.params.id) });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    // API Phone-First Chat Relay (Delivery -> Immediate Delete)
    app.get("/api/chat/inbox", async (req, res) => {
        try {
            const identity = await (0, chatRelayStorage_1.resolveChatIdentity)(actorFromReq(req));
            if (!identity)
                return res.status(401).json({ success: false, error: "चैट के लिए कृपया लॉगिन करें।" });
            const rows = await chatRelayStorage_1.chatRelayStorage.pullInbox(identity.chatId);
            res.json({ success: true, myChatId: identity.chatId, data: rows });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.post("/api/chat/send", async (req, res) => {
        try {
            const identity = await (0, chatRelayStorage_1.resolveChatIdentity)(actorFromReq(req));
            if (!identity)
                return res.status(401).json({ success: false, error: "संदेश भेजने के लिए कृपया लॉगिन करें।" });
            const { receiverId, body, clientMsgId } = req.body || {};
            const row = await chatRelayStorage_1.chatRelayStorage.enqueueMessage({
                senderId: identity.chatId,
                senderName: identity.senderName,
                senderAvatar: identity.senderAvatar,
                receiverId: String(receiverId || ""),
                body: String(body || ""),
                clientMsgId: String(clientMsgId || ""),
            });
            res.json({ success: true, myChatId: identity.chatId, data: row });
        }
        catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });
    app.post("/api/chat/ack", async (req, res) => {
        try {
            const identity = await (0, chatRelayStorage_1.resolveChatIdentity)(actorFromReq(req));
            if (!identity)
                return res.status(401).json({ success: false, error: "Unauthorized" });
            const deleted = await chatRelayStorage_1.chatRelayStorage.ackDelivered(identity.chatId, req.body?.ids || []);
            res.json({ success: true, deleted });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.get("/api/app-version", (_req, res) => {
        res.json({
            success: true,
            latestVersionCode: Number(process.env.LATEST_APP_VERSION_CODE || 7),
            latestVersionName: process.env.LATEST_APP_VERSION_NAME || "1.0.6",
            playStoreUrl: "https://play.google.com/store/apps/details?id=in.kshatriyaghanchi.app",
            testerGroupUrl: "https://groups.google.com/g/ghanchi-samaj-app-testers",
            testerOptInUrl: "https://play.google.com/apps/testing/in.kshatriyaghanchi.app",
        });
    });
    const httpServer = (0, http_1.createServer)(app);
    return httpServer;
}
