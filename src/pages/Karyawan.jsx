import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from "react";
import {
  ambilKaryawan,
  ambilDetailKaryawan,
  ubahKaryawan,
  ubahKehadiran,
  accPkwt,
  accKartap,
  ambilBlobCvPelamar,
  getPelamarIdDariKaryawan,
} from "../utils/karyawanApi";
import { unduhCv } from "../utils/pelamarApi";
import { ambilKonditeKaryawan } from "../utils/konditeAPI";
import { formatPersen } from "../utils/format";
import { ambilPosisi } from "../utils/masterApi";
import { useAuth } from "../context/AuthContext";
import { ROLES } from "../utils/rbac";
import "./Karyawan.css";

const PAGE_SIZE = 10;

const KEHADIRAN_OPTIONS = [
  { value: "AKTIF", label: "Hadir / Aktif" },
  { value: "CUTI", label: "Cuti" },
  { value: "IZIN", label: "Izin" },
];
const getKehadiranBadgeClass = (status) => {
  const s = (status || "AKTIF").toUpperCase();
  if (s === "CUTI") return "status-badge cuti";
  if (s === "IZIN") return "status-badge izin";
  return "status-badge aktif";
};
const STATUS_KARYAWAN_OPTIONS = ["TRAINING", "PKWT", "KARTAP"];

const toDateInputValue = (tglString) => {
  if (!tglString) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(tglString)) return tglString.slice(0, 10);
  const d = new Date(tglString);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
};

const formatTanggalSingkat = (tglString) => {
  if (!tglString) return "-";
  const date = new Date(tglString);
  if (Number.isNaN(date.getTime())) return tglString;

  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatTanggalLengkap = (tglString) => {
  if (!tglString) return "-";
  const date = new Date(tglString);
  if (Number.isNaN(date.getTime())) return tglString;

  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
};

const formatJenisKelamin = (jk) => {
  if (jk === "LAKI_LAKI") return "Laki-laki";
  if (jk === "PEREMPUAN") return "Perempuan";
  return jk || "-";
};

const getKehadiranOptionsByStatus = (statusKaryawan) => {
  const st = (statusKaryawan || "").toUpperCase();
  return KEHADIRAN_OPTIONS.map((opt) => ({
    ...opt,
    disabled: st === "TRAINING" && opt.value === "CUTI",
  }));
};

const getStatusKaryawanOptionsByCurrent = (currentStatus) => {
  const st = (currentStatus || "TRAINING").toUpperCase();
  if (st === "KARTAP") return ["KARTAP"];
  if (st === "PKWT") return ["PKWT", "KARTAP"];
  return ["TRAINING", "PKWT"];
};

const ambilPesanError = async (err) => {
  if (err?.response?.data instanceof Blob) {
    try {
      const parsed = JSON.parse(await err.response.data.text());
      const list = parsed?.errorMessage;
      if (Array.isArray(list) && list.length > 0) return list[0];
      if (parsed?.message) return parsed.message;
    } catch {}
  }
  const list = err?.response?.data?.errorMessage;
  if (Array.isArray(list) && list.length > 0) return list[0];
  return (
    err?.response?.data?.message ||
    err?.message ||
    "Terjadi kesalahan saat memproses data."
  );
};

const Karyawan = () => {
  const { currentUser } = useAuth() || {};
  const role = currentUser?.role;
  const cvRevokeTimeoutRef = useRef(null);
  const isFirstSearchRenderRef = useRef(true);

  const canApproveStatus = useMemo(
    () => role === ROLES.KEPALA_SDM || role === ROLES.ADMIN,
    [role],
  );

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [selectedPosisiId, setSelectedPosisiId] = useState("");
  const [posisiList, setPosisiList] = useState([]);

  const [urut] = useState({ sortBy: "id", direction: "ASC" });
  const [page, setPage] = useState(1);
  const [size] = useState(PAGE_SIZE);
  const [refreshTick, setRefreshTick] = useState(0);

  const [employees, setEmployees] = useState([]);
  const [pageInfo, setPageInfo] = useState({
    pageNumber: 1,
    pageSize: PAGE_SIZE,
    totalPages: 1,
    totalElements: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectedRowId, setSelectedRowId] = useState(null);
  const [detailData, setDetailData] = useState(null);
  const [konditeTerakhir, setKonditeTerakhir] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadingCv, setLoadingCv] = useState(false);
  const [actionFeedback, setActionFeedback] = useState(null);
  const [formState, setFormState] = useState({
    nik: "",
    statusKehadiran: "AKTIF",
    tanggalMasuk: "",
    mulaiKontrak: "",
    akhirKontrak: "",
    statusKaryawan: "TRAINING",
  });

  useEffect(() => {
    return () => {
      if (cvRevokeTimeoutRef.current) {
        clearTimeout(cvRevokeTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    ambilPosisi(controller.signal)
      .then((list) => {
        if (!controller.signal.aborted) {
          setPosisiList(Array.isArray(list) ? list : []);
        }
      })
      .catch((err) => {
        const isAborted =
          controller.signal.aborted ||
          err?.code === "ERR_CANCELED" ||
          err?.code === "ERR_ABORTED" ||
          err?.name === "CanceledError" ||
          err?.name === "AbortError";
        if (!isAborted) {
          console.error(err);
        }
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (isFirstSearchRenderRef.current) {
      isFirstSearchRenderRef.current = false;
      return;
    }

    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    ambilKaryawan(
      {
        page,
        size,
        ...urut,
        search: debouncedSearch,
        status: selectedStatus || undefined,
        posisiId: selectedPosisiId || undefined,
      },
      controller.signal,
    )
      .then((payload) => {
        const list = Array.isArray(payload?.content) ? payload.content : [];
        const pageable = payload?.pageable || {};
        setEmployees(list);
        setPageInfo({
          pageNumber: pageable.pageNumber ?? page,
          pageSize: pageable.pageSize ?? size,
          totalPages: Math.max(1, pageable.totalPages ?? 1),
          totalElements: pageable.totalElements ?? list.length,
        });
      })
      .catch(async (err) => {
        if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") {
          return;
        }
        setError(await ambilPesanError(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [
    page,
    size,
    urut,
    debouncedSearch,
    selectedStatus,
    selectedPosisiId,
    refreshTick,
  ]);

  const loadKonditeTerakhir = useCallback(async (id) => {
    if (!id) {
      setKonditeTerakhir(null);
      return;
    }
    try {
      const list = await ambilKonditeKaryawan(id);
      setKonditeTerakhir(
        Array.isArray(list) && list.length > 0 ? list[0] : null,
      );
    } catch {
      setKonditeTerakhir(null);
    }
  }, []);

  const loadEmployeeDetail = useCallback(
    async (id, signal) => {
      setDetailLoading(true);
      setDetailError("");
      try {
        const [detail] = await Promise.all([
          ambilDetailKaryawan(id, signal),
          loadKonditeTerakhir(id),
        ]);
        setDetailData(detail);
        return detail;
      } catch (err) {
        if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") {
          return null;
        }
        setDetailError(await ambilPesanError(err));
        return null;
      } finally {
        if (!signal?.aborted) {
          setDetailLoading(false);
        }
      }
    },
    [loadKonditeTerakhir],
  );

  const handleSelectAction = async (employee) => {
    setSelectedRowId(employee.id);
    setDetailData(null);
    setKonditeTerakhir(null);
    setIsEditing(false);
    setActionFeedback(null);
    await loadEmployeeDetail(employee.id);
  };

  const handleCloseDetail = () => {
    setSelectedRowId(null);
    setDetailData(null);
    setKonditeTerakhir(null);
    setDetailError("");
    setIsEditing(false);
    setActionFeedback(null);
  };

  const handleStartEdit = () => {
    const ringkasan = detailData?.ringkasan || {};
    const statusAwal = (
      ringkasan.statusKaryawan ||
      detailData?.statusKaryawan ||
      "TRAINING"
    ).toUpperCase();
    const isAwalKartap = statusAwal === "KARTAP";
    const tglMasukVal = toDateInputValue(ringkasan.tanggalMasuk);
    const mulaiKontrakVal = isAwalKartap
      ? ""
      : toDateInputValue(detailData?.mulaiKontrak) ||
        tglMasukVal ||
        new Date().toISOString().slice(0, 10);

    setFormState({
      nik: ringkasan.nik || detailData?.nik || "",
      statusKehadiran: (
        ringkasan.statusKehadiran ||
        detailData?.statusKehadiran ||
        "AKTIF"
      ).toUpperCase(),
      tanggalMasuk: tglMasukVal,
      mulaiKontrak: mulaiKontrakVal,
      akhirKontrak: isAwalKartap
        ? ""
        : toDateInputValue(detailData?.akhirKontrak),
      statusKaryawan: statusAwal,
    });
    setActionFeedback(null);
    setIsEditing(true);
  };

  const handleSaveInline = async () => {
    if (!selectedRowId) return;

    setActionFeedback(null);

    const ringkasanLama = detailData?.ringkasan || {};
    const statusKaryawanLama = (
      ringkasanLama.statusKaryawan ||
      detailData?.statusKaryawan ||
      ""
    ).toUpperCase();

    const statusTarget = canApproveStatus
      ? (formState.statusKaryawan || statusKaryawanLama).toUpperCase()
      : statusKaryawanLama;

    const kehadiranTarget = (
      formState.statusKehadiran || "AKTIF"
    ).toUpperCase();

    if (statusTarget === "TRAINING" && kehadiranTarget === "CUTI") {
      setActionFeedback({
        type: "error",
        text: "Status TRAINING hanya bisa IZIN dan tidak bisa CUTI.",
      });
      return;
    }

    setSaving(true);

    try {
      const isTargetKartap = statusTarget === "KARTAP";

      const kehadiranLama = (
        ringkasanLama.statusKehadiran ||
        detailData?.statusKehadiran ||
        "AKTIF"
      ).toUpperCase();

      const nikLama = ringkasanLama.nik || detailData?.nik || "";
      const nikBaru = formState.nik.trim();

      const kehadiranBerubah = kehadiranTarget !== kehadiranLama;
      const tanggalMasukLama = toDateInputValue(ringkasanLama.tanggalMasuk);
      const akhirKontrakLama = toDateInputValue(detailData?.akhirKontrak);
      const akhirKontrakTarget = isTargetKartap
        ? null
        : formState.akhirKontrak || null;

      const statusKaryawanBerubah =
        canApproveStatus &&
        Boolean(statusTarget) &&
        statusTarget !== statusKaryawanLama;

      const dataKaryawanBerubah =
        nikBaru !== nikLama ||
        formState.tanggalMasuk !== tanggalMasukLama ||
        akhirKontrakTarget !== (akhirKontrakLama || null) ||
        statusKaryawanBerubah;

      if (kehadiranBerubah) {
        await ubahKehadiran(selectedRowId, kehadiranTarget, "");
      }

      if (dataKaryawanBerubah) {
        const posisiId =
          detailData?.posisiId ??
          ringkasanLama?.posisiId ??
          detailData?.posisi?.id ??
          ringkasanLama?.posisi?.id ??
          null;

        const payloadUpdate = {
          nik: nikBaru || null,
          noTlp: detailData?.noTlp ?? "",
          posisiId,
          tanggalMasuk: formState.tanggalMasuk || null,
          akhirKontrak: akhirKontrakTarget,
        };

        if (statusKaryawanBerubah) {
          payloadUpdate.statusKaryawan = statusTarget;
        }

        await ubahKaryawan(selectedRowId, payloadUpdate);
      }

      await loadEmployeeDetail(selectedRowId);
      setRefreshTick((t) => t + 1);
      window.dispatchEvent(new Event("hris:karyawan-updated"));

      setIsEditing(false);
      setActionFeedback({
        type: "success",
        text: "Perubahan tersimpan.",
      });
    } catch (err) {
      setActionFeedback({
        type: "error",
        text: await ambilPesanError(err),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAccStatus = async (targetStatus) => {
    if (!selectedRowId || !canApproveStatus) return;

    const detailRingkasan = detailData?.ringkasan || {};
    const nikInput = (
      formState.nik ||
      detailRingkasan.nik ||
      detailData?.nik ||
      ""
    ).trim();

    if (!nikInput) {
      setActionFeedback({
        type: "error",
        text: "Isi NIK terlebih dahulu sebelum ACC.",
      });
      return;
    }

    const tanggalBerlakuVal =
      formState.mulaiKontrak ||
      toDateInputValue(detailData?.mulaiKontrak) ||
      formState.tanggalMasuk ||
      new Date().toISOString().slice(0, 10);

    setSaving(true);
    setActionFeedback(null);

    try {
      const bodyAcc = {
        nik: nikInput,
        noTlp: detailData?.noTlp ?? "",
        tanggalMasuk:
          formState.tanggalMasuk ||
          toDateInputValue(detailRingkasan.tanggalMasuk) ||
          undefined,
        mulaiKontrak: tanggalBerlakuVal,
        tanggalBerlaku: tanggalBerlakuVal,
        akhirKontrak:
          targetStatus === "KARTAP"
            ? null
            : formState.akhirKontrak ||
              toDateInputValue(detailData?.akhirKontrak) ||
              undefined,
      };

      if (targetStatus === "PKWT") {
        await accPkwt(selectedRowId, bodyAcc);
      } else if (targetStatus === "KARTAP") {
        await accKartap(selectedRowId, bodyAcc);
      }

      await loadEmployeeDetail(selectedRowId);
      setRefreshTick((t) => t + 1);
      window.dispatchEvent(new Event("hris:karyawan-updated"));

      setIsEditing(false);
      setActionFeedback({
        type: "success",
        text: `Berhasil ACC ${targetStatus}.`,
      });
    } catch (err) {
      setActionFeedback({
        type: "error",
        text: await ambilPesanError(err),
      });
    } finally {
      setSaving(false);
    }
  };

  const ringkasan = detailData?.ringkasan || {};
  const tglLahirRaw = detailData?.tanggalLahir || "";
  const usiaDetail =
    ringkasan.usia !== undefined && ringkasan.usia !== null
      ? `${ringkasan.usia} Tahun`
      : "-";

  const skorPenilaian =
    detailData?.persentaseKonditeTerakhir ??
    detailData?.skorPenilaian ??
    detailData?.nilaiEvaluasi ??
    detailData?.skorKondite ??
    detailData?.skor ??
    konditeTerakhir?.persentase ??
    null;

  const pelamarId = getPelamarIdDariKaryawan(detailData);
  const namaFileCv =
    detailData?.namaFileCv ||
    detailData?.cvNamaFile ||
    detailData?.dokumenCv?.namaFile ||
    `cv-pelamar-${pelamarId || "dokumen"}.pdf`;

  const handleLihatCv = async () => {
    if (!pelamarId) return;
    setLoadingCv(true);
    setActionFeedback(null);
    try {
      const blob = await ambilBlobCvPelamar(pelamarId);
      const pdfBlob =
        blob?.type === "application/pdf"
          ? blob
          : new Blob([blob], { type: "application/pdf" });
      const objectUrl = URL.createObjectURL(pdfBlob);
      window.open(objectUrl, "_blank", "noopener,noreferrer");

      if (cvRevokeTimeoutRef.current) {
        clearTimeout(cvRevokeTimeoutRef.current);
      }
      cvRevokeTimeoutRef.current = setTimeout(() => {
        URL.revokeObjectURL(objectUrl);
      }, 60_000);
    } catch (err) {
      setActionFeedback({
        type: "error",
        text: await ambilPesanError(err),
      });
    } finally {
      setLoadingCv(false);
    }
  };

  // const handleUnduhCv = async () => {
  //   if (!pelamarId) return;
  //   setLoadingCv(true);
  //   setActionFeedback(null);
  //   try {
  //     await unduhCv(pelamarId, namaFileCv);
  //   } catch (err) {
  //     setActionFeedback({
  //       type: "error",
  //       text: await ambilPesanError(err),
  //     });
  //   } finally {
  //     setLoadingCv(false);
  //   }
  // };

  const startEntry =
    employees.length === 0
      ? 0
      : (pageInfo.pageNumber - 1) * pageInfo.pageSize + 1;
  const endEntry =
    employees.length === 0 ? 0 : startEntry + employees.length - 1;

  return (
    <div className="karyawan-page">
      <div className="karyawan-header">
        <div className="karyawan-header-text">
          <h1>Karyawan Rumah Sakit Panti Rapih</h1>
          <p>Daftar karyawan Rumah Sakit Panti Rapih Yogyakarta</p>
        </div>
      </div>

      <form
        className="karyawan-filter-card"
        onSubmit={(e) => e.preventDefault()}
      >
        <input
          type="text"
          className="search-input"
          placeholder="Cari NIK atau nama lengkap..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <select
          className="unit-select"
          value={selectedStatus}
          onChange={(e) => {
            setSelectedStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Semua Status</option>
          {STATUS_KARYAWAN_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
        <select
          className="unit-select"
          value={selectedPosisiId}
          onChange={(e) => {
            setSelectedPosisiId(e.target.value);
            setPage(1);
          }}
          aria-label="Filter Posisi"
        >
          <option value="">Semua Posisi</option>
          {posisiList.map((pos) => (
            <option key={pos.id} value={String(pos.id)}>
              {pos.nama}
            </option>
          ))}
        </select>
      </form>

      <div
        className={`karyawan-content-grid ${
          selectedRowId ? "with-detail" : "full-width"
        }`}
      >
        <div className="table-card">
          <div className="table-card-header">
            <div className="table-title-group">
              <h2>Daftar Karyawan</h2>
            </div>
            <span className="badge-count">{employees.length} Ditampilkan</span>
          </div>

          <div className="table-responsive">
            <table className="karyawan-table">
              <thead>
                <tr>
                  <th>NIK</th>
                  <th>NAMA LENGKAP</th>
                  <th>POSISI</th>
                  <th>TGL MASUK</th>
                  <th>USIA</th>
                  <th>STATUS KARYAWAN</th>
                  <th>KEHADIRAN</th>
                  <th className="text-center">AKSI</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="8" className="empty-state">
                      Memuat data karyawan...
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td colSpan="8" className="empty-state">
                      {error}
                    </td>
                  </tr>
                ) : employees.length > 0 ? (
                  employees.map((emp) => {
                    const isSelected = selectedRowId === emp.id;
                    const kehadiranLabel = emp.statusKehadiran || "AKTIF";
                    return (
                      <tr
                        key={emp.id}
                        className={isSelected ? "row-active" : ""}
                      >
                        <td className="nik-cell">{emp.nik || "-"}</td>
                        <td className="nama-cell">{emp.nama || "-"}</td>
                        <td className="jabatan-cell">
                          {emp.posisiNama || "-"}
                        </td>
                        <td>{formatTanggalSingkat(emp.tanggalMasuk)}</td>
                        <td>
                          {emp.usia !== undefined && emp.usia !== null
                            ? `${emp.usia} Tahun`
                            : "-"}
                        </td>
                        <td>{emp.statusKaryawan || "-"}</td>
                        <td>
                          <span
                            className={getKehadiranBadgeClass(kehadiranLabel)}
                          >
                            {kehadiranLabel}
                          </span>
                        </td>
                        <td className="text-center">
                          <button
                            type="button"
                            className={`btn-aksi ${isSelected ? "active" : ""}`}
                            onClick={() => handleSelectAction(emp)}
                          >
                            Detail
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="8" className="empty-state">
                      Data karyawan tidak ditemukan.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="table-footer">
            <span>
              Menampilkan {startEntry}–{endEntry} dari total{" "}
              {pageInfo.totalElements} karyawan (Halaman {pageInfo.pageNumber}{" "}
              dari {pageInfo.totalPages})
            </span>
            <div className="pagination-controls">
              <button
                type="button"
                className="page-btn"
                disabled={loading || page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Sebelumnya
              </button>
              <button type="button" className="page-btn active">
                {pageInfo.pageNumber}
              </button>
              <button
                type="button"
                className="page-btn"
                disabled={loading || page >= pageInfo.totalPages}
                onClick={() =>
                  setPage((p) => Math.min(pageInfo.totalPages, p + 1))
                }
              >
                Berikutnya
              </button>
            </div>
          </div>
        </div>

        {selectedRowId && (
          <div className="detail-card">
            {detailLoading ? (
              <p className="empty-state">Memuat detail karyawan...</p>
            ) : detailError ? (
              <>
                <div className="detail-top-bar">
                  <span className="detail-nik">Error</span>
                  <button
                    type="button"
                    className="btn-close-detail"
                    onClick={handleCloseDetail}
                  >
                    Tutup
                  </button>
                </div>
                <p role="alert">{detailError}</p>
              </>
            ) : (
              (() => {
                const detailRingkasan = detailData?.ringkasan || {};
                const statusKaryawanAktif = (
                  detailRingkasan.statusKaryawan ||
                  detailData?.statusKaryawan ||
                  ""
                ).toUpperCase();
                const isKartap =
                  (isEditing
                    ? formState.statusKaryawan
                    : statusKaryawanAktif) === "KARTAP";

                const opsiKehadiran = getKehadiranOptionsByStatus(
                  isEditing ? formState.statusKaryawan : statusKaryawanAktif,
                );
                const opsiStatusKaryawan =
                  getStatusKaryawanOptionsByCurrent(statusKaryawanAktif);
                return (
                  <>
                    <div className="detail-top-bar">
                      {isEditing ? (
                        <input
                          type="text"
                          aria-label="NIK"
                          className="form-control inline-nik-input"
                          placeholder="Input NIK..."
                          value={formState.nik}
                          onChange={(e) =>
                            setFormState((prev) => ({
                              ...prev,
                              nik: e.target.value,
                            }))
                          }
                        />
                      ) : (
                        <span className="detail-nik">
                          {detailRingkasan.nik || "-"}
                        </span>
                      )}

                      <div className="detail-top-actions">
                        <span
                          className={getKehadiranBadgeClass(
                            detailRingkasan.statusKehadiran,
                          )}
                        >
                          {detailRingkasan.statusKehadiran || "AKTIF"}
                        </span>
                        <button
                          type="button"
                          className="btn-close-detail"
                          onClick={handleCloseDetail}
                        >
                          Tutup
                        </button>
                      </div>
                    </div>

                    <div className="detail-identity-header">
                      <h3>{detailRingkasan.nama || "-"}</h3>
                      <p>{detailRingkasan.posisiNama || "-"}</p>
                    </div>

                    {actionFeedback && (
                      <div
                        className={
                          actionFeedback.type === "error"
                            ? "feedback-box error"
                            : "feedback-box success"
                        }
                      >
                        {actionFeedback.text}
                      </div>
                    )}

                    <hr className="detail-divider" />

                    <div className="detail-section">
                      <h4 className="section-heading">KONTAK</h4>
                      <div className="kontak-list">
                        <div className="kontak-item">
                          <span className="kontak-label">No. Telp:</span>
                          <span className="kontak-value">
                            {detailData?.noTlp || "-"}
                          </span>
                        </div>
                        <div className="kontak-item">
                          <span className="kontak-label">Posisi:</span>
                          <span className="kontak-value">
                            {detailRingkasan.posisiNama || "-"}
                          </span>
                        </div>
                        <div className="kontak-item">
                          <span className="kontak-label">
                            Keterangan Hadir:
                          </span>
                          {isEditing ? (
                            <select
                              aria-label="Keterangan Hadir"
                              className="form-control inline-select"
                              value={formState.statusKehadiran}
                              onChange={(e) =>
                                setFormState((prev) => ({
                                  ...prev,
                                  statusKehadiran: e.target.value,
                                }))
                              }
                            >
                              {opsiKehadiran.map((opt) => (
                                <option
                                  key={opt.value}
                                  value={opt.value}
                                  disabled={opt.disabled}
                                >
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="kontak-value">
                              {detailData?.keteranganKehadiran ||
                                detailRingkasan.statusKehadiran ||
                                "-"}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <hr className="detail-divider" />

                    <div className="detail-section">
                      <h4 className="section-heading">RINGKASAN IDENTITAS</h4>
                      <div className="info-grid">
                        <div className="info-item">
                          <span className="info-label">Tanggal Lahir</span>
                          <span className="info-value">
                            {formatTanggalLengkap(tglLahirRaw)}
                          </span>
                        </div>
                        <div className="info-item">
                          <span className="info-label">Usia</span>
                          <span className="info-value">{usiaDetail}</span>
                        </div>
                        <div className="info-item">
                          <span className="info-label">Jenis Kelamin</span>
                          <span className="info-value">
                            {formatJenisKelamin(detailRingkasan.jenisKelamin)}
                          </span>
                        </div>
                        <div className="info-item full-span">
                          <span className="info-label">Alamat</span>
                          <span className="info-value">
                            {detailData?.alamat || "-"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="detail-section">
                      <h4 className="section-heading">INFORMASI KARYAWAN</h4>
                      <div className="info-grid">
                        <div className="info-item">
                          <span className="info-label">Status Karyawan</span>
                          {isEditing ? (
                            <select
                              aria-label="Status Karyawan"
                              className="form-control form-control--compact"
                              disabled={!canApproveStatus}
                              value={formState.statusKaryawan}
                              onChange={(e) =>
                                setFormState((prev) => ({
                                  ...prev,
                                  statusKaryawan: e.target.value,
                                }))
                              }
                            >
                              {opsiStatusKaryawan.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="info-value">
                              {statusKaryawanAktif || "-"}
                            </span>
                          )}
                        </div>

                        <div className="info-item">
                          <span className="info-label">Tanggal Masuk</span>
                          {isEditing ? (
                            <input
                              type="date"
                              className="form-control form-control--compact"
                              value={formState.tanggalMasuk}
                              onChange={(e) =>
                                setFormState((prev) => ({
                                  ...prev,
                                  tanggalMasuk: e.target.value,
                                }))
                              }
                            />
                          ) : (
                            <span className="info-value">
                              {formatTanggalLengkap(
                                detailRingkasan.tanggalMasuk,
                              )}
                            </span>
                          )}
                        </div>

                        {!isKartap && (
                          <>
                            <div className="info-item">
                              <span className="info-label">Mulai Kontrak</span>
                              {isEditing ? (
                                <input
                                  type="date"
                                  aria-label="Mulai Kontrak"
                                  className="form-control form-control--compact"
                                  value={formState.mulaiKontrak}
                                  onChange={(e) =>
                                    setFormState((prev) => ({
                                      ...prev,
                                      mulaiKontrak: e.target.value,
                                    }))
                                  }
                                />
                              ) : (
                                <span className="info-value">
                                  {formatTanggalLengkap(
                                    detailData?.mulaiKontrak,
                                  )}
                                </span>
                              )}
                            </div>

                            <div className="info-item">
                              <span className="info-label">Akhir Kontrak</span>
                              {isEditing ? (
                                <input
                                  type="date"
                                  aria-label="Akhir Kontrak"
                                  className="form-control form-control--compact"
                                  value={formState.akhirKontrak}
                                  onChange={(e) =>
                                    setFormState((prev) => ({
                                      ...prev,
                                      akhirKontrak: e.target.value,
                                    }))
                                  }
                                />
                              ) : (
                                <span className="info-value">
                                  {formatTanggalLengkap(
                                    detailData?.akhirKontrak,
                                  )}
                                </span>
                              )}
                            </div>
                          </>
                        )}
                      </div>

                      {isEditing &&
                        canApproveStatus &&
                        (statusKaryawanAktif === "TRAINING" ||
                          statusKaryawanAktif === "PKWT") && (
                          <div className="acc-box">
                            <span className="acc-label">
                              Persetujuan Kontrak
                            </span>
                            {statusKaryawanAktif === "PKWT" ? (
                              <button
                                type="button"
                                className="btn-acc"
                                disabled={saving}
                                onClick={() => handleAccStatus("KARTAP")}
                              >
                                ACC KARTAP
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn-acc"
                                disabled={saving}
                                onClick={() => handleAccStatus("PKWT")}
                              >
                                ACC PKWT
                              </button>
                            )}
                          </div>
                        )}
                    </div>

                    <hr className="detail-divider" />

                    <div className="detail-section">
                      <h4 className="section-heading">
                        PENILAIAN &amp; DOKUMEN CV
                      </h4>
                      <div className="info-grid">
                        <div className="info-item">
                          <span className="info-label">Skor Penilaian</span>
                          <span className="info-value">
                            {skorPenilaian !== null &&
                            skorPenilaian !== undefined
                              ? formatPersen(skorPenilaian)
                              : "-"}
                          </span>
                        </div>
                        <div className="info-item">
                          <span className="info-label">Berkas CV</span>
                          {pelamarId ? (
                            <div
                              style={{
                                display: "flex",
                                gap: "8px",
                                flexWrap: "wrap",
                              }}
                            >
                              <button
                                type="button"
                                className="btn-aksi btn-cv"
                                disabled={loadingCv}
                                onClick={handleLihatCv}
                              >
                                {loadingCv ? "Membuka..." : "Lihat CV"}
                              </button>
                              {/* <button
                                type="button"
                                className="btn-aksi"
                                disabled={loadingCv}
                                onClick={handleUnduhCv}
                              >
                                {loadingCv ? "Mengunduh..." : "Unduh CV"}
                              </button> */}
                            </div>
                          ) : (
                            <span className="info-value">Belum tersedia</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="detail-footer">
                      <div className="info-item">
                        <span className="info-label">Akun Pengguna ID</span>
                        <span className="info-value">
                          {detailData?.penggunaId ?? "Belum tertaut"}
                        </span>
                      </div>

                      {isEditing ? (
                        <div className="edit-form-actions">
                          <button
                            type="button"
                            className="btn-secondary"
                            disabled={saving}
                            onClick={() => setIsEditing(false)}
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            className="btn-primary"
                            disabled={saving}
                            onClick={handleSaveInline}
                          >
                            {saving ? "Menyimpan..." : "Simpan"}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={handleStartEdit}
                        >
                          Edit
                        </button>
                      )}
                    </div>
                  </>
                );
              })()
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Karyawan;
