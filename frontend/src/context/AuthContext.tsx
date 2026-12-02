import React, { createContext, useContext, useState, useEffect } from 'react';
import { User } from '../types';
import { api, setAccessToken } from '../services/api';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (tokens: { access: string; refresh?: string }, userData: User) => void;
  logout: () => Promise<void>;
  isAdmin: boolean;
  isViewer: boolean;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = async () => {
    try {
      const res = await api.get('/auth/profile/');
      setUser(res.data);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Silent refresh on startup using HttpOnly cookie
    const initAuth = async () => {
      try {
        const res = await api.post('/auth/token/refresh/', {});
        if (res.data?.access) {
          setAccessToken(res.data.access);
          await refreshProfile();
        } else {
          setLoading(false);
        }
      } catch {
        setLoading(false);
      }
    };
    initAuth();

    const handleLogout = () => {
      setAccessToken(null);
      setUser(null);
    };
    window.addEventListener('auth:logout', handleLogout);
    return () => window.removeEventListener('auth:logout', handleLogout);
  }, []);

  const login = (tokens: { access: string; refresh?: string }, userData: User) => {
    setAccessToken(tokens.access);
    setUser(userData);
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout/', {});
    } catch {
      // Ignore network errors on logout
    }
    setAccessToken(null);
    setUser(null);
  };

  const ADMIN_ROLES = ['SUPER_ADMIN', 'ADMIN', 'PAYMENT_ADMIN', 'FINANCE_ADMIN', 'SUPPORT_ADMIN', 'VIEWER', 'STAFF'];
  const isAdmin = Boolean(user?.role && ADMIN_ROLES.includes(user.role));
  const isViewer = user?.role === 'VIEWER';

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
        isAdmin,
        isViewer,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
