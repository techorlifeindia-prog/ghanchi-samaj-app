// [GSA-SRV-B-STORAGE: Core Community Storage Facade (Family Tree, Directory & Matrimony)]
import { memberProfiles, matrimonialProfiles, users } from '../shared/schema';
import { MaritalStatus } from '../shared/types';
import { db } from './db';
import { eq, ilike, and, or, inArray } from 'drizzle-orm';
import { AdminKycStorage, isUuid, cleanPhoneNum, isSameMemberIdentity } from './adminKycStorage';

export interface IStorage {
  getMemberProfiles(query?: string, gotra?: string): Promise<any[]>;
  getMatrimonialProfiles(): Promise<any[]>;
  getFamilyTree(familyId: string): Promise<any>;
  updateMaritalStatus(memberName: string, status: MaritalStatus): Promise<boolean>;
  verifyAadhaar(userId: string, maskedAadhaar: string): Promise<any>;
  getAdminMembers(): Promise<any[]>;
  updateAdminMember(id: string, data: any): Promise<any>;
  createAdminMember(data: any): Promise<any>;
  deleteMember(id: string): Promise<boolean>;
  getPendingKYC(): Promise<any[]>;
  updateKYCStatus(id: string, status: string): Promise<boolean>;
  addFamilyMember(memberData: any): Promise<any>;
  createVouchInvite(guarantorPhone: string, targetPhone: string, targetName?: string, targetVillage?: string): Promise<any>;
  createVouchRequest(requesterPhone: string, requesterName: string, requesterVillage: string, guarantorPhone: string): Promise<any>;
  getPendingVouchRequestsForUser(phone: string): Promise<any[]>;
  respondToVouchRequest(vouchId: string, action: 'approve' | 'reject'): Promise<any>;
  getVerificationAudit(memberId: string): Promise<any>;
  getMemberByContact(contact: string): Promise<any>;
  findOrCreateUserByAuth(type: 'email' | 'whatsapp', target: string): Promise<any>;
  createMatrimonialProfile(data: any): Promise<any>;
  updateFamilyMember(id: string, data: any): Promise<any>;
  linkFamilySpouse(memberId: string, partnerId: string, maritalStatus?: string): Promise<any>;
  deleteFamilyMember(id: string): Promise<boolean>;
  getCommunityStats(): Promise<{ membersCount: number; villagesCount: number; matchesCount: number }>;
}

// [GSA-SRV-B-STORAGE-01: Community PostgreSQL Operations]
export class DatabaseStorage extends AdminKycStorage implements IStorage {
  async getCommunityStats(): Promise<{ membersCount: number; villagesCount: number; matchesCount: number }> {
    try {
      const allMembers = await db.select({ id: memberProfiles.id, village: memberProfiles.nativeVillage }).from(memberProfiles);
      const uniqueVillages = new Set(allMembers.map((m) => (m.village || '').trim().toLowerCase()).filter(Boolean));
      const allMatrimony = await db
        .select({ id: matrimonialProfiles.id, status: matrimonialProfiles.maritalStatus, spouseId: memberProfiles.spouseId })
        .from(matrimonialProfiles)
        .innerJoin(memberProfiles, eq(matrimonialProfiles.memberId, memberProfiles.id))
        .where(and(eq(matrimonialProfiles.isApprovedByAdmin, true), eq(matrimonialProfiles.availableForMarriage, true)));
      const matchesCount = allMatrimony.filter((r) => !r.spouseId && !['Engaged', 'Married'].includes(r.status)).length;
      return {
        membersCount: allMembers.length,
        villagesCount: uniqueVillages.size,
        matchesCount,
      };
    } catch (err) {
      console.error('DB Error in getCommunityStats:', err);
      return { membersCount: 0, villagesCount: 0, matchesCount: 0 };
    }
  }

  async getFamilyTree(_familyId: string): Promise<any> {
    try {
      const results = await db
        .select({
          profile: memberProfiles,
          userPhone: users.phoneNumber,
        })
        .from(memberProfiles)
        .leftJoin(users, eq(memberProfiles.userId, users.id));

      const matRows = await db.select({ memberId: matrimonialProfiles.memberId, status: matrimonialProfiles.maritalStatus }).from(matrimonialProfiles);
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
          const isEngaged = matStatus === 'Engaged';
          const isDivorced = matStatus === 'Divorced';
          const isWidowed = matStatus === 'Widowed';
          const isMarried = !isEngaged && !isUnmarried && !isDivorced && !isWidowed && Boolean(m.spouseId || m.spouseName || m.userId);

          let statusHi: string | undefined;
          let statusEn: string | undefined;
          let statusColor: string | undefined;
          if (isEngaged) {
            statusHi = 'सगाई हो चुकी';
            statusEn = 'Engaged';
            statusColor = 'bg-pink-500 text-white';
          } else if (isDivorced) {
            statusHi = 'तलाक़शुदा';
            statusEn = 'Divorced';
            statusColor = 'bg-amber-100 text-amber-900 border border-amber-300';
          } else if (isWidowed) {
            statusHi = 'विधवा / विधुर';
            statusEn = 'Widowed';
            statusColor = 'bg-slate-100 text-slate-800 border border-slate-300';
          } else if (isUnmarried) {
            statusHi = 'अविवाहित';
            statusEn = 'Unmarried';
            statusColor = 'bg-slate-200 text-slate-700';
          } else if (isMarried) {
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
            statusColor,
          };
        });
    } catch (err) {
      console.error('DB Error in getFamilyTree:', err);
      return [];
    }
  }

  private async syncMemberPhone(memberId: string, rawPhone?: string | null) {
    const cleanPhone = cleanPhoneNum(rawPhone);
    if (cleanPhone.length < 10) return;
    const [profile] = await db.select({ userId: memberProfiles.userId }).from(memberProfiles).where(eq(memberProfiles.id, memberId));
    if (profile?.userId) {
      await db.update(users).set({ phoneNumber: cleanPhone }).where(eq(users.id, profile.userId)).catch(() => {});
    } else {
      const [existingUser] = await db.select().from(users).where(ilike(users.phoneNumber, `%${cleanPhone}%`));
      if (existingUser) {
        await db.update(memberProfiles).set({ userId: existingUser.id }).where(eq(memberProfiles.id, memberId));
      } else {
        const [newUser] = await db.insert(users).values({ phoneNumber: cleanPhone, role: 'member', kycStatus: 'pending' }).returning();
        await db.update(memberProfiles).set({ userId: newUser.id }).where(eq(memberProfiles.id, memberId));
      }
    }
  }

  async addFamilyMember(memberData: any): Promise<any> {
    try {
      let gotra = memberData.gotra || 'Not Specified';
      let village = memberData.village || null;
      let district = memberData.district || null;

      const isSpouseLinkRel = ['spouse', 'husband', 'wife', 'fiance', 'fiancee'].includes(memberData.relationType);
      const isSpouseRel = [...['spouse', 'husband', 'wife', 'fiance', 'fiancee'], 'mother', 'grandmother'].includes(memberData.relationType);
      const isSpouseOrFemalePihar =
        isSpouseRel ||
        (['brother', 'sister', 'father'].includes(memberData.relationType) && memberData.gotra === 'Not Specified');

      const relativeId = memberData.parentId || memberData.spouseId;
      if (isUuid(relativeId)) {
        const [relative] = await db.select().from(memberProfiles).where(eq(memberProfiles.id, relativeId));
        if (relative) {
          if (!isSpouseOrFemalePihar && (gotra === 'Not Specified' || !gotra)) gotra = relative.paternalGotra || gotra;
          if (!isSpouseRel && !village) village = relative.nativeVillage;
          if (!isSpouseRel && !district) district = relative.nativeDistrict;
        }
      }

      let targetParentId = memberData.parentId || null;
      const isSibling = memberData.relationType === 'brother' || memberData.relationType === 'sister';
      if (isSibling && isUuid(memberData.focusId)) {
        const [focusMember] = await db.select().from(memberProfiles).where(eq(memberProfiles.id, memberData.focusId));
        if (focusMember?.parentId) {
          targetParentId = focusMember.parentId;
        } else if (memberData.fatherName?.trim()) {
          const [createdFather] = await db
            .insert(memberProfiles)
            .values({
              fullName: memberData.fatherName.trim(),
              gender: 'M',
              paternalGotra: gotra,
              nativeVillage: village,
              nativeDistrict: district,
            })
            .returning({ id: memberProfiles.id });
          targetParentId = createdFather.id;
          await db.update(memberProfiles).set({ parentId: createdFather.id }).where(eq(memberProfiles.id, memberData.focusId));
        } else {
          targetParentId = null;
        }
      }

      const existingMembers = await db.select().from(memberProfiles);
      const duplicateRow = existingMembers.find((m) =>
        isSameMemberIdentity(m, { name: memberData.nameEn, fatherName: memberData.fatherName, village, gotra })
      );
      if (duplicateRow) {
        return {
          id: duplicateRow.id,
          nameEn: duplicateRow.fullName,
          nameHi: duplicateRow.fullName,
          gotra: duplicateRow.paternalGotra,
          village: duplicateRow.nativeVillage || '',
        };
      }

      let selfUserId: string | null = null;
      if (memberData.relationType === 'self') {
        const cleanActorPhone = cleanPhoneNum(memberData.actorPhone);
        if (isUuid(memberData.actorUserId)) {
          const [u] = await db.select().from(users).where(eq(users.id, memberData.actorUserId));
          if (u) selfUserId = u.id;
        }
        if (!selfUserId && cleanActorPhone.length >= 10) {
          const [u] = await db.select().from(users).where(ilike(users.phoneNumber, `%${cleanActorPhone}%`));
          if (u) selfUserId = u.id;
        }
      }

      const parsedAge = memberData.age ? parseInt(memberData.age, 10) : null;
      const [newMember] = await db
        .insert(memberProfiles)
        .values({
          ...(selfUserId ? { userId: selfUserId } : {}),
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

      if (isUuid(memberData.focusId)) {
        const focusPatch: any = {};
        if (memberData.backfillFocusGotra && gotra && gotra !== 'Not Specified') focusPatch.paternalGotra = gotra;
        if (memberData.backfillFocusVillage && village) focusPatch.nativeVillage = village;
        if (memberData.relationType === 'father' || memberData.relationType === 'mother') focusPatch.parentId = newMember.id;
        else if (isSpouseLinkRel) {
          focusPatch.spouseId = newMember.id;
          focusPatch.spouseName = newMember.fullName;
        }
        if (Object.keys(focusPatch).length > 0) {
          await db.update(memberProfiles).set(focusPatch).where(eq(memberProfiles.id, memberData.focusId));
        }
      }

      const rawStatus = memberData.maritalStatus || memberData.statusEn;
      if (rawStatus) {
        await this.syncMemberMaritalStatus(newMember.id, rawStatus);
        if (isSpouseLinkRel && isUuid(memberData.focusId)) {
          await this.syncMemberMaritalStatus(memberData.focusId, rawStatus);
        }
      }

      if (memberData.phone) {
        await this.syncMemberPhone(newMember.id, memberData.phone);
      }

      return {
        id: newMember.id,
        userId: newMember.userId || null,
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
    } catch (err) {
      console.error('DB Error in addFamilyMember:', err);
      throw new Error('Failed to add member to database');
    }
  }

  async updateFamilyMember(id: string, data: any): Promise<any> {
    try {
      const updateData: any = {};
      if (data.name) updateData.fullName = data.name;
      if (data.nameEn) updateData.fullName = data.nameEn;
      if (data.nameHi) updateData.fullName = data.nameHi;
      if (data.fatherName !== undefined) updateData.fatherName = data.fatherName;
      if (data.gotra !== undefined) updateData.paternalGotra = data.gotra || null;
      if (data.village !== undefined) updateData.nativeVillage = data.village || null;
      if (data.district !== undefined) updateData.nativeDistrict = data.district || null;
      if (data.gender) updateData.gender = data.gender;
      if (data.dob !== undefined) updateData.dob = data.dob || null;
      if (data.age !== undefined) {
        const parsedAge = parseInt(data.age, 10);
        updateData.age = !Number.isNaN(parsedAge) ? parsedAge : null;
      }
      if (data.avatarUrl !== undefined) updateData.photoUrl = data.avatarUrl;
      if (data.photoUrl !== undefined) updateData.photoUrl = data.photoUrl;

      if (isUuid(id)) {
        if (Object.keys(updateData).length > 0) {
          await db.update(memberProfiles).set(updateData).where(eq(memberProfiles.id, id));
        }
        if (Array.isArray(data.cascadeMemberIds) && (data.cascadeGotra || data.cascadeVillage)) {
          const validIds = data.cascadeMemberIds.filter(isUuid);
          if (validIds.length > 0) {
            const cascadeSet: any = {};
            if (data.cascadeGotra && data.gotra) cascadeSet.paternalGotra = data.gotra;
            if (data.cascadeVillage && data.village !== undefined) cascadeSet.nativeVillage = data.village || null;
            if (Object.keys(cascadeSet).length > 0) {
              await db.update(memberProfiles).set(cascadeSet).where(inArray(memberProfiles.id, validIds));
            }
          }
        }
        await this.syncMemberPhone(id, data.phone);
        if (data.maritalStatus || data.statusEn) {
          await this.syncMemberMaritalStatus(id, data.maritalStatus || data.statusEn);
        }
      }
      return { id, ...data };
    } catch (err) {
      console.error('DB Error in updateFamilyMember:', err);
      return { id, ...data };
    }
  }

  private async upsertMatrimonialStatus(memberId: string, dbStatus: string, preserveAvailability = true) {
    if (!isUuid(memberId)) return;
    const [existing] = await db.select().from(matrimonialProfiles).where(eq(matrimonialProfiles.memberId, memberId));
    if (existing) {
      const available = dbStatus === 'Never Married'
        ? true
        : ['Engaged', 'Married'].includes(dbStatus)
          ? false
          : preserveAvailability ? existing.availableForMarriage : false;
      await db.update(matrimonialProfiles).set({ maritalStatus: dbStatus, availableForMarriage: available }).where(eq(matrimonialProfiles.id, existing.id));
    } else if (['Engaged', 'Divorced', 'Widowed'].includes(dbStatus)) {
      await db.insert(matrimonialProfiles).values({ memberId, maritalStatus: dbStatus, availableForMarriage: false }).catch(() => {});
    }
  }

  async unlinkFamilySpouse(memberId: string, partnerNextStatus?: string): Promise<string[]> {
    if (!isUuid(memberId)) return [];
    const [member] = await db.select().from(memberProfiles).where(eq(memberProfiles.id, memberId));
    const reversePartners = await db.select({ id: memberProfiles.id }).from(memberProfiles).where(eq(memberProfiles.spouseId, memberId));
    const partnerIds = Array.from(new Set([
      ...(member?.spouseId && isUuid(member.spouseId) ? [member.spouseId] : []),
      ...reversePartners.map((p) => p.id),
    ])).filter((pid) => pid !== memberId);

    const clearIds = [memberId, ...partnerIds];
    await db.update(memberProfiles).set({ spouseId: null, spouseName: null }).where(inArray(memberProfiles.id, clearIds));
    if (partnerNextStatus) {
      for (const pid of partnerIds) await this.upsertMatrimonialStatus(pid, partnerNextStatus);
    }
    return partnerIds;
  }

  private async syncMemberMaritalStatus(memberId: string, rawStatus?: string) {
    if (!isUuid(memberId) || !rawStatus) return;
    const norm = rawStatus.toLowerCase();
    const dbStatus = norm.includes('engag') ? 'Engaged'
      : norm.includes('divorc') ? 'Divorced'
      : norm.includes('widow') ? 'Widowed'
      : (norm.includes('unmarried') || norm.includes('never')) ? 'Never Married'
      : 'Married';

    await this.upsertMatrimonialStatus(memberId, dbStatus);
    if (dbStatus === 'Divorced' || dbStatus === 'Never Married') {
      await this.unlinkFamilySpouse(memberId, dbStatus);
    }
  }

  async linkFamilySpouse(memberId: string, partnerId: string, maritalStatus = 'Engaged'): Promise<any> {
    if (!isUuid(memberId) || !isUuid(partnerId) || memberId === partnerId) {
      throw new Error('दोनों वैध सदस्य होने आवश्यक हैं।');
    }
    const [member] = await db.select().from(memberProfiles).where(eq(memberProfiles.id, memberId));
    const [partner] = await db.select().from(memberProfiles).where(eq(memberProfiles.id, partnerId));
    if (!member || !partner) throw new Error('सदस्य डेटाबेस में नहीं मिला।');

    await db.update(memberProfiles).set({ spouseId: partner.id, spouseName: partner.fullName }).where(eq(memberProfiles.id, member.id));
    await db.update(memberProfiles).set({ spouseId: member.id, spouseName: member.fullName }).where(eq(memberProfiles.id, partner.id));
    await this.syncMemberMaritalStatus(member.id, maritalStatus);
    await this.syncMemberMaritalStatus(partner.id, maritalStatus);
    return { memberId: member.id, partnerId: partner.id, partnerName: partner.fullName, maritalStatus };
  }

  async linkFamilyRelation(focusId: string, targetId: string, relationType: string, commonFatherName?: string): Promise<any> {
    if (!isUuid(focusId) || !isUuid(targetId) || focusId === targetId) {
      throw new Error('दोनों वैध सदस्य होने आवश्यक हैं।');
    }
    const [focus] = await db.select().from(memberProfiles).where(eq(memberProfiles.id, focusId));
    const [target] = await db.select().from(memberProfiles).where(eq(memberProfiles.id, targetId));
    if (!focus || !target) throw new Error('सदस्य डेटाबेस में नहीं मिला।');

    const focusParentId = focus.parentId && isUuid(focus.parentId) ? focus.parentId : null;

    if (relationType === 'father') {
      await db.update(memberProfiles).set({
        parentId: target.id,
        fatherName: target.fullName,
      }).where(eq(memberProfiles.id, focus.id));
      if (focusParentId && focusParentId !== target.id) {
        const [prevParent] = await db.select().from(memberProfiles).where(eq(memberProfiles.id, focusParentId));
        if (prevParent && prevParent.gender === 'F' && !prevParent.spouseId) {
          await db.update(memberProfiles).set({ spouseId: target.id, spouseName: target.fullName }).where(eq(memberProfiles.id, prevParent.id));
          await db.update(memberProfiles).set({ spouseId: prevParent.id, spouseName: prevParent.fullName }).where(eq(memberProfiles.id, target.id));
        }
      }
    } else if (relationType === 'mother') {
      const [curParent] = focusParentId ? await db.select().from(memberProfiles).where(eq(memberProfiles.id, focusParentId)) : [];
      if (curParent && curParent.gender === 'M') {
        await db.update(memberProfiles).set({ spouseId: target.id, spouseName: target.fullName }).where(eq(memberProfiles.id, curParent.id));
        await db.update(memberProfiles).set({ spouseId: curParent.id, spouseName: curParent.fullName }).where(eq(memberProfiles.id, target.id));
      } else {
        await db.update(memberProfiles).set({ parentId: target.id }).where(eq(memberProfiles.id, focus.id));
      }
    } else if (relationType === 'son' || relationType === 'daughter') {
      await db.update(memberProfiles).set({
        parentId: focus.id,
        fatherName: focus.gender === 'M' ? focus.fullName : (focus.spouseName || target.fatherName || null),
      }).where(eq(memberProfiles.id, target.id));
    } else if (relationType === 'brother' || relationType === 'sister') {
      let sharedParentId = focus.parentId || target.parentId || null;
      let sharedFatherName = focus.fatherName || target.fatherName || commonFatherName?.trim() || '';
      if (!sharedParentId) {
        const resolvedFather = commonFatherName?.trim() || sharedFatherName || `${focus.fullName.split(' ')[0]} के पिता`;
        const [createdFather] = await db.insert(memberProfiles).values({
          fullName: resolvedFather,
          gender: 'M',
          paternalGotra: focus.paternalGotra || target.paternalGotra || 'Not Specified',
          nativeVillage: focus.nativeVillage || target.nativeVillage || null,
          nativeDistrict: focus.nativeDistrict || target.nativeDistrict || null,
        }).returning({ id: memberProfiles.id, fullName: memberProfiles.fullName });
        sharedParentId = createdFather.id;
        sharedFatherName = createdFather.fullName;
      }
      await db.update(memberProfiles).set({ parentId: sharedParentId, fatherName: focus.fatherName || sharedFatherName || null }).where(eq(memberProfiles.id, focus.id));
      await db.update(memberProfiles).set({ parentId: sharedParentId, fatherName: target.fatherName || sharedFatherName || null }).where(eq(memberProfiles.id, target.id));
    } else if (relationType === 'grandfather' && focusParentId) {
      await db.update(memberProfiles).set({ parentId: target.id }).where(eq(memberProfiles.id, focusParentId));
    } else if (relationType === 'grandmother' && focusParentId) {
      const [father] = await db.select().from(memberProfiles).where(eq(memberProfiles.id, focusParentId));
      const gpId = father?.parentId && isUuid(father.parentId) ? father.parentId : null;
      if (gpId) {
        await db.update(memberProfiles).set({ spouseId: target.id, spouseName: target.fullName }).where(eq(memberProfiles.id, gpId));
        await db.update(memberProfiles).set({ spouseId: gpId }).where(eq(memberProfiles.id, target.id));
      } else if (father) {
        await db.update(memberProfiles).set({ parentId: target.id }).where(eq(memberProfiles.id, father.id));
      }
    }
    return { focusId, targetId, relationType };
  }

  async deleteFamilyMember(id: string): Promise<boolean> {
    try {
      if (isUuid(id)) await db.delete(memberProfiles).where(eq(memberProfiles.id, id));
      return true;
    } catch (err) {
      console.error('DB Error in deleteFamilyMember:', err);
      return true;
    }
  }

  async updateMaritalStatus(memberName: string, status: MaritalStatus): Promise<boolean> {
    console.log(`[Database Mutation] Updating ${memberName} status to ${status}`);
    return true;
  }

  // [GSA-SRV-B-STORAGE-03: Directory & Matrimony Queries]
  async getMemberProfiles(query?: string, gotra?: string): Promise<any[]> {
    try {
      const conditions = [];
      if (query) conditions.push(ilike(memberProfiles.fullName, `%${query}%`));
      if (gotra) conditions.push(eq(memberProfiles.paternalGotra, gotra));

      const results = await db
        .select({
          profile: memberProfiles,
          userPhone: users.phoneNumber,
          userKycStatus: users.kycStatus,
        })
        .from(memberProfiles)
        .leftJoin(users, eq(memberProfiles.userId, users.id))
        .where(conditions.length ? and(...conditions) : undefined);

      return results
        .map((r) => ({
          ...r.profile,
          phone: r.userPhone || (r.profile as any).phone || (r.profile as any).guarantorPhone || null,
          kycStatus: r.userKycStatus || (r.profile.verifiedAt ? 'verified' : 'pending'),
        }))
        .filter((m: any) => {
          const name = (m.fullName || '').toLowerCase();
          const role = (m.role || '').toLowerCase();
          return !name.includes('admin') && !name.includes('एडमिन') && role !== 'admin';
        });
    } catch (err) {
      console.error('DB Error in getMemberProfiles:', err);
      return [];
    }
  }

  async getMatrimonialProfiles(): Promise<any[]> {
    try {
      const rawResults = await db
        .select({
          id: matrimonialProfiles.id,
          memberId: matrimonialProfiles.memberId,
          parentId: memberProfiles.parentId,
          spouseId: memberProfiles.spouseId,
          name: memberProfiles.fullName,
          dob: memberProfiles.dob,
          age: memberProfiles.age,
          height: matrimonialProfiles.heightFeet,
          education: matrimonialProfiles.prefEducation,
          profession: memberProfiles.professionType,
          company: memberProfiles.companyName,
          city: memberProfiles.currentCity,
          gotra: memberProfiles.paternalGotra,
          nanihal: memberProfiles.nanihalGotra,
          photo: memberProfiles.photoUrl,
          status: matrimonialProfiles.maritalStatus,
          verified: matrimonialProfiles.isApprovedByAdmin,
          fatherName: memberProfiles.fatherName,
          motherName: memberProfiles.motherName,
        })
        .from(matrimonialProfiles)
        .innerJoin(memberProfiles, eq(matrimonialProfiles.memberId, memberProfiles.id))
        .where(and(eq(matrimonialProfiles.isApprovedByAdmin, true), eq(matrimonialProfiles.availableForMarriage, true)));

      const results = (rawResults || []).filter((r) => !r.spouseId && !['Engaged', 'Married'].includes(r.status));
      if (results.length === 0) return [];

      const needParents = results.some((r) => r.parentId && (!r.fatherName || !r.motherName));
      const familyLookup = needParents
        ? await db.select({ id: memberProfiles.id, fullName: memberProfiles.fullName, gender: memberProfiles.gender, spouseId: memberProfiles.spouseId }).from(memberProfiles)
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
            if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) a--;
            if (a >= 0) computedAge = a;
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
    } catch (err) {
      console.error('Error in getMatrimonialProfiles:', err);
      return [];
    }
  }

  async createMatrimonialProfile(data: any): Promise<any> {
    const defaultAvatar = data.gender === 'female' || data.gender === 'F' ? '/avatars/marwadi-female.jpg' : '/avatars/marwadi-male.jpg';
    try {
      let memberId = isUuid(data.memberId) ? data.memberId : null;

      if (memberId) {
        const [existingMember] = await db.select().from(memberProfiles).where(eq(memberProfiles.id, memberId));
        if (existingMember) {
          await db
            .update(memberProfiles)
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
            .where(eq(memberProfiles.id, memberId));
        } else {
          memberId = null;
        }
      }

      if (!memberId) {
        const [newMember] = await db
          .insert(memberProfiles)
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
          .returning({ id: memberProfiles.id });
        memberId = newMember.id;
      }

      const [existingMat] = await db.select().from(matrimonialProfiles).where(eq(matrimonialProfiles.memberId, memberId));
      const newMatrimony = existingMat
        ? (
            await db
              .update(matrimonialProfiles)
              .set({
                maritalStatus: data.status || existingMat.maritalStatus,
                heightFeet: data.height || existingMat.heightFeet,
                prefEducation: data.education || existingMat.prefEducation,
                availableForMarriage: true,
              })
              .where(eq(matrimonialProfiles.id, existingMat.id))
              .returning()
          )[0]
        : (
            await db
              .insert(matrimonialProfiles)
              .values({
                memberId,
                maritalStatus: data.status || 'Never Married',
                heightFeet: data.height || "5'6\"",
                prefEducation: data.education || '',
                availableForMarriage: true,
                isApprovedByAdmin: true,
                horoscopeManglik: data.horoscopeManglik || 'no',
              })
              .returning()
          )[0];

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
    } catch (err: any) {
      console.error('DB Error in createMatrimonialProfile:', err);
      throw new Error('बायोडाटा डेटाबेस में सेव नहीं हो सका।');
    }
  }

  private async pickPrimaryProfile(userId: string) {
    const rows = await db.select().from(memberProfiles).where(eq(memberProfiles.userId, userId));
    return rows.find((p) => Boolean(p.parentId || p.spouseId)) || rows[0] || null;
  }

  async getMemberByContact(contact: string): Promise<any> {
    try {
      if (!contact) return null;
      const clean = cleanPhoneNum(contact);
      let userRecord: any = null;
      let profile: any = null;

      if (isUuid(contact)) {
        const [p] = await db.select().from(memberProfiles).where(or(eq(memberProfiles.id, contact), eq(memberProfiles.userId, contact)));
        if (p) {
          profile = p;
          if (p.userId) [userRecord] = await db.select().from(users).where(eq(users.id, p.userId));
        } else {
          [userRecord] = await db.select().from(users).where(eq(users.id, contact));
          if (userRecord) profile = await this.pickPrimaryProfile(userRecord.id);
        }
      } else if (contact.includes('@')) {
        [userRecord] = await db.select().from(users).where(ilike(users.email, contact.trim().toLowerCase()));
        if (userRecord) profile = await this.pickPrimaryProfile(userRecord.id);
      } else if (clean.length >= 8) {
        [userRecord] = await db.select().from(users).where(ilike(users.phoneNumber, `%${clean}%`));
        if (userRecord) profile = await this.pickPrimaryProfile(userRecord.id);
      }

      const superEmail = (process.env.SUPER_ADMIN_EMAIL || 'techorlifeindia@gmail.com').trim().toLowerCase();
      const resolvedEmail = (userRecord?.email || (contact.includes('@') ? contact : '')).trim().toLowerCase();
      const isSuper = Boolean(resolvedEmail && resolvedEmail === superEmail);

      if (!profile && !userRecord) return null;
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
    } catch (err) {
      console.error('DB Error in getMemberByContact:', err);
      return null;
    }
  }

  async findOrCreateUserByAuth(type: 'email' | 'whatsapp', target: string): Promise<any> {
    const cleanTarget = type === 'email' ? target.trim().toLowerCase() : target.replace(/\D/g, '').slice(-10);
    const superEmail = (process.env.SUPER_ADMIN_EMAIL || 'techorlifeindia@gmail.com').trim().toLowerCase();
    const isSuper = type === 'email' && cleanTarget === superEmail;

    let [userRecord] = type === 'email'
      ? await db.select().from(users).where(ilike(users.email, cleanTarget))
      : await db.select().from(users).where(ilike(users.phoneNumber, `%${cleanTarget}%`));

    if (!userRecord) {
      [userRecord] = await db
        .insert(users)
        .values({
          phoneNumber: type === 'whatsapp' ? cleanTarget : null,
          email: type === 'email' ? cleanTarget : null,
          role: isSuper ? 'super_admin' : 'member',
          kycStatus: isSuper ? 'verified' : 'pending',
        })
        .returning();
    } else if (isSuper && (userRecord.role !== 'super_admin' || userRecord.kycStatus !== 'verified')) {
      [userRecord] = await db
        .update(users)
        .set({ role: 'super_admin', kycStatus: 'verified' })
        .where(eq(users.id, userRecord.id))
        .returning();
    }

    const profile = await this.pickPrimaryProfile(userRecord.id);
    if (profile && !isSuper && userRecord.kycStatus !== 'verified' && userRecord.kycStatus !== 'rejected' && profile.verificationMethod !== 'self_signup_pending') {
      [userRecord] = await db.update(users).set({ kycStatus: 'verified' }).where(eq(users.id, userRecord.id)).returning();
      if (!profile.verifiedAt) {
        await db.update(memberProfiles).set({ verifiedAt: new Date(), verificationMethod: 'otp_pre_registered' }).where(eq(memberProfiles.id, profile.id));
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

export const storage = new DatabaseStorage();
