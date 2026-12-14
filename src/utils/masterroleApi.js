import api from "./api"; // instance Axios milik project (baseURL + token)

// Kode role backend -> key di state `summary` komponen. Role baru di luar daftar ini tidak tampil di bar ringkasan.
const KEY_RINGKASAN = {
  HRIS_ADMIN: "administrator",
  HRIS_KEPALA_SDM: "kepala_sdm",
  HRIS_STAFF_REKRUTMEN: "staf_rekrutmen",
  HRIS_STAFF_KONDITE: "staf_kondite",
};

// Komponen memakai `role` sebagai teks badge DAN sebagai nilai <select>. Supaya keduanya sama, nilai option = nama
// role; id-nya disimpan di peta ini untuk dikirim ke backend.
let petaRole = new Map(); // nama role -> id

async function muatRole() {
  const res = await api.get("/api/pengguna/wewenang");
  const daftar = res.data.payload; // [{ id, kode, nama }]
  petaRole = new Map(daftar.map((w) => [w.nama, w.id]));
  return daftar;
}

async function idRole(nama) {
  if (petaRole.size === 0) await muatRole();
  return petaRole.get(nama);
}

/** Satu akun backend -> satu baris tabel komponen. */
function keBaris(p) {
  const namaRole = p.wewenang.map((w) => w.nama);
  return {
    id: p.id,
    nama_lengkap: p.nama,
    nik: p.karyawanNik ?? "-",
    tanggal_lahir: p.karyawanTanggalLahir ?? "", // formatDisplayDate("") -> "-"
    username: p.username,
    role: namaRole.join(", "), // >1 role: tidak cocok dengan option mana pun (lihat updateUser)
    is_active: p.isActive,
    status_aktif_text: p.isLocked
      ? "Terkunci"
      : p.isActive
        ? "Aktif"
        : "Nonaktif",
  };
}

const kosongkan = (v) => (v == null || v === "-" ? "" : String(v).trim());

const masterroleApi = {
  /** Dropdown filter & form: [{ value, label }]. */
  async getRoles() {
    const daftar = await muatRole();
    return daftar.map((w) => ({ value: w.nama, label: w.nama }));
  },

  /** Tabel + ringkasan: { data, meta: { current_page, total }, summary }. */
  async getUsers({ page, limit, search, role, status } = {}) {
    const params = {
      page,
      size: limit,
      search,
      wewenangId: role ? await idRole(role) : undefined,
      aktif:
        status === "active" ? true : status === "inactive" ? false : undefined,
    };
    // Dua request jalan bersamaan. Ringkasan tidak ikut filter (selalu total seluruh akun).
    const [daftar, ringkas] = await Promise.all([
      api.get("/api/pengguna/pageable", { params }),
      api.get("/api/pengguna/ringkasan"),
    ]);
    const halaman = daftar.data.payload;
    const r = ringkas.data.payload;

    const summary = {
      administrator: 0,
      kepala_sdm: 0,
      staf_rekrutmen: 0,
      staf_kondite: 0,
      nonaktif: r.nonaktif,
    };
    r.perRole.forEach((x) => {
      const key = KEY_RINGKASAN[x.kode];
      if (key) summary[key] = x.jumlah;
    });

    return {
      data: halaman.content.map(keBaris),
      meta: {
        current_page: halaman.pageable.pageNumber,
        total: halaman.pageable.totalElements,
      },
      summary,
    };
  },

  /**
   * Simpan modal. Backend memecahnya menjadi beberapa endpoint:
   *   1. PUT /{id}                 nama + role (+ karyawanId lama, supaya tautan karyawan tidak lepas)
   *   2. PUT /{id}/status          hanya bila status aktif berubah
   *   3. PUT /{id}/reset-password  hanya bila kolom kata sandi diisi
   * NIK, tanggal lahir, dan username hanya baca: bila diubah di form, ditolak SEBELUM ada yang disimpan.
   */
  async updateUser(id, payload) {
    // Data terbaru dari server, bukan dari baris tabel yang mungkin sudah usang.
    const lama = (await api.get(`/api/pengguna/${id}`)).data.payload;

    const terkunci = [
      ["NIK", payload.nik, lama.karyawanNik],
      ["Tanggal lahir", payload.tanggal_lahir, lama.karyawanTanggalLahir],
      ["Username", payload.username, lama.username],
    ].filter(([, baru, asli]) => kosongkan(baru) !== kosongkan(asli));
    if (terkunci.length) {
      throw new Error(
        `${terkunci.map(([nama]) => nama).join(", ")} tidak bisa diubah di sini. ` +
          "NIK & tanggal lahir lewat menu Karyawan; username oleh pemilik akun di Pengaturan Akun.",
      );
    }

    const wewenangId = await idRole(payload.role);
    if (!wewenangId) {
      // Terjadi bila akun punya >1 role (teks "A, B") dan Admin tidak memilih role di dropdown.
      throw new Error(
        "Pilih satu peran akses. Akun ini punya lebih dari satu role; menyimpan akan menggantinya.",
      );
    }

    await api.put(`/api/pengguna/${id}`, {
      nama: payload.nama_lengkap,
      wewenangIds: [wewenangId],
      karyawanId: lama.karyawanId, // WAJIB dikirim ulang: null = lepas tautan karyawan
    });

    if (payload.is_active !== lama.isActive) {
      await api.put(`/api/pengguna/${id}/status`, {
        isActive: payload.is_active,
        isLocked: lama.isLocked,
      });
    }

    if (payload.password) {
      await api.put(`/api/pengguna/${id}/reset-password`, {
        passwordBaru: payload.password,
      });
    }
  },

  async resetUserPassword(id, password) {
    await api.put(`/api/pengguna/${id}/reset-password`, {
      passwordBaru: password,
    });
  },

  async deleteUser(id) {
    await api.delete(`/api/pengguna/${id}`);
  },
};

export default masterroleApi;
