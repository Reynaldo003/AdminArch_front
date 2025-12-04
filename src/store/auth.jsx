import { createContext, useContext, useMemo, useState } from "react";
import { apiLogin, setToken, getToken, clearToken } from "../lib/api";

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [token, setTok] = useState(getToken());

  async function login(username, password) {
    const data = await apiLogin(username, password); // {access, refresh, role, username}
    setToken(data.access);
    setTok(data.access);
    return data;
  }

  function logout() {
    clearToken();
    setTok(null);
  }

  const value = useMemo(() => ({ token, login, logout }), [token]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider/>");
  return ctx;
}
