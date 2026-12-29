"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.chatRelayStorage = void 0;
exports.resolveChatIdentity = resolveChatIdentity;
// [GSA-CHT-B-STR: Phone-First Ephemeral Chat Relay Service (Zero Long-Term DB Bloat)]
const drizzle_orm_1 = require("drizzle-orm");
const db_1 = require("./db");
const schema_1 = require("../shared/schema");
const adminKycStorage_1 = require("./adminKycStorage");
const RELAY_TTL_MS = 14 * 24 * 60 * 60 * 1000;
async function resolveChatIdentity(actor) {
    if (!actor.role || actor.role === 'guest')
        return null;
    let profile;
    if (actor.userId && (0, adminKycStorage_1.isUuid)(actor.userId)) {
        [profile] = await db_1.db
            .select({ id: schema_1.memberProfiles.id, fullName: schema_1.memberProfiles.fullName, photoUrl: schema_1.memberProfiles.photoUrl })
            .from(schema_1.memberProfiles)
            .where((0, drizzle_orm_1.or)((0, drizzle_orm_1.eq)(schema_1.memberProfiles.id, actor.userId), (0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, actor.userId)))
            .limit(1);
    }
    if (!profile && actor.phone) {
        const cleanP = (0, adminKycStorage_1.cleanPhoneNum)(actor.phone);
        if (cleanP.length >= 10) {
            const [u] = await db_1.db.select({ id: schema_1.users.id }).from(schema_1.users).where((0, drizzle_orm_1.ilike)(schema_1.users.phoneNumber, `%${cleanP}%`)).limit(1);
            if (u) {
                [profile] = await db_1.db
                    .select({ id: schema_1.memberProfiles.id, fullName: schema_1.memberProfiles.fullName, photoUrl: schema_1.memberProfiles.photoUrl })
                    .from(schema_1.memberProfiles)
                    .where((0, drizzle_orm_1.eq)(schema_1.memberProfiles.userId, u.id))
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
exports.chatRelayStorage = {
    async pruneExpired() {
        const cutoff = new Date(Date.now() - RELAY_TTL_MS);
        await db_1.db.delete(schema_1.chatRelay).where((0, drizzle_orm_1.lt)(schema_1.chatRelay.createdAt, cutoff)).catch(() => { });
    },
    async enqueueMessage(input) {
        const receiverId = (input.receiverId || '').trim().slice(0, 64);
        const body = (input.body || '').trim().slice(0, 1500);
        const clientMsgId = (input.clientMsgId || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`).slice(0, 64);
        if (!receiverId || !body)
            throw new Error('संदेश और प्राप्तकर्ता दोनों आवश्यक हैं।');
        if (receiverId === input.senderId)
            throw new Error('स्वयं को संदेश नहीं भेजा जा सकता।');
        await this.pruneExpired();
        const [existing] = await db_1.db
            .select()
            .from(schema_1.chatRelay)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.chatRelay.senderId, input.senderId), (0, drizzle_orm_1.eq)(schema_1.chatRelay.clientMsgId, clientMsgId)))
            .limit(1);
        if (existing)
            return existing;
        const [row] = await db_1.db
            .insert(schema_1.chatRelay)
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
    async pullInbox(receiverId) {
        await this.pruneExpired();
        return db_1.db
            .select()
            .from(schema_1.chatRelay)
            .where((0, drizzle_orm_1.eq)(schema_1.chatRelay.receiverId, receiverId))
            .orderBy((0, drizzle_orm_1.asc)(schema_1.chatRelay.createdAt))
            .limit(200);
    },
    async ackDelivered(receiverId, ids) {
        const validIds = (Array.isArray(ids) ? ids : []).filter((id) => (0, adminKycStorage_1.isUuid)(id));
        if (validIds.length === 0)
            return 0;
        await db_1.db.delete(schema_1.chatRelay).where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.chatRelay.receiverId, receiverId), (0, drizzle_orm_1.inArray)(schema_1.chatRelay.id, validIds)));
        return validIds.length;
    },
};
