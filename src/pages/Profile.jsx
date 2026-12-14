import { useEffect, useRef, useState } from "react";
import { Camera, Eye, EyeOff } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { ROLE_LABELS } from "../utils/rbac";
import {
  ambilProfilSaya,
  ambilFotoProfil,
  ubahFotoProfil,
  ubahKataSandi,
  ubahProfilSaya,
  ubahUsername,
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

function sanitasiNoWa(nilai) {
  return String(nilai ?? "").replace(/[^0-9+\-()\s]/g, "");
}

function isValidGmail(email) {
  return /^[a-zA-Z0-9._%+-]+@gmail\.com$/i.test(String(email ?? "").trim());
}

export default function Profil() {
  const fileInputRef = useRef(null);
  const fotoServerUrlRef = useRef(null);
  const fotoPreviewUrlRef = useRef(null);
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
    fotoUrl: null,
  });

  const [readOnlyInfo, setReadOnlyInfo] = useState({
    namaLengkap: namaAkun,
  });

  const [usernameAwal, setUsernameAwal] = useState(usernameAkun);

  const [formData, setFormData] = useState({
    username: "",
    email: "",
    noTelepon: "",
    alamatDomisili: "",
  });

  const [pendingFotoFile, setPendingFotoFile] = useState(null);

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

  const revokeUrlAman = (url) => {
    if (url && url.startsWith("blob:")) {
      URL.revokeObjectURL(url);
    }
  };

  const setFotoServer = (nextUrl) => {
    if (fotoServerUrlRef.current && fotoServerUrlRef.current !== nextUrl) {
      revokeUrlAman(fotoServerUrlRef.current);
    }
    fotoServerUrlRef.current =
      nextUrl && nextUrl.startsWith("blob:") ? nextUrl : null;
    if (!fotoPreviewUrlRef.current) {
      setHeaderInfo((prev) => ({ ...prev, fotoUrl: nextUrl || null }));
    }
  };

  const setFotoPreview = (nextPreviewUrl) => {
    if (
      fotoPreviewUrlRef.current &&
      fotoPreviewUrlRef.current !== nextPreviewUrl
    ) {
      revokeUrlAman(fotoPreviewUrlRef.current);
    }
    fotoPreviewUrlRef.current =
      nextPreviewUrl && nextPreviewUrl.startsWith("blob:")
        ? nextPreviewUrl
        : null;

    setHeaderInfo((prev) => ({
      ...prev,
      fotoUrl: nextPreviewUrl || fotoServerUrlRef.current || null,
    }));
  };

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
    }));

    setReadOnlyInfo((prev) => ({
      ...prev,
      namaLengkap: namaAktif,
    }));
  }, [currentUser]);

  useEffect(() => {
    let isMounted = true;

    const muatProfilDanFoto = async () => {
      try {
        const profil = await ambilProfilSaya();
        const data = profil?.payload ?? profil?.data ?? profil;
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
        }));

        setReadOnlyInfo((prev) => ({
          ...prev,
          namaLengkap: namaResmi,
        }));

        setUsernameAwal(usernameResmi || "");

        setFormData({
          username: usernameResmi || "",
          email: data.email || "",
          noTelepon: sanitasiNoWa(data.noTelepon || data.noHp || ""),
          alamatDomisili: String(
            data.alamatDomisili || data.alamat || "",
          ).slice(0, 255),
        });

        if (data.adaFoto) {
          const objectUrl = await ambilFotoProfil();
          if (!isMounted) {
            revokeUrlAman(objectUrl);
            return;
          }
          setFotoServer(objectUrl);
          updateCurrentUser?.({ fotoUrl: objectUrl });
        } else {
          setFotoServer(null);
        }
      } catch {}
    };

    if (currentUser) {
      muatProfilDanFoto();
    }

    return () => {
      isMounted = false;
      revokeUrlAman(fotoPreviewUrlRef.current);
      revokeUrlAman(fotoServerUrlRef.current);
      fotoPreviewUrlRef.current = null;
      fotoServerUrlRef.current = null;
    };
  }, [currentUser?.id, namaAkun, usernameAkun, nikAkun]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    let nilaiBersih = value;

    if (name === "noTelepon") {
      nilaiBersih = sanitasiNoWa(value);
    } else if (name === "alamatDomisili") {
      nilaiBersih = value.slice(0, 255);
    }

    setFormData((prev) => ({ ...prev, [name]: nilaiBersih }));
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordForm((prev) => ({ ...prev, [name]: value }));
  };

  const toggleVisibility = (field) => {
    setShowPassword((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const handlePilihFoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPesanStatus({ tipe: "", teks: "" });
    const previewUrl = URL.createObjectURL(file);
    setPendingFotoFile(file);
    setFotoPreview(previewUrl);
    e.target.value = "";
  };

  const handleBatal = () => {
    setPendingFotoFile(null);
    setFotoPreview(null);
    setFormData({
      username: usernameAwal || "",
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

    const emailTrim = String(formData.email ?? "").trim();
    if (emailTrim && !isValidGmail(emailTrim)) {
      return setPesanStatus({
        tipe: "error",
        teks: "Email harus menggunakan alamat @gmail.com yang valid.",
      });
    }

    const alamatTrim = String(formData.alamatDomisili ?? "").trim();
    if (alamatTrim.length > 255) {
      return setPesanStatus({
        tipe: "error",
        teks: "Alamat domisili maksimal 255 karakter.",
      });
    }

    const { username: usernameInput, ...sisaProfil } = formData;
    const usernameTrim = String(usernameInput ?? "").trim();
    const inginUbahUsername =
      usernameTrim !== "" && usernameTrim !== String(usernameAwal ?? "").trim();

    if (inginUbahUsername) {
      if (usernameTrim.length < 3) {
        return setPesanStatus({
          tipe: "error",
          teks: "Username minimal 3 karakter.",
        });
      }
      if (!passwordForm.sandiSaatIni) {
        return setPesanStatus({
          tipe: "error",
          teks: "Masukkan kata sandi saat ini untuk mengubah username.",
        });
      }
    }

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

    const payloadProfil = Object.fromEntries(
      Object.entries(sisaProfil).filter(
        ([, val]) => String(val ?? "").trim() !== "",
      ),
    );

    setLoading(true);
    try {
      if (pendingFotoFile) {
        await ubahFotoProfil(pendingFotoFile);
        const fotoTerbaruUrl = await ambilFotoProfil();
        setPendingFotoFile(null);
        setFotoPreview(null);
        setFotoServer(fotoTerbaruUrl);
        updateCurrentUser?.({ fotoUrl: fotoTerbaruUrl });
      }

      if (Object.keys(payloadProfil).length > 0) {
        await ubahProfilSaya(payloadProfil);
      }

      if (inginUbahUsername) {
        await ubahUsername({
          usernameBaru: usernameTrim,
          password: passwordForm.sandiSaatIni,
        });
        setUsernameAwal(usernameTrim);
      }

      if (inginUbahSandi) {
        await ubahKataSandi({
          passwordLama: passwordForm.sandiSaatIni,
          passwordBaru: passwordForm.sandiBaru,
          konfirmasiPassword: passwordForm.konfirmasiSandiBaru,
        });
      }

      updateCurrentUser?.({
        ...(inginUbahUsername ? { username: usernameTrim } : {}),
        ...(payloadProfil.email ? { email: payloadProfil.email } : {}),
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
      console.error("Detail error simpan profil:", err?.response || err);
      const dataErr = err?.response?.data;
      const detailErr = Array.isArray(dataErr?.errorMessage)
        ? dataErr.errorMessage.join(", ")
        : "";
      setPesanStatus({
        tipe: "error",
        teks:
          detailErr || dataErr?.message || "Gagal menyimpan perubahan profil.",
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
          <h3 className="profil-section-heading">Data Pribadi</h3>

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
                name="username"
                value={formData.username}
                placeholder="Masukkan username (min. 3 karakter)"
                minLength={3}
                onChange={handleInputChange}
                className="input-editable input-mono"
              />
            </div>

            <div className="profil-field">
              <label>EMAIL</label>
              <input
                type="email"
                name="email"
                value={formData.email}
                placeholder="nama@gmail.com"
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
              placeholder="Masukkan alamat domisili terbaru (maks. 255 karakter)"
              maxLength={255}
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
                  aria-label="Sandi saat ini"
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
