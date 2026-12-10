import api from "./api";

export async function ambilPosisi(signal) {
  const res = await api.get("/api/posisi", { signal });
  return res.data?.payload ?? [];
}

export async function ambilKriteriaRekrutmen(signal) {
  const res = await api.get("/api/kriteria", {
    signal,
    params: { jenis: "REKRUTMEN" },
  });
  return res.data?.payload ?? [];
}

export async function ambilKriteriaKondite() {
  const res = await api.get("/api/kriteria", {
    params: { jenis: "KONDITE" },
  });
  return res.data?.payload;
}
