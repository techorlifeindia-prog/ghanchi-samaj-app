// [GSA-FAM-S-UT-01: Family Tree Graph Relation Logic]
import { FamilyMember } from '../types/family';

export const calculateLineageGraph = (
  members: FamilyMember[],
  focusId: string,
  newMember: FamilyMember,
  relationType: string
): FamilyMember[] => {
  let updatedMembers = [...members];

  if (members.length === 0 || relationType === 'self') {
    newMember.parentId = null;
    newMember.spouseId = null;
    updatedMembers.push(newMember);
    return updatedMembers;
  }

  const focusIndex = updatedMembers.findIndex(m => m.id === focusId);
  const focusNode = focusIndex !== -1 ? updatedMembers[focusIndex] : null;

  if (!focusNode) {
    updatedMembers.push(newMember);
    return updatedMembers;
  }

  const parentNode = focusNode.parentId ? updatedMembers.find(m => m.id === focusNode.parentId) : null;
  const grandparentNode = parentNode?.parentId ? updatedMembers.find(m => m.id === parentNode.parentId) : null;

  switch (relationType) {
    case 'father':
      newMember.parentId = parentNode ? parentNode.parentId : null;
      updatedMembers[focusIndex] = { ...focusNode, parentId: newMember.id };
      if (parentNode && parentNode.gender === 'F') {
        newMember.spouseId = parentNode.id;
        const motherIndex = updatedMembers.findIndex(m => m.id === parentNode.id);
        if (motherIndex !== -1) {
          updatedMembers[motherIndex] = { ...updatedMembers[motherIndex], spouseId: newMember.id };
        }
      }
      break;

    case 'mother':
      if (parentNode && parentNode.gender === 'M') {
        newMember.spouseId = parentNode.id;
        newMember.parentId = parentNode.parentId;
        const fatherIndex = updatedMembers.findIndex(m => m.id === parentNode.id);
        if (fatherIndex !== -1) {
          updatedMembers[fatherIndex] = { ...updatedMembers[fatherIndex], spouseId: newMember.id };
        }
      } else {
        newMember.parentId = parentNode ? parentNode.parentId : null;
        updatedMembers[focusIndex] = { ...focusNode, parentId: newMember.id };
      }
      break;

    case 'grandfather':
      if (parentNode) {
        newMember.parentId = grandparentNode ? grandparentNode.parentId : null;
        const parentIndex = updatedMembers.findIndex(m => m.id === parentNode.id);
        if (parentIndex !== -1) {
          updatedMembers[parentIndex] = { ...updatedMembers[parentIndex], parentId: newMember.id };
        }
      } else {
        newMember.parentId = null;
        const dummyFatherId = 'father_' + Date.now();
        const dummyFather: FamilyMember = {
          id: dummyFatherId,
          nameHi: 'पिता (Father)',
          nameEn: 'Father',
          roleHi: 'पिता',
          roleEn: 'Father',
          parentId: newMember.id,
          spouseId: null,
          gender: 'M',
          avatarUrl: '/avatars/marwadi-male.jpg',
          statusHi: 'विवाहित',
          statusEn: 'Married'
        };
        updatedMembers.push(dummyFather);
        updatedMembers[focusIndex] = { ...focusNode, parentId: dummyFatherId };
      }
      break;

    case 'grandmother':
      if (grandparentNode && grandparentNode.gender === 'M') {
        newMember.spouseId = grandparentNode.id;
        newMember.parentId = grandparentNode.parentId;
        const gfIndex = updatedMembers.findIndex(m => m.id === grandparentNode.id);
        if (gfIndex !== -1) {
          updatedMembers[gfIndex] = { ...updatedMembers[gfIndex], spouseId: newMember.id };
        }
      } else if (parentNode) {
        const gfId = 'gf_' + Date.now();
        const dummyGF: FamilyMember = {
          id: gfId,
          nameHi: 'दादाजी (Grandfather)',
          nameEn: 'Grandfather',
          roleHi: 'दादाजी',
          roleEn: 'Grandfather',
          parentId: null,
          spouseId: newMember.id,
          gender: 'M',
          avatarUrl: '/avatars/marwadi-male.jpg',
          statusHi: 'विवाहित',
          statusEn: 'Married'
        };
        newMember.spouseId = gfId;
        newMember.parentId = null;
        updatedMembers.push(dummyGF);
        const parentIdx = updatedMembers.findIndex(m => m.id === parentNode.id);
        if (parentIdx !== -1) {
          updatedMembers[parentIdx] = { ...updatedMembers[parentIdx], parentId: gfId };
        }
      } else {
        newMember.parentId = null;
        updatedMembers[focusIndex] = { ...focusNode, parentId: newMember.id };
      }
      break;

    case 'spouse':
    case 'husband':
    case 'wife':
    case 'fiance':
    case 'fiancee':
      newMember.spouseId = focusNode.id;
      newMember.parentId = null;
      updatedMembers[focusIndex] = { ...focusNode, spouseId: newMember.id };
      break;

    case 'brother':
    case 'sister':
      newMember.parentId = focusNode.parentId || null;
      break;

    case 'son':
    case 'daughter':
    default:
      newMember.parentId = focusNode.id;
      break;
  }

  updatedMembers.push(newMember);
  return updatedMembers;
};

function getActiveLineageMembers(members: FamilyMember[], focusId?: string): FamilyMember[] {
  const byId = new Map(members.map((m) => [m.id, m]));
  const getSpouse = (n?: FamilyMember | null) =>
    n ? (n.spouseId ? byId.get(n.spouseId) : members.find((m) => m.spouseId === n.id)) || null : null;

  const focus = focusId ? byId.get(focusId) : undefined;
  if (!focus) return members;

  let root = focus;
  const seen = new Set([root.id]);
  while (root) {
    if (root.parentId && byId.has(root.parentId) && !seen.has(root.parentId)) {
      root = byId.get(root.parentId)!;
      seen.add(root.id);
      continue;
    }
    const sp = root !== focus ? getSpouse(root) : null;
    if (sp?.parentId && byId.has(sp.parentId) && !seen.has(sp.parentId)) {
      root = byId.get(sp.parentId)!;
      seen.add(root.id);
      continue;
    }
    break;
  }

  const lineage = new Set<string>();
  const queue: FamilyMember[] = [root];
  const rootSp = getSpouse(root);
  if (rootSp) queue.push(rootSp);

  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    if (lineage.has(node.id)) continue;
    lineage.add(node.id);
    const sp = getSpouse(node);
    if (sp && !lineage.has(sp.id)) queue.push(sp);
    for (const child of members) {
      if (child.parentId === node.id && !lineage.has(child.id)) queue.push(child);
    }
  }
  return members.filter((m) => lineage.has(m.id));
}

// [GSA-FAM-S-UT-02: Smart Active-Lineage Generation Depth & Member Count]
export function computeGenerationMap(members: FamilyMember[], focusId?: string) {
  const scoped = getActiveLineageMembers(members, focusId);

  const levels: Record<string, number> = {};
  scoped.forEach((m) => { levels[m.id] = 1; });

  const maxDepth = Math.max(scoped.length, 1);
  for (let pass = 0; pass < scoped.length; pass++) {
    let changed = false;
    for (const m of scoped) {
      if (m.parentId && levels[m.parentId]) {
        const next = Math.min(maxDepth, levels[m.parentId] + 1);
        if (next > levels[m.id]) {
          levels[m.id] = next;
          changed = true;
        }
      }
      if (m.spouseId && levels[m.spouseId]) {
        const synced = Math.max(levels[m.id], levels[m.spouseId]);
        if (synced !== levels[m.id] || synced !== levels[m.spouseId]) {
          levels[m.id] = synced;
          levels[m.spouseId] = synced;
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  const totalGenerations = scoped.reduce((max, m) => Math.max(max, levels[m.id] || 1), 0);
  return { levels, totalGenerations, totalMembers: scoped.length };
}

// [GSA-FAM-S-UT-03: Cascade Gotra Update Targets Within Same Blood Lineage Only (Never Overwrite Spouses)]
export function getCascadeGotraIds(members: FamilyMember[], anchorId: string, oldGotra?: string): string[] {
  const byId = new Map(members.map((m) => [m.id, m]));
  let root = byId.get(anchorId);
  if (!root) return [];

  const seenUp = new Set<string>([root.id]);
  while (root.parentId && byId.has(root.parentId) && !seenUp.has(root.parentId)) {
    root = byId.get(root.parentId)!;
    seenUp.add(root.id);
  }

  const bloodIds = new Set<string>();
  const queue: FamilyMember[] = [root];
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    if (bloodIds.has(node.id)) continue;
    bloodIds.add(node.id);
    for (const child of members) {
      const parentOfChild = child.parentId;
      const isDirectOrSpouseChild =
        parentOfChild === node.id || (node.spouseId && parentOfChild === node.spouseId);
      if (isDirectOrSpouseChild && !bloodIds.has(child.id)) {
        queue.push(child);
      }
    }
  }

  // Married-in wives/mothers/grandmothers keep their own Pihar Gotra & Village
  const marriedInSpouseIds = new Set<string>();
  for (const m of members) {
    if (bloodIds.has(m.id) && m.gender === 'M') {
      if (m.spouseId) marriedInSpouseIds.add(m.spouseId);
      members.forEach((p) => {
        if (p.spouseId === m.id && p.gender === 'F') marriedInSpouseIds.add(p.id);
      });
    }
  }

  const prev = (oldGotra || '').trim().toLowerCase();
  return members
    .filter((m) => {
      if (!bloodIds.has(m.id)) return false;
      if (m.id !== anchorId && marriedInSpouseIds.has(m.id)) return false;
      if (m.id === anchorId) return true;
      const g = (m.gotra || '').trim().toLowerCase();
      return !prev || prev === 'not specified' || !g || g === 'not specified' || g === prev;
    })
    .map((m) => m.id);
}
