// [GSA-CHT-B-STR: Phone-First Ephemeral Chat Relay Service (Zero Long-Term DB Bloat)]
import { and, asc, eq, ilike, inArray, lt, or } from 'drizzle-orm';
import { db } from './db';
import { chatRelay, memberProfiles, users } from '../shared/schema';
import { cleanPhoneNum, isUuid } from './adminKycStorage';

const RELAY_TTL_MS = 14 * 24 * 60 * 60 * 1000;

export interface ChatActor {
  role?: string;
  userId?: string;
  phone?: string;
  name?: string;
}

export async function resolveChatIdentity(actor: ChatActor): Promise<{ chatId: string; senderName: string; senderAvatar: string } | null> {
  if (!actor.role || actor.role === 'guest') return null;

  let profile: { id: string; fullName: string; photoUrl: string | null } | undefined;
  if (actor.userId && isUuid(actor.userId)) {
    [profile] = await db
      .select({ id: memberProfiles.id, fullName: memberProfiles.fullName, photoUrl: memberProfiles.photoUrl })
      .from(memberProfiles)
      .where(or(eq(memberProfiles.id, actor.userId), eq(memberProfiles.userId, actor.userId)))
      .limit(1);
  }
  if (!profile && actor.phone) {
    const cleanP = cleanPhoneNum(actor.phone);
    if (cleanP.length >= 10) {
      const [u] = await db.select({ id: users.id }).from(users).where(ilike(users.phoneNumber, `%${cleanP}%`)).limit(1);
      if (u) {
        [profile] = await db
          .select({ id: memberProfiles.id, fullName: memberProfiles.fullName, photoUrl: memberProfiles.photoUrl })
          .from(memberProfiles)
          .where(eq(memberProfiles.userId, u.id))
          .limit(1);
      }
    }
  }
  if (profile) {
    return { chatId: profile.id, senderName: profile.fullName || actor.name || 'Samaj Member', senderAvatar: profile.photoUrl || '' };
  }
  if (actor.userId === 'admin-1' || actor.role === 'super_admin') {
    return { chatId: 'admin-1', senderName: actor.name || 'Super Admin', senderAvatar: '' };
  }
  return actor.userId ? { chatId: actor.userId.slice(0, 64), senderName: actor.name || 'Samaj Member', senderAvatar: '' } : null;
}

export const chatRelayStorage = {
  async pruneExpired() {
    const cutoff = new Date(Date.now() - RELAY_TTL_MS);
    await db.delete(chatRelay).where(lt(chatRelay.createdAt, cutoff)).catch(() => {});
  },

  async enqueueMessage(input: { senderId: string; senderName: string; senderAvatar: string; receiverId: string; body: string; clientMsgId: string }) {
    const receiverId = (input.receiverId || '').trim().slice(0, 64);
    const body = (input.body || '').trim().slice(0, 1500);
    const clientMsgId = (input.clientMsgId || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`).slice(0, 64);
    if (!receiverId || !body) throw new Error('संदेश और प्राप्तकर्ता दोनों आवश्यक हैं।');
    if (receiverId === input.senderId) throw new Error('स्वयं को संदेश नहीं भेजा जा सकता।');

    await this.pruneExpired();
    const [existing] = await db
      .select()
      .from(chatRelay)
      .where(and(eq(chatRelay.senderId, input.senderId), eq(chatRelay.clientMsgId, clientMsgId)))
      .limit(1);
    if (existing) return existing;

    const [row] = await db
      .insert(chatRelay)
      .values({
        senderId: input.senderId,
        senderName: input.senderName.slice(0, 120),
        senderAvatar: (input.senderAvatar || '').slice(0, 200),
        receiverId,
        body,
        clientMsgId,
      })
      .returning();
    return row;
  },

  async pullInbox(receiverId: string) {
    await this.pruneExpired();
    return db
      .select()
      .from(chatRelay)
      .where(eq(chatRelay.receiverId, receiverId))
      .orderBy(asc(chatRelay.createdAt))
      .limit(200);
  },

  async ackDelivered(receiverId: string, ids: string[]) {
    const validIds = (Array.isArray(ids) ? ids : []).filter((id) => isUuid(id));
    if (validIds.length === 0) return 0;
    await db.delete(chatRelay).where(and(eq(chatRelay.receiverId, receiverId), inArray(chatRelay.id, validIds)));
    return validIds.length;
  },
};
