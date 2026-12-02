"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminKycStorage = exports.cleanPhoneNum = exports.isUuid = void 0;
// [GSA-ADM-B-STORAGE: Admin Member Management, KYC & Peer Vouch Storage]
const schema_1 = require("../shared/schema");
const db_1 = require("./db");
const drizzle_orm_1 = require("drizzle-orm");
const isUuid = (val) => Boolean(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val));
exports.isUuid = isUuid;
const cleanPhoneNum = (phone) => (phone || '').replace(/^(\+91|0)/, '').trim();
exports.cleanPhoneNum = cleanPhoneNum;
const stripGuardianPrefix = (text) => (text || '').replace(/^(s\/o|d\/o|w\/o|c\/o)\s*/i, '').trim();
function formatAdminMemberDto(profile, phone, status, guardianOverride) {
    return {
        id: profile.id,
        name: profile.fullName,
        guardianName: guardianOverride || profile.fatherName || 'N/A',
        gotra: profile.paternalGotra,
        motherGotra: profile.nanihalGotra || '',
        village: profile.nativeVillage,
        district: profile.nativeDistrict,
        state: profile.currentState,
        city: profile.currentCity || '',
        businessAddress: profile.currentAddress || '',
        occupation: profile.professionType || '',
        photoUrl: profile.photoUrl || '',
        phone: phone || 'N/A',
        status: status || 'pending',
        guarantorName: profile.guarantorName,
        guarantorPhone: profile.guarantorPhone,
        role: 'Member',
    };
}
class AdminKycStorage {
    // [GSA-ADM-B-STORAGE-01: Admin Member CRUD & Verification Lookup]
    async verifyAadhaar(userId, maskedAadhaar) {
        try {
            await db_1.db.update(schema_1.users).set({ kycStatus: 'verified' }).where((0, drizzle_orm_1.eq)(schema_1.users.id, userId));
            return { userId, maskedAadhaar, status: 'verified', verifiedAt: new Date().toISOString() };
        }
        catch (err) {
            console.error('DB Error in verifyAadhaar:', err);
            throw new Error('Failed to verify Aadhaar');
        }
    }
    async deleteMember(id) {
        try {
            await db_1.db.delete(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, id));
            return true;
        }
        catch (err) {
            console.error('DB Error in deleteMember:', err);
            return true;
        }
    }
    async getAdminMembers() {
        try {
            const profiles = await db_1.db
                .select({
                id: schema_1.memberProfiles.id,
                name: schema_1.memberProfiles.fullName,
                gender: schema_1.memberProfiles.gender,
                fatherName: schema_1.memberProfiles.fatherName,
                spouseName: schema_1.memberProfiles.spouseName,
                gotra: schema_1.memberProfiles.paternalGotra,
                village: schema_1.memberProfiles.nativeVillage,
                district: schema_1.memberProfiles.nativeDistrict,
                state: schema_1.memberProfiles.currentState,
                city: schema_1.memberProfiles.currentCity,
                phone: schema_1.users.phoneNumber,
                status: schema_1.users.kycStatus,
            })
                .from(schema_1.memberProfiles)
                .leftJoin(schema_1.users, (0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, schema_1.users.id));
            return profiles.map((p) => {
                let guardianName = '';
                if (p.gender === 'F' && p.spouseName)
                    guardianName = `W/O ${p.spouseName}`;
                else if (p.fatherName)
                    guardianName = `${p.gender === 'M' ? 'S/O ' : p.gender === 'F' ? 'D/O ' : ''}${p.fatherName}`;
                return {
                    id: p.id,
                    name: p.name,
                    guardianName,
                    gotra: p.gotra,
                    village: p.village,
                    district: p.district,
                    state: p.state,
                    city: p.city,
                    phone: p.phone || 'N/A',
                    status: p.status || 'pending',
                    role: 'Member',
                };
            });
        }
        catch (err) {
            console.error('DB Error in getAdminMembers:', err);
            return [];
        }
    }
    async updateAdminMember(id, data) {
        try {
            let profile = null;
            if ((0, exports.isUuid)(id)) {
                const [found] = await db_1.db
                    .select()
                    .from(schema_1.memberProfiles)
                    .where((0, drizzle_orm_1.or)((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, id), (0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, id)));
                profile = found;
            }
            const cleanPhone = (0, exports.cleanPhoneNum)(data.phone);
            if (!profile && cleanPhone.length >= 8) {
                const [u] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.ilike)(schema_1.users.phoneNumber, `%${cleanPhone}%`));
                if (u) {
                    const [found] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, u.id));
                    profile = found;
                }
            }
            if (!profile) {
                return await this.createAdminMember(data);
            }
            const updateData = {};
            if (data.name)
                updateData.fullName = data.name;
            if (data.guardianName)
                updateData.fatherName = stripGuardianPrefix(data.guardianName);
            if (data.gotra)
                updateData.paternalGotra = data.gotra;
            if (data.motherGotra !== undefined)
                updateData.nanihalGotra = data.motherGotra;
            if (data.village)
                updateData.nativeVillage = data.village;
            if (data.district)
                updateData.nativeDistrict = data.district;
            if (data.state)
                updateData.currentState = data.state;
            if (data.city !== undefined)
                updateData.currentCity = data.city;
            if (data.businessAddress !== undefined)
                updateData.currentAddress = data.businessAddress;
            if (data.companyName !== undefined)
                updateData.companyName = data.companyName;
            if (data.occupation !== undefined) {
                updateData.professionType = data.occupation;
                updateData.professionDetails = data.occupation;
            }
            if (data.photoUrl !== undefined)
                updateData.photoUrl = data.photoUrl;
            if (Object.keys(updateData).length > 0) {
                await db_1.db.update(schema_1.memberProfiles).set(updateData).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, profile.id));
            }
            let userRecord = null;
            if (profile.userId) {
                const userUpdate = {};
                if (cleanPhone)
                    userUpdate.phoneNumber = cleanPhone;
                if (data.status)
                    userUpdate.kycStatus = data.status;
                if (Object.keys(userUpdate).length > 0) {
                    await db_1.db.update(schema_1.users).set(userUpdate).where((0, drizzle_orm_1.eq)(schema_1.users.id, profile.userId));
                }
                const [u] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.id, profile.userId));
                userRecord = u;
            }
            const [freshProfile] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, profile.id));
            return formatAdminMemberDto(freshProfile, userRecord?.phoneNumber || cleanPhone, userRecord?.kycStatus || data.status, data.guardianName);
        }
        catch (err) {
            console.error('DB Error in updateAdminMember:', err);
            if (err.code === '23505')
                throw new Error('This mobile number is already registered.');
            throw new Error(err.message || 'Failed to update database');
        }
    }
    async createAdminMember(data) {
        try {
            const cleanPhone = (0, exports.cleanPhoneNum)(data.phone);
            const phone = cleanPhone || `0000-${Date.now().toString().slice(-6)}`;
            const [approvedVouch] = await db_1.db
                .select()
                .from(schema_1.verificationVouches)
                .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.ilike)(schema_1.verificationVouches.targetPhone, `%${cleanPhone}%`), (0, drizzle_orm_1.eq)(schema_1.verificationVouches.status, 'approved')));
            const isAutoVerified = Boolean(approvedVouch);
            const finalKycStatus = isAutoVerified ? 'verified' : data.status || 'pending';
            let [userRecord] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.ilike)(schema_1.users.phoneNumber, `%${cleanPhone}%`));
            if (userRecord) {
                if (isAutoVerified && userRecord.kycStatus !== 'verified') {
                    await db_1.db.update(schema_1.users).set({ kycStatus: 'verified' }).where((0, drizzle_orm_1.eq)(schema_1.users.id, userRecord.id));
                    userRecord.kycStatus = 'verified';
                }
            }
            else {
                const [newUser] = await db_1.db.insert(schema_1.users).values({ phoneNumber: phone, role: 'member', kycStatus: finalKycStatus }).returning();
                userRecord = newUser;
            }
            const profileFields = {
                fullName: data.name,
                fatherName: stripGuardianPrefix(data.guardianName),
                paternalGotra: data.gotra || 'Borana',
                nanihalGotra: data.motherGotra || '',
                nativeVillage: data.village || '',
                nativeDistrict: data.district || '',
                currentState: data.state || 'Rajasthan',
                currentCity: data.city || '',
                currentAddress: data.businessAddress || '',
                companyName: data.companyName || '',
                professionType: data.occupation || '',
                professionDetails: data.occupation || '',
                photoUrl: data.photoUrl || null,
            };
            if (isAutoVerified) {
                profileFields.verifiedByMemberId = approvedVouch.guarantorId;
                profileFields.verifiedAt = new Date();
                profileFields.verificationMethod = 'peer_vouch';
                profileFields.guarantorPhone = approvedVouch.guarantorPhone;
                profileFields.guarantorName = approvedVouch.guarantorName;
            }
            const [existingProfile] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, userRecord.id));
            if (existingProfile) {
                const [updated] = await db_1.db.update(schema_1.memberProfiles).set(profileFields).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, existingProfile.id)).returning();
                return formatAdminMemberDto(updated, userRecord.phoneNumber, userRecord.kycStatus, data.guardianName);
            }
            const [newProfile] = await db_1.db
                .insert(schema_1.memberProfiles)
                .values({
                ...profileFields,
                userId: userRecord.id,
                gender: data.name.includes('Smt.') || data.name.includes('Miss') ? 'F' : 'M',
            })
                .returning();
            return formatAdminMemberDto(newProfile, userRecord.phoneNumber, userRecord.kycStatus, data.guardianName);
        }
        catch (err) {
            console.error('DB Error in createAdminMember:', err);
            if (err.code === '23505')
                throw new Error('This mobile number is already registered.');
            throw new Error(err.message || 'Failed to create member in database');
        }
    }
    // [GSA-ADM-B-STORAGE-02: KYC Queue & Peer Vouch Verification]
    async getPendingKYC() {
        try {
            const pendingUsers = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.kycStatus, 'pending'));
            const results = [];
            for (const user of pendingUsers) {
                const [profile] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, user.id));
                if (profile) {
                    const [kycRecord] = await db_1.db
                        .select()
                        .from(schema_1.kycVerifications)
                        .where((0, drizzle_orm_1.eq)(schema_1.kycVerifications.userId, user.id))
                        .orderBy(schema_1.kycVerifications.verifiedAt);
                    results.push({
                        id: user.id,
                        name: profile.fullName,
                        phone: user.phoneNumber,
                        city: profile.currentCity || 'Unknown',
                        aadhaarMasked: kycRecord?.aadhaarMaskedNumber || 'XXXX-XXXX-0000',
                        submittedDate: kycRecord?.verifiedAt ? kycRecord.verifiedAt.toLocaleDateString() : 'Pending',
                        status: user.kycStatus,
                    });
                }
            }
            return results;
        }
        catch (err) {
            console.error('DB Error in getPendingKYC:', err);
            return [];
        }
    }
    async updateKYCStatus(userId, status) {
        try {
            await db_1.db.update(schema_1.users).set({ kycStatus: status }).where((0, drizzle_orm_1.eq)(schema_1.users.id, userId));
            return true;
        }
        catch (err) {
            console.error('DB Error in updateKYCStatus:', err);
            return false;
        }
    }
    async createVouchInvite(guarantorPhone, targetPhone, targetName, targetVillage) {
        const cleanGuarantor = (0, exports.cleanPhoneNum)(guarantorPhone);
        const cleanTarget = (0, exports.cleanPhoneNum)(targetPhone);
        const [guarantorUser] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.ilike)(schema_1.users.phoneNumber, `%${cleanGuarantor}%`));
        let guarantorName = 'सत्यापित समाज सदस्य';
        let guarantorId = null;
        if (guarantorUser) {
            const [guarantorProfile] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, guarantorUser.id));
            if (guarantorProfile) {
                guarantorName = guarantorProfile.fullName;
                guarantorId = guarantorProfile.id;
            }
        }
        const inviteToken = `inv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
        const [newVouch] = await db_1.db
            .insert(schema_1.verificationVouches)
            .values({
            targetPhone: cleanTarget,
            targetName: targetName || '',
            targetVillage: targetVillage || '',
            guarantorId: guarantorId,
            guarantorPhone: cleanGuarantor,
            guarantorName,
            direction: 'invite',
            status: 'approved',
            inviteToken,
            approvedAt: new Date(),
        })
            .returning();
        const [targetUser] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.ilike)(schema_1.users.phoneNumber, `%${cleanTarget}%`));
        if (targetUser) {
            await db_1.db.update(schema_1.users).set({ kycStatus: 'verified' }).where((0, drizzle_orm_1.eq)(schema_1.users.id, targetUser.id));
            await db_1.db
                .update(schema_1.memberProfiles)
                .set({
                verifiedByMemberId: guarantorId,
                verifiedAt: new Date(),
                verificationMethod: 'peer_vouch',
                guarantorPhone: cleanGuarantor,
                guarantorName,
            })
                .where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, targetUser.id));
        }
        const shareText = `जय श्री घाँची समाज! 🙏\n\nमैंने (${guarantorName}) आपको श्री घाँची समाज डिजिटल ऐप में सदस्यता हेतु अधिकृत व सत्यापित किया है।\n\nआप नीचे दिए लिंक से सीधे जुड़कर अपनी डिजिटल सदस्यता पूरी करें:\nhttps://ghanchisamaj.org/ (या ऐप खोलें)\n\nअधिकृत मोबाइल नंबर: ${cleanTarget}\nसत्यापन संदर्भ: ${guarantorName} (${cleanGuarantor})`;
        return { success: true, vouch: newVouch, shareText, inviteToken };
    }
    async createVouchRequest(requesterPhone, requesterName, requesterVillage, guarantorPhone) {
        const cleanGuarantor = (0, exports.cleanPhoneNum)(guarantorPhone);
        const cleanRequester = (0, exports.cleanPhoneNum)(requesterPhone);
        if (cleanGuarantor === cleanRequester) {
            throw new Error('आप स्वयं का नंबर सत्यापन संदर्भ में नहीं दे सकते।');
        }
        const [guarantorUser] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.ilike)(schema_1.users.phoneNumber, `%${cleanGuarantor}%`));
        if (!guarantorUser || guarantorUser.kycStatus !== 'verified') {
            throw new Error("दर्ज किया गया मोबाइल नंबर ऐप में पहले से 'सत्यापित' सदस्य के रूप में नहीं मिला। कृपया किसी सत्यापित सदस्य का नंबर दर्ज करें।");
        }
        const [guarantorProfile] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, guarantorUser.id));
        const guarantorName = guarantorProfile?.fullName || 'सत्यापित सदस्य';
        const guarantorId = guarantorProfile?.id || null;
        const [existing] = await db_1.db
            .select()
            .from(schema_1.verificationVouches)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.ilike)(schema_1.verificationVouches.targetPhone, `%${cleanRequester}%`), (0, drizzle_orm_1.ilike)(schema_1.verificationVouches.guarantorPhone, `%${cleanGuarantor}%`), (0, drizzle_orm_1.eq)(schema_1.verificationVouches.status, 'pending')));
        if (existing) {
            return { success: true, message: `सत्यापन अनुरोध पहले से ${guarantorName} जी को भेजा जा चुका है।`, guarantorName, vouch: existing };
        }
        const [newVouch] = await db_1.db
            .insert(schema_1.verificationVouches)
            .values({
            targetPhone: cleanRequester,
            targetName: requesterName,
            targetVillage: requesterVillage,
            guarantorId: guarantorId,
            guarantorPhone: cleanGuarantor,
            guarantorName,
            direction: 'request',
            status: 'pending',
        })
            .returning();
        return {
            success: true,
            message: `सत्यापन अनुरोध ${guarantorName} जी को भेज दिया गया है। उनके पुष्टि करते ही आपकी प्रोफ़ाइल सत्यापित हो जाएगी।`,
            guarantorName,
            vouch: newVouch,
        };
    }
    async getPendingVouchRequestsForUser(phone) {
        const clean = (0, exports.cleanPhoneNum)(phone);
        return db_1.db
            .select()
            .from(schema_1.verificationVouches)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.ilike)(schema_1.verificationVouches.guarantorPhone, `%${clean}%`), (0, drizzle_orm_1.eq)(schema_1.verificationVouches.status, 'pending')));
    }
    async respondToVouchRequest(vouchId, action) {
        const [vouch] = await db_1.db.select().from(schema_1.verificationVouches).where((0, drizzle_orm_1.eq)(schema_1.verificationVouches.id, vouchId));
        if (!vouch)
            throw new Error('सत्यापन अनुरोध नहीं मिला।');
        if (action === 'approve') {
            await db_1.db.update(schema_1.verificationVouches).set({ status: 'approved', approvedAt: new Date() }).where((0, drizzle_orm_1.eq)(schema_1.verificationVouches.id, vouchId));
            const [targetUser] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.phoneNumber, vouch.targetPhone));
            if (targetUser) {
                await db_1.db.update(schema_1.users).set({ kycStatus: 'verified' }).where((0, drizzle_orm_1.eq)(schema_1.users.id, targetUser.id));
                await db_1.db
                    .update(schema_1.memberProfiles)
                    .set({
                    verifiedByMemberId: vouch.guarantorId,
                    verifiedAt: new Date(),
                    verificationMethod: 'peer_vouch',
                    guarantorPhone: vouch.guarantorPhone,
                    guarantorName: vouch.guarantorName,
                })
                    .where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, targetUser.id));
            }
            return { success: true, message: 'सदस्य को सफलतापूर्वक सत्यापित कर दिया गया है!' };
        }
        await db_1.db.update(schema_1.verificationVouches).set({ status: 'rejected' }).where((0, drizzle_orm_1.eq)(schema_1.verificationVouches.id, vouchId));
        return { success: true, message: 'सत्यापन अनुरोध अस्वीकार कर दिया गया।' };
    }
    async getVerificationAudit(memberId) {
        if (!(0, exports.isUuid)(memberId))
            return null;
        const [profile] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, memberId));
        if (!profile)
            return null;
        return {
            memberId: profile.id,
            memberName: profile.fullName,
            verifiedByMemberId: profile.verifiedByMemberId,
            guarantorName: profile.guarantorName,
            guarantorPhone: profile.guarantorPhone,
            verifiedAt: profile.verifiedAt,
            verificationMethod: profile.verificationMethod,
        };
    }
}
exports.AdminKycStorage = AdminKycStorage;
