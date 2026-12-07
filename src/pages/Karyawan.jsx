import React, { useState, useEffect, useMemo } from "react";
import { ambilKaryawan, ambilDetailKaryawan } from "../utils/karyawanApi";
import "./Karyawan.css";

const PAGE_SIZE = 10;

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

const ambilPesanError = (err) => {
  const list = err?.response?.data?.errorMessage;
  if (Array.isArray(list) && list.length > 0) return list[0];
  return (
    err?.response?.data?.message ||
    err?.message ||
    "Terjadi kesalahan saat mengambil data."
  );
};

const Karyawan = () => {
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

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    ambilKaryawan(
      {
        page,
        size: PAGE_SIZE,
        sortBy: "id",
        direction: "ASC",
        search: searchQuery,
        status: selectedStatus || undefined,
      },
      controller.signal,
    )
      .then((payload) => {
        const list = Array.isArray(payload?.content) ? payload.content : [];
        const pageable = payload?.pageable || {};
        setEmployees(list);
        setPageInfo({
          pageNumber: pageable.pageNumber ?? page,
          pageSize: pageable.pageSize ?? PAGE_SIZE,
          totalPages: Math.max(1, pageable.totalPages ?? 1),
          totalElements: pageable.totalElements ?? list.length,
        });
      })
      .catch((err) => {
        if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") {
          return;
        }
        setError(ambilPesanError(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [page, searchQuery, selectedStatus]);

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
    setDetailError("");
    setDetailLoading(true);

    try {
      const detail = await ambilDetailKaryawan(employee.id);
      setDetailData(detail);
    } catch (err) {
      setDetailError(ambilPesanError(err));
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCloseDetail = () => {
    setSelectedRowId(null);
    setDetailData(null);
    setDetailError("");
  };

  const ringkasan = detailData?.ringkasan || {};
  const tglLahirRaw = detailData?.tanggalLahir || "";
  const usiaDetail =
    ringkasan.usia !== undefined && ringkasan.usia !== null
      ? `${ringkasan.usia} Tahun`
      : "-";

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
          <p>Daftar induk karyawan Rumah Sakit Panti Rapih Yogyakarta</p>
        </div>
        <button type="button" className="btn-primary">
          Tambah Karyawan
        </button>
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
              <span className="badge-count">
                {filteredData.length} Ditampilkan
              </span>
            </div>
            <span className="table-hint">PILIH AKSI UNTUK RINCIAN</span>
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
                          <span className="status-badge aktif">
                            {emp.statusKehadiran || "AKTIF"}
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
                  <span className="font-mono detail-nik">
                    {ringkasan.nik || "-"}
                  </span>
                  <div className="detail-top-actions">
                    <span className="status-badge aktif">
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
                      <span className="kontak-value">
                        {detailData?.keteranganKehadiran || "-"}
                      </span>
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
                      <span className="info-value">
                        {ringkasan.statusKaryawan || "-"}
                      </span>
                    </div>
                    <div className="info-item">
                      <span className="info-label">Tanggal Masuk</span>
                      <span className="info-value">
                        {formatTanggalLengkap(ringkasan.tanggalMasuk)}
                      </span>
                    </div>
                    <div className="info-item">
                      <span className="info-label">Mulai Kontrak</span>
                      <span className="info-value">
                        {formatTanggalLengkap(detailData?.mulaiKontrak)}
                      </span>
                    </div>
                    <div className="info-item">
                      <span className="info-label">Akhir Kontrak</span>
                      <span className="info-value">
                        {formatTanggalLengkap(detailData?.akhirKontrak)}
                      </span>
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
                  <button type="button" className="btn-primary">
                    Edit Data
                  </button>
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
