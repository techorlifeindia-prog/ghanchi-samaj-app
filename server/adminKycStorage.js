"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminKycStorage = exports.isSameMemberIdentity = exports.cleanPhoneNum = exports.isUuid = void 0;
exports.formatAddedByLabel = formatAddedByLabel;
// [GSA-ADM-B-STORAGE: Admin Member Management, KYC & Peer Vouch Storage]
const schema_1 = require("../shared/schema");
const types_1 = require("../shared/types");
Object.defineProperty(exports, "isSameMemberIdentity", { enumerable: true, get: function () { return types_1.isSameMemberIdentity; } });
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
function formatAddedByLabel(actorRole, actorName, explicit) {
    if (explicit?.trim())
        return explicit.trim();
    const cleanName = String(actorName || '').trim();
    if (actorRole === 'super_admin')
        return cleanName && !/^super\s*admin$/i.test(cleanName) ? `Super Admin (${cleanName})` : 'Super Admin';
    if (actorRole === 'admin')
        return cleanName ? `Admin: ${cleanName}` : 'Admin';
    return cleanName || 'Self / Member';
}
const resolveAuditSource = (p) => p.addedBy || (p.verificationMethod === 'admin_entry' ? 'Admin' : p.verificationMethod === 'peer_vouch' ? 'Peer Vouch' : p.verificationMethod === 'bulk_excel' ? 'Bulk Excel' : '');
function formatAdminMemberDto(profile, phone, status, guardianOverride, userRole, email) {
    const appRole = userRole === 'admin' ? 'admin' : 'member';
    return {
        id: profile.id,
        memberCode: `GHS-${String(profile.userId || profile.id || '').slice(0, 4).toUpperCase()}`,
        name: profile.fullName,
        gender: profile.gender || 'M',
        dob: profile.dob || '',
        age: profile.age ?? undefined,
        isDeceased: Boolean(profile.isDeceased),
        deathDate: profile.deathDate || '',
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
        status: status || (profile.verifiedAt ? 'verified' : 'pending'),
        guarantorName: profile.guarantorName,
        guarantorPhone: profile.guarantorPhone,
        addedBy: resolveAuditSource(profile),
        createdAt: profile.createdAt ? new Date(profile.createdAt).toISOString() : '',
        verifiedAt: profile.verifiedAt ? new Date(profile.verifiedAt).toISOString() : '',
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
    async setMemberActive(id, isActive) {
        if (!(0, exports.isUuid)(id))
            throw new Error('वैध सदस्य ID आवश्यक है।');
        const [profile] = await db_1.db
            .select({ id: schema_1.memberProfiles.id, userId: schema_1.memberProfiles.userId })
            .from(schema_1.memberProfiles)
            .where((0, drizzle_orm_1.or)((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, id), (0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, id)));
        if (profile?.userId) {
            await db_1.db.update(schema_1.users).set({ isActive }).where((0, drizzle_orm_1.eq)(schema_1.users.id, profile.userId));
            return { id: profile.id, isActive };
        }
        if (profile) {
            const [newUser] = await db_1.db.insert(schema_1.users).values({ role: 'member', kycStatus: 'pending', isActive }).returning();
            await db_1.db.update(schema_1.memberProfiles).set({ userId: newUser.id }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, profile.id));
            return { id: profile.id, isActive };
        }
        await db_1.db.update(schema_1.users).set({ isActive }).where((0, drizzle_orm_1.eq)(schema_1.users.id, id));
        return { id, isActive };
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
            const [profiles, extraShops] = await Promise.all([
                db_1.db
                    .select({
                    id: schema_1.memberProfiles.id,
                    userId: schema_1.memberProfiles.userId,
                    name: schema_1.memberProfiles.fullName,
                    gender: schema_1.memberProfiles.gender,
                    dob: schema_1.memberProfiles.dob,
                    isDeceased: schema_1.memberProfiles.isDeceased,
                    deathDate: schema_1.memberProfiles.deathDate,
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
                    isActive: schema_1.users.isActive,
                    phone: schema_1.users.phoneNumber,
                    email: schema_1.users.email,
                    status: schema_1.users.kycStatus,
                    verifiedAt: schema_1.memberProfiles.verifiedAt,
                    verificationMethod: schema_1.memberProfiles.verificationMethod,
                    addedBy: schema_1.memberProfiles.addedBy,
                    createdAt: schema_1.memberProfiles.createdAt,
                })
                    .from(schema_1.memberProfiles)
                    .leftJoin(schema_1.users, (0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, schema_1.users.id)),
                db_1.db.select({ memberId: schema_1.memberBusinesses.memberId, businessName: schema_1.memberBusinesses.businessName, city: schema_1.memberBusinesses.city, address: schema_1.memberBusinesses.address, partnerIds: schema_1.memberBusinesses.partnerIds }).from(schema_1.memberBusinesses),
            ]);
            const bizByMember = new Map();
            for (const b of extraShops) {
                const ids = [b.memberId, ...(b.partnerIds || '').split(',').map((s) => s.trim())].filter(Boolean);
                for (const mid of ids) {
                    const cur = bizByMember.get(mid) || { names: [], city: '', address: '' };
                    if (b.businessName && !cur.names.includes(b.businessName))
                        cur.names.push(b.businessName);
                    if (!cur.city && b.city)
                        cur.city = b.city;
                    if (!cur.address && b.address)
                        cur.address = b.address;
                    bizByMember.set(mid, cur);
                }
            }
            return profiles.map((p) => {
                let guardianName = '';
                if (p.gender === 'F' && p.spouseName)
                    guardianName = `W/O ${p.spouseName}`;
                else if (p.fatherName)
                    guardianName = `${p.gender === 'M' ? 'S/O ' : p.gender === 'F' ? 'D/O ' : ''}${p.fatherName}`;
                const appRole = p.userRole === 'admin' ? 'admin' : 'member';
                const linkedBiz = bizByMember.get(p.id);
                return {
                    id: p.id,
                    memberCode: `GHS-${String(p.userId || p.id || '').slice(0, 4).toUpperCase()}`,
                    name: p.name,
                    gender: p.gender || 'M',
                    dob: p.dob || '',
                    isDeceased: Boolean(p.isDeceased),
                    deathDate: p.deathDate || '',
                    bloodGroup: p.bloodGroup || '',
                    photoUrl: p.photoUrl || '',
                    guardianName,
                    gotra: p.gotra,
                    motherGotra: p.motherGotra || '',
                    village: p.village || '',
                    district: p.district || '',
                    state: p.state || '',
                    city: p.city || linkedBiz?.city || '',
                    pincode: p.pincode || '',
                    education: p.education || '',
                    occupation: p.occupation || p.professionDetails || (linkedBiz?.names.join(', ') || ''),
                    businessAddress: p.businessAddress || linkedBiz?.address || '',
                    phone: p.phone || '',
                    email: p.email || '',
                    status: p.status || (p.verifiedAt ? 'verified' : 'pending'),
                    addedBy: resolveAuditSource(p),
                    createdAt: p.createdAt ? new Date(p.createdAt).toISOString() : '',
                    verifiedAt: p.verifiedAt ? new Date(p.verifiedAt).toISOString() : '',
                    isActive: p.isActive !== false,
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
                updateData.fullName = (0, types_1.stripGotraFromName)(data.name, [data.gotra]);
            if (data.gender)
                updateData.gender = data.gender;
            if (data.dob !== undefined)
                updateData.dob = data.dob || null;
            if (data.isDeceased !== undefined) {
                updateData.isDeceased = Boolean(data.isDeceased);
                if (!data.isDeceased)
                    updateData.deathDate = null;
            }
            if (data.deathDate !== undefined)
                updateData.deathDate = String(data.deathDate || '').trim() || null;
            if (data.age !== undefined) {
                const parsedAge = parseInt(String(data.age), 10);
                updateData.age = !Number.isNaN(parsedAge) && parsedAge > 0 ? parsedAge : null;
            }
            if (data.bloodGroup !== undefined)
                updateData.bloodGroup = data.bloodGroup || null;
            if (data.guardianName !== undefined)
                updateData.fatherName = (0, types_1.stripGotraFromName)(stripGuardianPrefix(data.guardianName), [data.gotra]);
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
                if (data.companyName === undefined)
                    updateData.companyName = data.occupation;
            }
            if (data.photoUrl !== undefined)
                updateData.photoUrl = data.photoUrl;
            if (data.status === 'verified' && !profile.verifiedAt)
                updateData.verifiedAt = new Date();
            else if (data.status === 'pending' || data.status === 'rejected')
                updateData.verifiedAt = null;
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
            const cleanMemberName = (0, types_1.stripGotraFromName)(data.name, [data.gotra]);
            const profileFields = {
                fullName: cleanMemberName,
                gender: data.gender || (data.name.includes('Smt.') || data.name.includes('Miss') ? 'F' : 'M'),
                dob: data.dob || null,
                isDeceased: Boolean(data.isDeceased),
                deathDate: data.isDeceased ? (String(data.deathDate || '').trim() || null) : null,
                ...(!Number.isNaN(parsedBulkAge) && parsedBulkAge > 0 ? { age: parsedBulkAge } : {}),
                bloodGroup: data.bloodGroup || null,
                fatherName: (0, types_1.stripGotraFromName)(stripGuardianPrefix(data.guardianName), [data.gotra]),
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
                addedBy: formatAddedByLabel(data.actorRole, data.actorName, data.addedBy),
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
                const dup = allProfiles.find((m) => (0, types_1.isSameMemberIdentity)({ ...m, phone: m.userId === userRecord.id ? (userRecord.phoneNumber || '') : '' }, { name: data.name, fatherName: data.guardianName, village: data.village, gotra: data.gotra, phone: cleanPhone }));
                if (dup) {
                    if (data.mergeIfDuplicate) {
                        const dupShop = String(dup.companyName || dup.professionDetails || dup.professionType || '').trim();
                        const inShop = String(data.companyName || data.occupation || '').trim();
                        const diffShop = Boolean(dupShop && inShop && (0, types_1.toBilingualConsonantSkeleton)(dupShop) !== (0, types_1.toBilingualConsonantSkeleton)(inShop));
                        const diffBranch = Boolean(dupShop && inShop && dup.currentCity && data.city && (0, types_1.toBilingualConsonantSkeleton)(dup.currentCity) !== (0, types_1.toBilingualConsonantSkeleton)(data.city));
                        if (diffShop || diffBranch) {
                            await this.addMemberShopIfNew(dup.id, {
                                businessName: inShop,
                                category: String(data.category || ''),
                                city: String(data.city || ''),
                                address: String(data.businessAddress || ''),
                                phone: cleanPhone,
                            });
                            return { ...formatAdminMemberDto(dup, userRecord.phoneNumber || '', userRecord.kycStatus, dup.fatherName || data.guardianName, userRecord.role, userRecord.email || data.email), _merged: true };
                        }
                        const nonEmptyPatch = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== '' && v !== undefined && v !== null));
                        const merged = await this.updateAdminMember(dup.id, nonEmptyPatch);
                        return { ...merged, _merged: true };
                    }
                    throw new Error(`⚠️ "${dup.fullName}" (सुपुत्र/संबंध: ${dup.fatherName || '—'}${dup.nativeVillage ? `, ${dup.nativeVillage}` : ''}) पहले से दर्ज हैं — कृपया नया जोड़ने के बजाय एडिट करें।`);
                }
            }
            const existingProfiles = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, userRecord.id));
            const matchedSameUser = existingProfiles.find((p) => (0, types_1.isSameMemberIdentity)(p, { name: data.name, fatherName: data.guardianName, village: data.village, gotra: data.gotra }));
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
        const inviteUrl = `https://samaj.khatahisab.in/?qr=invite&token=${encodeURIComponent(inviteToken)}&phone=${encodeURIComponent(cleanTarget)}`;
        const shareText = `जय श्री घाँची समाज! 🙏\n\nमैंने (${guarantorName}) आपको श्री घाँची समाज डिजिटल ऐप में सदस्यता हेतु अधिकृत व सत्यापित किया है।\n\nआप नीचे दिए लिंक से सीधे जुड़कर अपनी डिजिटल सदस्यता पूरी करें:\n${inviteUrl}\n\nअधिकृत मोबाइल नंबर: ${cleanTarget}\nसत्यापन संदर्भ: ${guarantorName} (${cleanGuarantor})`;
        return { success: true, vouch: newVouch, shareText, inviteToken, inviteUrl };
    }
    async getInviteByToken(token, phone) {
        if (!token)
            return null;
        const [vouch] = await db_1.db
            .select()
            .from(schema_1.verificationVouches)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.verificationVouches.inviteToken, token), (0, drizzle_orm_1.eq)(schema_1.verificationVouches.status, 'approved')));
        if (!vouch)
            return null;
        const cleanReqPhone = phone ? (0, exports.cleanPhoneNum)(phone) : '';
        if (cleanReqPhone && vouch.targetPhone && (0, exports.cleanPhoneNum)(vouch.targetPhone) !== cleanReqPhone) {
            return null;
        }
        return {
            valid: true,
            targetPhone: (0, exports.cleanPhoneNum)(vouch.targetPhone),
            targetName: vouch.targetName || '',
            targetVillage: vouch.targetVillage || '',
            guarantorName: vouch.guarantorName || 'सत्यापित सदस्य',
            guarantorPhone: (0, exports.cleanPhoneNum)(vouch.guarantorPhone),
        };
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
    // [GSA-BIZ-B-STORAGE-01: Multi-Business Shops & Safe Member Consolidation]
    async addMemberShopIfNew(memberId, shop) {
        const title = String(shop.businessName || '').trim();
        if (!(0, exports.isUuid)(memberId) || !title)
            return false;
        const [owner] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, memberId));
        if (!owner)
            return false;
        const existingExtras = await db_1.db.select().from(schema_1.memberBusinesses).where((0, drizzle_orm_1.eq)(schema_1.memberBusinesses.memberId, memberId));
        const sig = (t, c) => `${(0, types_1.toBilingualConsonantSkeleton)(t)}|${(0, types_1.toBilingualConsonantSkeleton)(c)}`;
        const newSig = sig(title, shop.city);
        const primarySig = sig(owner.companyName || owner.professionDetails || owner.professionType, owner.currentCity);
        const partnerStr = (shop.partnerIds || []).filter((pid) => (0, exports.isUuid)(pid) && pid !== memberId).join(',');
        const matchingExtra = existingExtras.find((e) => sig(e.businessName, e.city) === newSig);
        if (matchingExtra) {
            if (partnerStr && partnerStr !== matchingExtra.partnerIds) {
                await db_1.db.update(schema_1.memberBusinesses).set({ partnerIds: partnerStr }).where((0, drizzle_orm_1.eq)(schema_1.memberBusinesses.id, matchingExtra.id));
            }
            return false;
        }
        if (!partnerStr && newSig === primarySig)
            return false;
        await db_1.db.insert(schema_1.memberBusinesses).values({
            memberId,
            businessName: title,
            category: String(shop.category || '').trim(),
            city: String(shop.city || '').trim(),
            address: String(shop.address || '').trim(),
            phone: (0, exports.cleanPhoneNum)(shop.phone),
            partnerIds: partnerStr,
        });
        return true;
    }
    async getAllBusinesses() {
        const [profiles, allUsers, extraRows] = await Promise.all([
            db_1.db.select({
                id: schema_1.memberProfiles.id, userId: schema_1.memberProfiles.userId, fullName: schema_1.memberProfiles.fullName,
                fatherName: schema_1.memberProfiles.fatherName, gender: schema_1.memberProfiles.gender, paternalGotra: schema_1.memberProfiles.paternalGotra,
                nativeVillage: schema_1.memberProfiles.nativeVillage, nativeDistrict: schema_1.memberProfiles.nativeDistrict,
                currentCity: schema_1.memberProfiles.currentCity, currentAddress: schema_1.memberProfiles.currentAddress,
                companyName: schema_1.memberProfiles.companyName, professionType: schema_1.memberProfiles.professionType,
                professionDetails: schema_1.memberProfiles.professionDetails, guarantorPhone: schema_1.memberProfiles.guarantorPhone,
                parentId: schema_1.memberProfiles.parentId, spouseId: schema_1.memberProfiles.spouseId,
                verifiedAt: schema_1.memberProfiles.verifiedAt,
            }).from(schema_1.memberProfiles),
            db_1.db.select({ id: schema_1.users.id, role: schema_1.users.role, phoneNumber: schema_1.users.phoneNumber, kycStatus: schema_1.users.kycStatus, isActive: schema_1.users.isActive }).from(schema_1.users),
            db_1.db.select().from(schema_1.memberBusinesses),
        ]);
        const userById = new Map(allUsers.map((u) => [u.id, u]));
        const profileById = new Map(profiles.map((p) => [p.id, p]));
        const rawItems = [];
        const seenOwnerShop = new Map();
        const toOwnerMeta = (p, explicitPhone = '') => {
            const userRec = p.userId ? userById.get(p.userId) : null;
            return {
                memberId: p.id,
                ownerName: (p.fullName || '').trim(),
                fatherName: stripGuardianPrefix(p.fatherName),
                gotra: p.paternalGotra || '',
                gender: p.gender || 'M',
                nativeVillage: p.nativeVillage || '',
                nativeDistrict: p.nativeDistrict || '',
                phone: (0, exports.cleanPhoneNum)(explicitPhone) || (0, exports.cleanPhoneNum)(userRec?.phoneNumber) || (0, exports.cleanPhoneNum)(p.guarantorPhone),
                verified: userRec?.kycStatus === 'verified' || Boolean(p.verifiedAt),
            };
        };
        const pushRaw = (owner, shop) => {
            const ownerName = (owner.fullName || '').trim();
            const userRec = owner.userId ? userById.get(owner.userId) : null;
            if (!shop.title || ['not specified', 'member', 'n/a'].includes(shop.title.toLowerCase()))
                return;
            if (userRec?.isActive === false)
                return;
            if (ownerName.toLowerCase().includes('admin') || ownerName.includes('एडमिन') || userRec?.role === 'super_admin')
                return;
            const partnerList = (shop.partnerIds || '').split(',').map((s) => s.trim()).filter((pid) => (0, exports.isUuid)(pid) && pid !== owner.id);
            const sig = `${owner.id}|${(0, types_1.toBilingualConsonantSkeleton)(shop.title)}|${(0, types_1.toBilingualConsonantSkeleton)(shop.city)}`;
            const existing = seenOwnerShop.get(sig);
            if (existing) {
                if (partnerList.length > 0) {
                    partnerList.forEach((pid) => existing.explicitPartners.add(pid));
                    existing.id = shop.id;
                    existing.isExtraShop = shop.isExtraShop;
                }
                return;
            }
            const entry = {
                id: shop.id,
                memberId: owner.id,
                isExtraShop: shop.isExtraShop,
                title: shop.title,
                category: shop.category,
                city: shop.city,
                address: shop.address,
                ownerMeta: toOwnerMeta(owner, shop.phone),
                explicitPartners: new Set(partnerList),
            };
            seenOwnerShop.set(sig, entry);
            rawItems.push(entry);
        };
        for (const m of profiles) {
            const title = (m.companyName || m.professionDetails || m.professionType || '').trim();
            if (!title)
                continue;
            pushRaw(m, {
                id: m.id,
                isExtraShop: false,
                title,
                category: m.companyName && m.professionType && m.professionType !== m.companyName ? m.professionType : '',
                city: (m.currentCity || '').trim(),
                address: (m.currentAddress || '').trim(),
                phone: '',
            });
        }
        for (const b of extraRows) {
            const owner = profileById.get(b.memberId);
            if (!owner)
                continue;
            pushRaw(owner, {
                id: b.id,
                isExtraShop: true,
                title: (b.businessName || '').trim(),
                category: (b.category || '').trim(),
                city: (b.city || '').trim(),
                address: (b.address || '').trim(),
                phone: (b.phone || '').trim(),
                partnerIds: b.partnerIds || '',
            });
        }
        const areSameFamily = (a, b) => {
            if (!a || !b)
                return false;
            if (a.id === b.id)
                return true;
            if (a.parentId === b.id || b.parentId === a.id || a.spouseId === b.id || b.spouseId === a.id)
                return true;
            if (a.parentId && b.parentId && a.parentId === b.parentId)
                return true;
            const v1 = (0, types_1.toBilingualConsonantSkeleton)(a.nativeVillage);
            const v2 = (0, types_1.toBilingualConsonantSkeleton)(b.nativeVillage);
            const g1 = (0, types_1.toBilingualConsonantSkeleton)(a.paternalGotra);
            const g2 = (0, types_1.toBilingualConsonantSkeleton)(b.paternalGotra);
            const f1 = (0, types_1.toBilingualConsonantSkeleton)(stripGuardianPrefix(a.fatherName));
            const f2 = (0, types_1.toBilingualConsonantSkeleton)(stripGuardianPrefix(b.fatherName));
            return Boolean(v1 && v1 === v2 && (!g1 || !g2 || g1 === g2) && f1.length >= 2 && (0, types_1.isSameFatherSkeleton)(f1, f2));
        };
        // Merge joint firms (Auto-family match on same title+city OR explicit partner links)
        const groups = [];
        for (const it of rawItems) {
            const titleSk = (0, types_1.toBilingualConsonantSkeleton)(it.title);
            const citySk = (0, types_1.toBilingualConsonantSkeleton)(it.city);
            const curProf = profileById.get(it.memberId);
            const match = groups.find((g) => {
                if (g.titleSk !== titleSk || g.citySk !== citySk)
                    return false;
                const explicitMatch = g.explicitPartners.has(it.memberId) || g.owners.some((o) => it.explicitPartners.has(o.memberId));
                if (explicitMatch)
                    return true;
                return Boolean(citySk) && g.owners.some((o) => areSameFamily(profileById.get(o.memberId), curProf));
            });
            if (match) {
                if (!match.owners.some((o) => o.memberId === it.memberId))
                    match.owners.push(it.ownerMeta);
                it.explicitPartners.forEach((pid) => match.explicitPartners.add(pid));
                if (!match.address && it.address)
                    match.address = it.address;
                if (!match.category && it.category)
                    match.category = it.category;
                if (it.isExtraShop && !match.isExtraShop) {
                    match.id = it.id;
                    match.memberId = it.memberId;
                    match.isExtraShop = true;
                }
            }
            else {
                groups.push({
                    ...it,
                    titleSk,
                    citySk,
                    owners: [it.ownerMeta],
                    explicitPartners: new Set(it.explicitPartners),
                });
            }
        }
        // Hydrate explicit partners that did not create their own duplicate row
        for (const g of groups) {
            for (const pid of g.explicitPartners) {
                if (g.owners.some((o) => o.memberId === pid))
                    continue;
                const p = profileById.get(pid);
                if (p)
                    g.owners.push(toOwnerMeta(p));
            }
        }
        const countByMember = new Map();
        for (const g of groups) {
            for (const o of g.owners)
                countByMember.set(o.memberId, (countByMember.get(o.memberId) || 0) + 1);
        }
        return groups.map((g) => {
            const primary = g.owners[0];
            const leadProfile = profileById.get(primary.memberId);
            const allFamily = g.owners.length > 1 && g.owners.slice(1).every((o) => areSameFamily(leadProfile, profileById.get(o.memberId)));
            const jointType = g.owners.length > 1 ? (allFamily ? 'family' : 'partnership') : null;
            return {
                id: g.id,
                memberId: g.memberId,
                isExtraShop: g.isExtraShop,
                title: g.title,
                ownerName: primary.ownerName,
                fatherName: primary.fatherName,
                gotra: primary.gotra,
                gender: primary.gender,
                nativeVillage: primary.nativeVillage,
                nativeDistrict: primary.nativeDistrict,
                category: g.category,
                city: g.city,
                address: g.address,
                phone: primary.phone,
                verified: g.owners.some((o) => o.verified),
                owners: g.owners,
                partnerMemberIds: g.owners.map((o) => o.memberId),
                explicitPartnerIds: Array.from(g.explicitPartners),
                jointType,
                branchCount: Math.max(...g.owners.map((o) => countByMember.get(o.memberId) || 1)),
            };
        });
    }
    async saveMemberBusiness(data) {
        const title = String(data.title || data.businessName || '').trim();
        const ownerName = String(data.owner || data.name || '').trim();
        const city = String(data.city || '').trim();
        const address = String(data.businessAddress || data.address || '').trim();
        const category = String(data.category || '').trim();
        const phone = (0, exports.cleanPhoneNum)(data.phone);
        const partnerIds = Array.isArray(data.partnerIds) ? Array.from(new Set(data.partnerIds.filter(exports.isUuid))) : [];
        if (!title)
            throw new Error('व्यवसाय का नाम आवश्यक है।');
        if ((0, exports.isUuid)(data.id) && data.isExtraShop) {
            const [existing] = await db_1.db.select().from(schema_1.memberBusinesses).where((0, drizzle_orm_1.eq)(schema_1.memberBusinesses.id, data.id));
            if (!existing)
                throw new Error('Business not found');
            const partnerStr = partnerIds.filter((pid) => pid !== existing.memberId).join(',');
            const [updated] = await db_1.db.update(schema_1.memberBusinesses).set({ businessName: title, category, city, address, phone, partnerIds: partnerStr }).where((0, drizzle_orm_1.eq)(schema_1.memberBusinesses.id, data.id)).returning();
            return { success: true, data: updated };
        }
        if ((0, exports.isUuid)(data.id) && !data.isExtraShop) {
            const [updated] = await db_1.db.update(schema_1.memberProfiles).set({ companyName: title, professionDetails: title, professionType: category || title, currentCity: city, currentAddress: address }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, data.id)).returning();
            if (!updated)
                throw new Error('Member not found');
            if (partnerIds.some((pid) => pid !== data.id)) {
                await this.addMemberShopIfNew(data.id, { businessName: title, category, city, address, phone, partnerIds });
            }
            return { success: true, data: updated };
        }
        const profiles = await db_1.db.select().from(schema_1.memberProfiles);
        const allUsers = await db_1.db.select().from(schema_1.users);
        const phoneByUid = new Map(allUsers.map((u) => [u.id, (0, exports.cleanPhoneNum)(u.phoneNumber)]));
        let owner = (0, exports.isUuid)(data.memberId) ? profiles.find((p) => p.id === data.memberId) : undefined;
        if (!owner && ownerName) {
            owner = profiles.find((p) => (0, types_1.isSameMemberIdentity)({ ...p, phone: p.userId ? phoneByUid.get(p.userId) : '' }, { name: ownerName, fatherName: data.guardianName, village: data.village, gotra: data.gotra, phone })) || (phone.length === 10 ? profiles.find((p) => p.userId && phoneByUid.get(p.userId) === phone && (0, types_1.toBilingualConsonantSkeleton)(p.fullName) === (0, types_1.toBilingualConsonantSkeleton)(ownerName)) : undefined);
        }
        if (owner) {
            const hasPrimary = Boolean((owner.companyName || owner.professionDetails || '').trim());
            if (hasPrimary || partnerIds.some((pid) => pid !== owner.id)) {
                if (!hasPrimary) {
                    await db_1.db.update(schema_1.memberProfiles).set({ companyName: title, professionDetails: title, professionType: category || title, currentCity: city, currentAddress: address }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, owner.id));
                }
                await this.addMemberShopIfNew(owner.id, { businessName: title, category, city, address, phone, partnerIds });
            }
            else {
                await db_1.db.update(schema_1.memberProfiles).set({ companyName: title, professionDetails: title, professionType: category || title, currentCity: city, currentAddress: address }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, owner.id));
            }
            return { success: true, memberId: owner.id };
        }
        const created = await this.createAdminMember({ name: ownerName, companyName: title, occupation: title, category, city, businessAddress: address, phone, gotra: data.gotra || 'Bhati', actorRole: data.actorRole });
        return { success: true, data: created };
    }
    async deleteMemberBusiness(id, isExtraShop) {
        if (!(0, exports.isUuid)(id))
            return false;
        if (isExtraShop) {
            await db_1.db.delete(schema_1.memberBusinesses).where((0, drizzle_orm_1.eq)(schema_1.memberBusinesses.id, id));
            return true;
        }
        await db_1.db.update(schema_1.memberProfiles).set({ companyName: '', professionDetails: '', professionType: '', currentAddress: '' }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, id));
        return true;
    }
    async consolidateMultiShopMembers() {
        const [profiles, allUsers] = await Promise.all([db_1.db.select().from(schema_1.memberProfiles), db_1.db.select().from(schema_1.users)]);
        const phoneByUid = new Map(allUsers.map((u) => [u.id, (0, exports.cleanPhoneNum)(u.phoneNumber)]));
        const groups = new Map();
        const addToGroup = (k, m) => {
            const list = groups.get(k);
            if (list) {
                if (!list.some((x) => x.id === m.id))
                    list.push(m);
            }
            else
                groups.set(k, [m]);
        };
        for (const m of profiles) {
            const n = (0, types_1.toBilingualConsonantSkeleton)(m.fullName);
            const f = (0, types_1.toBilingualConsonantSkeleton)(m.fatherName);
            const phone = m.userId ? (phoneByUid.get(m.userId) || '') : '';
            if (n.length >= 3 && f.length >= 2) {
                const v = (0, types_1.toBilingualConsonantSkeleton)(m.nativeVillage);
                const g = (0, types_1.toBilingualConsonantSkeleton)(m.paternalGotra);
                addToGroup(`${n}|${v}|${g}`, m);
            }
            if (phone.length === 10 && n.length >= 3) {
                addToGroup(`phone|${phone}|${n}`, m);
            }
        }
        let mergedMembers = 0;
        let addedShops = 0;
        const deletedIds = new Set();
        for (const arr of groups.values()) {
            if (arr.length < 2)
                continue;
            arr.sort((a, b) => (a.parentId || a.spouseId ? 0 : 1) - (b.parentId || b.spouseId ? 0 : 1));
            const primary = arr[0];
            if (deletedIds.has(primary.id))
                continue;
            const pPhone = primary.userId ? (phoneByUid.get(primary.userId) || '') : '';
            for (let i = 1; i < arr.length; i++) {
                const extra = arr[i];
                if (deletedIds.has(extra.id))
                    continue;
                const g1 = (0, types_1.toBilingualConsonantSkeleton)(primary.paternalGotra);
                const g2 = (0, types_1.toBilingualConsonantSkeleton)(extra.paternalGotra);
                if (g1 && g2 && g1 !== g2)
                    continue;
                const f1 = (0, types_1.toBilingualConsonantSkeleton)(primary.fatherName);
                const f2 = (0, types_1.toBilingualConsonantSkeleton)(extra.fatherName);
                const ePhone = extra.userId ? (phoneByUid.get(extra.userId) || '') : '';
                const sameExactPhone = Boolean(pPhone.length === 10 && pPhone === ePhone);
                if (f1 && f2 && !(0, types_1.isSameFatherSkeleton)(f1, f2))
                    continue;
                if (!sameExactPhone && (f1.length < 2 || f2.length < 2))
                    continue;
                const shopTitle1 = String(primary.companyName || primary.professionDetails || primary.professionType || '').trim();
                const shopTitle2 = String(extra.companyName || extra.professionDetails || extra.professionType || '').trim();
                const s1 = (0, types_1.toBilingualConsonantSkeleton)(shopTitle1);
                const s2 = (0, types_1.toBilingualConsonantSkeleton)(shopTitle2);
                const c1 = (0, types_1.toBilingualConsonantSkeleton)(primary.currentCity);
                const c2 = (0, types_1.toBilingualConsonantSkeleton)(extra.currentCity);
                const isMultiShop = Boolean(s1 && s2 && (s1 !== s2 || (c1 && c2 && c1 !== c2)));
                if (!isMultiShop && !sameExactPhone)
                    continue;
                if (isMultiShop) {
                    const inserted = await this.addMemberShopIfNew(primary.id, {
                        businessName: shopTitle2,
                        category: String(extra.professionType || '').trim(),
                        city: String(extra.currentCity || '').trim(),
                        address: String(extra.currentAddress || '').trim(),
                        phone: ePhone,
                    });
                    if (inserted)
                        addedShops++;
                }
                const patch = {};
                if (!primary.parentId && extra.parentId)
                    patch.parentId = extra.parentId;
                if (!primary.spouseId && extra.spouseId) {
                    patch.spouseId = extra.spouseId;
                    patch.spouseName = extra.spouseName;
                }
                if (!primary.photoUrl && extra.photoUrl)
                    patch.photoUrl = extra.photoUrl;
                if (!primary.fatherName && extra.fatherName)
                    patch.fatherName = extra.fatherName;
                if (!shopTitle1 && shopTitle2) {
                    patch.companyName = shopTitle2;
                    patch.professionDetails = shopTitle2;
                    patch.professionType = String(extra.professionType || shopTitle2);
                }
                if (Object.keys(patch).length > 0)
                    await db_1.db.update(schema_1.memberProfiles).set(patch).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, primary.id));
                await db_1.db.update(schema_1.memberBusinesses).set({ memberId: primary.id }).where((0, drizzle_orm_1.eq)(schema_1.memberBusinesses.memberId, extra.id));
                await db_1.db.update(schema_1.memberProfiles).set({ parentId: primary.id }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.parentId, extra.id));
                await db_1.db.update(schema_1.memberProfiles).set({ spouseId: primary.id }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.spouseId, extra.id));
                await db_1.db.delete(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, extra.id));
                deletedIds.add(extra.id);
                mergedMembers++;
            }
        }
        return { mergedMembers, addedShops };
    }
}
exports.AdminKycStorage = AdminKycStorage;
