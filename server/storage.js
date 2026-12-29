"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.storage = exports.DatabaseStorage = void 0;
// [GSA-SRV-B-STORAGE: Core Community Storage Facade (Family Tree, Directory & Matrimony)]
const schema_1 = require("../shared/schema");
const types_1 = require("../shared/types");
const db_1 = require("./db");
const drizzle_orm_1 = require("drizzle-orm");
const adminKycStorage_1 = require("./adminKycStorage");
function buildLineageIndex(rows) {
    const byId = new Map(rows.map((m) => [m.id, m]));
    const reverseSpouse = new Map();
    for (const m of rows) {
        if (m.spouseId && (0, adminKycStorage_1.isUuid)(m.spouseId) && !reverseSpouse.has(m.spouseId)) {
            reverseSpouse.set(m.spouseId, m);
        }
    }
    return { byId, reverseSpouse };
}
function resolveMemberLineage(m, idx) {
    const p1 = m.parentId && (0, adminKycStorage_1.isUuid)(m.parentId) ? idx.byId.get(m.parentId) || null : null;
    const p2 = p1 ? ((p1.spouseId ? idx.byId.get(p1.spouseId) : null) || idx.reverseSpouse.get(p1.id) || null) : null;
    const parents = [p1, p2].filter(Boolean);
    const fatherNode = parents.find((p) => p.gender === 'M') || null;
    const motherNode = parents.find((p) => p.gender === 'F') || null;
    const directSpouse = (m.spouseId ? idx.byId.get(m.spouseId) : null) || idx.reverseSpouse.get(m.id) || null;
    const motherGotra = motherNode?.paternalGotra && motherNode.paternalGotra !== 'Not Specified' ? motherNode.paternalGotra : '';
    return {
        fatherName: (m.fatherName || '').trim() || fatherNode?.fullName || '',
        motherName: (m.motherName || '').trim() || motherNode?.fullName || '',
        nanihalGotra: (m.nanihalGotra || '').trim() || motherGotra,
        nanihalPlace: (m.nanihalPlace || '').trim() || motherNode?.nativeVillage || '',
        spouseId: m.spouseId || directSpouse?.id || null,
        spouseName: (m.spouseName || '').trim() || directSpouse?.fullName || '',
        fatherNode,
        motherNode,
    };
}
class DatabaseStorage extends adminKycStorage_1.AdminKycStorage {
    async getCommunityStats() {
        try {
            const [allMembers, allMatrimony, allBusinesses] = await Promise.all([
                db_1.db.select({ id: schema_1.memberProfiles.id, village: schema_1.memberProfiles.nativeVillage }).from(schema_1.memberProfiles),
                db_1.db
                    .select({ id: schema_1.matrimonialProfiles.id, status: schema_1.matrimonialProfiles.maritalStatus, spouseId: schema_1.memberProfiles.spouseId })
                    .from(schema_1.matrimonialProfiles)
                    .innerJoin(schema_1.memberProfiles, (0, drizzle_orm_1.eq)(schema_1.matrimonialProfiles.memberId, schema_1.memberProfiles.id))
                    .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.matrimonialProfiles.isApprovedByAdmin, true), (0, drizzle_orm_1.eq)(schema_1.matrimonialProfiles.availableForMarriage, true))),
                this.getAllBusinesses(),
            ]);
            const uniqueVillages = new Set(allMembers.map((m) => (m.village || '').trim().toLowerCase()).filter(Boolean));
            const matchesCount = allMatrimony.filter((r) => !r.spouseId && !['Engaged', 'Married'].includes(r.status)).length;
            return {
                membersCount: allMembers.length,
                villagesCount: uniqueVillages.size,
                matchesCount,
                businessesCount: allBusinesses.length,
            };
        }
        catch (err) {
            console.error('DB Error in getCommunityStats:', err);
            return { membersCount: 0, villagesCount: 0, matchesCount: 0, businessesCount: 0 };
        }
    }
    async getFamilyTree(_familyId) {
        try {
            const results = await db_1.db
                .select({
                profile: schema_1.memberProfiles,
                userPhone: schema_1.users.phoneNumber,
            })
                .from(schema_1.memberProfiles)
                .leftJoin(schema_1.users, (0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, schema_1.users.id));
            const allRows = results.map((r) => r.profile);
            const lineageIdx = buildLineageIndex(allRows);
            const matRows = await db_1.db.select({ memberId: schema_1.matrimonialProfiles.memberId, status: schema_1.matrimonialProfiles.maritalStatus, available: schema_1.matrimonialProfiles.availableForMarriage }).from(schema_1.matrimonialProfiles);
            const matByMember = new Map(matRows.map((r) => [r.memberId, r]));
            return results
                .filter((r) => {
                const name = (r.profile.fullName || '').toLowerCase();
                return !name.includes('admin') && !name.includes('एडमिन');
            })
                .map((r) => {
                const m = r.profile;
                const lin = resolveMemberLineage(m, lineageIdx);
                const matEntry = matByMember.get(m.id);
                const matStatus = matEntry?.status;
                const isUnmarried = matStatus === 'Never Married';
                const isEngaged = matStatus === 'Engaged';
                const isDivorced = matStatus === 'Divorced';
                const isWidowed = matStatus === 'Widowed';
                const isMarried = !isEngaged && !isUnmarried && !isDivorced && !isWidowed && Boolean(lin.spouseId || lin.spouseName || m.userId);
                let statusHi;
                let statusEn;
                let statusColor;
                if (isEngaged) {
                    statusHi = 'सगाई हो चुकी';
                    statusEn = 'Engaged';
                    statusColor = 'bg-pink-500 text-white';
                }
                else if (isDivorced) {
                    statusHi = 'तलाक़शुदा';
                    statusEn = 'Divorced';
                    statusColor = 'bg-amber-100 text-amber-900 border border-amber-300';
                }
                else if (isWidowed) {
                    statusHi = 'विधवा / विधुर';
                    statusEn = 'Widowed';
                    statusColor = 'bg-slate-100 text-slate-800 border border-slate-300';
                }
                else if (isUnmarried) {
                    statusHi = 'अविवाहित';
                    statusEn = 'Unmarried';
                    statusColor = 'bg-slate-200 text-slate-700';
                }
                else if (isMarried) {
                    statusHi = 'विवाहित';
                    statusEn = 'Married';
                    statusColor = 'bg-emerald-600 text-white';
                }
                return {
                    id: m.id,
                    userId: m.userId || null,
                    nameEn: m.fullName,
                    nameHi: m.fullName,
                    roleEn: 'Member',
                    roleHi: 'सदस्य',
                    gender: m.gender,
                    fatherName: lin.fatherName,
                    motherName: lin.motherName,
                    nanihalGotra: lin.nanihalGotra,
                    nanihalPlace: lin.nanihalPlace,
                    spouseName: lin.spouseName,
                    phone: r.userPhone || '',
                    dob: m.dob || '',
                    age: m.age || null,
                    isDeceased: Boolean(m.isDeceased),
                    deathDate: m.deathDate || '',
                    village: m.nativeVillage || '',
                    district: m.nativeDistrict || '',
                    gotra: m.paternalGotra || '',
                    parentId: m.parentId || null,
                    spouseId: lin.spouseId,
                    avatarUrl: m.photoUrl || null,
                    hasBiodata: Boolean(matEntry),
                    inMatrimony: matEntry ? Boolean(matEntry.available) : undefined,
                    statusHi,
                    statusEn,
                    statusColor,
                };
            });
        }
        catch (err) {
            console.error('DB Error in getFamilyTree:', err);
            return [];
        }
    }
    async syncMemberPhone(memberId, rawPhone, isVerifiedActor = false) {
        const cleanPhone = (0, adminKycStorage_1.cleanPhoneNum)(rawPhone);
        if (cleanPhone.length < 10)
            return;
        const [profile] = await db_1.db.select({ userId: schema_1.memberProfiles.userId, verifiedAt: schema_1.memberProfiles.verifiedAt }).from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, memberId));
        if (profile?.userId) {
            await db_1.db.update(schema_1.users).set({ phoneNumber: cleanPhone }).where((0, drizzle_orm_1.eq)(schema_1.users.id, profile.userId)).catch(() => { });
        }
        else {
            const [existingUser] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.ilike)(schema_1.users.phoneNumber, `%${cleanPhone}%`));
            if (existingUser) {
                await db_1.db.update(schema_1.memberProfiles).set({ userId: existingUser.id }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, memberId));
            }
            else {
                const [newUser] = await db_1.db.insert(schema_1.users).values({ phoneNumber: cleanPhone, role: 'member', kycStatus: (isVerifiedActor || profile?.verifiedAt) ? 'verified' : 'pending' }).returning();
                await db_1.db.update(schema_1.memberProfiles).set({ userId: newUser.id }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, memberId));
            }
        }
    }
    async syncLinkedLineage(anchorIds) {
        const allRows = await db_1.db.select().from(schema_1.memberProfiles);
        const idx = buildLineageIndex(allRows);
        let healedSpouses = 0;
        let healedChildren = 0;
        const anchorSet = anchorIds?.length ? new Set(anchorIds.filter(adminKycStorage_1.isUuid)) : null;
        // 1. Heal one-way spouse links (e.g. Sajana Devi -> Nenaram JI missing reverse link)
        for (const m of allRows) {
            if (m.spouseId && (0, adminKycStorage_1.isUuid)(m.spouseId)) {
                const partner = idx.byId.get(m.spouseId);
                if (partner && (!partner.spouseId || !partner.spouseName)) {
                    if (!anchorSet || anchorSet.has(m.id) || anchorSet.has(partner.id)) {
                        await db_1.db.update(schema_1.memberProfiles).set({ spouseId: m.id, spouseName: m.fullName }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, partner.id));
                        partner.spouseId = m.id;
                        partner.spouseName = m.fullName;
                        healedSpouses++;
                    }
                }
            }
        }
        const refreshedIdx = buildLineageIndex(allRows);
        for (const m of allRows) {
            if (anchorSet) {
                const linCheck = resolveMemberLineage(m, refreshedIdx);
                const matchesAnchor = anchorSet.has(m.id) ||
                    (m.parentId && anchorSet.has(m.parentId)) ||
                    (linCheck.fatherNode && anchorSet.has(linCheck.fatherNode.id)) ||
                    (linCheck.motherNode && anchorSet.has(linCheck.motherNode.id));
                if (!matchesAnchor)
                    continue;
            }
            const lin = resolveMemberLineage(m, refreshedIdx);
            const patch = {};
            if (!(m.fatherName || '').trim() && lin.fatherName)
                patch.fatherName = lin.fatherName;
            if (!(m.motherName || '').trim() && lin.motherName)
                patch.motherName = lin.motherName;
            if (!(m.nanihalGotra || '').trim() && lin.nanihalGotra)
                patch.nanihalGotra = lin.nanihalGotra;
            if (!(m.nanihalPlace || '').trim() && lin.nanihalPlace)
                patch.nanihalPlace = lin.nanihalPlace;
            if (!(m.spouseName || '').trim() && lin.spouseName)
                patch.spouseName = lin.spouseName;
            if (!m.spouseId && lin.spouseId)
                patch.spouseId = lin.spouseId;
            if (Object.keys(patch).length > 0) {
                await db_1.db.update(schema_1.memberProfiles).set(patch).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, m.id));
                healedChildren++;
            }
        }
        return { healedSpouses, healedChildren };
    }
    async addFamilyMember(memberData) {
        try {
            let gotra = memberData.gotra || 'Not Specified';
            let village = memberData.village || null;
            let district = memberData.district || null;
            const isSpouseLinkRel = ['spouse', 'husband', 'wife', 'fiance', 'fiancee'].includes(memberData.relationType);
            const isSpouseRel = [...['spouse', 'husband', 'wife', 'fiance', 'fiancee'], 'mother', 'grandmother'].includes(memberData.relationType);
            const isSpouseOrFemalePihar = isSpouseRel ||
                (['brother', 'sister', 'father'].includes(memberData.relationType) && memberData.gotra === 'Not Specified');
            const relativeId = memberData.parentId || memberData.spouseId;
            if ((0, adminKycStorage_1.isUuid)(relativeId)) {
                const [relative] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, relativeId));
                if (relative) {
                    if (!isSpouseOrFemalePihar && (gotra === 'Not Specified' || !gotra))
                        gotra = relative.paternalGotra || gotra;
                    if (!isSpouseRel && !village)
                        village = relative.nativeVillage;
                    if (!isSpouseRel && !district)
                        district = relative.nativeDistrict;
                }
            }
            let targetParentId = memberData.parentId || null;
            const isSibling = memberData.relationType === 'brother' || memberData.relationType === 'sister';
            if (isSibling && (0, adminKycStorage_1.isUuid)(memberData.focusId)) {
                const [focusMember] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, memberData.focusId));
                if (focusMember?.parentId) {
                    targetParentId = focusMember.parentId;
                }
                else if (memberData.fatherName?.trim()) {
                    const [createdFather] = await db_1.db
                        .insert(schema_1.memberProfiles)
                        .values({
                        fullName: (0, types_1.stripGotraFromName)(memberData.fatherName, [gotra]),
                        gender: 'M',
                        paternalGotra: gotra,
                        nativeVillage: village,
                        nativeDistrict: district,
                        addedBy: (0, adminKycStorage_1.formatAddedByLabel)(memberData.actorRole, memberData.actorName, memberData.addedBy),
                    })
                        .returning({ id: schema_1.memberProfiles.id });
                    targetParentId = createdFather.id;
                    await db_1.db.update(schema_1.memberProfiles).set({ parentId: createdFather.id }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, memberData.focusId));
                }
                else {
                    targetParentId = null;
                }
            }
            const existingMembers = await db_1.db.select().from(schema_1.memberProfiles);
            const duplicateRow = existingMembers.find((m) => (0, adminKycStorage_1.isSameMemberIdentity)(m, { name: memberData.nameEn, fatherName: memberData.fatherName, village, gotra }));
            if (duplicateRow) {
                return {
                    id: duplicateRow.id,
                    nameEn: duplicateRow.fullName,
                    nameHi: duplicateRow.fullName,
                    gotra: duplicateRow.paternalGotra,
                    village: duplicateRow.nativeVillage || '',
                };
            }
            let selfUserId = null;
            if (memberData.relationType === 'self') {
                const cleanActorPhone = (0, adminKycStorage_1.cleanPhoneNum)(memberData.actorPhone);
                if ((0, adminKycStorage_1.isUuid)(memberData.actorUserId)) {
                    const [u] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.id, memberData.actorUserId));
                    if (u)
                        selfUserId = u.id;
                }
                if (!selfUserId && cleanActorPhone.length >= 10) {
                    const [u] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.ilike)(schema_1.users.phoneNumber, `%${cleanActorPhone}%`));
                    if (u)
                        selfUserId = u.id;
                }
            }
            const parsedAge = memberData.age ? parseInt(memberData.age, 10) : null;
            const isActorAdmin = ['admin', 'super_admin'].includes(memberData.actorRole);
            const [newMember] = await db_1.db
                .insert(schema_1.memberProfiles)
                .values({
                ...(selfUserId ? { userId: selfUserId } : {}),
                fullName: (0, types_1.stripGotraFromName)(memberData.nameEn, [gotra]) || 'Unknown',
                gender: memberData.gender || 'M',
                dob: memberData.dob || null,
                age: parsedAge && !Number.isNaN(parsedAge) ? parsedAge : null,
                isDeceased: Boolean(memberData.isDeceased),
                deathDate: memberData.isDeceased ? (String(memberData.deathDate || '').trim() || null) : null,
                paternalGotra: gotra,
                nativeVillage: village,
                nativeDistrict: district,
                fatherName: memberData.fatherName ? (0, types_1.stripGotraFromName)(memberData.fatherName, [gotra]) : null,
                parentId: targetParentId,
                spouseId: memberData.spouseId || null,
                addedBy: (0, adminKycStorage_1.formatAddedByLabel)(memberData.actorRole, memberData.actorName, memberData.addedBy),
                ...(isActorAdmin ? { verifiedAt: new Date(), verificationMethod: 'admin_entry' } : {}),
            })
                .returning();
            if ((0, adminKycStorage_1.isUuid)(memberData.focusId)) {
                const focusPatch = {};
                if (memberData.backfillFocusGotra && gotra && gotra !== 'Not Specified')
                    focusPatch.paternalGotra = gotra;
                if (memberData.backfillFocusVillage && village)
                    focusPatch.nativeVillage = village;
                if (memberData.relationType === 'father' || memberData.relationType === 'mother')
                    focusPatch.parentId = newMember.id;
                else if (isSpouseLinkRel) {
                    focusPatch.spouseId = newMember.id;
                    focusPatch.spouseName = newMember.fullName;
                }
                if (Object.keys(focusPatch).length > 0) {
                    await db_1.db.update(schema_1.memberProfiles).set(focusPatch).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, memberData.focusId));
                }
            }
            const rawStatus = memberData.maritalStatus || memberData.statusEn;
            if (rawStatus) {
                await this.syncMemberMaritalStatus(newMember.id, rawStatus);
                if (isSpouseLinkRel && (0, adminKycStorage_1.isUuid)(memberData.focusId)) {
                    await this.syncMemberMaritalStatus(memberData.focusId, rawStatus);
                }
            }
            if (memberData.phone) {
                await this.syncMemberPhone(newMember.id, memberData.phone, isActorAdmin);
            }
            const syncIds = [newMember.id, targetParentId, memberData.focusId].filter((v) => Boolean(v && (0, adminKycStorage_1.isUuid)(v)));
            await this.syncLinkedLineage(syncIds).catch(() => { });
            const [finalMember] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, newMember.id));
            const out = finalMember || newMember;
            return {
                id: out.id,
                userId: out.userId || null,
                nameEn: out.fullName,
                nameHi: out.fullName,
                roleEn: memberData.roleEn || 'Family Member',
                gender: out.gender,
                dob: out.dob || '',
                age: out.age || null,
                isDeceased: Boolean(out.isDeceased),
                deathDate: out.deathDate || '',
                gotra: out.paternalGotra || '',
                nanihalGotra: out.nanihalGotra || '',
                fatherName: out.fatherName || '',
                motherName: out.motherName || '',
                village: out.nativeVillage || '',
                district: out.nativeDistrict || '',
                phone: memberData.phone || '',
                parentId: out.parentId || null,
                spouseId: out.spouseId || null,
            };
        }
        catch (err) {
            console.error('DB Error in addFamilyMember:', err);
            throw new Error('Failed to add member to database');
        }
    }
    async updateFamilyMember(id, data) {
        try {
            const updateData = {};
            if (data.name)
                updateData.fullName = (0, types_1.stripGotraFromName)(data.name, [data.gotra]);
            if (data.nameEn)
                updateData.fullName = (0, types_1.stripGotraFromName)(data.nameEn, [data.gotra]);
            if (data.nameHi)
                updateData.fullName = (0, types_1.stripGotraFromName)(data.nameHi, [data.gotra]);
            if (data.fatherName !== undefined)
                updateData.fatherName = data.fatherName ? (0, types_1.stripGotraFromName)(data.fatherName, [data.gotra]) : data.fatherName;
            if (data.gotra !== undefined)
                updateData.paternalGotra = data.gotra || null;
            if (data.village !== undefined)
                updateData.nativeVillage = data.village || null;
            if (data.district !== undefined)
                updateData.nativeDistrict = data.district || null;
            if (data.gender)
                updateData.gender = data.gender;
            if (data.dob !== undefined)
                updateData.dob = data.dob || null;
            if (data.age !== undefined) {
                const parsedAge = parseInt(data.age, 10);
                updateData.age = !Number.isNaN(parsedAge) ? parsedAge : null;
            }
            if (data.isDeceased !== undefined) {
                updateData.isDeceased = Boolean(data.isDeceased);
                if (!data.isDeceased)
                    updateData.deathDate = null;
            }
            if (data.deathDate !== undefined)
                updateData.deathDate = String(data.deathDate || '').trim() || null;
            if (data.avatarUrl !== undefined)
                updateData.photoUrl = data.avatarUrl;
            if (data.photoUrl !== undefined)
                updateData.photoUrl = data.photoUrl;
            if ((0, adminKycStorage_1.isUuid)(id)) {
                if (Object.keys(updateData).length > 0) {
                    await db_1.db.update(schema_1.memberProfiles).set(updateData).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, id));
                }
                if (Array.isArray(data.cascadeMemberIds) && (data.cascadeGotra || data.cascadeVillage)) {
                    const validIds = data.cascadeMemberIds.filter(adminKycStorage_1.isUuid);
                    if (validIds.length > 0) {
                        const cascadeSet = {};
                        if (data.cascadeGotra && data.gotra)
                            cascadeSet.paternalGotra = data.gotra;
                        if (data.cascadeVillage && data.village !== undefined)
                            cascadeSet.nativeVillage = data.village || null;
                        if (Object.keys(cascadeSet).length > 0) {
                            await db_1.db.update(schema_1.memberProfiles).set(cascadeSet).where((0, drizzle_orm_1.inArray)(schema_1.memberProfiles.id, validIds));
                        }
                    }
                }
                await this.syncMemberPhone(id, data.phone, ['admin', 'super_admin'].includes(data.actorRole));
                const explicitShow = typeof data.showInMatrimony === 'boolean' ? data.showInMatrimony : undefined;
                if (data.maritalStatus || data.statusEn || explicitShow !== undefined) {
                    await this.syncMemberMaritalStatus(id, data.maritalStatus || data.statusEn || 'Never Married', explicitShow);
                }
                await this.syncLinkedLineage([id]).catch(() => { });
            }
            return { id, ...data };
        }
        catch (err) {
            console.error('DB Error in updateFamilyMember:', err);
            return { id, ...data };
        }
    }
    async upsertMatrimonialStatus(memberId, dbStatus, preserveAvailability = true, explicitShow) {
        if (!(0, adminKycStorage_1.isUuid)(memberId))
            return;
        const [existing] = await db_1.db.select().from(schema_1.matrimonialProfiles).where((0, drizzle_orm_1.eq)(schema_1.matrimonialProfiles.memberId, memberId));
        if (existing) {
            const available = ['Engaged', 'Married'].includes(dbStatus)
                ? false
                : explicitShow !== undefined
                    ? explicitShow
                    : preserveAvailability ? existing.availableForMarriage : dbStatus === 'Never Married';
            await db_1.db.update(schema_1.matrimonialProfiles).set({ maritalStatus: dbStatus, availableForMarriage: available }).where((0, drizzle_orm_1.eq)(schema_1.matrimonialProfiles.id, existing.id));
        }
        else if (['Engaged', 'Divorced', 'Widowed'].includes(dbStatus) && explicitShow !== false) {
            await db_1.db.insert(schema_1.matrimonialProfiles).values({ memberId, maritalStatus: dbStatus, availableForMarriage: false }).catch(() => { });
        }
    }
    async unlinkFamilySpouse(memberId, partnerNextStatus) {
        if (!(0, adminKycStorage_1.isUuid)(memberId))
            return [];
        const [member] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, memberId));
        const reversePartners = await db_1.db.select({ id: schema_1.memberProfiles.id }).from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.spouseId, memberId));
        const partnerIds = Array.from(new Set([
            ...(member?.spouseId && (0, adminKycStorage_1.isUuid)(member.spouseId) ? [member.spouseId] : []),
            ...reversePartners.map((p) => p.id),
        ])).filter((pid) => pid !== memberId);
        const clearIds = [memberId, ...partnerIds];
        await db_1.db.update(schema_1.memberProfiles).set({ spouseId: null, spouseName: null }).where((0, drizzle_orm_1.inArray)(schema_1.memberProfiles.id, clearIds));
        if (partnerNextStatus) {
            for (const pid of partnerIds)
                await this.upsertMatrimonialStatus(pid, partnerNextStatus);
        }
        return partnerIds;
    }
    async syncMemberMaritalStatus(memberId, rawStatus, explicitShow) {
        if (!(0, adminKycStorage_1.isUuid)(memberId) || !rawStatus)
            return;
        const norm = rawStatus.toLowerCase();
        const dbStatus = norm.includes('engag') ? 'Engaged'
            : norm.includes('divorc') ? 'Divorced'
                : norm.includes('widow') ? 'Widowed'
                    : (norm.includes('unmarried') || norm.includes('never')) ? 'Never Married'
                        : 'Married';
        await this.upsertMatrimonialStatus(memberId, dbStatus, true, explicitShow);
        if (dbStatus === 'Divorced' || dbStatus === 'Never Married') {
            await this.unlinkFamilySpouse(memberId, dbStatus);
        }
    }
    async linkFamilySpouse(memberId, partnerId, maritalStatus = 'Engaged') {
        if (!(0, adminKycStorage_1.isUuid)(memberId) || !(0, adminKycStorage_1.isUuid)(partnerId) || memberId === partnerId) {
            throw new Error('दोनों वैध सदस्य होने आवश्यक हैं।');
        }
        const [member] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, memberId));
        const [partner] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, partnerId));
        if (!member || !partner)
            throw new Error('सदस्य डेटाबेस में नहीं मिला।');
        await db_1.db.update(schema_1.memberProfiles).set({ spouseId: partner.id, spouseName: partner.fullName }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, member.id));
        await db_1.db.update(schema_1.memberProfiles).set({ spouseId: member.id, spouseName: member.fullName }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, partner.id));
        await this.syncMemberMaritalStatus(member.id, maritalStatus);
        await this.syncMemberMaritalStatus(partner.id, maritalStatus);
        await this.syncLinkedLineage([member.id, partner.id]).catch(() => { });
        return { memberId: member.id, partnerId: partner.id, partnerName: partner.fullName, maritalStatus };
    }
    async linkFamilyRelation(focusId, targetId, relationType, commonFatherName) {
        if (!(0, adminKycStorage_1.isUuid)(focusId) || !(0, adminKycStorage_1.isUuid)(targetId) || focusId === targetId) {
            throw new Error('दोनों वैध सदस्य होने आवश्यक हैं।');
        }
        const [focus] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, focusId));
        const [target] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, targetId));
        if (!focus || !target)
            throw new Error('सदस्य डेटाबेस में नहीं मिला।');
        const focusParentId = focus.parentId && (0, adminKycStorage_1.isUuid)(focus.parentId) ? focus.parentId : null;
        if (relationType === 'father') {
            await db_1.db.update(schema_1.memberProfiles).set({
                parentId: target.id,
                fatherName: target.fullName,
            }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, focus.id));
            if (focusParentId && focusParentId !== target.id) {
                const [prevParent] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, focusParentId));
                if (prevParent && prevParent.gender === 'F' && !prevParent.spouseId) {
                    await db_1.db.update(schema_1.memberProfiles).set({ spouseId: target.id, spouseName: target.fullName }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, prevParent.id));
                    await db_1.db.update(schema_1.memberProfiles).set({ spouseId: prevParent.id, spouseName: prevParent.fullName }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, target.id));
                }
            }
        }
        else if (relationType === 'mother') {
            const [curParent] = focusParentId ? await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, focusParentId)) : [];
            if (curParent && curParent.gender === 'M') {
                await db_1.db.update(schema_1.memberProfiles).set({ spouseId: target.id, spouseName: target.fullName }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, curParent.id));
                await db_1.db.update(schema_1.memberProfiles).set({ spouseId: curParent.id, spouseName: curParent.fullName }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, target.id));
            }
            else {
                await db_1.db.update(schema_1.memberProfiles).set({ parentId: target.id }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, focus.id));
            }
        }
        else if (relationType === 'son' || relationType === 'daughter') {
            await db_1.db.update(schema_1.memberProfiles).set({
                parentId: focus.id,
                fatherName: focus.gender === 'M' ? focus.fullName : (focus.spouseName || target.fatherName || null),
            }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, target.id));
        }
        else if (relationType === 'brother' || relationType === 'sister') {
            let sharedParentId = focus.parentId || target.parentId || null;
            let sharedFatherName = focus.fatherName || target.fatherName || commonFatherName?.trim() || '';
            if (!sharedParentId) {
                const resolvedFather = commonFatherName?.trim() || sharedFatherName || `${focus.fullName.split(' ')[0]} के पिता`;
                const [createdFather] = await db_1.db.insert(schema_1.memberProfiles).values({
                    fullName: resolvedFather,
                    gender: 'M',
                    paternalGotra: focus.paternalGotra || target.paternalGotra || 'Not Specified',
                    nativeVillage: focus.nativeVillage || target.nativeVillage || null,
                    nativeDistrict: focus.nativeDistrict || target.nativeDistrict || null,
                }).returning({ id: schema_1.memberProfiles.id, fullName: schema_1.memberProfiles.fullName });
                sharedParentId = createdFather.id;
                sharedFatherName = createdFather.fullName;
            }
            await db_1.db.update(schema_1.memberProfiles).set({ parentId: sharedParentId, fatherName: focus.fatherName || sharedFatherName || null }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, focus.id));
            await db_1.db.update(schema_1.memberProfiles).set({ parentId: sharedParentId, fatherName: target.fatherName || sharedFatherName || null }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, target.id));
        }
        else if (relationType === 'grandfather' && focusParentId) {
            await db_1.db.update(schema_1.memberProfiles).set({ parentId: target.id }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, focusParentId));
        }
        else if (relationType === 'grandmother' && focusParentId) {
            const [father] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, focusParentId));
            const gpId = father?.parentId && (0, adminKycStorage_1.isUuid)(father.parentId) ? father.parentId : null;
            if (gpId) {
                await db_1.db.update(schema_1.memberProfiles).set({ spouseId: target.id, spouseName: target.fullName }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, gpId));
                await db_1.db.update(schema_1.memberProfiles).set({ spouseId: gpId }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, target.id));
            }
            else if (father) {
                await db_1.db.update(schema_1.memberProfiles).set({ parentId: target.id }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, father.id));
            }
        }
        await this.syncLinkedLineage([focusId, targetId, focusParentId].filter((v) => Boolean(v && (0, adminKycStorage_1.isUuid)(v)))).catch(() => { });
        return { focusId, targetId, relationType };
    }
    async deleteFamilyMember(id) {
        try {
            if ((0, adminKycStorage_1.isUuid)(id))
                await db_1.db.delete(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, id));
            return true;
        }
        catch (err) {
            console.error('DB Error in deleteFamilyMember:', err);
            return true;
        }
    }
    async updateMaritalStatus(memberName, status) {
        console.log(`[Database Mutation] Updating ${memberName} status to ${status}`);
        return true;
    }
    // [GSA-SRV-B-STORAGE-03: Directory & Matrimony Queries]
    async getMemberProfiles(query, gotra) {
        try {
            const conditions = [];
            if (query)
                conditions.push((0, drizzle_orm_1.ilike)(schema_1.memberProfiles.fullName, `%${query}%`));
            if (gotra)
                conditions.push((0, drizzle_orm_1.eq)(schema_1.memberProfiles.paternalGotra, gotra));
            const [results, extraShops] = await Promise.all([
                db_1.db
                    .select({
                    profile: schema_1.memberProfiles,
                    phone: schema_1.users.phoneNumber,
                    userPhone: schema_1.users.phoneNumber,
                    userKycStatus: schema_1.users.kycStatus,
                    userIsActive: schema_1.users.isActive,
                    userRole: schema_1.users.role,
                })
                    .from(schema_1.memberProfiles)
                    .leftJoin(schema_1.users, (0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, schema_1.users.id))
                    .where(conditions.length ? (0, drizzle_orm_1.and)(...conditions) : undefined),
                db_1.db.select({ memberId: schema_1.memberBusinesses.memberId, businessName: schema_1.memberBusinesses.businessName, city: schema_1.memberBusinesses.city, partnerIds: schema_1.memberBusinesses.partnerIds }).from(schema_1.memberBusinesses),
            ]);
            const bizByMember = new Map();
            for (const b of extraShops) {
                const ids = [b.memberId, ...(b.partnerIds || '').split(',').map((s) => s.trim())].filter(Boolean);
                for (const id of ids) {
                    const cur = bizByMember.get(id) || { names: [], city: '' };
                    if (b.businessName && !cur.names.includes(b.businessName))
                        cur.names.push(b.businessName);
                    if (!cur.city && b.city)
                        cur.city = b.city;
                    bizByMember.set(id, cur);
                }
            }
            const lookupRows = conditions.length ? await db_1.db.select().from(schema_1.memberProfiles) : results.map((r) => r.profile);
            const lineageIdx = buildLineageIndex(lookupRows);
            return results
                .map((r) => {
                const lin = resolveMemberLineage(r.profile, lineageIdx);
                const linkedBiz = bizByMember.get(r.profile.id);
                return {
                    id: r.profile.id,
                    userId: r.profile.userId,
                    parentId: r.profile.parentId,
                    fullName: r.profile.fullName,
                    gender: r.profile.gender,
                    dob: r.profile.dob,
                    age: r.profile.age,
                    isDeceased: r.profile.isDeceased,
                    paternalGotra: r.profile.paternalGotra,
                    nativeVillage: r.profile.nativeVillage,
                    nativeDistrict: r.profile.nativeDistrict,
                    photoUrl: r.profile.photoUrl,
                    verifiedAt: r.profile.verifiedAt,
                    fatherName: lin.fatherName || r.profile.fatherName || null,
                    motherName: lin.motherName || r.profile.motherName || null,
                    nanihalGotra: lin.nanihalGotra || r.profile.nanihalGotra || null,
                    nanihalPlace: lin.nanihalPlace || r.profile.nanihalPlace || null,
                    spouseId: lin.spouseId,
                    spouseName: lin.spouseName || r.profile.spouseName || null,
                    currentCity: r.profile.currentCity || linkedBiz?.city || '',
                    companyName: r.profile.companyName || (linkedBiz?.names.join(', ') || ''),
                    professionType: r.profile.professionType || r.profile.professionDetails || (linkedBiz?.names.join(', ') || ''),
                    phone: r.userPhone || r.profile.phone || r.profile.guarantorPhone || null,
                    kycStatus: r.userKycStatus || (r.profile.verifiedAt ? 'verified' : 'pending'),
                    isActive: r.userIsActive !== false,
                    role: r.userRole || 'member',
                };
            })
                .filter((m) => {
                const name = (m.fullName || '').toLowerCase();
                const role = (m.role || '').toLowerCase();
                return !name.includes('admin') && !name.includes('एडमिन') && role !== 'super_admin';
            });
        }
        catch (err) {
            console.error('DB Error in getMemberProfiles:', err);
            return [];
        }
    }
    async getMatrimonialProfiles(includeHidden = false) {
        try {
            const rawResults = await db_1.db
                .select({
                id: schema_1.matrimonialProfiles.id,
                memberId: schema_1.matrimonialProfiles.memberId,
                userId: schema_1.memberProfiles.userId,
                parentId: schema_1.memberProfiles.parentId,
                spouseId: schema_1.memberProfiles.spouseId,
                name: schema_1.memberProfiles.fullName,
                gender: schema_1.memberProfiles.gender,
                dob: schema_1.memberProfiles.dob,
                age: schema_1.memberProfiles.age,
                height: schema_1.matrimonialProfiles.heightFeet,
                education: schema_1.matrimonialProfiles.prefEducation,
                memberEducation: schema_1.memberProfiles.educationQualification,
                profession: schema_1.memberProfiles.professionType,
                company: schema_1.memberProfiles.companyName,
                city: schema_1.memberProfiles.currentCity,
                village: schema_1.memberProfiles.nativeVillage,
                phone: schema_1.users.phoneNumber,
                gotra: schema_1.memberProfiles.paternalGotra,
                nanihal: schema_1.memberProfiles.nanihalGotra,
                photo: schema_1.memberProfiles.photoUrl,
                status: schema_1.matrimonialProfiles.maritalStatus,
                availableForMarriage: schema_1.matrimonialProfiles.availableForMarriage,
                horoscopeManglik: schema_1.matrimonialProfiles.horoscopeManglik,
                verified: schema_1.matrimonialProfiles.isApprovedByAdmin,
                fatherName: schema_1.memberProfiles.fatherName,
                motherName: schema_1.memberProfiles.motherName,
                userIsActive: schema_1.users.isActive,
            })
                .from(schema_1.matrimonialProfiles)
                .innerJoin(schema_1.memberProfiles, (0, drizzle_orm_1.eq)(schema_1.matrimonialProfiles.memberId, schema_1.memberProfiles.id))
                .leftJoin(schema_1.users, (0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, schema_1.users.id))
                .where(includeHidden
                ? (0, drizzle_orm_1.eq)(schema_1.matrimonialProfiles.isApprovedByAdmin, true)
                : (0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.matrimonialProfiles.isApprovedByAdmin, true), (0, drizzle_orm_1.eq)(schema_1.matrimonialProfiles.availableForMarriage, true)));
            const results = (rawResults || []).filter((r) => r.userIsActive !== false && !r.spouseId && !['Engaged', 'Married'].includes(r.status));
            if (results.length === 0)
                return [];
            const needParents = results.some((r) => r.parentId && (!r.fatherName || !r.motherName || !r.nanihal));
            const familyLookup = needParents
                ? await db_1.db.select({
                    id: schema_1.memberProfiles.id, fullName: schema_1.memberProfiles.fullName, gender: schema_1.memberProfiles.gender,
                    spouseId: schema_1.memberProfiles.spouseId, paternalGotra: schema_1.memberProfiles.paternalGotra, nativeVillage: schema_1.memberProfiles.nativeVillage,
                }).from(schema_1.memberProfiles)
                : [];
            const lineageIdx = buildLineageIndex(familyLookup);
            return results.map((r) => {
                let computedAge = r.age;
                if (r.dob) {
                    const birth = new Date(r.dob);
                    if (!Number.isNaN(birth.getTime())) {
                        const today = new Date();
                        let a = today.getFullYear() - birth.getFullYear();
                        const m = today.getMonth() - birth.getMonth();
                        if (m < 0 || (m === 0 && today.getDate() < birth.getDate()))
                            a--;
                        if (a >= 0)
                            computedAge = a;
                    }
                }
                const lin = r.parentId
                    ? resolveMemberLineage({ parentId: r.parentId, fatherName: r.fatherName, motherName: r.motherName, nanihalGotra: r.nanihal }, lineageIdx)
                    : null;
                return {
                    ...r,
                    education: r.education || r.memberEducation || '',
                    age: computedAge || 25,
                    fatherName: lin?.fatherName || r.fatherName || null,
                    motherName: lin?.motherName || r.motherName || null,
                    nanihal: lin?.nanihalGotra || r.nanihal || '',
                };
            });
        }
        catch (err) {
            console.error('Error in getMatrimonialProfiles:', err);
            return [];
        }
    }
    async createMatrimonialProfile(data) {
        const defaultAvatar = data.gender === 'female' || data.gender === 'F' ? '/avatars/marwadi-female.jpg' : '/avatars/marwadi-male.jpg';
        try {
            let memberId = (0, adminKycStorage_1.isUuid)(data.memberId) ? data.memberId : null;
            if (memberId) {
                const [existingMember] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, memberId));
                if (existingMember) {
                    await db_1.db
                        .update(schema_1.memberProfiles)
                        .set({
                        dob: data.dob || existingMember.dob || null,
                        age: parseInt(data.age) || existingMember.age || 25,
                        fatherName: data.fatherName ? (0, types_1.stripGotraFromName)(data.fatherName, [data.gotra]) : (existingMember.fatherName || null),
                        motherName: data.motherName ? (0, types_1.stripGotraFromName)(data.motherName, [data.gotra, data.nanihal]) : (existingMember.motherName || null),
                        paternalGotra: data.gotra || existingMember.paternalGotra || 'भाटी',
                        nanihalGotra: data.nanihal || existingMember.nanihalGotra || null,
                        currentCity: data.city || existingMember.currentCity || null,
                        nativeVillage: data.village || existingMember.nativeVillage || null,
                        educationQualification: data.education || existingMember.educationQualification || null,
                        professionType: data.profession || existingMember.professionType || null,
                        professionDetails: data.profession || existingMember.professionDetails || null,
                        photoUrl: data.photo || existingMember.photoUrl || defaultAvatar,
                    })
                        .where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, memberId));
                }
                else {
                    memberId = null;
                }
            }
            if (!memberId) {
                const [newMember] = await db_1.db
                    .insert(schema_1.memberProfiles)
                    .values({
                    fullName: (0, types_1.stripGotraFromName)(data.name, [data.gotra]),
                    gender: data.gender || 'male',
                    dob: data.dob || null,
                    age: parseInt(data.age) || 25,
                    paternalGotra: data.gotra || 'भाटी',
                    nanihalGotra: data.nanihal || '',
                    fatherName: (0, types_1.stripGotraFromName)(data.fatherName, [data.gotra]),
                    motherName: (0, types_1.stripGotraFromName)(data.motherName, [data.gotra, data.nanihal]),
                    currentCity: data.city || '',
                    nativeVillage: data.village || '',
                    educationQualification: data.education || '',
                    professionType: data.profession || '',
                    companyName: data.company || '',
                    photoUrl: data.photo || defaultAvatar,
                    addedBy: (0, adminKycStorage_1.formatAddedByLabel)(data.actorRole, data.actorName, data.addedBy || 'Matrimony'),
                })
                    .returning({ id: schema_1.memberProfiles.id });
                memberId = newMember.id;
            }
            const [existingMat] = await db_1.db.select().from(schema_1.matrimonialProfiles).where((0, drizzle_orm_1.eq)(schema_1.matrimonialProfiles.memberId, memberId));
            const newMatrimony = existingMat
                ? (await db_1.db
                    .update(schema_1.matrimonialProfiles)
                    .set({
                    maritalStatus: data.status || existingMat.maritalStatus,
                    heightFeet: data.height || existingMat.heightFeet,
                    prefEducation: data.education || existingMat.prefEducation,
                    availableForMarriage: true,
                })
                    .where((0, drizzle_orm_1.eq)(schema_1.matrimonialProfiles.id, existingMat.id))
                    .returning())[0]
                : (await db_1.db
                    .insert(schema_1.matrimonialProfiles)
                    .values({
                    memberId,
                    maritalStatus: data.status || 'Never Married',
                    heightFeet: data.height || "5'6\"",
                    prefEducation: data.education || '',
                    availableForMarriage: true,
                    isApprovedByAdmin: true,
                    horoscopeManglik: data.horoscopeManglik || 'no',
                })
                    .returning())[0];
            return {
                id: newMatrimony.id,
                memberId,
                name: data.name,
                age: parseInt(data.age) || 25,
                height: data.height || "5'6\"",
                education: data.education || '',
                profession: data.profession || '',
                company: data.company || '',
                city: data.city || '',
                gotra: data.gotra || 'भाटी',
                nanihal: data.nanihal || '',
                photo: data.photo || defaultAvatar,
                status: data.status || 'Never Married',
                verified: true,
                fatherName: data.fatherName || '',
                motherName: data.motherName || '',
            };
        }
        catch (err) {
            console.error('DB Error in createMatrimonialProfile:', err);
            throw new Error('बायोडाटा डेटाबेस में सेव नहीं हो सका।');
        }
    }
    async getMatrimonialProfileById(id) {
        if (!(0, adminKycStorage_1.isUuid)(id))
            return null;
        const [row] = await db_1.db.select().from(schema_1.matrimonialProfiles).where((0, drizzle_orm_1.eq)(schema_1.matrimonialProfiles.id, id));
        return row || null;
    }
    async updateMatrimonialProfile(id, data) {
        if (!(0, adminKycStorage_1.isUuid)(id))
            throw new Error('अमान्य वैवाहिक प्रोफ़ाइल ID।');
        const [existing] = await db_1.db.select().from(schema_1.matrimonialProfiles).where((0, drizzle_orm_1.eq)(schema_1.matrimonialProfiles.id, id));
        if (!existing)
            throw new Error('वैवाहिक प्रोफ़ाइल नहीं मिली।');
        const [member] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, existing.memberId));
        const nextStatus = data.status ?? existing.maritalStatus;
        const nextGotra = data.gotra || member?.paternalGotra || 'भाटी';
        const nextNanihal = data.nanihal ?? member?.nanihalGotra ?? '';
        const nextAvailable = !['Engaged', 'Married'].includes(nextStatus)
            && (typeof data.availableForMarriage === 'boolean' ? data.availableForMarriage : existing.availableForMarriage);
        await db_1.db
            .update(schema_1.matrimonialProfiles)
            .set({
            heightFeet: data.height ?? existing.heightFeet,
            prefEducation: data.education ?? existing.prefEducation,
            maritalStatus: nextStatus,
            horoscopeManglik: data.horoscopeManglik ?? existing.horoscopeManglik,
            availableForMarriage: nextAvailable,
        })
            .where((0, drizzle_orm_1.eq)(schema_1.matrimonialProfiles.id, id));
        if (member) {
            await db_1.db
                .update(schema_1.memberProfiles)
                .set({
                fullName: data.name ? (0, types_1.stripGotraFromName)(data.name, [nextGotra]) : member.fullName,
                gender: data.gender ? (data.gender === 'female' || data.gender === 'F' ? 'F' : 'M') : member.gender,
                dob: data.dob !== undefined ? (data.dob || null) : member.dob,
                age: data.age ? (parseInt(data.age) || member.age) : member.age,
                paternalGotra: nextGotra,
                nanihalGotra: nextNanihal || null,
                fatherName: data.fatherName !== undefined ? ((0, types_1.stripGotraFromName)(data.fatherName, [nextGotra]) || null) : member.fatherName,
                motherName: data.motherName !== undefined ? ((0, types_1.stripGotraFromName)(data.motherName, [nextGotra, nextNanihal]) || null) : member.motherName,
                currentCity: data.city !== undefined ? (data.city || null) : member.currentCity,
                nativeVillage: data.village !== undefined ? (data.village || null) : member.nativeVillage,
                educationQualification: data.education !== undefined ? (data.education || null) : member.educationQualification,
                professionType: data.profession !== undefined ? (data.profession || null) : member.professionType,
                professionDetails: data.profession !== undefined ? (data.profession || null) : member.professionDetails,
                companyName: data.company !== undefined ? (data.company || null) : member.companyName,
                photoUrl: data.photo || member.photoUrl,
            })
                .where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, member.id));
            if (data.phone !== undefined) {
                await this.syncMemberPhone(member.id, data.phone, ['admin', 'super_admin'].includes(data.actorRole));
            }
        }
        const updatedList = await this.getMatrimonialProfiles(true);
        return updatedList.find((x) => x.id === id) || { id, memberId: existing.memberId, ...data };
    }
    async deleteMatrimonialProfile(id) {
        if (!(0, adminKycStorage_1.isUuid)(id))
            throw new Error('अमान्य वैवाहिक प्रोफ़ाइल ID।');
        await db_1.db.delete(schema_1.matrimonialProfiles).where((0, drizzle_orm_1.eq)(schema_1.matrimonialProfiles.id, id));
        return true;
    }
    async pickPrimaryProfile(userId) {
        const rows = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, userId));
        return rows.find((p) => Boolean(p.parentId || p.spouseId)) || rows[0] || null;
    }
    async getMemberByContact(contact) {
        try {
            if (!contact)
                return null;
            const clean = (0, adminKycStorage_1.cleanPhoneNum)(contact);
            let userRecord = null;
            let profile = null;
            if ((0, adminKycStorage_1.isUuid)(contact)) {
                const [p] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.or)((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, contact), (0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, contact)));
                if (p) {
                    profile = p;
                    if (p.userId)
                        [userRecord] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.id, p.userId));
                }
                else {
                    [userRecord] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.id, contact));
                    if (userRecord)
                        profile = await this.pickPrimaryProfile(userRecord.id);
                }
            }
            else if (contact.includes('@')) {
                [userRecord] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.ilike)(schema_1.users.email, contact.trim().toLowerCase()));
                if (userRecord)
                    profile = await this.pickPrimaryProfile(userRecord.id);
            }
            else if (clean.length >= 8) {
                [userRecord] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.ilike)(schema_1.users.phoneNumber, `%${clean}%`));
                if (userRecord)
                    profile = await this.pickPrimaryProfile(userRecord.id);
            }
            const superEmail = (process.env.SUPER_ADMIN_EMAIL || 'techorlifeindia@gmail.com').trim().toLowerCase();
            const resolvedEmail = (userRecord?.email || (contact.includes('@') ? contact : '')).trim().toLowerCase();
            const isSuper = Boolean(resolvedEmail && resolvedEmail === superEmail);
            if (!profile && !userRecord)
                return null;
            let resolvedFather = profile?.fatherName || '';
            let resolvedMother = profile?.motherName || '';
            let resolvedNanihalGotra = profile?.nanihalGotra || '';
            let resolvedNanihalPlace = profile?.nanihalPlace || '';
            if (profile?.parentId && (!resolvedFather || !resolvedMother || !resolvedNanihalGotra || !resolvedNanihalPlace)) {
                const allProfiles = await db_1.db.select({
                    id: schema_1.memberProfiles.id, fullName: schema_1.memberProfiles.fullName, gender: schema_1.memberProfiles.gender,
                    parentId: schema_1.memberProfiles.parentId, spouseId: schema_1.memberProfiles.spouseId,
                    paternalGotra: schema_1.memberProfiles.paternalGotra, nativeVillage: schema_1.memberProfiles.nativeVillage,
                }).from(schema_1.memberProfiles);
                const lin = resolveMemberLineage(profile, buildLineageIndex(allProfiles));
                resolvedFather = resolvedFather || lin.fatherName;
                resolvedMother = resolvedMother || lin.motherName;
                resolvedNanihalGotra = resolvedNanihalGotra || lin.nanihalGotra;
                resolvedNanihalPlace = resolvedNanihalPlace || lin.nanihalPlace;
            }
            let resolvedCity = profile?.currentCity || '';
            let resolvedAddr = profile?.currentAddress || '';
            let resolvedBiz = profile?.companyName || '';
            let resolvedProf = profile?.professionType || profile?.professionDetails || '';
            if (profile?.id && (!resolvedCity || !resolvedAddr || (!resolvedBiz && !resolvedProf))) {
                const linkedShops = await db_1.db
                    .select({ businessName: schema_1.memberBusinesses.businessName, city: schema_1.memberBusinesses.city, address: schema_1.memberBusinesses.address })
                    .from(schema_1.memberBusinesses)
                    .where((0, drizzle_orm_1.or)((0, drizzle_orm_1.eq)(schema_1.memberBusinesses.memberId, profile.id), (0, drizzle_orm_1.ilike)(schema_1.memberBusinesses.partnerIds, `%${profile.id}%`)));
                if (linkedShops.length > 0) {
                    const names = Array.from(new Set(linkedShops.map((s) => s.businessName).filter(Boolean)));
                    if (!resolvedBiz && names.length)
                        resolvedBiz = names.join(', ');
                    if (!resolvedProf && names.length)
                        resolvedProf = names.join(', ');
                    if (!resolvedCity)
                        resolvedCity = linkedShops.find((s) => s.city)?.city || '';
                    if (!resolvedAddr)
                        resolvedAddr = linkedShops.find((s) => s.address)?.address || '';
                }
            }
            return {
                id: profile?.id || userRecord?.id || '',
                memberCode: isSuper ? 'GHS-SUP-001' : `GHS-${String(userRecord?.id || profile?.id || '').slice(0, 4).toUpperCase()}`,
                fullName: profile?.fullName || (isSuper ? 'मुख्य व्यवस्थापक' : ''),
                paternalGotra: profile?.paternalGotra || '',
                nanihalGotra: resolvedNanihalGotra,
                nanihalPlace: resolvedNanihalPlace,
                role: isSuper ? 'super_admin' : (userRecord?.role || 'member'),
                phone: userRecord?.phoneNumber || '',
                email: userRecord?.email || '',
                kycStatus: isSuper ? 'verified' : (userRecord?.kycStatus || 'pending'),
                isActive: userRecord?.isActive !== false,
                guarantorName: profile?.guarantorName || '',
                verifiedAt: profile?.verifiedAt || null,
                nativeVillage: profile?.nativeVillage || '',
                nativeDistrict: profile?.nativeDistrict || '',
                currentCity: resolvedCity,
                currentAddress: resolvedAddr,
                professionType: resolvedProf,
                companyName: resolvedBiz,
                fatherName: resolvedFather,
                motherName: resolvedMother,
                photoUrl: profile?.photoUrl || '',
            };
        }
        catch (err) {
            console.error('DB Error in getMemberByContact:', err);
            return null;
        }
    }
    async getPublicMemberPass(identifier, viewerId = '') {
        const raw = String(identifier || '').trim();
        if (!raw)
            return null;
        let info = await this.getMemberByContact(raw);
        if (!info && /^GHS-[A-Z0-9]{4,}$/i.test(raw)) {
            const hex = raw.replace(/^GHS-/i, '').toLowerCase();
            const [allU, allP] = await Promise.all([
                db_1.db.select({ id: schema_1.users.id }).from(schema_1.users),
                db_1.db.select({ id: schema_1.memberProfiles.id }).from(schema_1.memberProfiles),
            ]);
            const matchId = allU.find((u) => u.id.toLowerCase().startsWith(hex))?.id || allP.find((p) => p.id.toLowerCase().startsWith(hex))?.id;
            if (matchId)
                info = await this.getMemberByContact(matchId);
        }
        if (!info)
            return null;
        let canViewFullContact = false;
        if (viewerId === 'admin-1') {
            canViewFullContact = true;
        }
        else if (viewerId) {
            const viewer = await this.getMemberByContact(viewerId);
            if (viewer && viewer.isActive !== false && (viewer.kycStatus === 'verified' || viewer.role === 'admin' || viewer.role === 'super_admin')) {
                canViewFullContact = true;
            }
        }
        const rawPhone = (0, adminKycStorage_1.cleanPhoneNum)(info.phone);
        const showPhone = canViewFullContact && info.isActive !== false;
        return {
            id: info.id,
            memberCode: info.memberCode,
            fullName: info.fullName,
            fatherName: info.fatherName,
            paternalGotra: info.paternalGotra,
            nanihalGotra: info.nanihalGotra,
            nativeVillage: info.nativeVillage,
            nativeDistrict: info.nativeDistrict,
            currentCity: info.currentCity,
            occupation: info.companyName || info.professionType || '',
            currentAddress: showPhone ? info.currentAddress : '',
            photoUrl: info.photoUrl,
            kycStatus: info.kycStatus,
            isActive: info.isActive !== false,
            guarantorName: info.guarantorName || '',
            verifiedAt: info.verifiedAt || null,
            maskedPhone: rawPhone.length >= 4 ? `${rawPhone.slice(0, 5)}*****` : '',
            fullPhone: showPhone ? rawPhone : '',
            serverTimestamp: new Date().toISOString(),
        };
    }
    async findOrCreateUserByAuth(type, target) {
        const cleanTarget = type === 'email' ? target.trim().toLowerCase() : target.replace(/\D/g, '').slice(-10);
        const superEmail = (process.env.SUPER_ADMIN_EMAIL || 'techorlifeindia@gmail.com').trim().toLowerCase();
        const isSuper = type === 'email' && cleanTarget === superEmail;
        let [userRecord] = type === 'email'
            ? await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.ilike)(schema_1.users.email, cleanTarget))
            : await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.ilike)(schema_1.users.phoneNumber, `%${cleanTarget}%`));
        if (userRecord && userRecord.isActive === false && !isSuper) {
            throw new Error('आपका खाता निष्क्रिय (Deactivated) है। पुनः सक्रिय करने के लिए समाज एडमिन से संपर्क करें।');
        }
        if (!userRecord) {
            [userRecord] = await db_1.db
                .insert(schema_1.users)
                .values({
                phoneNumber: type === 'whatsapp' ? cleanTarget : null,
                email: type === 'email' ? cleanTarget : null,
                role: isSuper ? 'super_admin' : 'member',
                kycStatus: isSuper ? 'verified' : 'pending',
            })
                .returning();
        }
        else if (isSuper && (userRecord.role !== 'super_admin' || userRecord.kycStatus !== 'verified')) {
            [userRecord] = await db_1.db
                .update(schema_1.users)
                .set({ role: 'super_admin', kycStatus: 'verified' })
                .where((0, drizzle_orm_1.eq)(schema_1.users.id, userRecord.id))
                .returning();
        }
        const profile = await this.pickPrimaryProfile(userRecord.id);
        if (!isSuper && type === 'whatsapp' && userRecord.kycStatus !== 'verified') {
            const [approvedInvite] = await db_1.db
                .select()
                .from(schema_1.verificationVouches)
                .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.ilike)(schema_1.verificationVouches.targetPhone, `%${cleanTarget}%`), (0, drizzle_orm_1.eq)(schema_1.verificationVouches.status, 'approved')));
            if (approvedInvite) {
                [userRecord] = await db_1.db.update(schema_1.users).set({ kycStatus: 'verified' }).where((0, drizzle_orm_1.eq)(schema_1.users.id, userRecord.id)).returning();
                if (profile && !profile.verifiedAt) {
                    await db_1.db.update(schema_1.memberProfiles).set({
                        verifiedByMemberId: approvedInvite.guarantorId,
                        verifiedAt: new Date(),
                        verificationMethod: 'peer_vouch',
                        guarantorPhone: approvedInvite.guarantorPhone,
                        guarantorName: approvedInvite.guarantorName,
                    }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, profile.id));
                }
            }
        }
        if (profile && !isSuper && userRecord.kycStatus !== 'verified' && userRecord.kycStatus !== 'rejected' && profile.verificationMethod !== 'self_signup_pending') {
            [userRecord] = await db_1.db.update(schema_1.users).set({ kycStatus: 'verified' }).where((0, drizzle_orm_1.eq)(schema_1.users.id, userRecord.id)).returning();
            if (!profile.verifiedAt) {
                await db_1.db.update(schema_1.memberProfiles).set({ verifiedAt: new Date(), verificationMethod: 'otp_pre_registered' }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, profile.id));
            }
        }
        return {
            id: profile?.id || userRecord.id,
            name: profile?.fullName || (isSuper ? 'मुख्य व्यवस्थापक' : ''),
            gotra: profile?.paternalGotra || '',
            role: isSuper ? 'super_admin' : (userRecord.role || 'member'),
            memberId: isSuper ? 'GHS-SUP-001' : `GHS-${userRecord.id.slice(0, 4).toUpperCase()}`,
            mobile: userRecord.phoneNumber || (type === 'whatsapp' ? cleanTarget : ''),
            email: userRecord.email || (type === 'email' ? cleanTarget : ''),
            kycStatus: isSuper ? 'verified' : (userRecord.kycStatus || 'pending'),
            photoUrl: profile?.photoUrl || '',
        };
    }
}
exports.DatabaseStorage = DatabaseStorage;
exports.storage = new DatabaseStorage();
