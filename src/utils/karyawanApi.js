import api from "./api";

const assertRequiredId = (value, label = "ID") => {
  if (value === null || value === undefined || String(value).trim() === "") {
    throw new Error(`${label} wajib diisi.`);
  }
};

export async function ambilKaryawan(params = {}, signal) {
  const trimmedSearch =
    typeof params.search === "string" ? params.search.trim() : "";
  const trimmedPosisi =
    typeof params.posisi === "string" ? params.posisi.trim() : "";

  const kehadiranList = Array.isArray(params.kehadiran)
    ? params.kehadiran.filter(Boolean)
    : params.kehadiran
      ? [params.kehadiran]
      : [];

  const cleanParams = {
    page: params.page ?? 1,
    size: params.size ?? 10,
    sortBy: params.sortBy || undefined,
    direction: params.direction || undefined,
    search: trimmedSearch || undefined,
    status: params.status || undefined,
    posisi: trimmedPosisi || undefined,
    posisiId: params.posisiId ?? undefined,
    kehadiran: kehadiranList.length > 0 ? kehadiranList : undefined,
    tanpaAkun: params.tanpaAkun === true ? true : undefined,
  };

  const res = await api.get("/api/karyawan/pageable", {
    params: cleanParams,
    paramsSerializer: { indexes: null },
    signal,
  });
  return res.data?.payload ?? res.data;
}

export function getPelamarIdDariKaryawan(detailData) {
  if (!detailData) return null;

  const r = detailData.ringkasan || {};
  const cvObj =
    detailData.dokumenCv || detailData.cv || r.dokumenCv || r.cv || {};

  return (
    detailData.pelamarId ??
    detailData.idPelamar ??
    detailData.kandidatId ??
    detailData.idKandidat ??
    detailData.pelamar?.id ??
    r.pelamarId ??
    r.idPelamar ??
    r.kandidatId ??
    r.idKandidat ??
    r.pelamar?.id ??
    cvObj.pelamarId ??
    cvObj.idPelamar ??
    null
  );
}

export async function ambilBlobCvPelamar(pelamarId) {
  const res = await api.get(`/api/pelamar/${pelamarId}/cv`, {
    responseType: "blob",
  });
  return res.data;
}

export async function ambilDetailKaryawan(id, signal) {
  assertRequiredId(id, "ID Karyawan");
  const res = await api.get(`/api/karyawan/${encodeURIComponent(id)}`, {
    signal,
  });
  return res.data?.payload ?? res.data;
}

export async function cariKaryawanByNik(nik, signal) {
  assertRequiredId(nik, "NIK");
  const res = await api.get(`/api/karyawan/nik/${encodeURIComponent(nik)}`, {
    signal,
  });
  return res.data?.payload ?? res.data;
}

export async function ambilRiwayatStatus(id, signal) {
  assertRequiredId(id, "ID Karyawan");
  const res = await api.get(`/api/karyawan/${encodeURIComponent(id)}/riwayat`, {
    signal,
  });
  return res.data?.payload ?? res.data;
}

export async function ambilKontrakBerakhir(signal) {
  const res = await api.get("/api/karyawan/kontrak-berakhir", { signal });
  return res.data?.payload ?? res.data;
}

export async function ubahKaryawan(id, body) {
  assertRequiredId(id, "ID Karyawan");
  const res = await api.put(`/api/karyawan/${encodeURIComponent(id)}`, body);
  return res.data?.payload ?? res.data;
}

export async function koreksiIdentitas(id, body) {
  assertRequiredId(id, "ID Karyawan");
  const res = await api.put(
    `/api/karyawan/${encodeURIComponent(id)}/identitas`,
    body,
  );
  return res.data?.payload ?? res.data;
}

export async function ubahKehadiran(id, statusKehadiran, keterangan = "") {
  assertRequiredId(id, "ID Karyawan");
  const res = await api.put(
    `/api/karyawan/${encodeURIComponent(id)}/kehadiran`,
    {
      statusKehadiran,
      keterangan: keterangan ?? "",
    },
  );
  return res.data?.payload ?? res.data;
}

export async function accPkwt(id, body) {
  assertRequiredId(id, "ID Karyawan");
  const res = await api.put(
    `/api/karyawan/${encodeURIComponent(id)}/acc-pkwt`,
    body,
  );
  return res.data?.payload ?? res.data;
}

export async function accKartap(id, body) {
  assertRequiredId(id, "ID Karyawan");
  const res = await api.put(
    `/api/karyawan/${encodeURIComponent(id)}/acc-kartap`,
    body,
  );
  return res.data?.payload ?? res.data;
}

export async function hapusKaryawan(id) {
  assertRequiredId(id, "ID Karyawan");
  const res = await api.delete(`/api/karyawan/${encodeURIComponent(id)}`);
  return res.data?.payload ?? res.data;
}
