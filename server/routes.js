"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerRoutes = registerRoutes;
const http_1 = require("http");
const storage_1 = require("./storage");
async function registerRoutes(app) {
    // [GSA-SRV-B-ROUTES-01: API Endpoints]
    // API Auth Send OTP (Email / WhatsApp)
    app.post("/api/auth/send-otp", async (req, res) => {
        try {
            const { type, target } = req.body;
            console.log(`[Auth API] Sending ${type} OTP to ${target}`);
            res.json({ success: true, message: `OTP sent successfully to ${target}`, demoOtp: "123456" });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    // API Auth Verify OTP
    app.post("/api/auth/verify-otp", async (req, res) => {
        try {
            const { type, target, otp } = req.body;
            if (otp === "123456" || (otp && otp.length === 6)) {
                let memberInfo = null;
                if (target) {
                    memberInfo = await storage_1.storage.getMemberByContact(target);
                }
                if (memberInfo && memberInfo.fullName) {
                    return res.json({
                        success: true,
                        user: {
                            id: memberInfo.id,
                            name: memberInfo.fullName,
                            gotra: memberInfo.paternalGotra,
                            role: memberInfo.role || "member",
                            memberId: `GHS-${Math.floor(1000 + Math.random() * 9000)}`,
                            mobile: memberInfo.phone || (type === 'whatsapp' ? target : ''),
                            email: type === 'email' ? target : '',
                            kycStatus: memberInfo.kycStatus || 'pending',
                            photoUrl: memberInfo.photoUrl || ''
                        }
                    });
                }
                res.json({
                    success: true,
                    user: {
                        id: '',
                        name: '',
                        role: "member",
                        memberId: `GHS-${Math.floor(1000 + Math.random() * 9000)}`,
                        mobile: type === 'whatsapp' ? target : '',
                        email: type === 'email' ? target : '',
                        kycStatus: 'pending'
                    }
                });
            }
            else {
                res.status(400).json({ success: false, error: "Invalid OTP" });
            }
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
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
    // API Matrimonial Profiles
    app.get("/api/matrimony", async (req, res) => {
        try {
            const profiles = await storage_1.storage.getMatrimonialProfiles();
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
            const member = await storage_1.storage.addFamilyMember(req.body);
            res.json({ success: true, data: member });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.put("/api/family-tree/:id", async (req, res) => {
        try {
            const { id } = req.params;
            const updated = await storage_1.storage.updateFamilyMember(id, req.body);
            res.json({ success: true, data: updated });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.delete("/api/family-tree/:id", async (req, res) => {
        try {
            const { id } = req.params;
            const deleted = await storage_1.storage.deleteFamilyMember(id);
            res.json({ success: deleted });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    // API AI Assistant Status Update Mutation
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
            const newMember = await storage_1.storage.createAdminMember(req.body);
            res.json({ success: true, data: newMember });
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
    app.delete("/api/admin/members/:id", async (req, res) => {
        try {
            const { id } = req.params;
            const deleted = await storage_1.storage.deleteMember(id);
            res.json({ success: deleted });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    // [GSA-SRV-B-VOUCH: Peer Vouch & Mobile-Locked Verification API Routes]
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
    const httpServer = (0, http_1.createServer)(app);
    return httpServer;
}
