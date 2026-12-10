import { useEffect, useMemo, useState } from "react";
import Card from "../components/Card";
import {
  ambilKondite,
  ambilDetailKondite,
  ambilKonditeKaryawan,
  tambahKondite,
  ubahKondite,
  hapusKondite,
} from "../utils/konditeAPI";
import { ambilKriteriaKondite } from "../utils/masterApi";
import { ambilKaryawan } from "../utils/karyawanApi";
import * as pelamarApi from "../utils/pelamarApi";
import { formatPersen } from "../utils/format";
import "./Dashboard.css";
import "./Kondite.css";

const EMPTY_PAGEABLE = {
  pageNumber: 1,
  pageSize: 10,
  totalPages: 1,
  totalElements: 0,
};

const MAX_CATATAN_LENGTH = 255;

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function ekstrakPesanError(err, fallback = "Terjadi kesalahan pada server.") {
  const data = err?.response?.data;
  if (Array.isArray(data?.errorMessage) && data.errorMessage.length > 0) {
    return data.errorMessage.join("; ");
  }
  if (typeof data?.errorMessage === "string" && data.errorMessage.trim()) {
    return data.errorMessage;
  }
  if (typeof data?.message === "string" && data.message.trim()) {
    return data.message;
  }
  return err?.message || fallback;
}

function ambilPosisiKaryawan(k) {
  return (
    k?.posisiNama ||
    k?.posisi?.nama ||
    k?.jabatanNama ||
    k?.jabatan ||
    k?.unitNama ||
    " "
  );
}

async function muatDataPelamar() {
  const fn =
    pelamarApi.ambilPelamar ||
    pelamarApi.getPelamar ||
    pelamarApi.ambilDaftarPelamar ||
    null;
  if (typeof fn !== "function") return [];

  const res = await fn({ page: 1, size: 100 });
  if (Array.isArray(res?.content)) return res.content;
  if (Array.isArray(res?.payload?.content)) return res.payload.content;
  if (Array.isArray(res?.payload)) return res.payload;
  if (Array.isArray(res)) return res;
  return [];
}

export default function Kondite() {
  const [records, setRecords] = useState([]);
  const [pageable, setPageable] = useState(EMPTY_PAGEABLE);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState("");

  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState({
    page: 1,
    size: 10,
    sortBy: "periodeAwal",
    direction: "DESC",
    search: "",
    periodeDari: "",
    periodeSampai: "",
  });

  const [karyawanList, setKaryawanList] = useState([]);
  const [karyawanQuery, setKaryawanQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [karyawan, setKaryawan] = useState(null);
  const [riwayatKaryawan, setRiwayatKaryawan] = useState([]);

  const [pelamarList, setPelamarList] = useState([]);

  const [editingId, setEditingId] = useState(null);
  const [kriteriaList, setKriteriaList] = useState([]);
  const [periodeAwal, setPeriodeAwal] = useState(todayISO());
  const [periodeAkhir, setPeriodeAkhir] = useState(todayISO());
  const [catatanUmum, setCatatanUmum] = useState("");
  const [scores, setScores] = useState({});

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  const [selectedDetailId, setSelectedDetailId] = useState(null);
  const [detailData, setDetailData] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadMaster() {
      try {
        const [kriteriaData, karyawanData, pelamarData] = await Promise.all([
          ambilKriteriaKondite(),
          ambilKaryawan({ status: ["PKWT", "KARTAP"], page: 1, size: 100 }),
          muatDataPelamar().catch(() => []),
        ]);
        if (!active) return;

        const sortedKriteria = [...(kriteriaData || [])].sort(
          (a, b) => (a.urutan ?? 0) - (b.urutan ?? 0),
        );
        setKriteriaList(sortedKriteria);

        const items = Array.isArray(karyawanData?.content)
          ? karyawanData.content
          : Array.isArray(karyawanData)
            ? karyawanData
            : [];
        setKaryawanList(items);

        setPelamarList(Array.isArray(pelamarData) ? pelamarData : []);
      } catch (err) {
        if (!active) return;
        setFormError(
          ekstrakPesanError(err, "Gagal memuat kriteria atau daftar karyawan."),
        );
      }
    }

    loadMaster();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function fetchTable() {
      setLoadingList(true);
      setListError("");
      try {
        const data = await ambilKondite(filters);
        if (!active) return;
        setRecords(data?.content || []);
        setPageable(data?.pageable || EMPTY_PAGEABLE);
      } catch (err) {
        if (!active) return;
        setListError(ekstrakPesanError(err, "Gagal memuat data kondite."));
      } finally {
        if (active) setLoadingList(false);
      }
    }

    fetchTable();
    return () => {
      active = false;
    };
  }, [filters]);

  useEffect(() => {
    let active = true;
    if (!karyawan?.id) {
      setRiwayatKaryawan([]);
      return;
    }

    async function fetchRiwayat() {
      try {
        const list = await ambilKonditeKaryawan(karyawan.id);
        if (!active) return;
        setRiwayatKaryawan(Array.isArray(list) ? list : []);
      } catch {
        if (!active) return;
        setRiwayatKaryawan([]);
      }
    }

    fetchRiwayat();
    return () => {
      active = false;
    };
  }, [karyawan]);

  // Muat detail kondite saat baris/riwayat diklik
  useEffect(() => {
    let active = true;
    if (!selectedDetailId) {
      setDetailData(null);
      setDetailError("");
      return;
    }

    async function fetchDetail() {
      setLoadingDetail(true);
      setDetailError("");
      try {
        const payload = await ambilDetailKondite(selectedDetailId);
        if (!active) return;
        setDetailData(payload);
      } catch (err) {
        if (!active) return;
        setDetailError(ekstrakPesanError(err, "Kondite tidak ditemukan."));
      } finally {
        if (active) setLoadingDetail(false);
      }
    }

    fetchDetail();
    return () => {
      active = false;
    };
  }, [selectedDetailId]);

  const filteredKaryawan = useMemo(() => {
    const q = karyawanQuery.trim().toLowerCase();
    if (!q) return karyawanList;
    return karyawanList.filter(
      (k) =>
        String(k.nama || "")
          .toLowerCase()
          .includes(q) ||
        String(k.nik || "")
          .toLowerCase()
          .includes(q) ||
        String(ambilPosisiKaryawan(k)).toLowerCase().includes(q),
    );
  }, [karyawanList, karyawanQuery]);

  const isEditMode = Boolean(editingId);

  const previewSkor = useMemo(() => {
    let total = 0;
    let maks = 0;
    let lengkap =
      kriteriaList.length > 0 && (isEditMode || Boolean(karyawan?.id));

    for (const k of kriteriaList) {
      const minAllowed = Number(k.nilaiMin) || 1;
      const maxAllowed = Math.min(Number(k.nilaiMaks) || 10, 10);
      maks += maxAllowed;

      const raw = scores[k.id];
      if (raw === "" || raw === undefined || raw === null) {
        lengkap = false;
        continue;
      }

      const num = Number(raw);
      if (Number.isNaN(num) || num < minAllowed || num > maxAllowed) {
        lengkap = false;
        continue;
      }

      total += num;
    }

    const persen = maks > 0 ? ((total * 100) / maks).toFixed(1) : "0.0";
    return { total, maks, persen, lengkap };
  }, [kriteriaList, scores, isEditMode, karyawan]);

  function handleScoreInput(kriteriaId, rawValue, maxAllowed) {
    const digitsOnly = String(rawValue).replace(/\D/g, "");
    if (digitsOnly === "") {
      setScores((prev) => ({ ...prev, [kriteriaId]: "" }));
      return;
    }

    const num = Number(digitsOnly);
    const clamped = Math.max(0, Math.min(num, maxAllowed));
    setScores((prev) => ({ ...prev, [kriteriaId]: clamped }));
  }

  function resetFormToCreate() {
    setEditingId(null);
    setKaryawan(null);
    setKaryawanQuery("");
    setShowDropdown(false);
    setPeriodeAwal(todayISO());
    setPeriodeAkhir(todayISO());
    setCatatanUmum("");
    setScores({});
    setFormError("");
  }

  async function handleStartEdit(konditeId) {
    setFormError("");
    setFormSuccess("");
    try {
      const detail = await ambilDetailKondite(konditeId);
      const r = detail?.ringkasan || {};
      const cocok = karyawanList.find(
        (item) => String(item.id) === String(r.karyawanId),
      );
      const posisi =
        ambilPosisiKaryawan(r) !== " "
          ? ambilPosisiKaryawan(r)
          : ambilPosisiKaryawan(cocok);

      const mappedScores = {};
      for (const b of detail?.butir || []) {
        mappedScores[b.kriteriaId] = b.nilai;
      }

      setEditingId(r.id);
      setKaryawan({
        id: r.karyawanId,
        nik: r.karyawanNik,
        nama: r.karyawanNama,
        posisiNama: posisi,
        status: r.status || cocok?.status || " ",
      });
      setKaryawanQuery(`${r.karyawanNik} - ${r.karyawanNama}`);
      setPeriodeAwal(r.periodeAwal || todayISO());
      setPeriodeAkhir(r.periodeAkhir || todayISO());
      setCatatanUmum(String(r.catatan ?? "").slice(0, MAX_CATATAN_LENGTH));
      setScores(mappedScores);
      setSelectedDetailId(r.id);
      setDetailData(detail);
    } catch (err) {
      setFormError(ekstrakPesanError(err, "Gagal memuat data untuk diubah."));
    }
  }

  async function handleDeleteKondite(konditeId) {
    const ok = window.confirm(
      "Hapus kondite ini? Data tidak bisa dikembalikan dari aplikasi.",
    );
    if (!ok) return;

    setDeleting(true);
    setDetailError("");
    try {
      await hapusKondite(konditeId);
      if (selectedDetailId === konditeId) {
        setSelectedDetailId(null);
        setDetailData(null);
      }
      if (editingId === konditeId) {
        resetFormToCreate();
      }
      setFilters((prev) => ({ ...prev, page: 1 }));
      if (karyawan?.id) {
        const updatedRiwayat = await ambilKonditeKaryawan(karyawan.id);
        setRiwayatKaryawan(Array.isArray(updatedRiwayat) ? updatedRiwayat : []);
      }
      setFormSuccess("Kondite berhasil dihapus.");
    } catch (err) {
      setDetailError(ekstrakPesanError(err, "Gagal menghapus kondite."));
    } finally {
      setDeleting(false);
    }
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    setFilters((prev) => ({
      ...prev,
      page: 1,
      search: searchInput.trim(),
    }));
  }

  function handleFilterChange(key, value) {
    setFilters((prev) => ({
      ...prev,
      page: 1,
      [key]: value,
    }));
  }

  async function handleSubmitKondite(e) {
    e.preventDefault();
    setFormError("");
    setFormSuccess("");

    if (!isEditMode && !karyawan?.id) {
      setFormError("Silakan cari dan pilih karyawan terlebih dahulu.");
      return;
    }

    if (!previewSkor.lengkap) {
      setFormError(
        `Lengkapi seluruh ${kriteriaList.length} butir penilaian terlebih dahulu.`,
      );
      return;
    }

    const trimmedCatatan = catatanUmum.trim().slice(0, MAX_CATATAN_LENGTH);
    const catatanPayload = trimmedCatatan || null;

    const nilaiPayload = kriteriaList.map((k) => ({
      kriteriaId: k.id,
      nilai: Number(scores[k.id]),
    }));

    setSubmitting(true);
    try {
      if (isEditMode) {
        const updatedDetail = await ubahKondite(editingId, {
          catatan: catatanPayload,
          nilai: nilaiPayload,
        });
        setDetailData(updatedDetail);
        setSelectedDetailId(updatedDetail?.ringkasan?.id ?? editingId);
        setFormSuccess("Kondite berhasil diubah.");
        resetFormToCreate();
      } else {
        const createdDetail = await tambahKondite({
          karyawanId: Number(karyawan.id),
          periodeAwal: periodeAwal || todayISO(),
          periodeAkhir: periodeAkhir || periodeAwal || todayISO(),
          catatan: catatanPayload,
          nilai: nilaiPayload,
        });
        setDetailData(createdDetail);
        setSelectedDetailId(createdDetail?.ringkasan?.id ?? null);
        setFormSuccess("Kondite berhasil disimpan.");
        setCatatanUmum("");
        setScores({});
      }

      setFilters((prev) => ({ ...prev, page: 1 }));
      const targetKarId = karyawan?.id;
      if (targetKarId) {
        const updatedRiwayat = await ambilKonditeKaryawan(targetKarId);
        setRiwayatKaryawan(Array.isArray(updatedRiwayat) ? updatedRiwayat : []);
      }
    } catch (err) {
      setFormError(ekstrakPesanError(err, "Gagal menyimpan evaluasi kondite."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="kondite-page">
      <div className="kondite-header-title">
        <h1>Evaluasi Kondite Karyawan</h1>
      </div>

      <Card>
        <form onSubmit={handleSubmitKondite} className="kondite-form">
          {formError && (
            <div className="kondite-alert error" role="alert">
              {formError}
            </div>
          )}
          {formSuccess && (
            <div className="kondite-alert success">{formSuccess}</div>
          )}

          <div className="kondite-selector-box">
            <div className="kondite-search-wrap">
              <input
                id="cari-karyawan-kondite"
                type="text"
                autoComplete="off"
                disabled={isEditMode}
                placeholder="Ketik nama atau NIK karyawan..."
                value={karyawanQuery}
                onFocus={() => !isEditMode && setShowDropdown(true)}
                onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
                onChange={(e) => {
                  const val = e.target.value;
                  setKaryawanQuery(val);
                  setShowDropdown(true);
                  if (
                    karyawan &&
                    val !== `${karyawan.nik} - ${karyawan.nama}`
                  ) {
                    setKaryawan(null);
                  }
                }}
              />

              {!isEditMode && showDropdown && (
                <div className="kondite-search-dropdown">
                  {filteredKaryawan.length === 0 ? (
                    <div className="kondite-search-empty">
                      Karyawan tidak ditemukan
                    </div>
                  ) : (
                    filteredKaryawan.map((k) => {
                      const posisi = ambilPosisiKaryawan(k);
                      return (
                        <button
                          key={k.id}
                          type="button"
                          className="kondite-search-option"
                          onMouseDown={() => {
                            setKaryawan({
                              id: k.id,
                              nik: k.nik,
                              nama: k.nama,
                              posisiNama: posisi,
                              status: k.status || "",
                            });
                            setKaryawanQuery(`${k.nik} - ${k.nama}`);
                            setShowDropdown(false);
                          }}
                        >
                          <strong>{k.nama}</strong>
                          <span>
                            {k.nik} - Posisi: {posisi} {k.status || " "}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {karyawan && (
              <div className="kondite-selected-info">
                <strong>{karyawan.nama}</strong>
                <span>
                  NIK: {karyawan.nik} - Posisi: {karyawan.posisiNama || " "}{" "}
                  {karyawan.status || " "}
                </span>
              </div>
            )}
          </div>

          <div className="kondite-table-card">
            <div className="kondite-table-section-title">
              {kriteriaList.length || 10} Aspek Penilaian Karyawan
            </div>

            <div className="kondite-kriteria-head">
              <span>NO</span>
              <span>DIMENSI ASPEK EVALUASI</span>
              <span>SKOR</span>
            </div>

            {kriteriaList.map((kriteria, idx) => {
              const maxAllowed = Math.min(Number(kriteria.nilaiMaks) || 10, 10);
              const val = scores[kriteria.id] ?? "";

              return (
                <div key={kriteria.id} className="kondite-kriteria-row">
                  <span className="kondite-no">
                    {String(kriteria.urutan ?? idx + 1).padStart(2, "0")}
                  </span>
                  <span className="kondite-aspek">{kriteria.nama}</span>
                  <div className="kondite-skor-input-box">
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={2}
                      placeholder={`0–${maxAllowed}`}
                      value={val}
                      onChange={(e) =>
                        handleScoreInput(
                          kriteria.id,
                          e.target.value,
                          maxAllowed,
                        )
                      }
                      className="kondite-skor-number"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="kondite-summary-card">
            <div className="kondite-total-box">
              <small>TOTAL SKOR</small>
              <div className="kondite-total-value">
                <strong>{previewSkor.total}</strong>
                <span>/ {previewSkor.maks} Poin</span>
              </div>
              <span className="kondite-total-pct">{previewSkor.persen}%</span>
            </div>

            <div className="kondite-catatan-area">
              <label htmlFor="catatan-evaluasi">
                Catatan Kondite ({catatanUmum.length}/{MAX_CATATAN_LENGTH})
              </label>
              <textarea
                id="catatan-evaluasi"
                rows={3}
                maxLength={MAX_CATATAN_LENGTH}
                placeholder=" Tambahkan Catatan "
                value={catatanUmum}
                onChange={(e) =>
                  setCatatanUmum(e.target.value.slice(0, MAX_CATATAN_LENGTH))
                }
              />
              <div className="kondite-submit-row">
                {isEditMode && (
                  <button
                    type="button"
                    onClick={resetFormToCreate}
                    disabled={submitting}
                    className="kondite-btn-cancel"
                  >
                    Batal Ubah
                  </button>
                )}
                <button
                  type="submit"
                  disabled={!previewSkor.lengkap || submitting}
                  className="kondite-btn-save"
                >
                  {submitting
                    ? "Menyimpan..."
                    : isEditMode
                      ? "Simpan Perubahan"
                      : "Simpan"}
                </button>
              </div>
            </div>
          </div>
        </form>
      </Card>

      {selectedDetailId && (
        <Card>
          <div className="kondite-detail-box">
            <div className="kondite-rekap-top">
              <h2>Detail Evaluasi Kondite</h2>
              <button
                type="button"
                onClick={() => {
                  setSelectedDetailId(null);
                  setDetailData(null);
                }}
                className="kondite-btn-cancel"
              >
                Tutup
              </button>
            </div>

            {detailError && (
              <div className="kondite-alert error" role="alert">
                {detailError}
              </div>
            )}

            {loadingDetail || !detailData ? (
              <div className="kondite-empty">Memuat detail...</div>
            ) : (
              <>
                <div className="kondite-detail-meta">
                  <strong>{detailData.ringkasan?.karyawanNama}</strong>
                  <span>NIK: {detailData.ringkasan?.karyawanNik}</span>
                  <span>
                    Posisi:{" "}
                    {ambilPosisiKaryawan(detailData.ringkasan) !== " "
                      ? ambilPosisiKaryawan(detailData.ringkasan)
                      : karyawan?.posisiNama || " "}
                  </span>
                  <span>
                    Periode: {detailData.ringkasan?.periodeAwal} s/d{" "}
                    {detailData.ringkasan?.periodeAkhir}
                  </span>
                  <span className="kondite-score-pill">
                    {formatPersen(detailData.ringkasan?.persentase)} (
                    {detailData.ringkasan?.totalSkor}/
                    {detailData.ringkasan?.skorMaks})
                  </span>
                </div>

                {detailData.ringkasan?.catatan && (
                  <div className="kondite-detail-catatan">
                    <strong>Catatan:</strong>
                    <p>{detailData.ringkasan.catatan}</p>
                  </div>
                )}

                <div className="kondite-table-card">
                  <div className="kondite-kriteria-head">
                    <span>NO</span>
                    <span>BUTIR PENILAIAN</span>
                    <span>NILAI</span>
                  </div>
                  {(detailData.butir || []).map((b) => (
                    <div key={b.kriteriaId} className="kondite-kriteria-row">
                      <span className="kondite-no">
                        {String(b.urutan).padStart(2, "0")}
                      </span>
                      <span className="kondite-aspek">{b.kriteriaNama}</span>
                      <span className="kondite-skor-max">
                        <strong>{b.nilai}</strong> / {b.nilaiMaks}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="kondite-submit-row">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => handleStartEdit(detailData.ringkasan.id)}
                    className="kondite-btn-search"
                  >
                    Ubah
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => handleDeleteKondite(detailData.ringkasan.id)}
                    className="kondite-btn-danger"
                  >
                    {deleting ? "Menghapus..." : "Hapus"}
                  </button>
                </div>
              </>
            )}
          </div>
        </Card>
      )}

      {karyawan && (
        <Card>
          <div className="kondite-table-card">
            <div className="kondite-table-section-title">
              Riwayat Evaluasi Terdahulu
            </div>

            <div className="kondite-history-head">
              <span>NIK</span>
              <span>NAMA KARYAWAN</span>
              <span>PERIODE</span>
              <span>SKOR</span>
              <span>CATATAN</span>
            </div>

            {riwayatKaryawan.length === 0 ? (
              <div className="kondite-empty">
                Belum ada riwayat evaluasi untuk karyawan ini.
              </div>
            ) : (
              riwayatKaryawan.map((item) => (
                <div
                  key={item.id}
                  onClick={() => setSelectedDetailId(item.id)}
                  className="kondite-history-row clickable"
                >
                  <span className="kondite-muted">{item.karyawanNik}</span>
                  <strong>{item.karyawanNama}</strong>
                  <span className="kondite-muted">
                    {item.periodeAwal} s/d {item.periodeAkhir}
                  </span>
                  <span className="kondite-score-pill">
                    {formatPersen(item.persentase)} ({item.totalSkor}/
                    {item.skorMaks})
                  </span>
                  <span className="kondite-muted">{item.catatan || "-"}</span>
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      <Card>
        <div className="kondite-rekap-top">
          <h2>Catatan Kondite</h2>

          <form onSubmit={handleSearchSubmit} className="kondite-filter-form">
            <input
              type="text"
              placeholder="Cari nama atau NIK..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
            <select
              value={`${filters.sortBy}:${filters.direction}`}
              onChange={(e) => {
                const [sortBy, direction] = e.target.value.split(":");
                setFilters((prev) => ({ ...prev, page: 1, sortBy, direction }));
              }}
            >
              <option value="periodeAwal:DESC">Periode Awal Terbaru</option>
              <option value="periodeAwal:ASC">Periode Awal Terlama</option>
              <option value="persentase:DESC">Persentase Tertinggi</option>
              <option value="persentase:ASC">Persentase Terendah</option>
              <option value="karyawanNama:ASC">Nama (A-Z)</option>
            </select>
          </form>
        </div>

        {listError && (
          <div className="kondite-alert error" role="alert">
            {listError}
          </div>
        )}

        <div className="kondite-table-card">
          <div className="kondite-history-head">
            <span>NIK</span>
            <span>NAMA KARYAWAN</span>
            <span>PERIODE</span>
            <span>PERSENTASE</span>
            <span>CATATAN</span>
          </div>

          {loadingList ? (
            <div className="kondite-empty">Memuat data...</div>
          ) : records.length === 0 ? (
            <div className="kondite-empty">Tidak ada data kondite.</div>
          ) : (
            records.map((item) => (
              <div
                key={item.id}
                onClick={() => setSelectedDetailId(item.id)}
                className="kondite-history-row clickable"
              >
                <span className="kondite-muted">{item.karyawanNik}</span>
                <strong>{item.karyawanNama}</strong>
                <span className="kondite-muted">
                  {item.periodeAwal} – {item.periodeAkhir}
                </span>
                <span className="kondite-score-pill">
                  {formatPersen(item.persentase)}
                </span>
                <span className="kondite-muted">{item.catatan || "-"}</span>
              </div>
            ))
          )}
        </div>

        <div className="kondite-pagination">
          <span>
            Halaman {pageable.pageNumber} dari{" "}
            {Math.max(1, pageable.totalPages)} ({pageable.totalElements} data)
          </span>
          <div className="kondite-pagination-actions">
            <button
              type="button"
              disabled={filters.page <= 1 || loadingList}
              onClick={() =>
                setFilters((prev) => ({
                  ...prev,
                  page: Math.max(1, prev.page - 1),
                }))
              }
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={filters.page >= pageable.totalPages || loadingList}
              onClick={() =>
                setFilters((prev) => ({
                  ...prev,
                  page: Math.min(pageable.totalPages, prev.page + 1),
                }))
              }
            >
              Berikutnya
            </button>
          </div>
        </div>
      </Card>
    </div>
  );
}
