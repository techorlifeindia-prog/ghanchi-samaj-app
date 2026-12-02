// [GSA-ATH-F-CT] - Authentication Context & User Session Provider Component
import React, { createContext, useContext, useState, useEffect } from 'react';

export interface UserSession {
  id: string;
  name: string;
  email?: string;
  mobile?: string;
  role: 'admin' | 'member';
  gotra?: string;
  memberId?: string;
  kycStatus?: string;
  photoUrl?: string;
}

interface AuthContextType {
  user: UserSession | null;
  role: 'admin' | 'member' | 'guest';
  isLoggedIn: boolean;
  loginUser: (user: UserSession) => void;
  updateUser: (partial: Partial<UserSession>) => void;
  loginAdmin: () => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // [GSA-ATH-F-CT-01: Session Storage Initialization]
  const [user, setUser] = useState<UserSession | null>(() => {
    try {
      const saved = localStorage.getItem('gsa_auth_user');
      if (saved) {
        const parsed = JSON.parse(saved);
        // If name is missing, try reading from gsa_member_profile
        if (!parsed.name) {
          const profileSaved = localStorage.getItem('gsa_member_profile');
          if (profileSaved) {
            const profileParsed = JSON.parse(profileSaved);
            if (profileParsed.name) parsed.name = profileParsed.name;
            if (profileParsed.gotra) parsed.gotra = profileParsed.gotra;
          }
        }
        return parsed;
      }
      return null;
    } catch (e) {
      return null;
    }
  });

  const [role, setRole] = useState<'admin' | 'member' | 'guest'>(() => {
    try {
      const saved = localStorage.getItem('gsa_auth_role');
      if (saved === 'admin' || saved === 'member') return saved;
      return user ? user.role : 'guest';
    } catch (e) {
      return 'guest';
    }
  });

  useEffect(() => {
    if (user) {
      localStorage.setItem('gsa_auth_user', JSON.stringify(user));
      localStorage.setItem('gsa_auth_role', user.role);
    } else {
      localStorage.removeItem('gsa_auth_user');
      localStorage.removeItem('gsa_auth_role');
    }
  }, [user]);

  // Sync latest name, gotra and KYC status from PostgreSQL database
  useEffect(() => {
    if (!user) return;
    const contact = user.mobile || user.email || user.id;
    if (contact) {
      fetch(`/api/auth/current-user?phone=${encodeURIComponent(user.mobile || '')}&email=${encodeURIComponent(user.email || '')}&id=${encodeURIComponent(user.id || '')}`)
        .then(res => res.json())
        .then(data => {
          if (data.success && data.user) {
            setUser(prev => {
              if (!prev) return null;
              if (
                prev.name !== data.user.fullName ||
                prev.kycStatus !== data.user.kycStatus ||
                prev.gotra !== data.user.paternalGotra ||
                prev.photoUrl !== data.user.photoUrl
              ) {
                return {
                  ...prev,
                  id: data.user.id || prev.id,
                  name: data.user.fullName || prev.name,
                  gotra: data.user.paternalGotra || prev.gotra,
                  kycStatus: data.user.kycStatus || prev.kycStatus,
                  photoUrl: data.user.photoUrl !== undefined ? data.user.photoUrl : prev.photoUrl
                };
              }
              return prev;
            });
          }
        })
        .catch(() => {});
    }
  }, [user?.mobile, user?.email, user?.id]);

  const loginUser = (session: UserSession) => {
    setUser(session);
    setRole(session.role);
  };

  const updateUser = (partial: Partial<UserSession>) => {
    setUser(prev => prev ? { ...prev, ...partial } : null);
  };

  const loginAdmin = () => {
    const adminSession: UserSession = {
      id: 'admin-1',
      name: 'श्री घाँची समाज एडमिन (Admin)',
      email: 'admin@ghanchisamaj.org',
      role: 'admin',
      memberId: 'GHS-ADM-001'
    };
    setUser(adminSession);
    setRole('admin');
  };

  const logout = () => {
    setUser(null);
    setRole('guest');
    localStorage.removeItem('gsa_auth_user');
    localStorage.removeItem('gsa_auth_role');
  };

  return (
    <AuthContext.Provider value={{ user, role, isLoggedIn: !!user, loginUser, updateUser, loginAdmin, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
