// [GSA-CHT-F-IDB: Phone-First IndexedDB Chat Storage & Zero-Bloat Relay Sync]
import { useEffect, useState } from 'react';
import { getActorHeaders } from '../context/AuthContext';

export interface PhoneChatMessage {
  storageKey: string;
  ownerId: string;
  peerId: string;
  peerName: string;
  peerAvatar?: string;
  senderId: string;
  body: string;
  clientMsgId: string;
  createdAt: number;
  status?: 'sending' | 'sent';
}

const DB_NAME = 'gsa_phone_chat_v1';
const STORE_NAME = 'messages';
const READ_KEY = (ownerId: string) => `gsa_chat_read_${ownerId}`;
const FALLBACK_KEY = (ownerId: string) => `gsa_chat_fallback_${ownerId}`;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'storageKey' });
          store.createIndex('by_owner', 'ownerId', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadPhoneMessages(ownerId: string): Promise<PhoneChatMessage[]> {
  if (!ownerId) return [];
  const db = await openDb();
  if (!db) {
    try {
      return JSON.parse(localStorage.getItem(FALLBACK_KEY(ownerId)) || '[]');
    } catch {
      return [];
    }
  }
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const idx = tx.objectStore(STORE_NAME).index('by_owner');
    const req = idx.getAll(IDBKeyRange.only(ownerId));
    req.onsuccess = () => resolve(((req.result || []) as PhoneChatMessage[]).sort((a, b) => a.createdAt - b.createdAt));
    req.onerror = () => resolve([]);
  });
}

export async function savePhoneMessages(ownerId: string, items: PhoneChatMessage[]): Promise<void> {
  if (!ownerId || items.length === 0) return;
  const db = await openDb();
  if (!db) {
    const cur = await loadPhoneMessages(ownerId);
    const map = new Map(cur.map((m) => [m.storageKey, m]));
    items.forEach((m) => map.set(m.storageKey, m));
    try { localStorage.setItem(FALLBACK_KEY(ownerId), JSON.stringify(Array.from(map.values()).slice(-300))); } catch {}
    return;
  }
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    items.forEach((m) => store.put(m));
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function clearPhoneThread(ownerId: string, peerId?: string): Promise<void> {
  if (!ownerId) return;
  const all = await loadPhoneMessages(ownerId);
  const targets = peerId ? all.filter((m) => m.peerId === peerId) : all;
  const db = await openDb();
  if (!db) {
    const keep = peerId ? all.filter((m) => m.peerId !== peerId) : [];
    try { localStorage.setItem(FALLBACK_KEY(ownerId), JSON.stringify(keep)); } catch {}
    window.dispatchEvent(new CustomEvent('gsa:chat-updated'));
    return;
  }
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    targets.forEach((m) => store.delete(m.storageKey));
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
  window.dispatchEvent(new CustomEvent('gsa:chat-updated'));
}

export function getChatReadMap(ownerId: string): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(READ_KEY(ownerId)) || '{}'); } catch { return {}; }
}

export function markThreadRead(ownerId: string, peerId: string, at = Date.now()): void {
  if (!ownerId || !peerId) return;
  const cur = getChatReadMap(ownerId);
  cur[peerId] = Math.max(cur[peerId] || 0, at);
  try { localStorage.setItem(READ_KEY(ownerId), JSON.stringify(cur)); } catch {}
  window.dispatchEvent(new CustomEvent('gsa:chat-updated'));
}

export function countUnreadMessages(ownerId: string, msgs: PhoneChatMessage[], activePeerId?: string): number {
  const readMap = getChatReadMap(ownerId);
  return msgs.filter((m) => m.senderId !== ownerId && m.peerId !== activePeerId && m.createdAt > (readMap[m.peerId] || 0)).length;
}

export async function syncChatInboxFromServer(headers: Record<string, string>, fallbackOwnerId: string): Promise<{ myChatId: string; received: number }> {
  if (!fallbackOwnerId || headers['x-actor-role'] === 'guest') return { myChatId: '', received: 0 };
  try {
    const res = await fetch('/api/chat/inbox', { headers });
    if (!res.ok) return { myChatId: fallbackOwnerId, received: 0 };
    const json = await res.json();
    const myChatId = json.myChatId || fallbackOwnerId;
    const rows = Array.isArray(json.data) ? json.data : [];
    if (rows.length > 0) {
      const mapped: PhoneChatMessage[] = rows.map((r: any) => ({
        storageKey: `${myChatId}:${r.senderId}:${r.clientMsgId || r.id}`,
        ownerId: myChatId,
        peerId: r.senderId,
        peerName: r.senderName || 'Samaj Member',
        peerAvatar: r.senderAvatar || '',
        senderId: r.senderId,
        body: r.body,
        clientMsgId: r.clientMsgId || r.id,
        createdAt: Math.min(Date.now(), new Date(r.createdAt).getTime() || Date.now()),
        status: 'sent',
      }));
      await savePhoneMessages(myChatId, mapped);
      await fetch('/api/chat/ack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ ids: rows.map((r: any) => r.id) }),
      });
      window.dispatchEvent(new CustomEvent('gsa:chat-updated', { detail: { myChatId } }));
    }
    return { myChatId, received: rows.length };
  } catch {
    return { myChatId: fallbackOwnerId, received: 0 };
  }
}

export function useUnreadChatCount(
  user?: { id?: string; name?: string; mobile?: string; memberId?: string; role?: string } | null,
  role?: string,
  autoPull = true
) {
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!user || role === 'guest') { setUnread(0); return; }
    let alive = true;
    let resolvedId = user.memberId || user.id || '';
    const headers = getActorHeaders(user, role);

    const refresh = async (pull: boolean) => {
      if (pull) resolvedId = (await syncChatInboxFromServer(headers, resolvedId)).myChatId || resolvedId;
      if (!alive || !resolvedId) return;
      const msgs = await loadPhoneMessages(resolvedId);
      if (alive) setUnread(countUnreadMessages(resolvedId, msgs));
    };

    refresh(autoPull);
    const tId = autoPull ? setInterval(() => refresh(true), 25000) : null;
    const onUp = () => refresh(false);
    window.addEventListener('gsa:chat-updated', onUp);
    return () => { alive = false; if (tId) clearInterval(tId); window.removeEventListener('gsa:chat-updated', onUp); };
  }, [user?.id, user?.memberId, role, autoPull]);

  return unread;
}

export function useCompactViewport() {
  const [isCompact, setIsCompact] = useState(() => typeof window !== 'undefined' && window.innerWidth < 1024);
  const [vpRect, setVpRect] = useState<{ top: number; height: number; kbUp: boolean } | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    let maxH = window.visualViewport?.height || window.innerHeight;
    const sync = () => {
      setIsCompact(mq.matches);
      const vv = window.visualViewport;
      if (!vv) { setVpRect(null); return; }
      if (vv.height > maxH) maxH = vv.height;
      setVpRect({ top: Math.max(0, vv.offsetTop), height: vv.height, kbUp: maxH - vv.height > 120 });
    };
    sync();
    mq.addEventListener('change', sync);
    window.visualViewport?.addEventListener('resize', sync);
    window.visualViewport?.addEventListener('scroll', sync);
    return () => {
      mq.removeEventListener('change', sync);
      window.visualViewport?.removeEventListener('resize', sync);
      window.visualViewport?.removeEventListener('scroll', sync);
    };
  }, []);

  return { isCompact, vpRect };
}
