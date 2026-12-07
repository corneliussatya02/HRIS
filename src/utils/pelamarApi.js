import api from "./api";

function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([, v]) => v !== "" && v !== undefined && v !== null,
    ),
  );
}

export async function ambilPelamar(params = {}, signal) {
  const res = await api.get("/api/pelamar/pageable", {
    signal,
    params: cleanParams(params),
  });
  return res.data?.payload ?? { content: [], pageable: {} };
}

export async function ambilDetailPelamar(id, signal) {
  const res = await api.get(`/api/pelamar/${id}`, { signal });
  return res.data?.payload;
}

export async function tambahPelamar(data, fileCv) {
  const form = new FormData();
  form.append(
    "data",
    new Blob([JSON.stringify(data)], { type: "application/json" }),
  );
  form.append("cv", fileCv);

  const res = await api.post("/api/pelamar", form);
  return res.data?.payload;
}

export async function ubahPelamar(id, data) {
  const res = await api.put(`/api/pelamar/${id}`, data);
  return res.data?.payload;
}

export async function simpanPenilaian(id, body) {
  const res = await api.put(`/api/pelamar/${id}/penilaian`, body);
  return res.data?.payload;
}

export async function putuskanPelamar(id, status) {
  const res = await api.put(`/api/pelamar/${id}/keputusan`, { status });
  return res.data;
}

export async function hapusPelamar(id) {
  const res = await api.delete(`/api/pelamar/${id}`);
  return res.data?.payload;
}

export async function unduhCv(id, namaFile = "cv-pelamar.pdf") {
  try {
    const res = await api.get(`/api/pelamar/${id}/cv`, {
      responseType: "blob",
    });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = namaFile;
    a.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    if (err.response?.data instanceof Blob) {
      try {
        err.response.data = JSON.parse(await err.response.data.text());
      } catch {}
    }
    throw err;
  }
}
