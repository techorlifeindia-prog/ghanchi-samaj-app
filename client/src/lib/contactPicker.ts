// [GSA-SYS-F-UTL] - Native Android & Web Contact Picker Helper
export interface PickedContact {
  phone: string;
  name: string;
  cancelled?: boolean;
}

const pendingCallbacks = new Map<string, (res: PickedContact | null) => void>();

if (typeof window !== 'undefined') {
  (window as any).__gsaResolveContact = (cbId: string, data: PickedContact) => {
    const resolve = pendingCallbacks.get(cbId);
    pendingCallbacks.delete(cbId);
    if (!resolve) return;
    if (!data || data.cancelled || (!data.phone && !data.name)) {
      resolve(null);
      return;
    }
    resolve({ phone: data.phone || '', name: data.name || '' });
  };
}

export function isContactPickerSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean((window as any).AndroidContacts?.pickContact || (navigator as any).contacts?.select);
}

export async function pickPhoneContact(): Promise<PickedContact | null> {
  const androidBridge = (window as any).AndroidContacts;
  if (androidBridge?.pickContact) {
    return new Promise((resolve) => {
      const cbId = `cb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      pendingCallbacks.set(cbId, resolve);
      androidBridge.pickContact(cbId);
    });
  }

  const webContacts = (navigator as any).contacts;
  if (webContacts?.select) {
    try {
      const list = await webContacts.select(['name', 'tel'], { multiple: false });
      const first = list?.[0];
      if (!first) return null;
      const rawTel = String(first.tel?.[0] || '');
      const digits = rawTel.replace(/\D/g, '');
      const phone = digits.length > 10 ? digits.slice(-10) : digits;
      const name = String(first.name?.[0] || '').trim();
      return phone || name ? { phone, name } : null;
    } catch {
      return null;
    }
  }

  return null;
}
