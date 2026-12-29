"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.locationStorage = void 0;
// [GSA-LOC-B-STR: Patti / Para & Master Village Storage Service]
const drizzle_orm_1 = require("drizzle-orm");
const types_1 = require("../shared/types");
const db_1 = require("./db");
const schema_1 = require("../shared/schema");
const SEED_GOTRAS = [
    { nameHi: 'बोराणा', nameEn: 'Borana' }, { nameHi: 'सोलंकी', nameEn: 'Solanki' },
    { nameHi: 'पंवार', nameEn: 'Panwar' }, { nameHi: 'राठौड़', nameEn: 'Rathore' },
    { nameHi: 'भाटी', nameEn: 'Bhati' }, { nameHi: 'चौहान', nameEn: 'Chauhan' },
    { nameHi: 'परमार', nameEn: 'Parmar' }, { nameHi: 'गहलोत', nameEn: 'Gehlot' },
    { nameHi: 'देवड़ा', nameEn: 'Deora' }, { nameHi: 'सांखला', nameEn: 'Sankhla' },
    { nameHi: 'परिहार', nameEn: 'Parihar' }, { nameHi: 'टाक', nameEn: 'Taak' },
    { nameHi: 'दायमा', nameEn: 'Dayma' },
];
const SEED_VILLAGES = [
    { nameHi: 'आकोली', nameEn: 'Akoli', district: 'Jalore' },
    { nameHi: 'बागरा', nameEn: 'Bagra', district: 'Jalore' },
    { nameHi: 'सियाणा', nameEn: 'Siyana', district: 'Jalore' },
    { nameHi: 'धानपुर', nameEn: 'Dhanpur', district: 'Jalore' },
    { nameHi: 'रायपुरिया', nameEn: 'Raipuriya', district: 'Jalore' },
    { nameHi: 'बिबलसर', nameEn: 'Bibalsar', district: 'Jalore' },
    { nameHi: 'डूडसी', nameEn: 'Dudsi', district: 'Jalore' },
    { nameHi: 'नागणी', nameEn: 'Nagani', district: 'Jalore' },
    { nameHi: 'मायलावास', nameEn: 'Maylawas', district: 'Jalore' },
    { nameHi: 'मोक', nameEn: 'Mok', district: 'Jalore' },
    { nameHi: 'रेवतड़ा', nameEn: 'Revatda', district: 'Jalore' },
    { nameHi: 'साँथू', nameEn: 'Santhu', district: 'Jalore' },
    { nameHi: 'चूरा', nameEn: 'Chura', district: 'Jalore' },
    { nameHi: 'धाणसा', nameEn: 'Dhansa', district: 'Jalore' },
    { nameHi: 'बाकरा', nameEn: 'Bakra', district: 'Jalore' },
    { nameHi: 'सेरणा', nameEn: 'Serna', district: 'Jalore' },
    { nameHi: 'आहोर', nameEn: 'Ahore', district: 'Jalore' },
    { nameHi: 'भीनमाल', nameEn: 'Bhinmal', district: 'Jalore' },
    { nameHi: 'सांचौर', nameEn: 'Sanchore', district: 'Jalore' },
    { nameHi: 'सुमेरपुर', nameEn: 'Sumerpur', district: 'Pali' },
];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const cleanNames = (body) => {
    const hi = (body?.nameHi || body?.nameEn || '').trim();
    const en = (body?.nameEn || body?.nameHi || '').trim();
    const district = (body?.district || 'Jalore').trim() || 'Jalore';
    if (!hi)
        throw new Error('नाम आवश्यक है।');
    return { nameHi: hi, nameEn: en, district };
};
const assertUniqueMasterName = (rows, names, labelHi, excludeId, checkDistrict = false) => {
    const keys = new Set([names.nameHi, names.nameEn].map((s) => (0, types_1.toBilingualConsonantSkeleton)(s)).filter(Boolean));
    const normDist = (names.district || '').trim().toLowerCase();
    const dup = rows.find((r) => {
        if (excludeId && r.id === excludeId)
            return false;
        if (checkDistrict && (r.district || '').trim().toLowerCase() !== normDist)
            return false;
        return [r.nameHi, r.nameEn].some((v) => keys.has((0, types_1.toBilingualConsonantSkeleton)(v)));
    });
    if (dup)
        throw new Error(`"${dup.nameHi} (${dup.nameEn})" ${labelHi} सूची में पहले से दर्ज है।`);
};
exports.locationStorage = {
    // [GSA-LOC-B-STR-01: Read & Initial Master Seed (Villages + Gotras)]
    async getAllLocations() {
        let villageRows = await db_1.db.select().from(schema_1.villages).orderBy((0, drizzle_orm_1.asc)(schema_1.villages.nameEn));
        if (villageRows.length === 0) {
            await db_1.db.insert(schema_1.villages).values(SEED_VILLAGES);
            villageRows = await db_1.db.select().from(schema_1.villages).orderBy((0, drizzle_orm_1.asc)(schema_1.villages.nameEn));
        }
        let gotraRows = await db_1.db.select().from(schema_1.gotras).orderBy((0, drizzle_orm_1.asc)(schema_1.gotras.nameEn));
        if (gotraRows.length === 0) {
            await db_1.db.insert(schema_1.gotras).values(SEED_GOTRAS);
            gotraRows = await db_1.db.select().from(schema_1.gotras).orderBy((0, drizzle_orm_1.asc)(schema_1.gotras.nameEn));
        }
        const pattiRows = await db_1.db.select().from(schema_1.pattis).orderBy((0, drizzle_orm_1.asc)(schema_1.pattis.nameEn));
        return { pattis: pattiRows, villages: villageRows, gotras: gotraRows };
    },
    // [GSA-LOC-B-STR-02: Patti / Para CRUD]
    async createPatti(body) {
        const names = cleanNames(body);
        assertUniqueMasterName(await db_1.db.select().from(schema_1.pattis), names, 'पट्टी', undefined, true);
        const [row] = await db_1.db.insert(schema_1.pattis).values(names).returning();
        return row;
    },
    async updatePatti(id, body) {
        if (!UUID_RE.test(id))
            throw new Error('Invalid patti id');
        const names = cleanNames(body);
        assertUniqueMasterName(await db_1.db.select().from(schema_1.pattis), names, 'पट्टी', id, true);
        const [row] = await db_1.db.update(schema_1.pattis).set(names).where((0, drizzle_orm_1.eq)(schema_1.pattis.id, id)).returning();
        return row;
    },
    async deletePatti(id) {
        if (!UUID_RE.test(id))
            return false;
        await db_1.db.delete(schema_1.pattis).where((0, drizzle_orm_1.eq)(schema_1.pattis.id, id));
        return true;
    },
    // [GSA-LOC-B-STR-03: Village CRUD & Member Rename Sync]
    async createVillage(body) {
        const names = cleanNames(body);
        assertUniqueMasterName(await db_1.db.select().from(schema_1.villages), names, 'गाँव', undefined, true);
        const pattiId = body?.pattiId && UUID_RE.test(body.pattiId) ? body.pattiId : null;
        const [row] = await db_1.db.insert(schema_1.villages).values({ ...names, pattiId }).returning();
        return row;
    },
    async updateVillage(id, body) {
        if (!UUID_RE.test(id))
            throw new Error('Invalid village id');
        const allVillages = await db_1.db.select().from(schema_1.villages);
        const prev = allVillages.find((v) => v.id === id);
        if (!prev)
            return null;
        const names = cleanNames(body);
        assertUniqueMasterName(allVillages, names, 'गाँव', id, true);
        const pattiId = body?.pattiId && UUID_RE.test(body.pattiId) ? body.pattiId : null;
        const [row] = await db_1.db.update(schema_1.villages).set({ ...names, pattiId }).where((0, drizzle_orm_1.eq)(schema_1.villages.id, id)).returning();
        // Sync renamed village spelling across existing member profiles
        const oldVariants = Array.from(new Set([prev.nameEn, prev.nameHi].filter(Boolean)));
        if (oldVariants.length > 0 && (prev.nameEn !== names.nameEn || prev.nameHi !== names.nameHi)) {
            await db_1.db
                .update(schema_1.memberProfiles)
                .set({ nativeVillage: names.nameEn, nativeDistrict: names.district })
                .where((0, drizzle_orm_1.inArray)(schema_1.memberProfiles.nativeVillage, oldVariants))
                .catch(() => { });
        }
        return row;
    },
    async deleteVillage(id) {
        if (!UUID_RE.test(id))
            return false;
        await db_1.db.delete(schema_1.villages).where((0, drizzle_orm_1.eq)(schema_1.villages.id, id));
        return true;
    },
    // [GSA-LOC-B-STR-04: Gotra CRUD & Member Rename Sync]
    async createGotra(body) {
        const { nameHi, nameEn } = cleanNames(body);
        assertUniqueMasterName(await db_1.db.select().from(schema_1.gotras), { nameHi, nameEn }, 'गोत्र');
        const [row] = await db_1.db.insert(schema_1.gotras).values({ nameHi, nameEn }).returning();
        return row;
    },
    async updateGotra(id, body) {
        if (!UUID_RE.test(id))
            throw new Error('Invalid gotra id');
        const allGotras = await db_1.db.select().from(schema_1.gotras);
        const prev = allGotras.find((g) => g.id === id);
        if (!prev)
            return null;
        const { nameHi, nameEn } = cleanNames(body);
        assertUniqueMasterName(allGotras, { nameHi, nameEn }, 'गोत्र', id);
        const [row] = await db_1.db.update(schema_1.gotras).set({ nameHi, nameEn }).where((0, drizzle_orm_1.eq)(schema_1.gotras.id, id)).returning();
        const oldVariants = Array.from(new Set([prev.nameEn, prev.nameHi].filter(Boolean)));
        if (oldVariants.length > 0 && (prev.nameEn !== nameEn || prev.nameHi !== nameHi)) {
            await db_1.db.update(schema_1.memberProfiles).set({ paternalGotra: nameEn }).where((0, drizzle_orm_1.inArray)(schema_1.memberProfiles.paternalGotra, oldVariants)).catch(() => { });
            await db_1.db.update(schema_1.memberProfiles).set({ nanihalGotra: nameEn }).where((0, drizzle_orm_1.inArray)(schema_1.memberProfiles.nanihalGotra, oldVariants)).catch(() => { });
        }
        return row;
    },
    async deleteGotra(id) {
        if (!UUID_RE.test(id))
            return false;
        await db_1.db.delete(schema_1.gotras).where((0, drizzle_orm_1.eq)(schema_1.gotras.id, id));
        return true;
    },
};
