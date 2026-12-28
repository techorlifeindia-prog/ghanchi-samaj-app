// [GSA-ATH-F-CT] - Authentication Context & Unbreakable Persistent Session Provider
import React, { createContext, useContext, useState, useEffect } from 'react';

export type AppRole = 'super_admin' | 'admin' | 'member';
export const isAdminRole = (r?: string) => r === 'admin' || r === 'super_admin';
export const getActorHeaders = (user?: { id?: string; name?: string; mobile?: string; role?: string } | null, role?: string): Record<string, string> => ({
  'x-actor-role': role || user?.role || 'guest',
  ...(user?.id ? { 'x-actor-id': user.id } : {}),
  ...(user?.mobile ? { 'x-actor-phone': user.mobile } : {}),
  ...(user?.name || (role || user?.role) === 'super_admin' ? { 'x-actor-name': encodeURIComponent(user?.name || 'Super Admin') } : {}),
});

export interface UserSession {
  id: string;
  name: string;
  email?: string;
  mobile?: string;
  role: AppRole;
  gotra?: string;
  memberId?: string;
  kycStatus?: string;
  photoUrl?: string;
}

interface AuthContextType {
  user: UserSession | null;
  role: AppRole | 'guest';
  isLoggedIn: boolean;
  loginUser: (user: UserSession) => void;
  updateUser: (partial: Partial<UserSession>) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const setCookie = (k: string, v: string, maxAge = 31536000) => {
  try { document.cookie = `${k}=${encodeURIComponent(v)}; max-age=${maxAge}; path=/; SameSite=Lax`; } catch {}
};
const getCookie = (k: string) => {
  try { return document.cookie.match(new RegExp(`(?:^|; )${k}=([^;]*)`))?.[1] ? decodeURIComponent(RegExp.$1) : ''; } catch { return ''; }
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // [GSA-ATH-F-CT-01: Persistent Session Initialization (Only Explicit Logout Clears Session)]
  const [user, setUser] = useState<UserSession | null>(() => {
    try {
      const saved = localStorage.getItem('gsa_auth_user');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.id === 'admin-1') parsed.role = 'super_admin';
        if (!parsed.name) {
          const prof = JSON.parse(localStorage.getItem('gsa_member_profile') || '{}');
          if (prof.name) parsed.name = prof.name;
          if (prof.gotra) parsed.gotra = prof.gotra;
        }
        return parsed;
      }
    } catch {}
    return null;
  });

  const [role, setRole] = useState<AppRole | 'guest'>(() => user?.role || 'guest');

  // Auto-persist session to localStorage + 1-year cookie backup (never expires automatically)
  useEffect(() => {
    if (!user) return;
    try {
      localStorage.setItem('gsa_auth_user', JSON.stringify(user));
    } catch {
      try { localStorage.setItem('gsa_auth_user', JSON.stringify({ ...user, photoUrl: undefined })); } catch {}
    }
    try { localStorage.setItem('gsa_auth_role', user.role); } catch {}
    const persistKey = user.id || user.email || user.mobile || '';
    if (persistKey) setCookie('gsa_uid', persistKey, 31536000);
  }, [user]);

  // Recover session automatically from 1-year cookie backup if localStorage was wiped by browser/OS
  useEffect(() => {
    if (user) return;
    const savedUid = getCookie('gsa_uid');
    if (!savedUid) return;
    fetch(`/api/auth/current-user?id=${encodeURIComponent(savedUid)}&email=${encodeURIComponent(savedUid)}&phone=${encodeURIComponent(savedUid)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.user) {
          const restoredRole: AppRole = d.user.role === 'super_admin' ? 'super_admin' : d.user.role === 'admin' ? 'admin' : 'member';
          const restored: UserSession = {
            id: d.user.id || savedUid,
            name: d.user.fullName || '',
            email: d.user.email || undefined,
            mobile: d.user.phone || undefined,
            role: restoredRole,
            gotra: d.user.paternalGotra || '',
            memberId: restoredRole === 'super_admin' ? 'GHS-SUP-001' : `GHS-${String(d.user.id || savedUid).slice(0, 4).toUpperCase()}`,
            kycStatus: d.user.kycStatus || 'pending',
            photoUrl: d.user.photoUrl || '',
          };
          setUser(restored);
          setRole(restoredRole);
        }
      })
      .catch(() => {});
  }, [user]);

  // Background DB sync (never clears or logs out user on network failure)
  useEffect(() => {
    if (!user || user.id === 'admin-1') return;
    const contact = user.id || user.mobile || user.email;
    if (!contact) return;
    fetch(`/api/auth/current-user?phone=${encodeURIComponent(user.mobile || '')}&email=${encodeURIComponent(user.email || '')}&id=${encodeURIComponent(user.id || '')}`)
      .then((res) => res.json())
      .then((data) => {
        if (!data.success || !data.user) return;
        setUser((prev) => {
          if (!prev) return null;
          const nextRole: AppRole = data.user.role === 'super_admin' ? 'super_admin' : data.user.role === 'admin' ? 'admin' : prev.role;
          if (
            prev.name !== data.user.fullName ||
            prev.kycStatus !== data.user.kycStatus ||
            prev.gotra !== data.user.paternalGotra ||
            prev.photoUrl !== data.user.photoUrl ||
            prev.role !== nextRole
          ) {
            setRole(nextRole);
            return {
              ...prev,
              id: data.user.id || prev.id,
              name: data.user.fullName || prev.name,
              role: nextRole,
              gotra: data.user.paternalGotra || prev.gotra,
              kycStatus: data.user.kycStatus || prev.kycStatus,
              photoUrl: data.user.photoUrl !== undefined ? data.user.photoUrl : prev.photoUrl,
            };
          }
          return prev;
        });
      })
      .catch(() => {});
  }, [user?.mobile, user?.email, user?.id]);

  const loginUser = (session: UserSession) => {
    setUser(session);
    setRole(session.role);
  };

  const updateUser = (partial: Partial<UserSession>) => {
    setUser((prev) => (prev ? { ...prev, ...partial } : null));
  };

  const logout = () => {
    setUser(null);
    setRole('guest');
    try {
      localStorage.removeItem('gsa_auth_user');
      localStorage.removeItem('gsa_auth_role');
      localStorage.removeItem('gsa_active_tab');
    } catch {}
    setCookie('gsa_uid', '', 0);
  };

  return (
    <AuthContext.Provider value={{ user, role, isLoggedIn: !!user, loginUser, updateUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
