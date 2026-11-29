import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiRequest, getAccessToken, setAccessToken } from "@/shared/api/client.js";

const AuthContext = createContext(null);
const FAMILY_KEY = "family:selected-family";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [families, setFamilies] = useState([]);
  const [familyId, setFamilyId] = useState(() => localStorage.getItem(FAMILY_KEY));
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState("");

  const logout = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setFamilies([]);
    setFamilyId(null);
    setSessionError("");
    localStorage.removeItem(FAMILY_KEY);
    setLoading(false);
  }, []);

  const selectFamily = useCallback(id => {
    setFamilyId(id);
    if (id) localStorage.setItem(FAMILY_KEY, id);
    else localStorage.removeItem(FAMILY_KEY);
  }, []);

  const loadSession = useCallback(async () => {
    if (!getAccessToken()) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setSessionError("");
    try {
      const [{ user: currentUser }, { items }] = await Promise.all([
        apiRequest("/auth/me"),
        apiRequest("/families"),
      ]);
      setUser(currentUser);
      setFamilies(items);
      const savedId = localStorage.getItem(FAMILY_KEY);
      const selected = items.some(family => family.id === savedId) ? savedId : items[0]?.id || null;
      selectFamily(selected);
    } catch (error) {
      if (error.status === 401) logout();
      else setSessionError(error.message);
      throw error;
    } finally {
      setLoading(false);
    }
  }, [logout, selectFamily]);

  useEffect(() => {
    loadSession().catch(() => {});
    window.addEventListener("family:unauthorized", logout);
    return () => window.removeEventListener("family:unauthorized", logout);
  }, [loadSession, logout]);

  const authenticate = useCallback(async (mode, payload) => {
    const result = await apiRequest(`/auth/${mode}`, { method: "POST", body: payload });
    setAccessToken(result.access_token);
    await loadSession();
  }, [loadSession]);

  const createFamily = useCallback(async name => {
    const { family } = await apiRequest("/families", { method: "POST", body: { name } });
    selectFamily(family.id);
    await loadSession();
  }, [loadSession, selectFamily]);

  const joinFamily = useCallback(async inviteCode => {
    const { family } = await apiRequest("/auth/families/join", {
      method: "POST",
      body: { invite_code: inviteCode },
    });
    selectFamily(family.id);
    await loadSession();
  }, [loadSession, selectFamily]);

  const family = families.find(item => item.id === familyId) || null;
  const value = useMemo(() => ({
    user,
    families,
    family,
    familyId,
    loading,
    sessionError,
    retrySession: loadSession,
    login: payload => authenticate("login", payload),
    register: payload => authenticate("register", payload),
    logout,
    selectFamily,
    createFamily,
    joinFamily,
  }), [user, families, family, familyId, loading, sessionError, loadSession, authenticate, logout, selectFamily, createFamily, joinFamily]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth должен использоваться внутри AuthProvider");
  return context;
}
