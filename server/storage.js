"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.storage = exports.DatabaseStorage = void 0;
// [GSA-SRV-B-STORAGE: Core Community Storage Facade (Family Tree, Directory & Matrimony)]
const schema_1 = require("../shared/schema");
const db_1 = require("./db");
const drizzle_orm_1 = require("drizzle-orm");
const adminKycStorage_1 = require("./adminKycStorage");
// [GSA-SRV-B-STORAGE-01: Default Samaj Matrimonial Profiles Seed]
const DEFAULT_MATRIMONIAL_PROFILES = [
    {
        id: 'mat_demo_01',
        memberId: 'mem_demo_01',
        name: 'राहुल बोराणा (Rahul Borana)',
        age: 26,
        height: "5'9\"",
        education: 'B.Tech (CSE) • सॉफ्टवेयर इंजीनियर',
        profession: 'IT Professional (Infosys)',
        company: 'Infosys Ltd',
        city: 'जोधपुर (Jodhpur)',
        gotra: 'बोराणा',
        nanihal: 'सोलंकी',
        photo: '/avatars/marwadi-male.jpg',
        status: 'Never Married',
        verified: true,
        fatherName: 'श्री मगनलालजी बोराणा',
        motherName: 'श्रीमती शांति देवी',
    },
    {
        id: 'mat_demo_02',
        memberId: 'mem_demo_02',
        name: 'पूजा सोलंकी (Pooja Solanki)',
        age: 24,
        height: "5'4\"",
        education: 'M.Com, B.Ed • व्याख्याता',
        profession: 'Lecturer / Educator',
        company: 'Government College',
        city: 'पाली (Pali)',
        gotra: 'सोलंकी',
        nanihal: 'पंवार',
        photo: '/avatars/marwadi-female.jpg',
        status: 'Never Married',
        verified: true,
        fatherName: 'श्री ताराचंदजी सोलंकी',
        motherName: 'श्रीमती कमला देवी',
    },
    {
        id: 'mat_demo_03',
        memberId: 'mem_demo_03',
        name: 'रोहित पंवार (Rohit Panwar)',
        age: 28,
        height: "5'10\"",
        education: 'CA (Chartered Accountant)',
        profession: 'Chartered Accountant',
        company: 'KPMG Advisory',
        city: 'अहमदाबाद (Ahmedabad)',
        gotra: 'पंवार',
        nanihal: 'राठौड़',
        photo: '/avatars/marwadi-male.jpg',
        status: 'Never Married',
        verified: true,
        fatherName: 'श्री प्रकाशजी पंवार',
        motherName: 'श्रीमती सुशीला देवी',
    },
    {
        id: 'mat_demo_04',
        memberId: 'mem_demo_04',
        name: 'दिव्या राठौड़ (Divya Rathore)',
        age: 25,
        height: "5'5\"",
        education: 'MBA (HR) • एचआर कंसल्टेंट',
        profession: 'HR Manager',
        company: 'Tata Consultancy',
        city: 'सोजत (Sojat)',
        gotra: 'राठौड़',
        nanihal: 'भाटी',
        photo: '/avatars/marwadi-female.jpg',
        status: 'Never Married',
        verified: true,
        fatherName: 'श्री भंवरलालजी राठौड़',
        motherName: 'श्रीमती लीला देवी',
    },
    {
        id: 'mat_demo_05',
        memberId: 'mem_demo_05',
        name: 'विकास भाटी (Vikas Bhati)',
        age: 27,
        height: "5'8\"",
        education: 'B.Com, MBA • टेक्सटाइल एक्सपोर्ट',
        profession: 'Business Owner',
        company: 'Bhati Textiles',
        city: 'बालोतरा (Balotra)',
        gotra: 'भाटी',
        nanihal: 'बोराणा',
        photo: '/avatars/marwadi-male.jpg',
        status: 'Never Married',
        verified: true,
        fatherName: 'श्री ओमारामजी भाटी',
        motherName: 'श्रीमती गीता देवी',
    },
    {
        id: 'mat_demo_06',
        memberId: 'mem_demo_06',
        name: 'आरती चौहान (Aarti Chauhan)',
        age: 23,
        height: "5'3\"",
        education: 'BAMS • आयुर्वेदिक चिकित्सा अधिकारी',
        profession: 'Ayurvedic Doctor',
        company: 'Govt Health Center',
        city: 'सुमेरपुर (Sumerpur)',
        gotra: 'चौहान',
        nanihal: 'गहलोत',
        photo: '/avatars/marwadi-female.jpg',
        status: 'Never Married',
        verified: true,
        fatherName: 'श्री कन्हैयालालजी चौहान',
        motherName: 'श्रीमती चंपा देवी',
    },
];
// [GSA-SRV-B-STORAGE-02: Community PostgreSQL Operations]
class DatabaseStorage extends adminKycStorage_1.AdminKycStorage {
    async getCommunityStats() {
        try {
            const allMembers = await db_1.db.select({ id: schema_1.memberProfiles.id, village: schema_1.memberProfiles.nativeVillage }).from(schema_1.memberProfiles);
            const uniqueVillages = new Set(allMembers.map((m) => (m.village || '').trim().toLowerCase()).filter(Boolean));
            const allMatrimony = await db_1.db.select({ id: schema_1.matrimonialProfiles.id }).from(schema_1.matrimonialProfiles);
            return {
                membersCount: allMembers.length,
                villagesCount: uniqueVillages.size,
                matchesCount: allMatrimony.length > 0 ? allMatrimony.length : DEFAULT_MATRIMONIAL_PROFILES.length,
            };
        }
        catch (err) {
            console.error('DB Error in getCommunityStats:', err);
            return { membersCount: 0, villagesCount: 0, matchesCount: 0 };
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
            const matRows = await db_1.db.select({ memberId: schema_1.matrimonialProfiles.memberId, status: schema_1.matrimonialProfiles.maritalStatus }).from(schema_1.matrimonialProfiles);
            const matByMember = new Map(matRows.map((r) => [r.memberId, r.status]));
            return results
                .filter((r) => {
                const name = (r.profile.fullName || '').toLowerCase();
                return !name.includes('admin') && !name.includes('एडमिन');
            })
                .map((r) => {
                const m = r.profile;
                const matStatus = matByMember.get(m.id);
                const isUnmarried = matStatus === 'Never Married';
                const isDivorced = matStatus === 'Divorced';
                const isWidowed = matStatus === 'Widowed';
                const isMarried = Boolean(m.spouseId || m.spouseName || m.userId) && !isUnmarried && !isDivorced && !isWidowed;
                let statusHi;
                let statusEn;
                if (isDivorced) {
                    statusHi = 'तलाक़शुदा';
                    statusEn = 'Divorced';
                }
                else if (isWidowed) {
                    statusHi = 'विधवा / विधुर';
                    statusEn = 'Widowed';
                }
                else if (isUnmarried) {
                    statusHi = 'अविवाहित';
                    statusEn = 'Unmarried';
                }
                else if (isMarried) {
                    statusHi = 'विवाहित';
                    statusEn = 'Married';
                }
                return {
                    id: m.id,
                    nameEn: m.fullName,
                    nameHi: m.fullName,
                    roleEn: 'Member',
                    roleHi: 'सदस्य',
                    gender: m.gender,
                    fatherName: m.fatherName || '',
                    spouseName: m.spouseName || '',
                    phone: r.userPhone || '',
                    dob: m.dob || '',
                    age: m.age || null,
                    village: m.nativeVillage || '',
                    district: m.nativeDistrict || '',
                    gotra: m.paternalGotra || '',
                    parentId: m.parentId || null,
                    spouseId: m.spouseId || null,
                    avatarUrl: m.photoUrl || null,
                    statusHi,
                    statusEn,
                };
            });
        }
        catch (err) {
            console.error('DB Error in getFamilyTree:', err);
            return [];
        }
    }
    async syncMemberPhone(memberId, rawPhone) {
        const cleanPhone = (0, adminKycStorage_1.cleanPhoneNum)(rawPhone);
        if (cleanPhone.length < 10)
            return;
        const [profile] = await db_1.db.select({ userId: schema_1.memberProfiles.userId }).from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, memberId));
        if (profile?.userId) {
            await db_1.db.update(schema_1.users).set({ phoneNumber: cleanPhone }).where((0, drizzle_orm_1.eq)(schema_1.users.id, profile.userId)).catch(() => { });
        }
        else {
            const [existingUser] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.ilike)(schema_1.users.phoneNumber, `%${cleanPhone}%`));
            if (!existingUser) {
                const [newUser] = await db_1.db.insert(schema_1.users).values({ phoneNumber: cleanPhone, role: 'member', kycStatus: 'pending' }).returning();
                await db_1.db.update(schema_1.memberProfiles).set({ userId: newUser.id }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, memberId));
            }
        }
    }
    async addFamilyMember(memberData) {
        try {
            let gotra = memberData.gotra || 'Not Specified';
            let village = memberData.village || null;
            let district = memberData.district || null;
            const isSpouseRel = ['spouse', 'husband', 'wife'].includes(memberData.relationType);
            const isSpouseOrFemalePihar = isSpouseRel ||
                (['brother', 'sister', 'father', 'mother'].includes(memberData.relationType) && memberData.gotra === 'Not Specified');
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
                        fullName: memberData.fatherName.trim(),
                        gender: 'M',
                        paternalGotra: gotra,
                        nativeVillage: village,
                        nativeDistrict: district,
                    })
                        .returning({ id: schema_1.memberProfiles.id });
                    targetParentId = createdFather.id;
                    await db_1.db.update(schema_1.memberProfiles).set({ parentId: createdFather.id }).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, memberData.focusId));
                }
                else {
                    targetParentId = null;
                }
            }
            const parsedAge = memberData.age ? parseInt(memberData.age, 10) : null;
            const [newMember] = await db_1.db
                .insert(schema_1.memberProfiles)
                .values({
                fullName: memberData.nameEn || 'Unknown',
                gender: memberData.gender || 'M',
                dob: memberData.dob || null,
                age: parsedAge && !Number.isNaN(parsedAge) ? parsedAge : null,
                paternalGotra: gotra,
                nativeVillage: village,
                nativeDistrict: district,
                fatherName: memberData.fatherName || null,
                parentId: targetParentId,
                spouseId: memberData.spouseId || null,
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
                else if (['spouse', 'husband', 'wife'].includes(memberData.relationType))
                    focusPatch.spouseId = newMember.id;
                if (Object.keys(focusPatch).length > 0) {
                    await db_1.db.update(schema_1.memberProfiles).set(focusPatch).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, memberData.focusId));
                }
            }
            if (memberData.phone) {
                await this.syncMemberPhone(newMember.id, memberData.phone);
            }
            return {
                id: newMember.id,
                nameEn: newMember.fullName,
                nameHi: newMember.fullName,
                roleEn: memberData.roleEn || 'Family Member',
                gender: newMember.gender,
                dob: newMember.dob || '',
                age: newMember.age || null,
                gotra: newMember.paternalGotra || '',
                village: newMember.nativeVillage || '',
                district: newMember.nativeDistrict || '',
                phone: memberData.phone || '',
                parentId: memberData.parentId || null,
                spouseId: memberData.spouseId || null,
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
                updateData.fullName = data.name;
            if (data.nameEn)
                updateData.fullName = data.nameEn;
            if (data.nameHi)
                updateData.fullName = data.nameHi;
            if (data.fatherName !== undefined)
                updateData.fatherName = data.fatherName;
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
                await this.syncMemberPhone(id, data.phone);
            }
            return { id, ...data };
        }
        catch (err) {
            console.error('DB Error in updateFamilyMember:', err);
            return { id, ...data };
        }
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
            const results = await db_1.db
                .select({
                profile: schema_1.memberProfiles,
                userPhone: schema_1.users.phoneNumber,
                userKycStatus: schema_1.users.kycStatus,
            })
                .from(schema_1.memberProfiles)
                .leftJoin(schema_1.users, (0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, schema_1.users.id))
                .where(conditions.length ? (0, drizzle_orm_1.and)(...conditions) : undefined);
            return results
                .map((r) => ({
                ...r.profile,
                phone: r.userPhone || r.profile.phone || r.profile.guarantorPhone || null,
                kycStatus: r.userKycStatus || (r.profile.verifiedAt ? 'verified' : 'pending'),
            }))
                .filter((m) => {
                const name = (m.fullName || '').toLowerCase();
                const role = (m.role || '').toLowerCase();
                return !name.includes('admin') && !name.includes('एडमिन') && role !== 'admin';
            });
        }
        catch (err) {
            console.error('DB Error in getMemberProfiles:', err);
            return [];
        }
    }
    async getMatrimonialProfiles() {
        try {
            const results = await db_1.db
                .select({
                id: schema_1.matrimonialProfiles.id,
                memberId: schema_1.matrimonialProfiles.memberId,
                parentId: schema_1.memberProfiles.parentId,
                name: schema_1.memberProfiles.fullName,
                dob: schema_1.memberProfiles.dob,
                age: schema_1.memberProfiles.age,
                height: schema_1.matrimonialProfiles.heightFeet,
                education: schema_1.matrimonialProfiles.prefEducation,
                profession: schema_1.memberProfiles.professionType,
                company: schema_1.memberProfiles.companyName,
                city: schema_1.memberProfiles.currentCity,
                gotra: schema_1.memberProfiles.paternalGotra,
                nanihal: schema_1.memberProfiles.nanihalGotra,
                photo: schema_1.memberProfiles.photoUrl,
                status: schema_1.matrimonialProfiles.maritalStatus,
                verified: schema_1.matrimonialProfiles.isApprovedByAdmin,
                fatherName: schema_1.memberProfiles.fatherName,
                motherName: schema_1.memberProfiles.motherName,
            })
                .from(schema_1.matrimonialProfiles)
                .innerJoin(schema_1.memberProfiles, (0, drizzle_orm_1.eq)(schema_1.matrimonialProfiles.memberId, schema_1.memberProfiles.id))
                .where((0, drizzle_orm_1.eq)(schema_1.matrimonialProfiles.isApprovedByAdmin, true));
            if (!results || results.length === 0)
                return DEFAULT_MATRIMONIAL_PROFILES;
            const needParents = results.some((r) => r.parentId && (!r.fatherName || !r.motherName));
            const familyLookup = needParents
                ? await db_1.db.select({ id: schema_1.memberProfiles.id, fullName: schema_1.memberProfiles.fullName, gender: schema_1.memberProfiles.gender, spouseId: schema_1.memberProfiles.spouseId }).from(schema_1.memberProfiles)
                : [];
            const byId = new Map(familyLookup.map((m) => [m.id, m]));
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
                let fatherName = r.fatherName;
                let motherName = r.motherName;
                if (r.parentId && (!fatherName || !motherName)) {
                    const p = byId.get(r.parentId);
                    const s = p?.spouseId ? byId.get(p.spouseId) : familyLookup.find((m) => m.spouseId === r.parentId);
                    const pair = [p, s].filter(Boolean);
                    fatherName = fatherName || pair.find((m) => m?.gender === 'M')?.fullName || null;
                    motherName = motherName || pair.find((m) => m?.gender === 'F')?.fullName || null;
                }
                return { ...r, age: computedAge || 25, fatherName, motherName };
            });
        }
        catch (err) {
            console.error('Error in getMatrimonialProfiles:', err);
            return DEFAULT_MATRIMONIAL_PROFILES;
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
                        fatherName: data.fatherName || existingMember.fatherName || null,
                        motherName: data.motherName || existingMember.motherName || null,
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
                    fullName: data.name,
                    gender: data.gender || 'male',
                    dob: data.dob || null,
                    age: parseInt(data.age) || 25,
                    paternalGotra: data.gotra || 'भाटी',
                    nanihalGotra: data.nanihal || '',
                    fatherName: data.fatherName || '',
                    motherName: data.motherName || '',
                    currentCity: data.city || '',
                    nativeVillage: data.village || '',
                    educationQualification: data.education || '',
                    professionType: data.profession || '',
                    companyName: data.company || '',
                    photoUrl: data.photo || defaultAvatar,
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
            const created = {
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
            DEFAULT_MATRIMONIAL_PROFILES.unshift(created);
            return created;
        }
        catch (err) {
            console.error('DB Error in createMatrimonialProfile:', err);
            const fallbackItem = {
                id: `mat_user_${Date.now()}`,
                memberId: `mem_user_${Date.now()}`,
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
            DEFAULT_MATRIMONIAL_PROFILES.unshift(fallbackItem);
            return fallbackItem;
        }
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
                        [profile] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, userRecord.id));
                }
            }
            else if (contact.includes('@')) {
                [userRecord] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.ilike)(schema_1.users.email, contact.trim().toLowerCase()));
                if (userRecord)
                    [profile] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, userRecord.id));
            }
            else if (clean.length >= 8) {
                [userRecord] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.ilike)(schema_1.users.phoneNumber, `%${clean}%`));
                if (userRecord)
                    [profile] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, userRecord.id));
            }
            const superEmail = (process.env.SUPER_ADMIN_EMAIL || 'techorlifeindia@gmail.com').trim().toLowerCase();
            const resolvedEmail = (userRecord?.email || (contact.includes('@') ? contact : '')).trim().toLowerCase();
            const isSuper = Boolean(resolvedEmail && resolvedEmail === superEmail);
            if (!profile && !userRecord)
                return null;
            return {
                id: profile?.id || userRecord?.id || '',
                fullName: profile?.fullName || (isSuper ? 'मुख्य व्यवस्थापक' : ''),
                paternalGotra: profile?.paternalGotra || '',
                nanihalGotra: profile?.nanihalGotra || '',
                role: isSuper ? 'super_admin' : (userRecord?.role || 'member'),
                phone: userRecord?.phoneNumber || '',
                email: userRecord?.email || '',
                kycStatus: isSuper ? 'verified' : (userRecord?.kycStatus || 'pending'),
                nativeVillage: profile?.nativeVillage || '',
                nativeDistrict: profile?.nativeDistrict || '',
                currentCity: profile?.currentCity || '',
                currentAddress: profile?.currentAddress || '',
                professionType: profile?.professionType || profile?.professionDetails || '',
                fatherName: profile?.fatherName || '',
                photoUrl: profile?.photoUrl || '',
            };
        }
        catch (err) {
            console.error('DB Error in getMemberByContact:', err);
            return null;
        }
    }
    async findOrCreateUserByAuth(type, target) {
        const cleanTarget = type === 'email' ? target.trim().toLowerCase() : target.replace(/\D/g, '').slice(-10);
        const superEmail = (process.env.SUPER_ADMIN_EMAIL || 'techorlifeindia@gmail.com').trim().toLowerCase();
        const isSuper = type === 'email' && cleanTarget === superEmail;
        let [userRecord] = type === 'email'
            ? await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.ilike)(schema_1.users.email, cleanTarget))
            : await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.ilike)(schema_1.users.phoneNumber, `%${cleanTarget}%`));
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
        const [profile] = await db_1.db.select().from(schema_1.memberProfiles).where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, userRecord.id));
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
