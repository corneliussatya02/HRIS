import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import Card from "../components/Card";
import { useAuth } from "../context/AuthContext";
import { ambilKriteriaRekrutmen, ambilPosisi } from "../utils/masterApi";
import {
  ambilDetailPelamar,
  ambilPelamar,
  hapusPelamar,
  putuskanPelamar,
  simpanPenilaian,
  tambahPelamar,
  ubahPelamar,
  unduhCv,
} from "../utils/pelamarApi";
import "./Rekrutmen.css";

const MAX_CV_BYTES = 2 * 1024 * 1024;
const MAX_ALAMAT_CHARS = 250;
const MIN_TGL_LAHIR = "1995-01-01";
const MAX_TGL_LAHIR = "2008-12-31";
const MAX_PHONE_CHARS = 15;

const JENIS_KELAMIN_OPTIONS = [
  { value: "PEREMPUAN", label: "Perempuan" },
  { value: "LAKI_LAKI", label: "Laki-laki" },
];

const KUALIFIKASI_OPTIONS = [
  { value: "SESUAI", label: "Sesuai" },
  { value: "KURANG_SESUAI", label: "Kurang Sesuai" },
  { value: "TIDAK_SESUAI", label: "Tidak Sesuai" },
];

const PENAMPILAN_OPTIONS = [
  { value: "RAPI", label: "Rapi" },
  { value: "KURANG_RAPI", label: "Kurang Rapi" },
  { value: "TIDAK_RAPI", label: "Tidak Rapi" },
];

const INITIAL_FORM = {
  nama: "",
  posisiId: "",
  tanggalLahir: "",
  noTlp: "",
  asalUniversitas: "",
  jenisKelamin: "",
  alamat: "",
  kualifikasi: "",
  penampilan: "",
  keputusan: "",
  scores: {},
};

function sanitizePhoneInput(value = "") {
  const cleaned = String(value).replace(/[^0-9+\-()]/g, "");
  let digitCount = 0;
  let result = "";

  for (const ch of cleaned) {
    if (/\d/.test(ch)) {
      if (digitCount >= MAX_PHONE_CHARS) continue;
      digitCount += 1;
    }
    result += ch;
  }

  return result;
}

function isValidBirthYearRange(dateStr = "") {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const year = Number(dateStr.slice(0, 4));
  return year >= 1995 && year <= 2008;
}

function extractErrors(err) {
  const data = err?.response?.data;
  if (Array.isArray(data?.errorMessage) && data.errorMessage.length > 0) {
    return data.errorMessage;
  }
  if (data?.message) {
    return [data.message];
  }
  return [err?.message || "Terjadi kesalahan saat memproses permintaan."];
}

function renderStarsFromBintang(bintang = 0) {
  const count = Math.min(5, Math.max(0, Math.round(Number(bintang) || 0)));
  return "★".repeat(count) + "☆".repeat(5 - count);
}

function getStatusBadgeClass(status) {
  if (status === "DITERIMA") return "rek-badge is-accepted";
  if (status === "TIDAK_DITERIMA") return "rek-badge is-rejected";
  return "rek-badge is-process";
}

function formatStatusLabel(status) {
  if (status === "DITERIMA") return "Diterima";
  if (status === "TIDAK_DITERIMA") return "Tidak Diterima";
  return "Menunggu";
}

function formatEnumLabel(list, val) {
  return list.find((item) => item.value === val)?.label || val || "-";
}

function calculateAge(birthDateStr = "") {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDateStr)) return null;
  const [y, m, d] = birthDateStr.split("-").map(Number);
  const today = new Date();
  let age = today.getFullYear() - y;
  const monthDiff = today.getMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < d)) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}
function isSamePelamarData(a, b, isEditing = false) {
  if (!a || !b) return false;

  const sameNama =
    String(a.nama || "")
      .trim()
      .toLowerCase() ===
    String(b.nama || "")
      .trim()
      .toLowerCase();
  const samePosisi = Number(a.posisiId) === Number(b.posisiId);
  const sameTglLahir =
    String(a.tanggalLahir || "").trim() === String(b.tanggalLahir || "").trim();
  const sameJenisKelamin =
    String(a.jenisKelamin || "").trim() === String(b.jenisKelamin || "").trim();
  const sameUniv =
    String(a.asalUniversitas || "")
      .trim()
      .toLowerCase() ===
    String(b.asalUniversitas || "")
      .trim()
      .toLowerCase();
  const sameAlamat =
    String(a.alamat || "")
      .trim()
      .toLowerCase() ===
    String(b.alamat || "")
      .trim()
      .toLowerCase();
  const sameNoTlp =
    String(a.noTlp || "").trim() === String(b.noTlp || "").trim();

  if (!(sameNama && samePosisi && sameJenisKelamin && sameUniv && sameNoTlp)) {
    return false;
  }

  if (b.tanggalLahir && !sameTglLahir) return false;
  if (b.alamat && !sameAlamat) return false;

  if (isEditing && Number(a.id) === Number(b.id)) {
    return false;
  }

  return true;
}
function normalizeText(val = "") {
  return String(val || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function normalizePhone(val = "") {
  return String(val || "").replace(/\D/g, "");
}

function isDuplicatePelamar(candidate, existingItem, editingId = null) {
  if (!candidate || !existingItem) return false;

  if (editingId != null && Number(existingItem.id) === Number(editingId)) {
    return false;
  }

  const sameNama =
    normalizeText(candidate.nama) === normalizeText(existingItem.nama);
  const samePosisi =
    Number(candidate.posisiId) === Number(existingItem.posisiId);
  const sameUniv =
    normalizeText(candidate.asalUniversitas) ===
    normalizeText(existingItem.asalUniversitas);
  const sameNoTlp =
    normalizePhone(candidate.noTlp) !== "" &&
    normalizePhone(candidate.noTlp) === normalizePhone(existingItem.noTlp);

  return sameNama && samePosisi && sameUniv && sameNoTlp;
}
export default function Rekrutmen() {
  const [posisiList, setPosisiList] = useState([]);
  const [kriteriaList, setKriteriaList] = useState([]);

  const [pelamarList, setPelamarList] = useState([]);
  const [pageInfo, setPageInfo] = useState({
    pageNumber: 1,
    pageSize: 10,
    totalElements: 0,
    totalPages: 1,
  });
  const [tableLoading, setTableLoading] = useState(false);
  const [tableSearch, setTableSearch] = useState("");
  const [filterPosisiId, setFilterPosisiId] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [sortBy, setSortBy] = useState("id");
  const [direction, setDirection] = useState("DESC");

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [cvFile, setCvFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState([]);
  const [feedbackMsg, setFeedbackMsg] = useState("");

  const [expandedId, setExpandedId] = useState(null);
  const [detailCache, setDetailCache] = useState({});
  const [detailLoadingId, setDetailLoadingId] = useState(null);

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const fetchListPelamar = useCallback(
    async (pageOverride, signal) => {
      setTableLoading(true);
      try {
        const targetPage = pageOverride ?? pageInfo.pageNumber;
        const payload = await ambilPelamar(
          {
            page: targetPage,
            size: pageInfo.pageSize,
            sortBy,
            direction,
            search: tableSearch.trim() || undefined,
            status: filterStatus || undefined,
            posisiId: filterPosisiId ? Number(filterPosisiId) : undefined,
          },
          signal,
        );

        setPelamarList(payload?.content ?? []);
        setPageInfo((prev) => ({
          ...prev,
          pageNumber: payload?.pageable?.pageNumber ?? targetPage,
          pageSize: payload?.pageable?.pageSize ?? prev.pageSize,
          totalElements: payload?.pageable?.totalElements ?? 0,
          totalPages: payload?.pageable?.totalPages ?? 1,
        }));
      } catch (err) {
        if (err.code === "ERR_CANCELED" || err.name === "CanceledError") return;
        setFormErrors(extractErrors(err));
      } finally {
        if (!signal?.aborted) {
          setTableLoading(false);
        }
      }
    },
    [
      pageInfo.pageNumber,
      pageInfo.pageSize,
      sortBy,
      direction,
      tableSearch,
      filterStatus,
      filterPosisiId,
    ],
  );

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      ambilPosisi(controller.signal),
      ambilKriteriaRekrutmen(controller.signal),
    ])
      .then(([posisiData, kriteriaData]) => {
        if (controller.signal.aborted) return;
        const aktif = Array.isArray(posisiData) ? posisiData : [];
        const kriteria = Array.isArray(kriteriaData) ? kriteriaData : [];

        setPosisiList(aktif);
        setKriteriaList(kriteria);
      })
      .catch((err) => {
        if (err.code === "ERR_CANCELED" || err.name === "CanceledError") return;
        setFormErrors(extractErrors(err));
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchListPelamar(undefined, controller.signal);
    return () => controller.abort();
  }, [fetchListPelamar]);

  const skorMaksTotal = useMemo(() => {
    return kriteriaList.reduce((acc, k) => acc + (Number(k.nilaiMaks) || 0), 0);
  }, [kriteriaList]);

  const totalSkor = useMemo(() => {
    return kriteriaList.reduce((acc, k) => {
      const raw = form.scores[k.id];
      return acc + (raw === "" || raw === undefined ? 0 : Number(raw) || 0);
    }, 0);
  }, [kriteriaList, form.scores]);

  const bintangKonversi = useMemo(() => {
    if (!skorMaksTotal) return "0.0";
    return ((totalSkor * 5) / skorMaksTotal).toFixed(1);
  }, [totalSkor, skorMaksTotal]);

  const handleCvChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      setFormErrors(["Berkas CV wajib berformat PDF."]);
      e.target.value = "";
      return;
    }

    if (file.size > MAX_CV_BYTES) {
      setFormErrors(["Ukuran berkas CV maksimal 2 MB."]);
      e.target.value = "";
      return;
    }

    setFormErrors([]);
    setCvFile(file);
  };

  const handleScoreChange = (kriteria, rawValue) => {
    const digitsOnly = String(rawValue ?? "").replace(/\D/g, "");
    const minVal = Number(kriteria.nilaiMin ?? 0);
    const maxVal = Number(kriteria.nilaiMaks ?? 10);
    if (digitsOnly === "") {
      setForm((prev) => ({
        ...prev,
        scores: { ...prev.scores, [kriteria.id]: "" },
      }));
      return;
    }
    let parsed = Number(digitsOnly);
    if (parsed > maxVal) parsed = maxVal;
    if (parsed < minVal) parsed = minVal;

    setForm((prev) => ({
      ...prev,
      scores: { ...prev.scores, [kriteria.id]: String(parsed) },
    }));
  };

  const resetForm = () => {
    setEditingId(null);
    setCvFile(null);
    setForm(INITIAL_FORM);
  };

  const handleSelectEdit = async (id) => {
    setFormErrors([]);
    setFeedbackMsg("");
    try {
      const detail = await ambilDetailPelamar(id);
      setDetailCache((prev) => ({ ...prev, [id]: detail }));
      const r = detail?.ringkasan || {};
      const scoresMap = {};
      (detail?.nilai || []).forEach((n) => {
        scoresMap[n.kriteriaId] = String(n.nilai ?? "");
      });

      const validId = Number(r.id ?? id);
      setEditingId(Number.isNaN(validId) ? id : validId);
      setCvFile(null);
      setForm({
        nama: r.nama || "",
        posisiId: r.posisiId ? String(r.posisiId) : "",
        tanggalLahir: detail?.tanggalLahir || "",
        noTlp: sanitizePhoneInput(r.noTlp || ""),
        asalUniversitas: r.asalUniversitas || "",
        jenisKelamin: r.jenisKelamin || "",
        alamat: (detail?.alamat || "").slice(0, MAX_ALAMAT_CHARS),
        kualifikasi: r.kualifikasi || "",
        penampilan: r.penampilan || "",
        keputusan: "",
        scores: scoresMap,
      });
    } catch (err) {
      setFormErrors(extractErrors(err));
    }
  };

  const handleSimpan = async (e) => {
    e.preventDefault();
    setFormErrors([]);
    setFeedbackMsg("");

    const cleanPhone = sanitizePhoneInput(form.noTlp).trim();
    const cleanAlamat = form.alamat.trim().slice(0, MAX_ALAMAT_CHARS);

    const localErrors = [];
    if (!form.nama.trim()) localErrors.push("Nama pelamar wajib diisi.");
    if (!form.tanggalLahir) {
      localErrors.push("Tanggal lahir wajib diisi.");
    } else if (!isValidBirthYearRange(form.tanggalLahir)) {
      localErrors.push(
        "Tahun tanggal lahir harus di antara tahun 1995 sampai 2008.",
      );
    }
    if (!form.jenisKelamin) localErrors.push("Jenis kelamin wajib dipilih.");
    if (!form.posisiId) localErrors.push("Posisi wajib dipilih.");
    if (!form.asalUniversitas.trim())
      localErrors.push("Asal universitas wajib diisi.");
    if (!cleanAlamat) localErrors.push("Alamat wajib diisi.");
    if (!cleanPhone) localErrors.push("Nomor telepon wajib diisi.");
    if (!/^[0-9+\-()]+$/.test(cleanPhone)) {
      localErrors.push(
        "Nomor telepon hanya boleh berisi angka dan karakter - + ( ).",
      );
    }
    const totalDigits = cleanPhone.replace(/\D/g, "").length;
    if (totalDigits > MAX_PHONE_CHARS || cleanPhone.length > MAX_PHONE_CHARS) {
      localErrors.push(
        `Nomor telepon / WhatsApp maksimal ${MAX_PHONE_CHARS} digit.`,
      );
    }
    if (!editingId && !cvFile)
      localErrors.push("Berkas CV (PDF) wajib diunggah.");

    if (localErrors.length > 0) {
      setFormErrors(localErrors);
      return;
    }

    const payloadPelamar = {
      nama: form.nama.trim(),
      tanggalLahir: form.tanggalLahir,
      jenisKelamin: form.jenisKelamin,
      posisiId: Number(form.posisiId),
      asalUniversitas: form.asalUniversitas.trim(),
      alamat: cleanAlamat,
      noTlp: cleanPhone,
    };

    let isDuplicate = pelamarList.some((item) =>
      isDuplicatePelamar(payloadPelamar, item, editingId),
    );

    if (!isDuplicate) {
      try {
        const searchRes = await ambilPelamar({
          page: 1,
          size: 20,
          search: payloadPelamar.nama,
          posisiId: payloadPelamar.posisiId,
        });
        const candidates = searchRes?.content ?? [];
        isDuplicate = candidates.some((item) =>
          isDuplicatePelamar(payloadPelamar, item, editingId),
        );
      } catch {}
    }

    if (isDuplicate) {
      const msg = "Gagal Simpan Data Pelamar. Duplikat Ditemukan.";
      setFeedbackMsg("");
      setFormErrors([msg]);
      window.alert(msg);
      return;
    }

    const hasAnyScore = kriteriaList.some(
      (k) => form.scores[k.id] !== "" && form.scores[k.id] !== undefined,
    );
    const allScoresFilled =
      kriteriaList.length > 0 &&
      kriteriaList.every(
        (k) => form.scores[k.id] !== "" && form.scores[k.id] !== undefined,
      );

    setSubmitting(true);
    try {
      let targetId = editingId;

      if (editingId) {
        await ubahPelamar(editingId, payloadPelamar);
      } else {
        const created = await tambahPelamar(payloadPelamar, cvFile);
        targetId = created?.id;
      }

      if (targetId && (hasAnyScore || form.kualifikasi || form.penampilan)) {
        if (!allScoresFilled || !form.kualifikasi || !form.penampilan) {
          setFormErrors([
            "Untuk menyimpan penilaian, lengkapi kualifikasi, penampilan, dan seluruh kriteria penilaian.",
          ]);
          await fetchListPelamar(editingId ? pageInfo.pageNumber : 1);
          return;
        }

        await simpanPenilaian(targetId, {
          kualifikasi: form.kualifikasi,
          penampilan: form.penampilan,
          nilai: kriteriaList.map((k) => ({
            kriteriaId: k.id,
            nilai: Number(form.scores[k.id]),
          })),
        });
      }

      if (
        canDecide &&
        targetId &&
        (form.keputusan === "DITERIMA" || form.keputusan === "TIDAK_DITERIMA")
      ) {
        const confirmed = window.confirm(
          `Keputusan "${formatStatusLabel(form.keputusan)}" cek kembali karena tidak dapat dibatalkan. Lanjutkan?`,
        );
        if (confirmed) {
          const resKeputusan = await putuskanPelamar(targetId, form.keputusan);
          setFeedbackMsg(
            resKeputusan?.message || "Keputusan pelamar berhasil disimpan.",
          );
        }
      } else {
        setFeedbackMsg(
          editingId ? "Berhasil diperbarui." : "Berhasil disimpan.",
        );
      }

      if (targetId) {
        setDetailCache((prev) => {
          const next = { ...prev };
          delete next[targetId];
          return next;
        });
      }

      resetForm();
      await fetchListPelamar(editingId ? pageInfo.pageNumber : 1);
    } catch (err) {
      setFormErrors(extractErrors(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleDetail = async (id) => {
    if (expandedId === id) {
      setExpandedId(null);
      return;
    }

    setExpandedId(id);
    setFormErrors([]);

    if (detailCache[id]) {
      return;
    }

    setDetailLoadingId(id);
    try {
      const detail = await ambilDetailPelamar(id);
      setDetailCache((prev) => ({ ...prev, [id]: detail }));
    } catch (err) {
      setFormErrors(extractErrors(err));
      setExpandedId(null);
    } finally {
      setDetailLoadingId(null);
    }
  };
  const auth = useAuth() || {};
  const storedSession = JSON.parse(
    localStorage.getItem("hris_rspr_session") || "{}",
  );
  const activeUser = auth.currentUser || storedSession;
  const normalizedRole = String(activeUser?.role || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

  const canDecide = normalizedRole === "kepala_sdm";
  const handleHapus = async (item) => {
    const confirmed = window.confirm(`Hapus data pelamar "${item.nama}"?`);
    if (!confirmed) return;

    setFormErrors([]);
    setFeedbackMsg("");
    try {
      await hapusPelamar(item.id);
      if (expandedId === item.id) {
        setExpandedId(null);
      }
      setDetailCache((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      setFeedbackMsg(`Pelamar "${item.nama}" berhasil dihapus.`);
      await fetchListPelamar(pageInfo.pageNumber);
    } catch (err) {
      setFormErrors(extractErrors(err));
    }
  };

  return (
    <form className="rek-page" onSubmit={handleSimpan}>
      <div className="rek-header">
        <div>
          <h1>Rekrutmen &amp; Penilaian Pelamar</h1>
          <p>
            Pengelolaan berkas dan formulir evaluasi kandidat RS Panti Rapih
          </p>
        </div>
        {feedbackMsg && <div className="rek-alert">{feedbackMsg}</div>}
      </div>

      {formErrors.length > 0 && (
        <div className="rek-alert" role="alert">
          {formErrors.map((msg, idx) => (
            <div key={idx}>{msg}</div>
          ))}
        </div>
      )}

      <div className="rek-main-grid">
        <div className="rek-left-col">
          <Card className="rek-card">
            <div className="rek-card-title-row">
              <h2>Data Diri Pelamar</h2>
              <span className="rek-meta-note">
                {editingId ? `Mode Edit` : "Wajib diisi"}
              </span>
            </div>
            <div className="rek-form-grid">
              <div className="rek-field">
                <label htmlFor="rek-nama">Nama Lengkap &amp; Gelar</label>
                <input
                  id="rek-nama"
                  type="text"
                  maxLength={150}
                  placeholder="Masukkan Nama dan Gelar"
                  value={form.nama}
                  onChange={(e) => updateField("nama", e.target.value)}
                  required
                />
              </div>

              <div className="rek-field">
                <label htmlFor="rek-posisi">Posisi yang Dilamar</label>
                <select
                  id="rek-posisi"
                  className="rek-select"
                  value={form.posisiId}
                  onChange={(e) => updateField("posisiId", e.target.value)}
                  required
                >
                  <option value="">Pilih Posisi</option>
                  {posisiList.map((posisi) => (
                    <option key={posisi.id} value={String(posisi.id)}>
                      {posisi.nama}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rek-field">
                <label htmlFor="rek-tgl-lahir">Tanggal Lahir</label>
                <input
                  id="rek-tgl-lahir"
                  type="date"
                  min={MIN_TGL_LAHIR}
                  max={MAX_TGL_LAHIR}
                  value={form.tanggalLahir}
                  onChange={(e) => updateField("tanggalLahir", e.target.value)}
                  required
                />
              </div>

              <div className="rek-field">
                <label htmlFor="rek-telepon">Nomor Telepon / WhatsApp</label>
                <input
                  id="rek-telepon"
                  type="tel"
                  inputMode="tel"
                  maxLength={MAX_PHONE_CHARS}
                  placeholder="081234567890 / +6281234567890"
                  value={form.noTlp}
                  onChange={(e) =>
                    updateField("noTlp", sanitizePhoneInput(e.target.value))
                  }
                  required
                />
              </div>

              <div className="rek-field">
                <label htmlFor="rek-univ">Asal Universitas / Institusi</label>
                <input
                  id="rek-univ"
                  type="text"
                  maxLength={150}
                  placeholder="Masukkan nama universitas atau institusi pendidikan"
                  value={form.asalUniversitas}
                  onChange={(e) =>
                    updateField("asalUniversitas", e.target.value)
                  }
                  required
                />
              </div>

              <div className="rek-field">
                <span className="rek-field-label">Jenis Kelamin</span>
                <div className="rek-seg-group">
                  {JENIS_KELAMIN_OPTIONS.map((jk) => (
                    <button
                      key={jk.value}
                      type="button"
                      className={`rek-seg-btn ${
                        form.jenisKelamin === jk.value ? "is-active" : ""
                      }`}
                      onClick={() => updateField("jenisKelamin", jk.value)}
                    >
                      {jk.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="rek-field rek-field-spaced">
              <div className="rek-label-with-counter">
                <label htmlFor="rek-alamat">Alamat Domisili Saat Ini</label>
                <span className="rek-char-counter">
                  {form.alamat.length} / {MAX_ALAMAT_CHARS} karakter
                </span>
              </div>
              <input
                id="rek-alamat"
                type="text"
                maxLength={MAX_ALAMAT_CHARS}
                className="rek-alamat-compact"
                placeholder="Masukkan alamat domisili saat ini"
                value={form.alamat}
                onChange={(e) =>
                  updateField(
                    "alamat",
                    e.target.value.slice(0, MAX_ALAMAT_CHARS),
                  )
                }
                required
              />
            </div>
            <div className="rek-field rek-field-spaced">
              <div className="rek-cv-inline-box">
                <div className="rek-cv-inline-head">
                  <span className="rek-field-label">Berkas CV Pelamar</span>
                  <span className="rek-meta-note">Maks 2 MB</span>
                </div>
                <label className="rek-dropzone rek-dropzone-compact">
                  <input
                    type="file"
                    accept=".pdf,application/pdf"
                    disabled={Boolean(editingId)}
                    onChange={handleCvChange}
                    className="rek-file-input"
                  />
                  <span>
                    {editingId
                      ? "CV tidak dapat diubah saat mengedit data pelamar"
                      : cvFile
                        ? `Berkas terpilih: ${cvFile.name}`
                        : "Unggah berkas CV PDF di sini"}
                  </span>
                  <span>Format dokumen PDF (maksimal 2 MB)</span>
                </label>
              </div>
            </div>
            <div className="rek-screening-grid">
              <div className="rek-screening-box">
                <div className="rek-screening-head">
                  <span>Penilaian Kualifikasi Berkas</span>
                  <small>Screening 1</small>
                </div>
                <div className="rek-mini-btn-group">
                  {KUALIFIKASI_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`rek-mini-btn ${
                        form.kualifikasi === opt.value ? "is-active" : ""
                      }`}
                      onClick={() => updateField("kualifikasi", opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rek-screening-box">
                <div className="rek-screening-head">
                  <span>Kerapian &amp; Penampilan</span>
                  <small>Wawancara Fisik</small>
                </div>
                <div className="rek-mini-btn-group">
                  {PENAMPILAN_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`rek-mini-btn ${
                        form.penampilan === opt.value ? "is-active" : ""
                      }`}
                      onClick={() => updateField("penampilan", opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </Card>
        </div>

        <div className="rek-right-col">
          <Card className="rek-card">
            <div className="rek-card-title-row">
              <h2>Matriks Penilaian</h2>
              <span className="rek-meta-note"> Skor 1-10</span>
            </div>
            <div className="rek-matrix-list">
              {kriteriaList.map((kriteria) => {
                const val = form.scores[kriteria.id] ?? "";
                const minVal = kriteria.nilaiMin ?? 0;
                const maxVal = kriteria.nilaiMaks ?? 10;

                return (
                  <div key={kriteria.id} className="rek-matrix-item">
                    <div className="rek-matrix-info">
                      <strong>
                        {kriteria.urutan ? `${kriteria.urutan}. ` : ""}
                        {kriteria.nama}
                      </strong>
                      <span>
                        Rentang nilai {minVal} – {maxVal}
                      </span>
                    </div>

                    <div className="rek-score-input-wrap">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={3}
                        placeholder={`${minVal}–${maxVal}`}
                        aria-label={`Skor ${kriteria.nama}`}
                        className="rek-score-input"
                        value={val}
                        onChange={(e) =>
                          handleScoreChange(kriteria, e.target.value)
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>{" "}
            {canDecide && (
              <div className="rek-decision-box">
                <span className="rek-field-label">KEPUTUSAN AKHIR</span>
                <div className="rek-decision-options">
                  {[
                    { value: "DITERIMA", label: "Diterima" },
                    { value: "TIDAK_DITERIMA", label: "Tidak Diterima" },
                  ].map((opsi) => (
                    <label
                      key={opsi.value}
                      className={`rek-radio-card ${
                        form.keputusan === opsi.value ? "is-selected" : ""
                      }`}
                    >
                      <input
                        type="radio"
                        name="keputusan"
                        value={opsi.value}
                        checked={form.keputusan === opsi.value}
                        onChange={() =>
                          updateField(
                            "keputusan",
                            form.keputusan === opsi.value ? "" : opsi.value,
                          )
                        }
                      />
                      <span>{opsi.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
            <div className="rek-score-summary">
              <div>
                <span className="rek-summary-label">Total Skor</span>
                <div className="rek-total-score">
                  <strong>{totalSkor}</strong>
                  <span>/ {skorMaksTotal}</span>
                </div>
              </div>

              <div className="rek-star-box">
                <span className="rek-summary-label">Konversi Bintang</span>
                <div className="rek-star-row">
                  <span className="rek-stars">
                    {renderStarsFromBintang(bintangKonversi)}
                  </span>
                  <strong>{bintangKonversi}</strong>
                </div>
              </div>
            </div>
            <div className={editingId ? "rek-edit-actions-row" : ""}>
              <button
                type="submit"
                className="rek-submit-btn"
                disabled={submitting}
              >
                {submitting
                  ? "Menyimpan..."
                  : editingId
                    ? "Perbarui"
                    : "Simpan"}
              </button>
              {editingId && (
                <button
                  type="button"
                  className="rek-cancel-edit-btn"
                  disabled={submitting}
                  onClick={resetForm}
                >
                  Batal
                </button>
              )}
            </div>
          </Card>
        </div>
      </div>

      <Card className="rek-card">
        <div className="rek-table-toolbar">
          <div>
            <h2>Daftar Kandidat Terdaftar &amp; Riwayat Evaluasi</h2>
            <p>Rekrutmen – RS Panti Rapih Yogyakarta</p>
          </div>

          <div className="rek-toolbar-actions">
            <input
              type="text"
              placeholder="Cari nama kandidat..."
              value={tableSearch}
              onChange={(e) => {
                setTableSearch(e.target.value);
                setPageInfo((p) => ({ ...p, pageNumber: 1 }));
              }}
              className="rek-filter-input"
            />

            <select
              value={filterPosisiId}
              onChange={(e) => {
                setFilterPosisiId(e.target.value);
                setPageInfo((p) => ({ ...p, pageNumber: 1 }));
              }}
              className="rek-filter-select"
              aria-label="Filter Posisi"
            >
              <option value="">Semua Posisi</option>
              {posisiList.map((pos) => (
                <option key={pos.id} value={String(pos.id)}>
                  {pos.nama}
                </option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value);
                setPageInfo((p) => ({ ...p, pageNumber: 1 }));
              }}
              className="rek-filter-select"
              aria-label="Filter Status"
            >
              <option value="">Semua Status</option>
              <option value="MENUNGGU">Menunggu</option>
              <option value="DITERIMA">Diterima</option>
              <option value="TIDAK_DITERIMA">Tidak Diterima</option>
            </select>

            <select
              value={`${sortBy}:${direction}`}
              onChange={(e) => {
                const [nextSort, nextDir] = e.target.value.split(":");
                setSortBy(nextSort);
                setDirection(nextDir);
              }}
              className="rek-filter-select"
              aria-label="Urutkan"
            >
              <option value="id:DESC">Terbaru</option>
              <option value="nama:ASC">Nama (A–Z)</option>
              <option value="tanggalDaftar:DESC">Tanggal Daftar Terbaru</option>
              <option value="skor:DESC">Skor Tertinggi</option>
              <option value="status:ASC">Status</option>
            </select>
          </div>
        </div>

        <div className="rek-table-wrap">
          <table className="rek-table">
            <thead>
              <tr>
                <th>NAMA PELAMAR</th>
                <th>POSISI DILAMAR</th>
                <th>ASAL KAMPUS</th>
                <th>KUALIFIKASI</th>
                <th>PENAMPILAN</th>
                <th>SKOR / BINTANG</th>
                <th>STATUS</th>
                <th>AKSI</th>
              </tr>
            </thead>
            <tbody>
              {tableLoading ? (
                <tr>
                  <td colSpan={8} className="rek-empty-td">
                    Memuat data pelamar...
                  </td>
                </tr>
              ) : pelamarList.length === 0 ? (
                <tr>
                  <td colSpan={8} className="rek-empty-td">
                    Tidak ada data kandidat sesuai filter.
                  </td>
                </tr>
              ) : (
                pelamarList.map((item) => {
                  const isMenunggu = item.statusLamaran === "MENUNGGU";
                  const canDelete = item.statusLamaran !== "DITERIMA";
                  const isExpanded = expandedId === item.id;
                  const rowDetail = detailCache[item.id];
                  const r = rowDetail?.ringkasan || item;
                  const age = calculateAge(rowDetail?.tanggalLahir);

                  return (
                    <Fragment key={item.id}>
                      <tr className={isExpanded ? "is-expanded-parent" : ""}>
                        <td>
                          <div className="rek-pelamar-cell">
                            <strong>{item.nama}</strong>
                            <span>{item.noTlp}</span>
                          </div>
                        </td>
                        <td>
                          <span className="rek-pos-pill">
                            {item.posisiNama}
                          </span>
                        </td>
                        <td>{item.asalUniversitas}</td>
                        <td>
                          {formatEnumLabel(
                            KUALIFIKASI_OPTIONS,
                            item.kualifikasi,
                          )}
                        </td>
                        <td>
                          {formatEnumLabel(PENAMPILAN_OPTIONS, item.penampilan)}
                        </td>
                        <td>
                          <div className="rek-skor-cell">
                            <strong>
                              {item.totalSkor ?? 0}/{item.skorMaks ?? 0}
                            </strong>
                            <span className="rek-stars-sm">
                              {renderStarsFromBintang(item.bintang)}
                            </span>
                          </div>
                        </td>
                        <td>
                          <span
                            className={getStatusBadgeClass(item.statusLamaran)}
                          >
                            {formatStatusLabel(item.statusLamaran)}
                          </span>
                        </td>
                        <td>
                          <div className="rek-row-actions">
                            <button
                              type="button"
                              className={`rek-view-btn ${isExpanded ? "is-active" : ""}`}
                              onClick={() => handleToggleDetail(item.id)}
                            >
                              {isExpanded ? "Tutup" : "Detail"}
                            </button>
                            {isMenunggu && (
                              <button
                                type="button"
                                className="rek-view-btn"
                                onClick={() => handleSelectEdit(item.id)}
                              >
                                Ubah
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                className="rek-view-btn"
                                onClick={() => handleHapus(item)}
                              >
                                Hapus
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="rek-expand-row">
                          <td colSpan={8} className="rek-expand-cell">
                            {detailLoadingId === item.id ? (
                              <div className="rek-expand-box">
                                Memuat rincian...
                              </div>
                            ) : (
                              <div className="rek-expand-box">
                                <div className="rek-expand-top">
                                  <strong>
                                    Detail Kandidat: {r.nama || item.nama}
                                  </strong>
                                </div>

                                <div className="rek-expand-line">
                                  <span>
                                    <strong>Tanggal Lahir:</strong>{" "}
                                    {rowDetail?.tanggalLahir || "-"}
                                    {age !== null ? ` (${age} th)` : ""}
                                  </span>
                                  <span>
                                    <strong>Jenis Kelamin:</strong>{" "}
                                    {formatEnumLabel(
                                      JENIS_KELAMIN_OPTIONS,
                                      r.jenisKelamin || item.jenisKelamin,
                                    )}
                                  </span>
                                  <span>
                                    <strong>Telepon:</strong>{" "}
                                    {r.noTlp || item.noTlp || "-"}
                                  </span>
                                  <span>
                                    <strong>Asal Kampus:</strong>{" "}
                                    {r.asalUniversitas ||
                                      item.asalUniversitas ||
                                      "-"}
                                  </span>
                                  <span>
                                    <strong>Alamat Domisili:</strong>{" "}
                                    {rowDetail?.alamat || "-"}
                                  </span>
                                </div>

                                {Array.isArray(rowDetail?.nilai) &&
                                  rowDetail.nilai.length > 0 && (
                                    <div className="rek-expand-scores">
                                      <strong>Rincian Nilai:</strong>
                                      <ul className="rek-expand-score-list">
                                        {rowDetail.nilai.map((n, i) => (
                                          <li key={n.kriteriaId ?? i}>
                                            {n.kriteriaNama ||
                                              `Kriteria #${n.kriteriaId}`}{" "}
                                            : <strong>{n.nilai}</strong>
                                          </li>
                                        ))}
                                      </ul>
                                    </div>
                                  )}

                                <div className="rek-expand-cv">
                                  <span>
                                    <strong>Berkas CV:</strong>{" "}
                                    {rowDetail?.cvNamaFile ||
                                      rowDetail?.namaFileCv ||
                                      "CV Pelamar.pdf"}
                                  </span>
                                  <button
                                    type="button"
                                    className="rek-view-btn"
                                    onClick={() => unduhCv(item.id)}
                                  >
                                    Unduh CV
                                  </button>
                                </div>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="rek-table-footer">
          <span>
            Halaman {pageInfo.pageNumber} dari {pageInfo.totalPages} - Total{" "}
            {pageInfo.totalElements} pelamar
          </span>
          <div className="rek-pagination-actions">
            <button
              type="button"
              className="rek-view-btn"
              disabled={pageInfo.pageNumber <= 1 || tableLoading}
              onClick={() =>
                setPageInfo((prev) => ({
                  ...prev,
                  pageNumber: Math.max(1, prev.pageNumber - 1),
                }))
              }
            >
              Sebelumnya
            </button>
            <button
              type="button"
              className="rek-view-btn"
              disabled={
                pageInfo.pageNumber >= pageInfo.totalPages || tableLoading
              }
              onClick={() =>
                setPageInfo((prev) => ({
                  ...prev,
                  pageNumber: Math.min(prev.totalPages, prev.pageNumber + 1),
                }))
              }
            >
              Berikutnya
            </button>
          </div>
        </div>
      </Card>
    </form>
  );
}
