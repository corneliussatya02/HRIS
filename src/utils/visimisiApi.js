import api from "./api";

export async function ambilVisi() {
  const res = await api.get("/api/visi");
  return res.data?.payload ?? res.data;
}

export async function ambilMisi() {
  const res = await api.get("/api/misi");
  return res.data?.payload ?? res.data;
}

export async function ubahVisi(visi) {
  const res = await api.put("/api/visi", { visi });
  return res.data?.payload ?? res.data;
}

export async function tambahMisi(isi, urutan = null) {
  const res = await api.post("/api/misi", { isi, urutan: urutan || null });
  return res.data?.payload ?? res.data;
}

export async function ubahMisi(id, isi, urutan = null) {
  const res = await api.put(`/api/misi/${id}`, { isi, urutan: urutan || null });
  return res.data?.payload ?? res.data;
}

export async function ambilNilai() {
  const res = await api.get("/api/nilai-rs");
  return res.data?.payload ?? res.data;
}

export async function ubahNilai(id, nama, deskripsi) {
  const res = await api.put(`/api/nilai-rs/${id}`, { nama, deskripsi });
  return res.data?.payload ?? res.data;
}
