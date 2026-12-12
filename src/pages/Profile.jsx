import { useEffect, useRef, useState } from "react";
import { Camera, Check, Eye, EyeOff } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { ROLE_LABELS } from "../utils/rbac";
import {
  ambilProfilSaya,
  ubahFotoProfil,
  ubahKataSandi,
  ubahProfilSaya,
} from "../utils/profileApi";
import "./Profile.css";

function getInisial(nama) {
  if (!nama || typeof nama !== "string") return "U";

  const kataBersih = nama
    .replace(/\b(dr|prof|ir|hj|h|ns|apt|s\.?\w+|m\.?\w+)\b\.?/gi, " ")
    .replace(/[^a-zA-Z\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (kataBersih.length === 0) return "U";
  if (kataBersih.length === 1) {
    return kataBersih[0].slice(0, 2).toUpperCase();
  }

  return (
    kataBersih[0][0] + kataBersih[kataBersih.length - 1][0]
  ).toUpperCase();
}

export default function Profil() {
  const fileInputRef = useRef(null);
  const { currentUser, updateCurrentUser } = useAuth() || {};

  const roleLabel =
    ROLE_LABELS[currentUser?.role] || currentUser?.role || "Pengguna";

  const namaAkun = currentUser?.nama || currentUser?.username || "Pengguna";
  const usernameAkun = currentUser?.username || "";
  const nikAkun = currentUser?.nik || "";

  const [headerInfo, setHeaderInfo] = useState({
    namaLengkap: namaAkun,
    statusKepegawaian: currentUser?.statusKepegawaian || "",
    jabatan: currentUser?.jabatan || roleLabel,
    unitKerja: currentUser?.unitKerja || "",
    nik: nikAkun,
    fotoUrl: currentUser?.fotoUrl || null,
  });

  const [readOnlyInfo, setReadOnlyInfo] = useState({
    namaLengkap: namaAkun,
    username: usernameAkun,
    tanggalLahir: "",
    jenisKelamin: "",
  });

  const [formData, setFormData] = useState({
    email: "",
    noTelepon: "",
    alamatDomisili: "",
  });

  const [passwordForm, setPasswordForm] = useState({
    sandiSaatIni: "",
    sandiBaru: "",
    konfirmasiSandiBaru: "",
  });

  const [showPassword, setShowPassword] = useState({
    saatIni: false,
    baru: false,
    konfirmasi: false,
  });

  const [loading, setLoading] = useState(false);
  const [pesanStatus, setPesanStatus] = useState({ tipe: "", teks: "" });

  useEffect(() => {
    const namaAktif = currentUser?.nama || currentUser?.username || "Pengguna";
    const roleAktif =
      ROLE_LABELS[currentUser?.role] || currentUser?.role || "Pengguna";

    setHeaderInfo((prev) => ({
      ...prev,
      namaLengkap: namaAktif,
      jabatan: currentUser?.jabatan || roleAktif,
      unitKerja: currentUser?.unitKerja || prev.unitKerja,
      statusKepegawaian:
        currentUser?.statusKepegawaian || prev.statusKepegawaian,
      nik: currentUser?.nik || prev.nik,
      fotoUrl: currentUser?.fotoUrl || prev.fotoUrl,
    }));

    setReadOnlyInfo((prev) => ({
      ...prev,
      namaLengkap: namaAktif,
      username: currentUser?.username || prev.username,
    }));
  }, [currentUser]);

  useEffect(() => {
    let isMounted = true;

    const muatProfil = async () => {
      try {
        const res = await ambilProfilSaya();
        const data = res?.payload ?? res?.data ?? res;
        if (!isMounted || !data || typeof data !== "object") return;

        const namaResmi = data.namaLengkap || data.nama || namaAkun;
        const usernameResmi = data.username || usernameAkun;
        const nikResmi = data.nik || nikAkun;

        setHeaderInfo((prev) => ({
          ...prev,
          namaLengkap: namaResmi,
          statusKepegawaian: data.statusKepegawaian || prev.statusKepegawaian,
          jabatan: data.jabatan || prev.jabatan,
          unitKerja: data.unitKerja || data.unit || prev.unitKerja,
          nik: nikResmi,
          fotoUrl: data.fotoUrl || prev.fotoUrl,
        }));

        setReadOnlyInfo((prev) => ({
          ...prev,
          namaLengkap: namaResmi,
          username: usernameResmi,
          tanggalLahir: data.tanggalLahir || "",
          jenisKelamin: data.jenisKelamin || "",
        }));

        setFormData({
          email: data.email || "",
          noTelepon: data.noTelepon || data.noHp || "",
          alamatDomisili: data.alamatDomisili || data.alamat || "",
        });
      } catch {}
    };

    muatProfil();

    return () => {
      isMounted = false;
    };
  }, [namaAkun, usernameAkun, nikAkun]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordForm((prev) => ({ ...prev, [name]: value }));
  };

  const toggleVisibility = (field) => {
    setShowPassword((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const handlePilihFoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const previewUrl = URL.createObjectURL(file);
    setHeaderInfo((prev) => ({ ...prev, fotoUrl: previewUrl }));
    updateCurrentUser?.({ fotoUrl: previewUrl });

    try {
      const res = await ubahFotoProfil(file);
      const fotoServer = res?.payload?.fotoUrl || res?.fotoUrl || previewUrl;
      setHeaderInfo((prev) => ({ ...prev, fotoUrl: fotoServer }));
      updateCurrentUser?.({ fotoUrl: fotoServer });
      setPesanStatus({
        tipe: "sukses",
        teks: "Foto profil berhasil diperbarui.",
      });
    } catch (err) {
      setPesanStatus({
        tipe: "error",
        teks:
          err?.response?.data?.message ||
          "Gagal mengunggah foto profil ke server.",
      });
    }
  };

  const handleBatal = () => {
    setFormData({
      email: "",
      noTelepon: "",
      alamatDomisili: "",
    });
    setPasswordForm({
      sandiSaatIni: "",
      sandiBaru: "",
      konfirmasiSandiBaru: "",
    });
    setPesanStatus({ tipe: "", teks: "" });
  };

  const handleSimpan = async (e) => {
    e.preventDefault();
    setPesanStatus({ tipe: "", teks: "" });

    const inginUbahSandi =
      passwordForm.sandiSaatIni ||
      passwordForm.sandiBaru ||
      passwordForm.konfirmasiSandiBaru;

    if (inginUbahSandi) {
      if (!passwordForm.sandiSaatIni) {
        return setPesanStatus({
          tipe: "error",
          teks: "Masukkan kata sandi saat ini terlebih dahulu.",
        });
      }
      if (passwordForm.sandiBaru.length < 8) {
        return setPesanStatus({
          tipe: "error",
          teks: "Kata sandi baru minimal 8 karakter.",
        });
      }
      if (passwordForm.sandiBaru !== passwordForm.konfirmasiSandiBaru) {
        return setPesanStatus({
          tipe: "error",
          teks: "Konfirmasi sandi baru tidak sesuai.",
        });
      }
    }

    setLoading(true);
    try {
      await ubahProfilSaya(formData);
      if (inginUbahSandi) {
        await ubahKataSandi({
          oldPassword: passwordForm.sandiSaatIni,
          newPassword: passwordForm.sandiBaru,
        });
      }

      updateCurrentUser?.({
        email: formData.email || currentUser?.email,
      });

      setPasswordForm({
        sandiSaatIni: "",
        sandiBaru: "",
        konfirmasiSandiBaru: "",
      });
      setPesanStatus({
        tipe: "sukses",
        teks: "Perubahan profil berhasil disimpan.",
      });
    } catch (err) {
      setPesanStatus({
        tipe: "error",
        teks:
          err?.response?.data?.message || "Gagal menyimpan perubahan profil.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="profil-page-container">
      <h1 className="profil-page-title">Profil Saya</h1>

      {pesanStatus.teks && (
        <div className={`profil-alert profil-alert-${pesanStatus.tipe}`}>
          {pesanStatus.teks}
        </div>
      )}

      <form className="profil-card" onSubmit={handleSimpan}>
        <div className="profil-header-section">
          <div className="profil-identity-group">
            <div className="profil-avatar-box">
              {headerInfo.fotoUrl ? (
                <img
                  src={headerInfo.fotoUrl}
                  alt={headerInfo.namaLengkap}
                  className="profil-avatar-img"
                />
              ) : (
                <span>{getInisial(headerInfo.namaLengkap)}</span>
              )}
            </div>

            <div className="profil-identity-info">
              <div className="profil-name-row">
                <h2 className="profil-user-name">{headerInfo.namaLengkap}</h2>
                {headerInfo.statusKepegawaian && (
                  <span className="profil-badge-status">
                    {headerInfo.statusKepegawaian}
                  </span>
                )}
              </div>

              <p className="profil-sub-info">
                {headerInfo.jabatan}
                {headerInfo.unitKerja ? ` – ${headerInfo.unitKerja}` : ""}
              </p>

              {headerInfo.nik && (
                <p className="profil-sub-info">– NIK: {headerInfo.nik}</p>
              )}
            </div>
          </div>

          <div>
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              onChange={handlePilihFoto}
              hidden
            />
            <button
              type="button"
              className="btn-ubah-foto"
              onClick={() => fileInputRef.current?.click()}
            >
              <Camera size={16} />
              <span>Ubah Foto</span>
            </button>
          </div>
        </div>

        <hr className="profil-divider" />

        <div className="profil-form-section">
          <h3 className="profil-section-heading"> Data Pribadi</h3>

          <div className="profil-grid-2">
            <div className="profil-field">
              <label>NAMA LENGKAP & GELAR</label>
              <input
                type="text"
                value={readOnlyInfo.namaLengkap}
                placeholder="Nama lengkap & gelar"
                disabled
                className="input-readonly"
              />
            </div>

            <div className="profil-field">
              <label>USERNAME</label>
              <input
                type="text"
                value={readOnlyInfo.username}
                placeholder="Username / NIK"
                disabled
                className="input-readonly input-mono"
              />
            </div>

            <div className="profil-field">
              <label>TANGGAL LAHIR</label>
              <input
                type="text"
                value={readOnlyInfo.tanggalLahir}
                placeholder="Masukkan tanggal lahir"
                disabled
                className="input-readonly"
              />
            </div>

            <div className="profil-field">
              <label>JENIS KELAMIN</label>
              <input
                type="text"
                value={readOnlyInfo.jenisKelamin}
                placeholder="Masukkan jenis kelamin"
                disabled
                className="input-readonly"
              />
            </div>

            <div className="profil-field">
              <label>EMAIL</label>
              <input
                type="email"
                name="email"
                value={formData.email}
                placeholder="nama@pantirapih.or.id"
                onChange={handleInputChange}
                className="input-editable"
              />
            </div>

            <div className="profil-field">
              <label>NOMOR TELEPON / WA</label>
              <input
                type="text"
                name="noTelepon"
                value={formData.noTelepon}
                placeholder="+62 012345678"
                onChange={handleInputChange}
                className="input-editable input-mono"
              />
            </div>
          </div>

          <div className="profil-field profil-field-full">
            <label>ALAMAT DOMISILI</label>
            <input
              type="text"
              name="alamatDomisili"
              value={formData.alamatDomisili}
              placeholder="Masukkan alamat domisili lengkap"
              onChange={handleInputChange}
              className="input-editable"
            />
          </div>
        </div>

        <hr className="profil-divider" />

        <div className="profil-form-section">
          <h3 className="profil-section-heading">Perbarui Sandi</h3>

          <div className="profil-grid-3">
            <div className="profil-field">
              <label>KATA SANDI SAAT INI</label>
              <div className="password-input-wrapper">
                <input
                  type={showPassword.saatIni ? "text" : "password"}
                  name="sandiSaatIni"
                  placeholder="Masukkan kata sandi saat ini"
                  value={passwordForm.sandiSaatIni}
                  onChange={handlePasswordChange}
                  className="input-editable"
                />
                <button
                  type="button"
                  className="btn-eye-toggle"
                  onClick={() => toggleVisibility("saatIni")}
                  aria-label="Toggle sandi saat ini"
                >
                  {showPassword.saatIni ? (
                    <EyeOff size={16} />
                  ) : (
                    <Eye size={16} />
                  )}
                </button>
              </div>
            </div>

            <div className="profil-field">
              <label>KATA SANDI BARU</label>
              <div className="password-input-wrapper">
                <input
                  type={showPassword.baru ? "text" : "password"}
                  name="sandiBaru"
                  placeholder="Minimal 8 karakter"
                  value={passwordForm.sandiBaru}
                  onChange={handlePasswordChange}
                  className="input-editable"
                />
                <button
                  type="button"
                  className="btn-eye-toggle"
                  onClick={() => toggleVisibility("baru")}
                  aria-label="Toggle sandi baru"
                >
                  {showPassword.baru ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="profil-field">
              <label>KONFIRMASI SANDI BARU</label>
              <div className="password-input-wrapper">
                <input
                  type={showPassword.konfirmasi ? "text" : "password"}
                  name="konfirmasiSandiBaru"
                  placeholder="Ulangi kata sandi baru"
                  value={passwordForm.konfirmasiSandiBaru}
                  onChange={handlePasswordChange}
                  className="input-editable"
                />
                <button
                  type="button"
                  className="btn-eye-toggle"
                  onClick={() => toggleVisibility("konfirmasi")}
                  aria-label="Toggle konfirmasi sandi"
                >
                  {showPassword.konfirmasi ? (
                    <EyeOff size={16} />
                  ) : (
                    <Eye size={16} />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="profil-card-footer">
          <button
            type="button"
            className="btn-batal"
            onClick={handleBatal}
            disabled={loading}
          >
            Batal
          </button>
          <button type="submit" className="btn-simpan" disabled={loading}>
            <span>{loading ? "Menyimpan..." : "Simpan"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
