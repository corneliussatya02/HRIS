import api from "./api";

export const ambilProfilSaya = async () => {
  const response = await api.get("/api/profil");
  return response.data;
};

export const ambilFotoProfil = async () => {
  const res = await api.get("/api/profil/foto", { responseType: "blob" });
  return URL.createObjectURL(res.data);
};

export const ubahProfilSaya = async (payload) => {
  const response = await api.put("/api/profil", payload);
  return response.data;
};
export const ubahUsername = async (payload) => {
  const response = await api.put("/api/profil/username", payload);
  return response.data;
};
export const ubahFotoProfil = async (fileFoto) => {
  const formData = new FormData();
  formData.append("foto", fileFoto);

  const response = await api.post("/api/profil/foto", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
  return response.data;
};

export const ubahKataSandi = async (payload) => {
  const response = await api.put("/api/profil/password", payload);
  return response.data;
};
