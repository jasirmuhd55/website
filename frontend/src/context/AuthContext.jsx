import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, getStoredToken } from '../api/client';

const AuthContext = createContext(null);

const AUTH_TOKEN_KEY = 'pureglow_auth_token';
const LEGACY_ADMIN_TOKEN_KEY = 'pureglow_admin_token';

function persistToken(token) {
  localStorage.setItem(AUTH_TOKEN_KEY, token);
  localStorage.removeItem(LEGACY_ADMIN_TOKEN_KEY);
}

function clearToken() {
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(LEGACY_ADMIN_TOKEN_KEY);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }

    api
      .authMe()
      .then((res) => {
        setUser(res.user);
      })
      .catch(() => {
        clearToken();
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const res = await api.login(email, password);
    persistToken(res.token);
    setUser(res.user);
    return res;
  };

  const register = async (payload) => {
    const res = await api.registerCustomer(payload);
    persistToken(res.token);
    setUser(res.user);
    return res;
  };

  const logout = () => {
    clearToken();
    setUser(null);
  };

  const updateSession = (token, nextUser) => {
    if (token) {
      persistToken(token);
    }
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
        register,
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
