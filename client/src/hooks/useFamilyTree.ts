// [GSA-FAM-F-HK-01: Family Tree State, Sync & Lineage Hook]
import { useState, useEffect, useMemo } from 'react';
import { FamilyMember } from '../types/family';
import { UserSession } from '../context/AuthContext';
import { calculateLineageGraph, computeGenerationMap } from '../utils/familyTreeGraph';

// [GSA-FAM-F-HK-01.A: Shared Current User Node Matcher]
function matchesCurrentUser(member: any, user: UserSession | null): boolean {
  if (!user || !member) return false;
  const userName = (user.name || '').toLowerCase();
  return Boolean(
    (member.id && user.id && member.id === user.id) ||
    (member.id && user.memberId && member.id === user.memberId) ||
    (userName && member.nameEn?.toLowerCase() === userName) ||
    (userName && member.nameHi?.toLowerCase() === userName) ||
    member.id === 'c1'
  );
}

export function useFamilyTree(user: UserSession | null, targetMemberId?: string) {
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [history, setHistory] = useState<string[]>(['c1']);

  const focusId = history[history.length - 1];

  // [GSA-FAM-F-HK-01.B: Initial Fetch & Photo Sync with Auth User]
  useEffect(() => {
    let active = true;
    fetch('/api/family-tree/1')
      .then((res) => res.json())
      .then((data) => {
        if (!active || !data.success || !Array.isArray(data.data)) return;
        const syncedMembers = data.data.map((m: any) =>
          matchesCurrentUser(m, user) && user?.photoUrl ? { ...m, avatarUrl: user.photoUrl } : m
        );
        setMembers(syncedMembers);

        if (syncedMembers.length > 0) {
          const targetNode = targetMemberId ? syncedMembers.find((m: any) => m.id === targetMemberId) : null;
          const selfNode = syncedMembers.find((m: any) => matchesCurrentUser(m, user));
          setHistory([targetNode ? targetNode.id : selfNode ? selfNode.id : syncedMembers[0].id]);
        }
      })
      .catch((err) => console.error('Failed to load family tree from server', err))
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.photoUrl, user?.name]);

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

    const nextGraph = calculateLineageGraph(members, focusId, newMember, relationType);
    const preparedMember = nextGraph.find((m) => m.id === newMember.id) || newMember;
    setMembers(nextGraph);
    if (members.length === 0 || relationType === 'self') {
      setHistory([newMember.id]);
    }

    try {
      const res = await fetch('/api/family-tree', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
      const refreshRes = await fetch('/api/family-tree/1');
      const refreshData = await refreshRes.json();

      if (refreshData.success) {
        setMembers(refreshData.data);
        if ((members.length === 0 || relationType === 'self') && data.data?.id) {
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
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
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

  const handleLinkSpouse = (memberId: string, partnerId: string, maritalStatus = 'Engaged') =>
    postAndRefreshTree('/api/family-tree/link-spouse', { memberId, partnerId, maritalStatus });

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
    if (members.length > 0) {
      const selfNode = members.find((m: any) => matchesCurrentUser(m, user));
      setHistory([selfNode ? selfNode.id : members[0].id]);
    } else {
      setHistory(['c1']);
    }
  };

  const genStats = useMemo(() => computeGenerationMap(members, focusId), [members, focusId]);
  const mukhiyaNode = useMemo(() => {
    if (targetMemberId) {
      const tNode = members.find((m) => m.id === targetMemberId);
      if (tNode) return tNode;
    }
    return members.find((m: any) => matchesCurrentUser(m, user)) || members[0] || null;
  }, [members, user, targetMemberId]);

  return {
    members,
    isLoading,
    focusId,
    mukhiyaId: mukhiyaNode?.id,
    mukhiyaGotra: mukhiyaNode?.gotra,
    mukhiyaVillage: mukhiyaNode?.village,
    canGoBack: history.length > 1,
    viewData,
    genStats,
    handleAddMember,
    handleLinkSpouse,
    handleLinkRelation,
    handleUpdateMember,
    handleDeleteMember,
    navigateToNode,
    goBack,
    resetToSelf,
  };
}
