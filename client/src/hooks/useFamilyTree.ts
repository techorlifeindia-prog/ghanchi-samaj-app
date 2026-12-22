// [GSA-FAM-F-HK-01: Family Tree State, Sync & Lineage Hook]
import { useState, useEffect, useMemo } from 'react';
import { FamilyMember } from '../types/family';
import { getActorHeaders, isAdminRole, UserSession } from '../context/AuthContext';
import { calculateLineageGraph, computeGenerationMap } from '../utils/familyTreeGraph';
import { getCachedFamilyTree, fetchFamilyTree } from './useDirectoryMembers';

// [GSA-FAM-F-HK-01.A: Strict Self Node Matcher (ID / UserID / 10-Digit Phone Only — Never Name Collision)]
function findSelfNode(members: any[], user: UserSession | null): any | null {
  if (!user || members.length === 0) return null;
  const userPhone = (user.mobile || '').replace(/\D/g, '').slice(-10);
  const preferLinked = (list: any[]) => list.find((m) => Boolean(m.parentId || m.spouseId)) || list[0] || null;

  const byId = members.filter((m) => (m.id && user.id && m.id === user.id) || (m.id && user.memberId && m.id === user.memberId));
  if (byId.length > 0) return preferLinked(byId);

  if (userPhone.length === 10) {
    const byPhone = members.filter((m) => (m.phone || '').replace(/\D/g, '').slice(-10) === userPhone);
    if (byPhone.length > 0) return preferLinked(byPhone);
  }

  const byUserId = members.filter((m) => m.userId && user.id && m.userId === user.id);
  return preferLinked(byUserId);
}

function matchesCurrentUser(member: any, user: UserSession | null): boolean {
  if (!user || !member) return false;
  const userPhone = (user.mobile || '').replace(/\D/g, '').slice(-10);
  const memberPhone = (member.phone || '').replace(/\D/g, '').slice(-10);
  return Boolean(
    (member.id && user.id && member.id === user.id) ||
    (member.id && user.memberId && member.id === user.memberId) ||
    (member.userId && user.id && member.userId === user.id) ||
    (userPhone.length === 10 && memberPhone === userPhone)
  );
}

export function useFamilyTree(user: UserSession | null, targetMemberId?: string) {
  const applyPhotoSync = (list: any[]) =>
    list.map((m: any) => (matchesCurrentUser(m, user) && user?.photoUrl ? { ...m, avatarUrl: user.photoUrl } : m));

  const resolveInitialFocus = (list: any[]): string[] => {
    if (list.length === 0) return [];
    const targetNode = targetMemberId ? list.find((m: any) => m.id === targetMemberId) : null;
    const selfNode = findSelfNode(list, user);
    return targetNode ? [targetNode.id] : selfNode ? [selfNode.id] : [];
  };

  const initialSnap = getCachedFamilyTree();
  const [members, setMembers] = useState<FamilyMember[]>(() => (initialSnap ? applyPhotoSync(initialSnap) : []));
  const [isLoading, setIsLoading] = useState(() => !initialSnap);
  const [history, setHistory] = useState<string[]>(() => (initialSnap ? resolveInitialFocus(initialSnap) : []));

  const focusId = history[history.length - 1] || '';

  // [GSA-FAM-F-HK-01.B: SWR Instant Hydration + Background Sync with Auth User]
  useEffect(() => {
    let active = true;
    const load = (force = false) => {
      if (!getCachedFamilyTree()) setIsLoading(true);
      fetchFamilyTree(force)
        .then((list) => {
          if (!active || !Array.isArray(list)) return;
          const syncedMembers = applyPhotoSync(list);
          setMembers(syncedMembers);
          setHistory((prev) => (prev.length > 0 && !targetMemberId ? prev : resolveInitialFocus(syncedMembers)));
        })
        .catch((err) => console.error('Failed to load family tree from server', err))
        .finally(() => {
          if (active) setIsLoading(false);
        });
    };
    load(false);

    const handleMembersUpdated = () => load(true);
    window.addEventListener('gsa:members-updated', handleMembersUpdated);

    return () => {
      active = false;
      window.removeEventListener('gsa:members-updated', handleMembersUpdated);
    };
  }, [user?.id, user?.mobile, user?.photoUrl, user?.name, targetMemberId]);

  useEffect(() => {
    if (!targetMemberId || members.length === 0) return;
    if (members.some((m) => m.id === targetMemberId)) {
      setHistory([targetMemberId]);
    }
  }, [targetMemberId, members.length]);

  // [GSA-FAM-F-HK-01.C: Direct Lineage View Calculation & Contextual Roles]
  const viewData = useMemo(() => {
    const rawFocus = members.find((m) => m.id === focusId);
    if (!rawFocus) return null;

    const findSpouse = (person: FamilyMember | null | undefined) => {
      if (!person) return null;
      return person.spouseId
        ? members.find((m) => m.id === person.spouseId) || null
        : members.find((m) => m.spouseId === person.id) || null;
    };

    const withRole = (node: FamilyMember | null, roleHi: string, roleEn: string): FamilyMember | null =>
      node ? { ...node, roleHi, roleEn } : null;

    const rawFocusSpouse = findSpouse(rawFocus);
    const rawParent = rawFocus.parentId ? members.find((m) => m.id === rawFocus.parentId) || null : null;
    const rawParentSpouse = findSpouse(rawParent);
    const rawGrandparent = rawParent?.parentId ? members.find((m) => m.id === rawParent.parentId) || null : null;
    const rawGrandparentSpouse = findSpouse(rawGrandparent);

    const parentRole = (n: FamilyMember | null) => (n?.gender === 'F' ? ['माता', 'Mother'] : ['पिता', 'Father']);
    const gpRole = (n: FamilyMember | null) => (n?.gender === 'F' ? ['दादीजी', 'Grandmother'] : ['दादाजी', 'Grandfather']);

    const focusNode = withRole(rawFocus, 'स्वयं', 'Self')!;
    const spouseEngaged = rawFocusSpouse?.statusEn === 'Engaged';
    const focusSpouse = withRole(
      rawFocusSpouse,
      spouseEngaged ? 'मंगेतर' : (rawFocusSpouse?.gender === 'F' ? 'पत्नी' : 'पति'),
      spouseEngaged ? (rawFocusSpouse?.gender === 'F' ? 'Fiancée' : 'Fiancé') : (rawFocusSpouse?.gender === 'F' ? 'Wife' : 'Husband')
    );
    const [p1Hi, p1En] = parentRole(rawParent);
    const [p2Hi, p2En] = parentRole(rawParentSpouse);
    const parentNode = withRole(rawParent, p1Hi, p1En);
    const parentSpouse = withRole(rawParentSpouse, p2Hi, p2En);
    const [g1Hi, g1En] = gpRole(rawGrandparent);
    const [g2Hi, g2En] = gpRole(rawGrandparentSpouse);
    const grandparentNode = withRole(rawGrandparent, g1Hi, g1En);
    const grandparentSpouse = withRole(rawGrandparentSpouse, g2Hi, g2En);

    const parentIds = [rawParent?.id, rawParentSpouse?.id].filter(Boolean) as string[];
    const siblings = parentIds.length > 0
      ? members
          .filter((m) => m.id !== rawFocus.id && m.id !== rawFocusSpouse?.id && Boolean(m.parentId && parentIds.includes(m.parentId)))
          .map((sib) => ({
            ...sib,
            roleHi: sib.gender === 'F' ? 'बहन' : 'भाई',
            roleEn: sib.gender === 'F' ? 'Sister' : 'Brother',
          }))
      : [];

    const children = members
      .filter((m) => m.parentId === rawFocus.id || (rawFocusSpouse && m.parentId === rawFocusSpouse.id))
      .map((child) => ({
        ...child,
        roleHi: child.gender === 'F' ? 'बेटी' : 'बेटा',
        roleEn: child.gender === 'F' ? 'Daughter' : 'Son',
      }));

    return { focusNode, focusSpouse, parentNode, parentSpouse, grandparentNode, grandparentSpouse, siblings, children };
  }, [members, focusId]);

  const handleAddMember = async (newMember: FamilyMember, relationType: string): Promise<FamilyMember | null> => {
    const relative = members.find((m) => m.id === focusId);
    const isOwnPiharRel = ['spouse', 'husband', 'wife', 'mother', 'grandmother'].includes(relationType);
    if (relative) {
      const isPiharOrSpouse =
        isOwnPiharRel ||
        (relative.gender === 'F' && !['son', 'daughter', 'self'].includes(relationType));
      if (!newMember.gotra && !isPiharOrSpouse) {
        newMember.gotra = relative.gotra || 'Not Specified';
      }
      if (!newMember.village && !isPiharOrSpouse) {
        newMember.village = relative.village || '';
      }
      if (!newMember.district && !isPiharOrSpouse) {
        newMember.district = relative.district || '';
      }
    }

    const canBackfillFocus = !isOwnPiharRel;
    const shouldBackfillFocusGotra = Boolean(
      relative &&
      canBackfillFocus &&
      newMember.gotra &&
      newMember.gotra !== 'Not Specified' &&
      (!relative.gotra || relative.gotra === 'Not Specified' || (relative.gender === 'F' && !['son', 'daughter', 'self'].includes(relationType)))
    );
    const shouldBackfillFocusVillage = Boolean(
      relative &&
      canBackfillFocus &&
      newMember.village &&
      (!relative.village || (relative.gender === 'F' && !['son', 'daughter', 'self'].includes(relationType)))
    );

    const shouldInitFocus = !focusId || members.length === 0 || relationType === 'self';
    const nextGraph = calculateLineageGraph(members, focusId, newMember, relationType);
    const preparedMember = nextGraph.find((m) => m.id === newMember.id) || newMember;
    setMembers(nextGraph);
    if (shouldInitFocus) {
      setHistory([newMember.id]);
    }

    try {
      const res = await fetch('/api/family-tree', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getActorHeaders(user, user?.role) },
        body: JSON.stringify({
          ...preparedMember,
          focusId,
          relationType,
          maritalStatus: newMember.statusEn,
          backfillFocusGotra: shouldBackfillFocusGotra,
          backfillFocusVillage: shouldBackfillFocusVillage,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Permission denied');
      const refreshRes = await fetch('/api/family-tree/1');
      const refreshData = await refreshRes.json();

      if (refreshData.success) {
        setMembers(refreshData.data);
        if (shouldInitFocus && data.data?.id) {
          setHistory([data.data.id]);
        }
      }
      return data.data || null;
    } catch (err) {
      console.error('Failed to sync member to DB:', err);
      return null;
    }
  };

  const postAndRefreshTree = async (url: string, payload: Record<string, any>) => {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getActorHeaders(user, user?.role) },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) return { success: false, error: data.error };
      if (data.success) {
        const refreshRes = await fetch('/api/family-tree/1');
        const refreshData = await refreshRes.json();
        if (refreshData.success) setMembers(refreshData.data);
      }
      return data;
    } catch (err) {
      console.error(`Failed on ${url}:`, err);
      return { success: false };
    }
  };

  const refreshTree = async () => {
    try {
      const refreshRes = await fetch('/api/family-tree/1');
      const refreshData = await refreshRes.json();
      if (refreshData.success) setMembers(refreshData.data);
    } catch {}
  };

  const handleLinkSpouse = (memberId: string, partnerId: string, maritalStatus = 'Engaged') =>
    postAndRefreshTree('/api/family-tree/link-spouse', { memberId, partnerId, maritalStatus });

  const handleUnlinkSpouse = (memberId: string, nextStatus = 'Never Married') =>
    postAndRefreshTree('/api/family-tree/unlink-spouse', { memberId, nextStatus });

  const handleLinkRelation = (fId: string, targetId: string, relationType: string, commonFatherName?: string) =>
    postAndRefreshTree('/api/family-tree/link-relation', { focusId: fId, targetId, relationType, commonFatherName });

  const handleUpdateMember = (updated: FamilyMember, cascadeIds?: string[]) => {
    setMembers((prev) =>
      prev.map((m) =>
        m.id === updated.id
          ? updated
          : cascadeIds?.includes(m.id)
            ? { ...m, gotra: updated.gotra, village: updated.village ?? m.village }
            : m
      )
    );
  };

  const handleDeleteMember = (memberId: string) => {
    setMembers((prev) => prev.filter((m) => m.id !== memberId));
    if (focusId === memberId && history.length > 1) {
      setHistory((prev) => prev.slice(0, -1));
    }
  };

  const navigateToNode = (id: string) => {
    if (id !== focusId) {
      setHistory((prev) => [...prev, id]);
    }
  };

  const goBack = () => {
    if (history.length > 1) {
      setHistory((prev) => prev.slice(0, -1));
    }
  };

  const resetToSelf = () => {
    if (targetMemberId && members.some((m) => m.id === targetMemberId)) {
      setHistory([targetMemberId]);
      return;
    }
    const selfNode = members.find((m: any) => matchesCurrentUser(m, user));
    setHistory(selfNode ? [selfNode.id] : []);
  };

  const genStats = useMemo(() => computeGenerationMap(members, focusId), [members, focusId]);
  const mukhiyaNode = useMemo(() => {
    if (targetMemberId) {
      const tNode = members.find((m) => m.id === targetMemberId);
      if (tNode) return tNode;
    }
    return members.find((m: any) => matchesCurrentUser(m, user)) || null;
  }, [members, user, targetMemberId]);

  const ownFamilyIds = useMemo(() => {
    if (isAdminRole(user?.role)) return null;
    const selfNode = members.find((m: any) => matchesCurrentUser(m, user));
    const ids = new Set<string>();
    if (!selfNode) return ids;
    const byId = new Map(members.map((m) => [m.id, m]));
    const queue = [selfNode.id];
    ids.add(selfNode.id);
    const pushId = (id?: string | null) => { if (id && byId.has(id) && !ids.has(id)) { ids.add(id); queue.push(id); } };
    while (queue.length > 0) {
      const cur = queue.shift()!;
      const node = byId.get(cur);
      if (!node) continue;
      pushId(node.parentId);
      pushId(node.spouseId);
      members.forEach((m) => { if (m.parentId === cur || m.spouseId === cur || (node.parentId && m.parentId === node.parentId)) pushId(m.id); });
    }
    return ids;
  }, [members, user]);

  const hasSelfNode = Boolean(findSelfNode(members, user));
  const canManageFocus = isAdminRole(user?.role) || (!targetMemberId && !hasSelfNode && Boolean(user)) || Boolean(ownFamilyIds?.has(focusId));

  return {
    members,
    isLoading,
    focusId,
    mukhiyaId: mukhiyaNode?.id,
    mukhiyaGotra: mukhiyaNode?.gotra,
    mukhiyaVillage: mukhiyaNode?.village,
    canManageFocus,
    canEditNode: (nodeId: string) => isAdminRole(user?.role) || Boolean(ownFamilyIds?.has(nodeId)),
    canGoBack: history.length > 1,
    viewData,
    genStats,
    handleAddMember,
    handleLinkSpouse,
    handleUnlinkSpouse,
    handleLinkRelation,
    handleUpdateMember,
    handleDeleteMember,
    refreshTree,
    navigateToNode,
    goBack,
    resetToSelf,
  };
}
