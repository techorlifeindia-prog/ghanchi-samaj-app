"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminKycStorage = exports.cleanPhoneNum = exports.isUuid = void 0;
exports.isSameMemberIdentity = isSameMemberIdentity;
// [GSA-ADM-B-STORAGE: Admin Member Management, KYC & Peer Vouch Storage]
const schema_1 = require("../shared/schema");
const db_1 = require("./db");
const drizzle_orm_1 = require("drizzle-orm");
const isUuid = (val) => Boolean(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val));
exports.isUuid = isUuid;
const cleanPhoneNum = (phone) => {
    const digits = (phone || '').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\D/g, '');
    if (digits.length > 10 && (digits.startsWith('91') || digits.startsWith('0')))
        return digits.slice(-10);
    if (digits.length > 15)
        return digits.slice(-10);
    return digits.length >= 6 ? digits : '';
};
exports.cleanPhoneNum = cleanPhoneNum;
const stripGuardianPrefix = (text) => (text || '').replace(/^(s\/o|d\/o|w\/o|c\/o)\s*/i, '').trim();
const normDupStr = (s) => (s || '').toLowerCase().trim();
const skelDupStr = (s) => normDupStr(s).replace(/[aeiou\s\-_.]/g, '');
function isSameMemberIdentity(candidate, input) {
    const n1 = normDupStr(candidate.fullName), n2 = normDupStr(input.name);
    if (!n1 || !n2)
        return false;
    const s1 = skelDupStr(n1), s2 = skelDupStr(n2);
    if (n1 !== n2 && !(s1.length >= 5 && s2.length >= 5 && s1 === s2))
        return false;
    const f1 = normDupStr(stripGuardianPrefix(candidate.fatherName)), f2 = normDupStr(stripGuardianPrefix(input.fatherName));
    if (f1 && f2) {
        if (f1 !== f2 && !f1.includes(f2) && !f2.includes(f1) && !(skelDupStr(f1).length >= 4 && skelDupStr(f1) === skelDupStr(f2)))
            return false;
    }
    else if (f1 !== f2) {
        return false;
    }
    const v1 = normDupStr(candidate.nativeVillage), v2 = normDupStr(input.village);
    const g1 = normDupStr(candidate.paternalGotra), g2 = normDupStr(input.gotra);
    if (v1 && v2)
        return v1 === v2 || v1.includes(v2) || v2.includes(v1);
    if (g1 && g2)
        return g1 === g2;
    return Boolean(f1 && f2);
}
function formatAdminMemberDto(profile, phone, status, guardianOverride, userRole, email) {
    const appRole = userRole === 'admin' ? 'admin' : 'member';
    return {
        id: profile.id,
        name: profile.fullName,
        gender: profile.gender || 'M',
        dob: profile.dob || '',
        age: profile.age ?? undefined,
        bloodGroup: profile.bloodGroup || '',
        guardianName: guardianOverride || profile.fatherName || '',
        gotra: profile.paternalGotra,
        motherGotra: profile.nanihalGotra || '',
        village: profile.nativeVillage || '',
        district: profile.nativeDistrict || '',
        state: profile.currentState || '',
        city: profile.currentCity || '',
        pincode: profile.pincode || '',
        education: profile.educationQualification || '',
        businessAddress: profile.currentAddress || '',
        occupation: profile.professionType || profile.professionDetails || '',
        photoUrl: profile.photoUrl || '',
        phone: phone || '',
        email: email || '',
        status: status || 'pending',
        guarantorName: profile.guarantorName,
        guarantorPhone: profile.guarantorPhone,
        appRole,
        role: appRole === 'admin' ? 'Admin' : 'Member',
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
    async setMemberRole(memberId, nextRole) {
        if (!(0, exports.isUuid)(memberId))
            throw new Error('अमान्य सदस्य आईडी।');
        const [profile] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, memberId));
        if (!profile)
            throw new Error('सदस्य रिकॉर्ड नहीं मिला।');
        if (!profile.userId)
            throw new Error('एडमिन बनाने के लिए पहले इस सदस्य का मोबाइल नंबर जोड़ें।');
        await db_1.db.update(schema_1.users).set({ role: nextRole }).where((0, drizzle_orm_1.eq)(schema_1.users.id, profile.userId));
        return { id: profile.id, appRole: nextRole, role: nextRole === 'admin' ? 'Admin' : 'Member' };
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
                dob: schema_1.memberProfiles.dob,
                bloodGroup: schema_1.memberProfiles.bloodGroup,
                fatherName: schema_1.memberProfiles.fatherName,
                spouseName: schema_1.memberProfiles.spouseName,
                gotra: schema_1.memberProfiles.paternalGotra,
                motherGotra: schema_1.memberProfiles.nanihalGotra,
                village: schema_1.memberProfiles.nativeVillage,
                district: schema_1.memberProfiles.nativeDistrict,
                state: schema_1.memberProfiles.currentState,
                city: schema_1.memberProfiles.currentCity,
                pincode: schema_1.memberProfiles.pincode,
                education: schema_1.memberProfiles.educationQualification,
                occupation: schema_1.memberProfiles.professionType,
                professionDetails: schema_1.memberProfiles.professionDetails,
                businessAddress: schema_1.memberProfiles.currentAddress,
                photoUrl: schema_1.memberProfiles.photoUrl,
                userRole: schema_1.users.role,
                phone: schema_1.users.phoneNumber,
                email: schema_1.users.email,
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
                const appRole = p.userRole === 'admin' ? 'admin' : 'member';
                return {
                    id: p.id,
                    name: p.name,
                    gender: p.gender || 'M',
                    dob: p.dob || '',
                    bloodGroup: p.bloodGroup || '',
                    photoUrl: p.photoUrl || '',
                    guardianName,
                    gotra: p.gotra,
                    motherGotra: p.motherGotra || '',
                    village: p.village || '',
                    district: p.district || '',
                    state: p.state || '',
                    city: p.city || '',
                    pincode: p.pincode || '',
                    education: p.education || '',
                    occupation: p.occupation || p.professionDetails || '',
                    businessAddress: p.businessAddress || '',
                    phone: p.phone || '',
                    email: p.email || '',
                    status: p.status || 'pending',
                    appRole,
                    role: appRole === 'admin' ? 'Admin' : 'Member',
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
            if (data.gender)
                updateData.gender = data.gender;
            if (data.dob !== undefined)
                updateData.dob = data.dob || null;
            if (data.age !== undefined) {
                const parsedAge = parseInt(String(data.age), 10);
                updateData.age = !Number.isNaN(parsedAge) && parsedAge > 0 ? parsedAge : null;
            }
            if (data.bloodGroup !== undefined)
                updateData.bloodGroup = data.bloodGroup || null;
            if (data.guardianName !== undefined)
                updateData.fatherName = stripGuardianPrefix(data.guardianName);
            if (data.gotra)
                updateData.paternalGotra = data.gotra;
            if (data.motherGotra !== undefined)
                updateData.nanihalGotra = data.motherGotra;
            if (data.village !== undefined)
                updateData.nativeVillage = data.village;
            if (data.district !== undefined)
                updateData.nativeDistrict = data.district;
            if (data.state !== undefined)
                updateData.currentState = data.state;
            if (data.city !== undefined)
                updateData.currentCity = data.city;
            if (data.pincode !== undefined)
                updateData.pincode = data.pincode;
            if (data.education !== undefined)
                updateData.educationQualification = data.education;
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
            const requestedRole = data.actorRole === 'super_admin' && (data.appRole === 'admin' || data.appRole === 'member') ? data.appRole : undefined;
            if (profile.userId) {
                const [curUser] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.id, profile.userId));
                const userUpdate = {};
                if (cleanPhone && curUser?.phoneNumber !== cleanPhone) {
                    const [phoneOwner] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.phoneNumber, cleanPhone));
                    if (!phoneOwner)
                        userUpdate.phoneNumber = cleanPhone;
                }
                if (data.email)
                    userUpdate.email = String(data.email).trim().toLowerCase();
                if (data.status)
                    userUpdate.kycStatus = data.status;
                if (requestedRole)
                    userUpdate.role = requestedRole;
                if (Object.keys(userUpdate).length > 0) {
                    await db_1.db.update(schema_1.users).set(userUpdate).where((0, drizzle_orm_1.eq)(schema_1.users.id, profile.userId));
                }
                const [u] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.id, profile.userId));
                userRecord = u;
            }
            else if (cleanPhone || data.email) {
                const [existingByPhone] = cleanPhone ? await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.phoneNumber, cleanPhone)) : [null];
                if (existingByPhone) {
                    userRecord = existingByPhone;
                }
                else {
                    const [newUser] = await db_1.db
                        .insert(schema_1.users)
                        .values({
                        phoneNumber: cleanPhone || null,
                        email: data.email ? String(data.email).trim().toLowerCase() : null,
                        role: requestedRole || 'member',
                        kycStatus: data.status || 'pending',
                    })
                        .returning();
                    userRecord = newUser;
                }
                await db_1.db.update(schema_1.memberProfiles).set({ userId: userRecord.id }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, profile.id));
            }
            const [freshProfile] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, profile.id));
            return formatAdminMemberDto(freshProfile, userRecord?.phoneNumber || cleanPhone, userRecord?.kycStatus || data.status, data.guardianName, userRecord?.role, userRecord?.email || data.email);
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
            const [approvedVouch] = cleanPhone
                ? await db_1.db
                    .select()
                    .from(schema_1.verificationVouches)
                    .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.ilike)(schema_1.verificationVouches.targetPhone, `%${cleanPhone}%`), (0, drizzle_orm_1.eq)(schema_1.verificationVouches.status, 'approved')))
                : [null];
            const isActorAdmin = data.actorRole === 'admin' || data.actorRole === 'super_admin';
            const isAutoVerified = Boolean(approvedVouch);
            const finalKycStatus = data.status || (isAutoVerified || isActorAdmin ? 'verified' : 'pending');
            let userRecord = cleanPhone.length >= 10
                ? (await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.ilike)(schema_1.users.phoneNumber, `%${cleanPhone}%`)))[0] || null
                : null;
            if (!userRecord && (0, exports.isUuid)(data.id)) {
                [userRecord] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.id, data.id));
            }
            if (!userRecord && data.email) {
                [userRecord] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.ilike)(schema_1.users.email, String(data.email).trim().toLowerCase()));
            }
            const requestedRole = data.actorRole === 'super_admin' && data.appRole === 'admin' ? 'admin' : 'member';
            if (userRecord) {
                const patch = {};
                if (cleanPhone && !userRecord.phoneNumber)
                    patch.phoneNumber = cleanPhone;
                if (data.email && !userRecord.email)
                    patch.email = String(data.email).trim().toLowerCase();
                if ((approvedVouch || finalKycStatus === 'verified') && userRecord.kycStatus !== 'verified')
                    patch.kycStatus = 'verified';
                if (data.actorRole === 'super_admin' && (data.appRole === 'admin' || data.appRole === 'member'))
                    patch.role = data.appRole;
                if (Object.keys(patch).length > 0) {
                    await db_1.db.update(schema_1.users).set(patch).where((0, drizzle_orm_1.eq)(schema_1.users.id, userRecord.id));
                    userRecord = { ...userRecord, ...patch };
                }
            }
            else {
                const [newUser] = await db_1.db.insert(schema_1.users).values({ phoneNumber: cleanPhone || null, email: data.email ? String(data.email).trim().toLowerCase() : null, role: requestedRole, kycStatus: finalKycStatus }).returning();
                userRecord = newUser;
            }
            const parsedBulkAge = data.age !== undefined ? parseInt(String(data.age), 10) : NaN;
            const profileFields = {
                fullName: data.name,
                gender: data.gender || (data.name.includes('Smt.') || data.name.includes('Miss') ? 'F' : 'M'),
                dob: data.dob || null,
                ...(!Number.isNaN(parsedBulkAge) && parsedBulkAge > 0 ? { age: parsedBulkAge } : {}),
                bloodGroup: data.bloodGroup || null,
                fatherName: stripGuardianPrefix(data.guardianName),
                ...((0, exports.isUuid)(data.parentId) ? { parentId: data.parentId } : {}),
                paternalGotra: data.gotra || 'Borana',
                nanihalGotra: data.motherGotra || '',
                nanihalPlace: data.nanihalPlace || '',
                nativeVillage: data.village || '',
                nativeDistrict: data.district || '',
                currentState: data.state || 'Rajasthan',
                currentCity: data.city || '',
                pincode: data.pincode || '',
                educationQualification: data.education || '',
                currentAddress: data.businessAddress || '',
                companyName: data.companyName || '',
                professionType: data.occupation || '',
                professionDetails: data.occupation || '',
                photoUrl: data.photoUrl || null,
            };
            if (approvedVouch) {
                profileFields.verifiedByMemberId = approvedVouch.guarantorId;
                profileFields.verifiedAt = new Date();
                profileFields.verificationMethod = 'peer_vouch';
                profileFields.guarantorPhone = approvedVouch.guarantorPhone;
                profileFields.guarantorName = approvedVouch.guarantorName;
            }
            else if (finalKycStatus === 'verified') {
                profileFields.verifiedAt = new Date();
                profileFields.verificationMethod = isActorAdmin ? 'admin_entry' : 'manual_verify';
            }
            else if (!isActorAdmin) {
                profileFields.verificationMethod = 'self_signup_pending';
            }
            if (!(0, exports.isUuid)(data.id)) {
                const allProfiles = await db_1.db.select().from(schema_1.memberProfiles);
                const dup = allProfiles.find((m) => isSameMemberIdentity(m, { name: data.name, fatherName: data.guardianName, village: data.village, gotra: data.gotra }));
                if (dup) {
                    if (data.mergeIfDuplicate) {
                        const nonEmptyPatch = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== '' && v !== undefined && v !== null));
                        const merged = await this.updateAdminMember(dup.id, nonEmptyPatch);
                        return { ...merged, _merged: true };
                    }
                    throw new Error(`⚠️ "${dup.fullName}" (सुपुत्र/संबंध: ${dup.fatherName || '—'}${dup.nativeVillage ? `, ${dup.nativeVillage}` : ''}) पहले से दर्ज हैं — कृपया नया जोड़ने के बजाय एडिट करें।`);
                }
            }
            const existingProfiles = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, userRecord.id));
            const matchedSameUser = existingProfiles.find((p) => isSameMemberIdentity(p, { name: data.name, fatherName: data.guardianName, village: data.village, gotra: data.gotra }));
            if (matchedSameUser) {
                const [updated] = await db_1.db.update(schema_1.memberProfiles).set(profileFields).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, matchedSameUser.id)).returning();
                return { ...formatAdminMemberDto(updated, userRecord.phoneNumber || '', userRecord.kycStatus, data.guardianName, userRecord.role, userRecord.email || data.email), _matchedExisting: true };
            }
            const [newProfile] = await db_1.db
                .insert(schema_1.memberProfiles)
                .values({ ...profileFields, userId: userRecord.id })
                .returning();
            return formatAdminMemberDto(newProfile, userRecord.phoneNumber || '', userRecord.kycStatus, data.guardianName, userRecord.role, userRecord.email || data.email);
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
                        fatherName: profile.fatherName || '',
                        gotra: profile.paternalGotra || '',
                        phone: user.phoneNumber || '',
                        city: profile.currentCity || '',
                        village: profile.nativeVillage || '',
                        district: profile.nativeDistrict || '',
                        aadhaarMasked: kycRecord?.aadhaarMaskedNumber || '',
                        submittedDate: kycRecord?.verifiedAt ? kycRecord.verifiedAt.toLocaleDateString() : '',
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
            await db_1.db.update(schema_1.memberProfiles).set(status === 'verified'
                ? { verifiedAt: new Date(), verificationMethod: 'admin_kyc' }
                : { verifiedAt: null, verificationMethod: 'rejected' }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, userId));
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
    // [GSA-ADM-B-STORAGE-02: Persistent Announcements CRUD]
    async getAnnouncements() {
        return db_1.db.select().from(schema_1.announcements).orderBy((0, drizzle_orm_1.desc)(schema_1.announcements.createdAt));
    }
    async createAnnouncement(data) {
        const [created] = await db_1.db
            .insert(schema_1.announcements)
            .values({
            title: (data.title || '').trim(),
            details: (data.details || '').trim(),
            category: data.category || 'General Notice',
            eventDate: data.eventDate || new Date().toISOString().split('T')[0],
            location: (data.location || '').trim(),
            status: 'Active',
        })
            .returning();
        return created;
    }
    async updateAnnouncement(id, data) {
        if (!(0, exports.isUuid)(id))
            return null;
        const [updated] = await db_1.db
            .update(schema_1.announcements)
            .set({
            ...(data.title !== undefined && { title: data.title.trim() }),
            ...(data.details !== undefined && { details: data.details.trim() }),
            ...(data.category !== undefined && { category: data.category }),
            ...(data.eventDate !== undefined && { eventDate: data.eventDate }),
            ...(data.location !== undefined && { location: data.location.trim() }),
        })
            .where((0, drizzle_orm_1.eq)(schema_1.announcements.id, id))
            .returning();
        return updated || null;
    }
    async deleteAnnouncement(id) {
        if ((0, exports.isUuid)(id))
            await db_1.db.delete(schema_1.announcements).where((0, drizzle_orm_1.eq)(schema_1.announcements.id, id));
        return true;
    }
    // [GSA-ADM-B-STORAGE-04: Super Admin Bulk Spreadsheet Sync]
    async bulkSyncAdminMembers(items) {
        let created = 0;
        let updated = 0;
        const errors = [];
        for (let i = 0; i < items.length; i++) {
            const item = items[i] || {};
            const name = String(item.name || '').trim();
            if (!name)
                continue;
            try {
                if ((0, exports.isUuid)(item.id)) {
                    await this.updateAdminMember(item.id, { ...item, name });
                    updated++;
                }
                else {
                    const saved = await this.createAdminMember({ ...item, name, actorRole: 'super_admin', mergeIfDuplicate: true });
                    if (saved?._merged || saved?._matchedExisting)
                        updated++;
                    else
                        created++;
                }
            }
            catch (err) {
                errors.push({ row: item._row || i + 1, name, error: err?.message || 'Save failed' });
            }
        }
        return { created, updated, errors };
    }
}
exports.AdminKycStorage = AdminKycStorage;
