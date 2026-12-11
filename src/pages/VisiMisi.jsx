import { useEffect, useState } from "react";
import Card from "../components/Card";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";
import {
  ambilVisi,
  ambilMisi,
  ubahVisi,
  tambahMisi,
  ubahMisi,
  ambilNilai,
  ubahNilai,
} from "../utils/visimisiApi";
import "./VisiMisi.css";

const MAKS_KARAKTER = 1000;
const MIN_KARAKTER_VISI_MISI = 100;
const MIN_KARAKTER_NILAI = 50;

const ALLOWED_EDIT_ROLES = [
  "admin",
  "administrator",
  "admin hris",
  "kepala sdm",
  "kepala_sdm",
];

function formatNomorMisi(index) {
  return `${String(index + 1).padStart(2, "0")}.`;
}

function ambilPesanError(err) {
  const errorList = err?.response?.data?.errorMessage;
  if (Array.isArray(errorList) && errorList.length > 0) {
    return errorList[0];
  }
  return (
    err?.response?.data?.message ||
    err?.message ||
    "Terjadi kesalahan saat memproses data"
  );
}

function punyaAksi(menu, kode, aksi) {
  const item = menu.find((m) => m.kode === kode);
  return Array.isArray(item?.aksi) ? item.aksi.includes(aksi) : false;
}

export default function VisiMisi({ currentUser: currentUserProp }) {
  const auth = useAuth() || {};
  const storedSession = JSON.parse(
    localStorage.getItem("hris_rspr_session") || "{}",
  );

  const activeUser = currentUserProp || auth.currentUser || storedSession;
  const userRole = String(activeUser?.role || "").toLowerCase();
  const isRoleAdminOrSdm = ALLOWED_EDIT_ROLES.includes(userRole);

  const [menu, setMenu] = useState([]);
  const [judulHalaman, setJudulHalaman] = useState("Visi & Misi");
  const [visi, setVisi] = useState("");
  const [misiItems, setMisiItems] = useState([]);
  const [nilaiItems, setNilaiItems] = useState([]);

  const [draftVisi, setDraftVisi] = useState("");
  const [draftMisi, setDraftMisi] = useState([]);
  const [draftNilai, setDraftNilai] = useState([]);
  const [misiBaru, setMisiBaru] = useState("");

  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState("");

  const bolehU = isRoleAdminOrSdm || punyaAksi(menu, "HRIS_PROFIL", "U");
  const bolehC =
    ["admin", "administrator", "admin hris"].includes(userRole) ||
    punyaAksi(menu, "HRIS_PROFIL", "C");
  const canEdit = bolehU || bolehC;

  async function muatDataVisiMisi() {
    const [dataVisi, dataMisi, dataNilai] = await Promise.all([
      ambilVisi(),
      ambilMisi(),
      ambilNilai(),
    ]);

    const teksVisi = dataVisi?.visi ?? "";
    const daftarMisi = Array.isArray(dataMisi)
      ? dataMisi.map((item, idx) => ({
          id: item.id,
          urutan: item.urutan,
          number: formatNomorMisi(idx),
          title: item.isi ?? "",
        }))
      : [];

    const daftarNilai = Array.isArray(dataNilai)
      ? dataNilai.map((item, idx) => ({
          id: item.id ?? idx + 1,
          urutan: item.urutan ?? idx + 1,
          code: item.inisial ?? String(idx + 1).padStart(2, "0"),
          title: item.nama ?? "",
          description: item.deskripsi ?? "",
        }))
      : [];

    if (dataVisi?.nama) {
      setJudulHalaman(dataVisi.nama);
    }
    setVisi(teksVisi);
    setMisiItems(daftarMisi);
    setNilaiItems(daftarNilai);

    setDraftVisi(teksVisi);
    setDraftMisi(daftarMisi.map((m) => ({ ...m })));
    setDraftNilai(daftarNilai.map((n) => ({ ...n })));
  }

  useEffect(() => {
    let aktif = true;
    setLoading(true);
    setError("");

    Promise.all([
      muatDataVisiMisi(),
      api
        .get("/api/auth/menu")
        .then((res) => res.data?.payload ?? [])
        .catch(() => []),
    ])
      .then(([, dataMenu]) => {
        if (!aktif) return;
        setMenu(Array.isArray(dataMenu) ? dataMenu : []);
      })
      .catch((err) => {
        if (!aktif) return;
        setError(ambilPesanError(err));
      })
      .finally(() => {
        if (aktif) setLoading(false);
      });

    return () => {
      aktif = false;
    };
  }, []);

  async function jalankanAksi(aksiFn) {
    setSibuk(true);
    setError("");
    try {
      await aksiFn();
      await muatDataVisiMisi();
      return true;
    } catch (err) {
      setError(ambilPesanError(err));
      if ([404, 409].includes(err?.response?.status)) {
        await muatDataVisiMisi().catch(() => {});
      }
      return false;
    } finally {
      setSibuk(false);
    }
  }

  const handleStartEdit = () => {
    setError("");
    setDraftVisi(visi);
    setDraftMisi(misiItems.map((item) => ({ ...item })));
    setDraftNilai(nilaiItems.map((item) => ({ ...item })));
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setError("");
    setMisiBaru("");
    setIsEditing(false);
  };

  const handleSaveEdit = async () => {
    if (bolehU) {
      const visiTrimmed = draftVisi.trim();
      if (!visiTrimmed) {
        setError("Visi tidak boleh kosong");
        return;
      }
      if (visiTrimmed.length < MIN_KARAKTER_VISI_MISI) {
        setError(`Visi minimal ${MIN_KARAKTER_VISI_MISI} karakter.`);
        return;
      }

      for (let i = 0; i < draftMisi.length; i += 1) {
        const item = draftMisi[i];
        const asli = misiItems.find((m) => m.id === item.id);
        const misiTrimmed = String(item.title || "").trim();
        if (asli && item.title !== asli.title) {
          if (!misiTrimmed) {
            setError(`Misi nomor ${formatNomorMisi(i)} tidak boleh kosong.`);
            return;
          }
          if (misiTrimmed.length < MIN_KARAKTER_VISI_MISI) {
            setError(
              `Misi nomor ${formatNomorMisi(i)} minimal ${MIN_KARAKTER_VISI_MISI}.`,
            );
            return;
          }
        }
      }

      for (let i = 0; i < draftNilai.length; i += 1) {
        const item = draftNilai[i];
        const asli = nilaiItems.find((n) => n.id === item.id);
        const judulTrimmed = String(item.title || "").trim();
        const deskripsiTrimmed = String(item.description || "").trim();
        const adaPerubahan =
          asli &&
          (item.title !== asli.title || item.description !== asli.description);

        if (adaPerubahan) {
          if (!judulTrimmed || !deskripsiTrimmed) {
            setError(`Minimal Deskripsi Nilai I–CARE (${item.code}).`);
            return;
          }
          if (
            judulTrimmed.length < MIN_KARAKTER_NILAI ||
            deskripsiTrimmed.length < MIN_KARAKTER_NILAI
          ) {
            setError(
              `Deskripsi Nilai I–CARE (${item.code}) minimal ${MIN_KARAKTER_NILAI} karakter.`,
            );
            return;
          }
        }
      }
    }

    if (
      bolehC &&
      misiBaru.trim() &&
      misiBaru.trim().length < MIN_KARAKTER_VISI_MISI
    ) {
      setError(
        `Misi baru minimal ${MIN_KARAKTER_VISI_MISI} karakter (saat ini ${misiBaru.trim().length} karakter).`,
      );
      return;
    }

    const berhasil = await jalankanAksi(async () => {
      if (bolehU && draftVisi !== visi) {
        await ubahVisi(draftVisi.trim());
      }
      if (bolehU) {
        for (const item of draftMisi) {
          const asli = misiItems.find((m) => m.id === item.id);
          if (asli && item.title !== asli.title) {
            await ubahMisi(item.id, item.title.trim(), null);
          }
        }
      }
      if (bolehU) {
        for (const item of draftNilai) {
          const asli = nilaiItems.find((n) => n.id === item.id);
          if (
            asli &&
            (item.title !== asli.title || item.description !== asli.description)
          ) {
            await ubahNilai(
              item.id,
              item.title.trim(),
              item.description.trim(),
            );
          }
        }
      }
    });

    if (berhasil) {
      setMisiBaru("");
      setIsEditing(false);
    }
  };

  const handleMisiChange = (index, field, value) => {
    setDraftMisi((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item,
      ),
    );
  };

  const handleNilaiChange = (index, field, value) => {
    setDraftNilai((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item,
      ),
    );
  };

  if (loading) {
    return (
      <div className="vm-page">
        <p>Memuat data Visi &amp; Misi...</p>
      </div>
    );
  }

  return (
    <div className="vm-page">
      <div className="vm-header">
        <h1>{judulHalaman}</h1>
      </div>

      {error && <p role="alert">{error}</p>}

      <section className="vm-top-grid">
        <Card className="vm-panel-card">
          <div className="vm-section-tag">
            <span className="vm-dot" aria-hidden="true" />
            <span>VISI RUMAH SAKIT</span>
          </div>

          {!isEditing || !bolehU ? (
            <blockquote className="vm-visi-quote">“{visi}”</blockquote>
          ) : (
            <textarea
              className="vm-edit-textarea"
              rows={5}
              maxLength={MAKS_KARAKTER}
              disabled={sibuk}
              value={draftVisi}
              onChange={(e) => setDraftVisi(e.target.value)}
            />
          )}
        </Card>

        <Card className="vm-panel-card">
          <div className="vm-section-tag">
            <span className="vm-dot" aria-hidden="true" />
            <span>MISI RUMAH SAKIT</span>
          </div>

          <div className="vm-misi-list">
            {(isEditing ? draftMisi : misiItems).map((item, idx) => (
              <div key={item.id ?? item.number} className="vm-misi-item">
                <span className="vm-misi-number">{formatNomorMisi(idx)}</span>

                <div className="vm-misi-body">
                  {!isEditing || !bolehU ? (
                    <h2>{item.title}</h2>
                  ) : (
                    <div className="vm-edit-group">
                      <textarea
                        className="vm-edit-textarea"
                        rows={5}
                        maxLength={MAKS_KARAKTER}
                        disabled={sibuk}
                        value={item.title}
                        onChange={(e) =>
                          handleMisiChange(idx, "title", e.target.value)
                        }
                      />
                    </div>
                  )}
                </div>
              </div>
            ))}

            {/* {isEditing && bolehC && (
              <div className="vm-edit-group">
                <textarea
                  className="vm-edit-textarea"
                  rows={3}
                  maxLength={MAKS_KARAKTER}
                  disabled={sibuk}
                  placeholder="Tambah misi baru (otomatis di urutan paling akhir)"
                  value={misiBaru}
                  onChange={(e) => setMisiBaru(e.target.value)}
                />
              </div>
            )} */}
          </div>
        </Card>
      </section>

      <section className="vm-icare-section">
        <div className="vm-icare-header">
          <h2 className="vm-icare-heading">Nilai I–CARE</h2>
          {canEdit && (
            <div className="vm-actions">
              {!isEditing ? (
                <button
                  type="button"
                  className="vm-btn"
                  disabled={sibuk}
                  onClick={handleStartEdit}
                >
                  Edit
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="vm-btn"
                    disabled={sibuk}
                    onClick={handleCancelEdit}
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    className="vm-btn"
                    disabled={sibuk}
                    onClick={handleSaveEdit}
                  >
                    {sibuk ? "Menyimpan..." : "Simpan"}
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        <div className="vm-icare-grid">
          {(isEditing ? draftNilai : nilaiItems).map((item, idx) => (
            <Card key={item.id ?? item.code} className="vm-icare-card">
              <div className="vm-icare-top">
                <span className="vm-icare-code">{item.code}</span>
                {!isEditing && <h3 className="vm-icare-title">{item.title}</h3>}
              </div>

              {!isEditing ? (
                <p className="vm-icare-desc">{item.description}</p>
              ) : (
                <div className="vm-edit-group">
                  <input
                    type="text"
                    className="vm-edit-input"
                    disabled={sibuk}
                    value={item.title}
                    onChange={(e) =>
                      handleNilaiChange(idx, "title", e.target.value)
                    }
                  />
                  <textarea
                    className="vm-edit-textarea"
                    rows={3}
                    disabled={sibuk}
                    value={item.description}
                    onChange={(e) =>
                      handleNilaiChange(idx, "description", e.target.value)
                    }
                  />
                </div>
              )}
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
