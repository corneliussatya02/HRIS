import api from "./api";

const ALLOWED_SORT_BY = new Set([
  "karyawanNama",
  "id",
  "persentase",
  "dibuatPada",
]);

function cleanParams(params = {}) {
  const cleaned = Object.fromEntries(
    Object.entries(params).filter(
      ([, v]) => v !== "" && v !== null && v !== undefined,
    ),
  );

  if (cleaned.sortBy && !ALLOWED_SORT_BY.has(cleaned.sortBy)) {
    console.warn(
      `sortBy "${cleaned.sortBy}" tidak dikenal backend; dipakai "id".`,
    );
    cleaned.sortBy = "id";
  }

  return cleaned;
}

export function ekstrakTanggalDibuat(item) {
  const v = item?.dibuatPada;
  return typeof v === "string" && v.trim() !== "" ? v.trim().slice(0, 10) : "";
}

export async function ambilKondite(params = {}) {
  const res = await api.get("/api/kondite/pageable", {
    params: cleanParams(params),
  });
  const payload = res.data?.payload || {};
  return {
    ...payload,
    content: Array.isArray(payload.content) ? payload.content : [],
  };
}

export async function ambilDetailKondite(id) {
  const res = await api.get(`/api/kondite/${id}`);
  return res.data?.payload;
}

export async function ambilKonditeKaryawan(karyawanId) {
  const res = await api.get(`/api/kondite/karyawan/${karyawanId}`);
  const payload = res.data?.payload;
  return Array.isArray(payload) ? payload : [];
}

export async function tambahKondite(body) {
  const res = await api.post("/api/kondite", body);
  return res.data?.payload;
}

export async function ubahKondite(id, body) {
  const res = await api.put(`/api/kondite/${id}`, body);
  return res.data?.payload;
}

export async function hapusKondite(id) {
  const res = await api.delete(`/api/kondite/${id}`);
  return res.data?.payload;
}
