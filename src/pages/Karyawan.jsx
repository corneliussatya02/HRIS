import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  ambilKaryawan,
  ambilDetailKaryawan,
  ubahKaryawan,
  ubahKehadiran,
  accPkwt,
  accKartap,
  ambilBlobCvPelamar,
  getPelamarIdDariKaryawan,
  getCvUrl,
} from "../utils/karyawanApi";
import { useAuth } from "../context/AuthContext";
import { ROLES } from "../utils/rbac";
import "./Karyawan.css";

const PAGE_SIZE = 10;

const KEHADIRAN_OPTIONS = [
  { value: "AKTIF", label: "Hadir / Aktif" },
  { value: "CUTI", label: "Cuti" },
  { value: "IZIN", label: "Izin" },
];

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

const getKehadiranBadgeClass = (status) => {
  const s = (status || "AKTIF").toUpperCase();
  if (s === "CUTI" || s === "IZIN") return "status-badge cuti";
  return "status-badge aktif";
};

const ambilPesanError = async (err) => {
  if (err?.response?.data instanceof Blob) {
    try {
      const parsed = JSON.parse(await err.response.data.text());
      const list = parsed?.errorMessage;
      if (Array.isArray(list) && list.length > 0) return list[0];
      if (parsed?.message) return parsed.message;
    } catch {
      // abaikan jika bukan JSON
    }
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

  const canApproveStatus = useMemo(
    () => role === ROLES.KEPALA_SDM || role === ROLES.ADMIN,
    [role],
  );

  const [employees, setEmployees] = useState([]);
  const [pageInfo, setPageInfo] = useState({
    pageNumber: 1,
    pageSize: PAGE_SIZE,
    totalPages: 1,
    totalElements: 0,
  });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [selectedPosition, setSelectedPosition] = useState("Semua Posisi");

  const [selectedRowId, setSelectedRowId] = useState(null);
  const [detailData, setDetailData] = useState(null);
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
  const loadEmployeesList = useCallback(
    async (signal) => {
      setLoading(true);
      setError(null);
      try {
        const payload = await ambilKaryawan(
          {
            page,
            size: PAGE_SIZE,
            sortBy: "id",
            direction: "ASC",
            search: searchQuery,
            status: selectedStatus || undefined,
          },
          signal,
        );
        const list = Array.isArray(payload?.content) ? payload.content : [];
        const pageable = payload?.pageable || {};
        setEmployees(list);
        setPageInfo({
          pageNumber: pageable.pageNumber ?? page,
          pageSize: pageable.pageSize ?? PAGE_SIZE,
          totalPages: Math.max(1, pageable.totalPages ?? 1),
          totalElements: pageable.totalElements ?? list.length,
        });
      } catch (err) {
        if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") {
          return;
        }
        setError(await ambilPesanError(err));
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [page, searchQuery, selectedStatus],
  );

  useEffect(() => {
    const controller = new AbortController();
    loadEmployeesList(controller.signal);
    return () => controller.abort();
  }, [loadEmployeesList]);

  const loadEmployeeDetail = useCallback(async (id, signal) => {
    setDetailLoading(true);
    setDetailError("");
    try {
      const detail = await ambilDetailKaryawan(id, signal);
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
  }, []);

  const positionOptions = useMemo(() => {
    const positions = new Set();
    employees.forEach((emp) => {
      if (emp.posisiNama) positions.add(emp.posisiNama);
    });
    return ["Semua Posisi", ...Array.from(positions)];
  }, [employees]);

  const filteredData = useMemo(() => {
    if (selectedPosition === "Semua Posisi") return employees;
    return employees.filter((item) => item.posisiNama === selectedPosition);
  }, [employees, selectedPosition]);

  const handleSelectAction = async (employee) => {
    setSelectedRowId(employee.id);
    setDetailData(null);
    setIsEditing(false);
    setActionFeedback(null);
    await loadEmployeeDetail(employee.id);
  };

  const handleCloseDetail = () => {
    setSelectedRowId(null);
    setDetailData(null);
    setDetailError("");
    setIsEditing(false);
    setActionFeedback(null);
  };

  const handleStartEdit = () => {
    const ringkasan = detailData?.ringkasan || {};
    const tglMasukVal = toDateInputValue(ringkasan.tanggalMasuk);
    const mulaiKontrakVal =
      toDateInputValue(detailData?.mulaiKontrak) ||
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
      akhirKontrak: toDateInputValue(detailData?.akhirKontrak),
      statusKaryawan: (
        ringkasan.statusKaryawan ||
        detailData?.statusKaryawan ||
        "TRAINING"
      ).toUpperCase(),
    });
    setActionFeedback(null);
    setIsEditing(true);
  };

  const handleSaveInline = async () => {
    if (!selectedRowId) return;

    setSaving(true);
    setActionFeedback(null);

    try {
      const ringkasanLama = detailData?.ringkasan || {};
      const kehadiranLama = (
        ringkasanLama.statusKehadiran ||
        detailData?.statusKehadiran ||
        "AKTIF"
      ).toUpperCase();

      const nikLama = ringkasanLama.nik || detailData?.nik || "";
      const nikBaru = formState.nik.trim();

      const kehadiranBerubah = formState.statusKehadiran !== kehadiranLama;
      const tanggalMasukLama = toDateInputValue(ringkasanLama.tanggalMasuk);
      const akhirKontrakLama = toDateInputValue(detailData?.akhirKontrak);
      const statusKaryawanLama = (
        ringkasanLama.statusKaryawan ||
        detailData?.statusKaryawan ||
        ""
      ).toUpperCase();

      const dataKaryawanBerubah =
        nikBaru !== nikLama ||
        formState.tanggalMasuk !== tanggalMasukLama ||
        formState.akhirKontrak !== akhirKontrakLama ||
        (canApproveStatus && formState.statusKaryawan !== statusKaryawanLama);

      if (kehadiranBerubah) {
        await ubahKehadiran(selectedRowId, formState.statusKehadiran, "");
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
          akhirKontrak: formState.akhirKontrak || null,
        };

        if (canApproveStatus) {
          payloadUpdate.statusKaryawan = formState.statusKaryawan;
        }

        await ubahKaryawan(selectedRowId, payloadUpdate);
      }

      await Promise.all([
        loadEmployeeDetail(selectedRowId),
        loadEmployeesList(),
      ]);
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

    const nikInput = formState.nik.trim();
    if (!nikInput) {
      setActionFeedback({
        type: "error",
        text: "Silakan isi NIK di pojok kiri atas terlebih dahulu sebelum ACC.",
      });
      return;
    }

    const mulaiKontrakVal =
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
          toDateInputValue(detailData?.ringkasan?.tanggalMasuk) ||
          undefined,
        mulaiKontrak: mulaiKontrakVal,
        akhirKontrak:
          formState.akhirKontrak ||
          toDateInputValue(detailData?.akhirKontrak) ||
          undefined,
      };

      if (targetStatus === "PKWT") {
        await accPkwt(selectedRowId, bodyAcc);
      } else if (targetStatus === "KARTAP") {
        await accKartap(selectedRowId, bodyAcc);
      }

      await Promise.all([
        loadEmployeeDetail(selectedRowId),
        loadEmployeesList(),
      ]);
      window.dispatchEvent(new Event("hris:karyawan-updated"));

      setIsEditing(false);
      setActionFeedback({
        type: "success",
        text: `Berhasil di-ACC menjadi ${targetStatus}.`,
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
    detailData?.skorPenilaian ??
    detailData?.nilaiEvaluasi ??
    detailData?.skorKondite ??
    detailData?.skor ??
    null;

  const pelamarId = getPelamarIdDariKaryawan(detailData);
  const cvUrl = getCvUrl(detailData);
  const namaFileCv =
    detailData?.namaFileCv ||
    detailData?.cvNamaFile ||
    detailData?.dokumenCv?.namaFile ||
    "CV Karyawan";

  const handleLihatCv = async () => {
    if (!pelamarId) return;
    setLoadingCv(true);
    setActionFeedback(null);
    try {
      const blob = await ambilBlobCvPelamar(pelamarId);
      const pdfBlob =
        blob.type === "application/pdf"
          ? blob
          : new Blob([blob], { type: "application/pdf" });
      const objectUrl = URL.createObjectURL(pdfBlob);
      window.open(objectUrl, "_blank", "noopener,noreferrer");
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    } catch (err) {
      setActionFeedback({
        type: "error",
        text: await ambilPesanError(err),
      });
    } finally {
      setLoadingCv(false);
    }
  };

  const startEntry =
    filteredData.length === 0
      ? 0
      : (pageInfo.pageNumber - 1) * pageInfo.pageSize + 1;
  const endEntry =
    filteredData.length === 0 ? 0 : startEntry + filteredData.length - 1;

  return (
    <div className="karyawan-page">
      <div className="karyawan-header">
        <div className="karyawan-header-text">
          <h1>Karyawan Rumah Sakit Panti Rapih</h1>
          <p>Daftar karyawan Rumah Sakit Panti Rapih Yogyakarta</p>
        </div>
      </div>

      <div className="karyawan-filter-card">
        <input
          type="text"
          className="search-input"
          placeholder="Cari NIK atau nama lengkap..."
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setPage(1);
          }}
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
          <option value="TRAINING">TRAINING</option>
          <option value="PKWT">PKWT</option>
          <option value="KARTAP">KARTAP</option>
        </select>
        <select
          className="unit-select"
          value={selectedPosition}
          onChange={(e) => setSelectedPosition(e.target.value)}
        >
          {positionOptions.map((pos) => (
            <option key={pos} value={pos}>
              {pos === "Semua Posisi"
                ? `Semua Posisi (${pageInfo.totalElements})`
                : pos}
            </option>
          ))}
        </select>
      </div>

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
            <span className="badge-count">
              {filteredData.length} Ditampilkan
            </span>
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
                ) : filteredData.length > 0 ? (
                  filteredData.map((emp) => {
                    const isSelected = selectedRowId === emp.id;
                    const kehadiranLabel = emp.statusKehadiran || "AKTIF";
                    return (
                      <tr
                        key={emp.id}
                        className={isSelected ? "row-active" : ""}
                      >
                        <td className="font-mono nik-cell">{emp.nik || "-"}</td>
                        <td className="nama-cell">{emp.nama || "-"}</td>
                        <td className="jabatan-cell">
                          {emp.posisiNama || "-"}
                        </td>
                        <td className="font-mono">
                          {formatTanggalSingkat(emp.tanggalMasuk)}
                        </td>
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
              {pageInfo.totalElements} entri (Halaman {pageInfo.pageNumber} dari{" "}
              {pageInfo.totalPages})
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
                  <span className="font-mono detail-nik">Error</span>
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
                    <span className="font-mono detail-nik">
                      {ringkasan.nik || "-"}
                    </span>
                  )}

                  <div className="detail-top-actions">
                    <span
                      className={getKehadiranBadgeClass(
                        ringkasan.statusKehadiran,
                      )}
                    >
                      {ringkasan.statusKehadiran || "AKTIF"}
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
                  <h3>{ringkasan.nama || "-"}</h3>
                  <p>{ringkasan.posisiNama || "-"}</p>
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
                        {ringkasan.posisiNama || "-"}
                      </span>
                    </div>
                    <div className="kontak-item">
                      <span className="kontak-label">Keterangan Hadir:</span>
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
                          {KEHADIRAN_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="kontak-value">
                          {detailData?.keteranganKehadiran ||
                            ringkasan.statusKehadiran ||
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
                        {formatJenisKelamin(ringkasan.jenisKelamin)}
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

                <hr className="detail-divider" />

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
                          {STATUS_KARYAWAN_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="info-value">
                          {ringkasan.statusKaryawan || "-"}
                        </span>
                      )}
                    </div>

                    <div className="info-item">
                      <span className="info-label">Tanggal Masuk</span>
                      {isEditing ? (
                        <input
                          type="date"
                          aria-label="Tanggal Masuk"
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
                          {formatTanggalLengkap(ringkasan.tanggalMasuk)}
                        </span>
                      )}
                    </div>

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
                          {formatTanggalLengkap(detailData?.mulaiKontrak)}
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
                          {formatTanggalLengkap(detailData?.akhirKontrak)}
                        </span>
                      )}
                    </div>
                  </div>

                  {isEditing &&
                    canApproveStatus &&
                    ringkasan.statusKaryawan !== "PKWT" &&
                    ringkasan.statusKaryawan !== "KARTAP" && (
                      <div className="acc-box">
                        <span className="acc-label">Persetujuan Kontrak</span>
                        <button
                          type="button"
                          className="btn-acc"
                          disabled={saving}
                          onClick={() => handleAccStatus("PKWT")}
                        >
                          ACC
                        </button>
                      </div>
                    )}
                </div>

                <hr className="detail-divider" />

                <div className="detail-section">
                  <h4 className="section-heading">PENILAIAN & DOKUMEN CV</h4>
                  <div className="info-grid">
                    <div className="info-item">
                      <span className="info-label">Skor Penilaian</span>
                      <span className="info-value">
                        {skorPenilaian !== null && skorPenilaian !== undefined
                          ? skorPenilaian
                          : "-"}
                      </span>
                    </div>
                    <div className="info-item">
                      <span className="info-label">Berkas CV</span>
                      {pelamarId ? (
                        <button
                          type="button"
                          className="btn-aksi btn-cv"
                          disabled={loadingCv}
                          onClick={handleLihatCv}
                        >
                          {loadingCv ? "Membuka..." : "Lihat CV"}
                        </button>
                      ) : cvUrl ? (
                        <a
                          href={cvUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="cv-link"
                        >
                          Lihat {namaFileCv}
                        </a>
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
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Karyawan;
