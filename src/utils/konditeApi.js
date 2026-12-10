import api from "./api";

function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([, v]) => v !== "" && v !== null && v !== undefined,
    ),
  );
}

export async function ambilKondite(params = {}) {
  const res = await api.get("/api/kondite/pageable", {
    params: cleanParams(params),
  });
  return res.data.payload;
}

export async function ambilDetailKondite(id) {
  const res = await api.get(`/api/kondite/${id}`);
  return res.data.payload;
}

export async function ambilKonditeKaryawan(karyawanId) {
  const res = await api.get(`/api/kondite/karyawan/${karyawanId}`);
  return res.data.payload;
}

export async function tambahKondite(body) {
  const res = await api.post("/api/kondite", body);
  return res.data.payload;
}

export async function ubahKondite(id, body) {
  const res = await api.put(`/api/kondite/${id}`, body);
  return res.data.payload;
}

export async function hapusKondite(id) {
  const res = await api.delete(`/api/kondite/${id}`);
  return res.data.payload;
}
