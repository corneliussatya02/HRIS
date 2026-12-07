import api from "./api";

export async function ambilKaryawan(params = {}, signal) {
  const cleanParams = {
    page: params.page ?? 1,
    size: params.size ?? 10,
    sortBy: params.sortBy || undefined,
    direction: params.direction || undefined,
    search: params.search?.trim() ? params.search.trim() : undefined,
    status: params.status || undefined,
    kehadiran:
      Array.isArray(params.kehadiran) && params.kehadiran.length > 0
        ? params.kehadiran
        : params.kehadiran || undefined,
    tanpaAkun: params.tanpaAkun === true ? true : undefined,
  };

  const res = await api.get("/api/karyawan/pageable", {
    params: cleanParams,
    paramsSerializer: { indexes: null },
    signal,
  });
  return res.data?.payload ?? res.data;
}

export async function ambilDetailKaryawan(id, signal) {
  const res = await api.get(`/api/karyawan/${id}`, { signal });
  return res.data?.payload ?? res.data;
}

export async function cariKaryawanByNik(nik, signal) {
  const res = await api.get(`/api/karyawan/nik/${encodeURIComponent(nik)}`, {
    signal,
  });
  return res.data?.payload ?? res.data;
}

export async function ambilRiwayatStatus(id, signal) {
  const res = await api.get(`/api/karyawan/${id}/riwayat`, { signal });
  return res.data?.payload ?? res.data;
}

export async function ambilKontrakBerakhir(signal) {
  const res = await api.get("/api/karyawan/kontrak-berakhir", { signal });
  return res.data?.payload ?? res.data;
}

export async function tambahKaryawanLama(body) {
  const res = await api.post("/api/karyawan", body);
  return res.data?.payload ?? res.data;
}

export async function ubahKaryawan(id, body) {
  const res = await api.put(`/api/karyawan/${id}`, body);
  return res.data?.payload ?? res.data;
}

export async function koreksiIdentitas(id, body) {
  const res = await api.put(`/api/karyawan/${id}/identitas`, body);
  return res.data?.payload ?? res.data;
}

export async function ubahKehadiran(id, statusKehadiran, keterangan) {
  const res = await api.put(`/api/karyawan/${id}/kehadiran`, {
    statusKehadiran,
    keterangan: keterangan || undefined,
  });
  return res.data?.payload ?? res.data;
}

export async function accPkwt(id, body) {
  const res = await api.put(`/api/karyawan/${id}/acc-pkwt`, body);
  return res.data?.payload ?? res.data;
}

export async function accKartap(id, body) {
  const res = await api.put(`/api/karyawan/${id}/acc-kartap`, body);
  return res.data?.payload ?? res.data;
}

export async function hapusKaryawan(id) {
  const res = await api.delete(`/api/karyawan/${id}`);
  return res.data?.payload ?? res.data;
}
