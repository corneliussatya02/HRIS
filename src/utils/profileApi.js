import api from "./api";

export const ambilProfilSaya = async () => {
  const response = await api.get("/auth/profile");
  return response.data;
};

export const ubahProfilSaya = async (payload) => {
  const response = await api.put("/auth/profile", payload);
  return response.data;
};

export const ubahFotoProfil = async (fileFoto) => {
  const formData = new FormData();
  formData.append("foto", fileFoto);

  const response = await api.post("/auth/profile/foto", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
  return response.data;
};

export const ubahKataSandi = async (payload) => {
  const response = await api.put("/auth/change-password", payload);
  return response.data;
};
