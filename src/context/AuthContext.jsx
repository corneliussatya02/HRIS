import { createContext, useContext, useEffect, useState } from "react";
import api from "../utils/api";
import { MENU_ITEMS, ROLES } from "../utils/rbac";

const AuthContext = createContext(null);
const SESSION_KEY = "hris_rspr_session";
const TOKEN_KEY = "hris_rspr_token";

function safeParse(rawValue, fallback) {
  if (!rawValue) return fallback;
  try {
    return JSON.parse(rawValue);
  } catch {
    return fallback;
  }
}

function mapWewenangToRole(wewenang) {
  const list = Array.isArray(wewenang) ? wewenang : [wewenang];
  const normalized = list
    .filter(Boolean)
    .map((item) => String(item).trim().toLowerCase());

  if (normalized.some((w) => w.includes("admin"))) return ROLES.ADMIN;
  if (normalized.some((w) => w.includes("kepala") || w.includes("sdm"))) {
    return ROLES.KEPALA_SDM;
  }
  if (
    normalized.some((w) => w.includes("rekruitmen") || w.includes("rekrutmen"))
  ) {
    return ROLES.STAFF_REKRUITMEN;
  }
  if (normalized.some((w) => w.includes("kondite"))) {
    return ROLES.STAFF_KONDITE;
  }

  return null;
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(() => {
    const savedSession = localStorage.getItem(SESSION_KEY);
    return safeParse(savedSession, null);
  });

  const [token, setToken] = useState(() => {
    return localStorage.getItem(TOKEN_KEY) || null;
  });

  useEffect(() => {
    try {
      if (currentUser) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(currentUser));
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch {}
  }, [currentUser]);

  useEffect(() => {
    try {
      if (token) {
        localStorage.setItem(TOKEN_KEY, token);
      } else {
        localStorage.removeItem(TOKEN_KEY);
      }
    } catch {}
  }, [token]);

  const login = async (username, password, rememberMe = false) => {
    try {
      const res = await api.post("/api/auth/login", {
        username: username.trim().slice(0, 50),
        password: password.slice(0, 72),
      });

      const data = res.data || {};

      if (data.status === false) {
        const errDetail = Array.isArray(data.errorMessage)
          ? data.errorMessage.join(", ")
          : "";
        return {
          success: false,
          message:
            errDetail ||
            data.message ||
            data.error ||
            "Username atau kata sandi salah.",
        };
      }

      const payload = data.payload ?? data;
      const mappedRole = mapWewenangToRole(payload.wewenang);

      if (!mappedRole) {
        return {
          success: false,
          message: "Wewenang akun tidak dikenali oleh sistem.",
        };
      }

      const authToken =
        payload.token ||
        payload.accessToken ||
        payload.jwt ||
        data.token ||
        null;

      if (!authToken) {
        return {
          success: false,
          message: "Token autentikasi tidak ditemukan pada respons login.",
        };
      }

      const sessionData = {
        id: payload.id,
        nik: payload.nik || "",
        nama: payload.nama,
        username: payload.username,
        role: mappedRole,
        wewenang: payload.wewenang || [],
        hakAkses: payload.hakAkses || [],
        tipe: payload.tipe || "Bearer",
        kadaluarsa: payload.kadaluarsa || null,
        fotoUrl: payload.fotoUrl || null,
        rememberMe: Boolean(rememberMe),
      };

      setCurrentUser(sessionData);
      setToken(authToken);

      return { success: true, user: sessionData };
    } catch (err) {
      const data = err.response?.data;
      if (data) {
        const errDetail = Array.isArray(data.errorMessage)
          ? data.errorMessage.join(", ")
          : "";
        return {
          success: false,
          message:
            errDetail ||
            data.message ||
            data.error ||
            "Username atau kata sandi salah.",
        };
      }

      return {
        success: false,
        message: "Tidak dapat terhubung ke server.",
      };
    }
  };

  const logout = () => {
    setCurrentUser(null);
    setToken(null);
  };

  const updateCurrentUser = (partialData) => {
    setCurrentUser((prev) => {
      if (!prev || !partialData) return prev;
      return {
        ...prev,
        ...partialData,
      };
    });
  };

  const getDefaultRouteByRole = (role) => {
    if (!role) return "/login";

    const dashboardMenu = MENU_ITEMS.find(
      (item) =>
        item.path === "/dashboard" &&
        Array.isArray(item.allowedRoles) &&
        item.allowedRoles.includes(role),
    );
    if (dashboardMenu) return "/dashboard";

    const allowedMenu = MENU_ITEMS.find(
      (item) =>
        Array.isArray(item.allowedRoles) && item.allowedRoles.includes(role),
    );
    return allowedMenu ? allowedMenu.path : "/login";
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        user: currentUser,
        token,
        login,
        logout,
        updateCurrentUser,
        getDefaultRouteByRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
