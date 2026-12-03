/**
 * AuthContext.jsx — Application-wide authentication state.
 *
 * On mount, it silently attempts a token refresh so users stay logged in
 * across page reloads (the httpOnly refresh token cookie is sent automatically).
 *
 * State shape: { user, isAuthenticated, isLoading, login, logout }
 */
import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { setAccessToken, clearAccessToken } from '../api/axiosInstance.js';
import * as authApi from '../api/authApi.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user,            setUser]            = useState(null);
  const [isLoading,       setIsLoading]       = useState(true);  // silent init check
  const [mustChangePass,  setMustChangePass]  = useState(false);

  // ── Silent restore on page load ────────────────────────────────────────────
  useEffect(() => {
    const restoreSession = async () => {
      try {
        // Try to get a fresh access token using the cookie
        const { data: refreshData } = await authApi.refreshToken();
        setAccessToken(refreshData.data.accessToken);

        // Fetch the full profile
        const { data: meData } = await authApi.getMe();
        setUser(meData.data);
        setMustChangePass(meData.data.must_change_password);
      } catch {
        // No valid session — remain logged out
        clearAccessToken();
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    };

    restoreSession();
  }, []);

  // ── Login ──────────────────────────────────────────────────────────────────
  const login = useCallback(async (email, password) => {
    const { data } = await authApi.login(email, password);
    setAccessToken(data.data.accessToken);
    setUser(data.data.user);
    setMustChangePass(data.data.user.must_change_password);
    return data.data.user;
  }, []);

  // ── Logout ─────────────────────────────────────────────────────────────────
  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Best-effort — always clear local state
    } finally {
      clearAccessToken();
      setUser(null);
    }
  }, []);

  // ── Helpers ────────────────────────────────────────────────────────────────
  const hasPermission = useCallback((permission) => {
    if (!user) return false;
    if (user.roles?.includes('super_admin')) return true;
    return user.permissions?.includes(permission) ?? false;
  }, [user]);

  const hasRole = useCallback((roleCode) => {
    if (!user) return false;
    return user.roles?.includes(roleCode) ?? false;
  }, [user]);

  const value = {
    user,
    isAuthenticated: !!user,
    isLoading,
    mustChangePass,
    login,
    logout,
    hasPermission,
    hasRole,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
