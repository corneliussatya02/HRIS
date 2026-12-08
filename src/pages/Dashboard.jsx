import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { sedangCutiIzin, kontrakBerakhir } from "../utils/api";
import { useAuth } from "../context/AuthContext";
import { useGlobalSearch } from "../App";
import Card from "../components/Card";
import { ROLES } from "../utils/rbac";
import "./Dashboard.css";

const TOKEN_STORAGE_KEY = "hris_rspr_token";
const AKSI_KEHADIRAN = { CUTI: "Sedang cuti", IZIN: "Sedang izin" };
const BULAN = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MEI",
  "JUN",
  "JUL",
  "AGU",
  "SEP",
  "OKT",
  "NOV",
  "DES",
];

const EMPLOYEE_ROLES = [
  ROLES.ADMIN,
  ROLES.KEPALA_SDM,
  ROLES.STAFF_REKRUITMEN,
  ROLES.STAFF_KONDITE,
];

const RECRUITMENT_ROLES = [
  ROLES.ADMIN,
  ROLES.KEPALA_SDM,
  ROLES.STAFF_REKRUITMEN,
];

function getActiveToken(token) {
  return token || localStorage.getItem(TOKEN_STORAGE_KEY);
}

function extractErrorMessage(errData, fallback) {
  if (Array.isArray(errData?.errorMessage)) {
    return errData.errorMessage.join(", ");
  }
  return errData?.message || fallback;
}

function isTokenError(message = "") {
  const lower = message.toLowerCase();
  return lower.includes("token") || lower.includes("belum login");
}

function buildDefaultStats(payload = {}) {
  const karyawan = payload.karyawan ?? {};
  const kehadiran = payload.kehadiran ?? {};
  const rekrutmen = payload.rekrutmen ?? {};
  const kartapCount = karyawan.kartap ?? 0;

  return [
    {
      id: "total-karyawan",
      label: "Total Karyawan",
      value: karyawan.total ?? 0,
      highlight: `KARTAP: ${kartapCount},`,
      restText: `PKWT: ${karyawan.pkwt ?? 0}, Training: ${karyawan.training ?? 0}`,
    },
    {
      id: "kehadiran-aktif",
      label: "Kehadiran Aktif",
      value: kehadiran.aktif ?? 0,
      highlight: `Cuti: ${kehadiran.cuti ?? 0}, Izin: ${kehadiran.izin ?? 0}`,
      restText: "Hari ini",
    },
    {
      id: "proses-rekrutmen",
      label: "Proses Rekrutmen",
      value: rekrutmen.total ?? 0,
      highlight: `Menunggu: ${rekrutmen.menunggu ?? 0}`,
      restText: `, Diterima: ${rekrutmen.diterima ?? 0}`,
    },
  ];
}

function normalizeDashboardPayload(raw) {
  const payload = raw?.payload ?? raw?.data ?? raw ?? {};

  return {
    stats: buildDefaultStats(payload),
  };
}

function toCutiIzinRow(k) {
  const status = k.statusKehadiran ?? "";
  return {
    id: k.id,
    name: k.nama,
    sub: `Karyawan ${k.statusKaryawan ?? ""}`.trim(),
    unit: k.posisiNama ?? "-",
    action: AKSI_KEHADIRAN[status] ?? status,
    status,
    statusType: status.toLowerCase(),
  };
}

function normalizeCutiIzin(result) {
  const list = Array.isArray(result) ? result : (result?.content ?? []);
  const total = Array.isArray(result)
    ? result.length
    : (result?.page?.totalElements ?? list.length);

  return {
    rows: list.map(toCutiIzinRow),
    total,
  };
}

function toAgendaKontrak(k) {
  const [, bln, tgl] = (k.akhirKontrak ?? "").split("-");
  const sisa = k.sisaHari ?? 0;
  return {
    id: k.karyawan?.id,
    day: `${tgl ?? "--"} ${BULAN[Number(bln) - 1] ?? ""}`.trim(),
    title: `Kontrak ${k.karyawan?.nama ?? "-"} berakhir`,
    detail: `${k.karyawan?.posisiNama ?? "-"} · ${
      sisa < 0
        ? `lewat ${-sisa} hari`
        : sisa === 0
          ? "hari ini"
          : `${sisa} hari lagi`
    }`,
  };
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { currentUser, token, logout } = useAuth() || {};
  const { searchQuery } = useGlobalSearch();
  const role = currentUser?.role;

  const [stats, setStats] = useState(() => buildDefaultStats());
  const [agendas, setAgendas] = useState([]);
  const [agendaMonth, setAgendaMonth] = useState("");
  const [agendaLoading, setAgendaLoading] = useState(true);
  const [canViewAgenda, setCanViewAgenda] = useState(true);
  const [cutiIzinList, setCutiIzinList] = useState([]);
  const [cutiIzinTotal, setCutiIzinTotal] = useState(0);
  const [cutiIzinLoading, setCutiIzinLoading] = useState(true);
  const [canViewCutiIzin, setCanViewCutiIzin] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const activeControllerRef = useRef(null);

  const redirectToLogin = useCallback(() => {
    if (typeof logout === "function") logout();
    navigate("/login", { replace: true });
  }, [logout, navigate]);

  const fetchAllDashboardData = useCallback(
    async ({ silent = false } = {}) => {
      const activeToken = getActiveToken(token);
      if (!activeToken) {
        setLoading(false);
        setCutiIzinLoading(false);
        setAgendaLoading(false);
        return;
      }

      if (activeControllerRef.current) {
        activeControllerRef.current.abort();
      }
      const controller = new AbortController();
      activeControllerRef.current = controller;

      if (!silent) {
        setLoading(true);
        setCutiIzinLoading(true);
        setAgendaLoading(true);
        setError("");
      }

      // 1. Ringkasan utama
      const ringkasanPromise = (async () => {
        try {
          const res = await api.get("/api/dashboard/ringkasan", {
            signal: controller.signal,
          });
          const data = res.data || {};

          if (data.status === false) {
            const errMsg = extractErrorMessage(data, "Gagal memuat.");
            if (isTokenError(errMsg)) {
              redirectToLogin();
              return;
            }
            throw new Error(errMsg);
          }

          const normalized = normalizeDashboardPayload(data);
          if (!controller.signal.aborted) {
            setStats(normalized.stats);
          }
        } catch (err) {
          if (err.code === "ERR_CANCELED" || err.name === "CanceledError")
            return;
          if (controller.signal.aborted) return;

          const status = err.response?.status;
          const errMsg = extractErrorMessage(
            err.response?.data,
            err.message || "Tidak dapat mengambil data ringkasan.",
          );

          if (status === 401) {
            redirectToLogin();
            return;
          }

          setError(errMsg);
        } finally {
          if (!controller.signal.aborted) {
            setLoading(false);
          }
        }
      })();

      // 2. Karyawan sedang cuti / izin
      const cutiIzinPromise = (async () => {
        try {
          const result = await sedangCutiIzin(controller.signal);
          if (controller.signal.aborted) return;
          const { rows, total } = normalizeCutiIzin(result);
          setCutiIzinList(rows);
          setCutiIzinTotal(total);
          setCanViewCutiIzin(true);
        } catch (err) {
          if (err.code === "ERR_CANCELED" || err.name === "CanceledError")
            return;
          if (controller.signal.aborted) return;

          const status = err.response?.status;
          if (status === 403) {
            setCanViewCutiIzin(false);
            return;
          }
          if (status === 401) return;

          setError(
            (prev) =>
              prev ||
              extractErrorMessage(
                err.response?.data,
                err.message || "Gagal memuat data cuti/izin.",
              ),
          );
        } finally {
          if (!controller.signal.aborted) {
            setCutiIzinLoading(false);
          }
        }
      })();

      // 3. Kontrak berakhir
      const agendaPromise = (async () => {
        try {
          const list = await kontrakBerakhir(controller.signal);
          if (controller.signal.aborted) return;
          const items = [...(Array.isArray(list) ? list : [])]
            .sort((a, b) => (a.sisaHari ?? 0) - (b.sisaHari ?? 0))
            .map(toAgendaKontrak);
          setAgendas(items);
          setAgendaMonth("30 hari ke depan");
          setCanViewAgenda(true);
        } catch (err) {
          if (err.code === "ERR_CANCELED" || err.name === "CanceledError")
            return;
          if (controller.signal.aborted) return;

          if (err.response?.status === 403) {
            setCanViewAgenda(false);
            return;
          }
          if (err.response?.status === 401) return;

          setError(
            (prev) =>
              prev ||
              extractErrorMessage(
                err.response?.data,
                err.message || "Gagal memuat agenda.",
              ),
          );
        } finally {
          if (!controller.signal.aborted) {
            setAgendaLoading(false);
          }
        }
      })();

      await Promise.allSettled([
        ringkasanPromise,
        cutiIzinPromise,
        agendaPromise,
      ]);
    },
    [token, redirectToLogin],
  );

  useEffect(() => {
    fetchAllDashboardData({ silent: false });

    const handleExternalUpdate = () => {
      fetchAllDashboardData({ silent: true });
    };

    window.addEventListener("hris:karyawan-updated", handleExternalUpdate);

    return () => {
      window.removeEventListener("hris:karyawan-updated", handleExternalUpdate);
      if (activeControllerRef.current) {
        activeControllerRef.current.abort();
      }
    };
  }, [fetchAllDashboardData]);

  const filteredCutiIzin = useMemo(() => {
    const q = (searchQuery || "").trim().toLowerCase();
    if (!q) return cutiIzinList;

    return cutiIzinList.filter((item) =>
      [item.name, item.sub, item.unit, item.action, item.status].some((v) =>
        String(v || "")
          .toLowerCase()
          .includes(q),
      ),
    );
  }, [cutiIzinList, searchQuery]);

  const canManageEmployee = EMPLOYEE_ROLES.includes(role);
  const canManageRecruitment = RECRUITMENT_ROLES.includes(role);
  const remainingCutiIzin = cutiIzinTotal - cutiIzinList.length;

  return (
    <>
      <div className="rspr-page-title">
        <h1>Dashboard Manajemen SDM</h1>
        <p>Ringkasan operasional karyaawan RS Panti Rapih</p>
      </div>

      {error && <div className="rspr-alert-error">{error}</div>}

      <section className="rspr-stats-row">
        {stats.map((stat) => (
          <Card key={stat.id} className="rspr-card--compact rspr-stat-card">
            <span className="rspr-stat-label">{stat.label}</span>
            <div className="rspr-stat-main">
              <strong className="rspr-stat-number">
                {loading ? "..." : stat.value}
              </strong>
            </div>
            <p className="rspr-stat-foot">
              <span className="rspr-stat-highlight">{stat.highlight}</span>
              {stat.restText ? ` ${stat.restText}` : ""}
            </p>
          </Card>
        ))}
      </section>

      <section className="rspr-bottom-grid">
        {canViewCutiIzin && (
          <Card className="rspr-activity-card">
            <div className="rspr-card-head">
              <div>
                <h2>Karyawan Cuti / Izin</h2>
                <p>
                  Karyawan yang saat ini tidak bertugas
                  {!cutiIzinLoading && cutiIzinTotal > 0
                    ? ` (${cutiIzinTotal} orang)`
                    : ""}
                </p>
              </div>
            </div>

            <div className="rspr-activity-table">
              {cutiIzinLoading ? (
                <p className="rspr-empty-state">Memuat data karyawan...</p>
              ) : filteredCutiIzin.length === 0 ? (
                <p className="rspr-empty-state">
                  {cutiIzinList.length === 0
                    ? "Semua karyawan sedang aktif."
                    : "Tidak ada karyawan yang cocok dengan pencarian."}
                </p>
              ) : (
                <div className="rspr-activity-scroll">
                  {filteredCutiIzin.map((item) => (
                    <div key={item.id} className="rspr-activity-row">
                      <div className="rspr-col-person">
                        <strong>{item.name}</strong>
                        <span>{item.sub}</span>
                      </div>
                      <div className="rspr-col-unit">{item.unit}</div>
                      <div className="rspr-col-action">{item.action}</div>
                      <div className="rspr-col-status">
                        <span
                          className={`rspr-badge status-${item.statusType}`}
                        >
                          {item.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {!cutiIzinLoading && remainingCutiIzin > 0 && (
              <button
                type="button"
                className="rspr-action-btn"
                onClick={() => navigate("/karyawan")}
              >
                <span>Lihat semua ({remainingCutiIzin} lainnya)</span>
              </button>
            )}
          </Card>
        )}

        <div className="rspr-right-col">
          {canViewAgenda && (
            <Card className="rspr-agenda-card">
              <div className="rspr-card-head rspr-agenda-head">
                <h2>Kontrak Karyawan Berakhir</h2>
                {agendaMonth && (
                  <span className="rspr-agenda-month">{agendaMonth}</span>
                )}
              </div>
              <div className="rspr-agenda-list">
                {agendaLoading ? (
                  <p className="rspr-empty-state">Memuat agenda...</p>
                ) : agendas.length === 0 ? (
                  <p className="rspr-empty-state">
                    Tidak ada kontrak yang berakhir dalam 30 hari.
                  </p>
                ) : (
                  agendas.map((agenda) => (
                    <div key={agenda.id} className="rspr-agenda-item">
                      <div className="rspr-agenda-day">{agenda.day}</div>
                      <div className="rspr-agenda-info">
                        <strong>{agenda.title}</strong>
                        <span>{agenda.detail}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>
          )}
        </div>
      </section>
    </>
  );
}
