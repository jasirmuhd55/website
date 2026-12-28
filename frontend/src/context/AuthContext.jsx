import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

const LEGACY_AUTH_TOKEN_KEY = 'pureglow_auth_token';
const LEGACY_ADMIN_TOKEN_KEY = 'pureglow_admin_token';

function cleanupLegacyTokenStorage() {
  try {
    localStorage.removeItem(LEGACY_AUTH_TOKEN_KEY);
    localStorage.removeItem(LEGACY_ADMIN_TOKEN_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    cleanupLegacyTokenStorage();
    let active = true;

    api
      .authMe()
      .then((res) => {
        if (active) setUser(res.user || null);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = async (email, password) => {
    const res = await api.login(email, password);
    setUser(res.user);
    return res;
  };

  const sendOtp = async (email) => {
    return api.sendLoginOtp(email);
  };

  const verifyOtp = async (payload) => {
    const res = await api.verifyLoginOtp(payload);
    setUser(res.user);
    return res;
  };

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      // Clear local session state even if network request fails
    } finally {
      cleanupLegacyTokenStorage();
      setUser(null);
    }
  };

  const updateSession = (nextUser) => {
    if (nextUser) {
      setUser(nextUser);
    }
  };

  const isAdmin = user?.accountType === 'admin';
  const admin = isAdmin ? user : null;
  const customer = user?.accountType === 'customer' ? user : null;

  return (
    <AuthContext.Provider
      value={{
        user,
        admin,
        customer,
        isAdmin,
        isAuthenticated: Boolean(user),
        loading,
        login,
        sendOtp,
        verifyOtp,
        logout,
        updateSession
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
