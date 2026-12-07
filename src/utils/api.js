import axios from "axios";

const TOKEN_KEY = "hris_rspr_token";
const SESSION_KEY = "hris_rspr_session";

const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_URL || "https://8sqh94nq-8080.asse.devtunnels.ms",
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    if (config.data instanceof FormData && config.headers) {
      delete config.headers["Content-Type"];
    }

    return config;
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || "";
    const isLoginRequest = requestUrl.includes("/auth/login");

    if (status === 401 && !isLoginRequest) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(SESSION_KEY);
      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
    }

    return Promise.reject(error);
  },
);

export const kontrakBerakhir = (signal) =>
  api
    .get("/api/karyawan/kontrak-berakhir", { signal })
    .then((res) => res.data?.payload ?? []);

export const sedangCutiIzin = (signal) =>
  api
    .get("/api/karyawan/pageable", {
      signal,
      params: {
        kehadiran: ["CUTI", "IZIN"],
        page: 1,
        size: 100,
        sortBy: "nama",
      },
      paramsSerializer: { indexes: null },
    })
    .then((res) => res.data?.payload?.content ?? []);

export default api;
