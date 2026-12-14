import React, { useState, useEffect, useCallback } from "react";
import { Navigate } from "react-router-dom";
import {
  Search,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  X,
  AlertCircle,
} from "lucide-react";
import masterroleApi from "../utils/masterroleApi";
import { isAdminUser } from "../utils/rbac";
import { useAuth } from "../context/AuthContext";
import { useGlobalSearch } from "../App";
import "./masterrole.css";

function pesan(err, cadangan) {
  const body = err?.response?.data;
  if (body?.errorMessage?.length) return body.errorMessage.join(", ");
  if (body?.message) return body.message;
  if (!err?.response && err?.message && !err?.code) return err.message;
  if (err?.code === "ECONNABORTED") return "Server terlalu lama merespons";
  if (!err?.response)
    return "Tidak bisa terhubung ke server (cek backend / CORS)";
  return cadangan;
}

const FORM_KOSONG = {
  nama_lengkap: "",
  nik: "",
  tanggal_lahir: "",
  username: "",
  password: "",
  role: "",
  is_active: true,
};

const MasterRolePengguna = () => {
  const { currentUser } = useAuth();
  const { searchQuery: globalSearch, setSearchQuery: setGlobalSearch } =
    useGlobalSearch();

  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [summary, setSummary] = useState({
    administrator: 0,
    kepala_sdm: 0,
    staf_rekrutmen: 0,
    staf_kondite: 0,
    nonaktif: 0,
  });

  const [searchQuery, setSearchQuery] = useState(globalSearch || "");
  const [selectedRoleFilter, setSelectedRoleFilter] = useState("");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState("");
  const [pagination, setPagination] = useState({
    current_page: 1,
    per_page: 6,
    total: 0,
  });

  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState(FORM_KOSONG);

  const isAdmin = Boolean(currentUser) && isAdminUser(currentUser);
  const isPanelOpen = Boolean(editingUser);

  useEffect(() => {
    setSearchQuery(globalSearch || "");
    setPagination((prev) => ({ ...prev, current_page: 1 }));
  }, [globalSearch]);

  useEffect(() => {
    if (!isAdmin) return;

    const fetchRoles = async () => {
      try {
        const res = await masterroleApi.getRoles();
        setRoles(res?.data || res || []);
      } catch (err) {
        setErrorMsg(pesan(err, "Gagal memuat daftar role."));
      }
    };
    fetchRoles();
  }, [isAdmin]);

  const fetchUsers = useCallback(async () => {
    if (!isAdmin) return;

    setIsLoading(true);
    setErrorMsg("");
    try {
      const params = {
        page: pagination.current_page,
        limit: pagination.per_page,
        search: searchQuery.trim() || undefined,
        role: selectedRoleFilter || undefined,
        status: selectedStatusFilter || undefined,
      };

      const res = await masterroleApi.getUsers(params);

      setUsers(res?.data || []);
      if (res?.summary) {
        setSummary(res.summary);
      }
      if (res?.meta) {
        setPagination((prev) => ({
          ...prev,
          current_page: res.meta.current_page,
          total: res.meta.total,
        }));
      }
    } catch (err) {
      setErrorMsg(pesan(err, "Gagal memuat data pengguna dari server."));
      setUsers([]);
    } finally {
      setIsLoading(false);
    }
  }, [
    isAdmin,
    pagination.current_page,
    pagination.per_page,
    searchQuery,
    selectedRoleFilter,
    selectedStatusFilter,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUsers();
    }, 350);

    return () => clearTimeout(timer);
  }, [fetchUsers]);

  if (currentUser && !isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  const getRoleBadgeClass = (roleName) => {
    const normalized = (roleName || "").toLowerCase();
    if (normalized.includes("admin")) return "badge-role badge-admin";
    if (normalized.includes("kepala")) return "badge-role badge-kepala";
    return "badge-role badge-staff";
  };

  const formatDisplayDate = (dateString) => {
    if (!dateString) return "-";
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString;
    return date.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const formatInputDate = (dateString) => {
    if (!dateString) return "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) return dateString;
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return "";
    return date.toISOString().split("T")[0];
  };

  const roleTersedia = (role) => roles.some((r) => (r.value || r) === role);

  const handleOpenEditPanel = (userItem) => {
    setEditingUser(userItem);
    setFormData({
      nama_lengkap: userItem.nama_lengkap || "",
      nik: userItem.nik || "",
      tanggal_lahir: formatInputDate(userItem.tanggal_lahir),
      username: userItem.username
        ? `@${userItem.username.replace(/^@/, "")}`
        : "",
      password: "",
      role: roleTersedia(userItem.role) ? userItem.role : "",
      is_active: Boolean(userItem.is_active),
    });
  };

  const handleClosePanel = () => {
    setEditingUser(null);
    setFormData(FORM_KOSONG);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    if (!editingUser) return;

    setIsSubmitting(true);
    try {
      const payload = {
        nama_lengkap: formData.nama_lengkap.trim(),
        nik: formData.nik.trim(),
        tanggal_lahir: formData.tanggal_lahir,
        username: formData.username.replace(/^@/, "").trim(),
        role: formData.role,
        is_active: formData.is_active,
      };

      if (formData.password.trim() !== "") {
        payload.password = formData.password;
      }

      await masterroleApi.updateUser(editingUser.id, payload);
      handleClosePanel();
      fetchUsers();
    } catch (err) {
      alert(pesan(err, "Terjadi kesalahan saat menyimpan perubahan pengguna."));
      fetchUsers();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async () => {
    if (!editingUser) return;
    if (!formData.password.trim()) {
      alert("Isi kata sandi baru pada kolom Kata Sandi terlebih dahulu.");
      return;
    }

    setIsSubmitting(true);
    try {
      await masterroleApi.resetUserPassword(editingUser.id, formData.password);
      alert("Kata sandi pengguna berhasil direset.");
      setFormData((prev) => ({ ...prev, password: "" }));
    } catch (err) {
      alert(pesan(err, "Gagal mereset kata sandi."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!editingUser) return;
    const isConfirmed = window.confirm(
      `Hapus akun ${editingUser.nama_lengkap}? Akun tidak bisa dipulihkan dan username-nya tidak bisa dipakai lagi.`,
    );
    if (!isConfirmed) return;

    setIsSubmitting(true);
    try {
      await masterroleApi.deleteUser(editingUser.id);
      handleClosePanel();
      fetchUsers();
    } catch (err) {
      alert(pesan(err, "Gagal menghapus akun."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalPages = Math.max(
    1,
    Math.ceil(pagination.total / pagination.per_page),
  );

  return (
    <div className="master-user-container">
      <div className="page-header">
        <h1 className="page-title">Master Karyawan &amp; Role Pengguna</h1>
      </div>

      <div className="role-summary-bar">
        <span className="summary-item">
          ADMINISTRATOR <strong>{summary.administrator}</strong>
        </span>
        <span className="summary-dot">•</span>
        <span className="summary-item">
          KEPALA SDM <strong>{summary.kepala_sdm}</strong>
        </span>
        <span className="summary-dot">•</span>
        <span className="summary-item">
          STAF REKRUTMEN <strong>{summary.staf_rekrutmen}</strong>
        </span>
        <span className="summary-dot">•</span>
        <span className="summary-item">
          STAF KONDITE <strong>{summary.staf_kondite}</strong>
        </span>
        <span className="summary-dot">•</span>
        <span className="summary-item summary-inactive">
          NONAKTIF : <strong>{summary.nonaktif}</strong>
        </span>
      </div>

      <div
        className={`master-split-layout ${isPanelOpen ? "has-side-panel" : ""}`}
      >
        <div className="master-card">
          <div className="filter-toolbar">
            <div className="search-input-wrapper">
              <Search size={16} className="search-icon" />
              <input
                type="text"
                placeholder="Cari nama, NIK, username akun..."
                value={searchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchQuery(val);
                  setGlobalSearch(val);
                  setPagination((p) => ({ ...p, current_page: 1 }));
                }}
                className="search-input"
              />
            </div>

            <div className="filter-select-group">
              <select
                value={selectedRoleFilter}
                onChange={(e) => {
                  setSelectedRoleFilter(e.target.value);
                  setPagination((p) => ({ ...p, current_page: 1 }));
                }}
                className="filter-select"
              >
                <option value="">Semua Role</option>
                {roles.map((r) => (
                  <option key={r.value || r} value={r.value || r}>
                    {r.label || r}
                  </option>
                ))}
              </select>

              <div className="status-select-wrapper">
                <select
                  value={selectedStatusFilter}
                  onChange={(e) => {
                    setSelectedStatusFilter(e.target.value);
                    setPagination((p) => ({ ...p, current_page: 1 }));
                  }}
                  className="filter-select has-icon"
                >
                  <option value="">Semua Status</option>
                  <option value="active">Aktif</option>
                  <option value="inactive">Nonaktif</option>
                </select>
                <SlidersHorizontal size={14} className="select-right-icon" />
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="api-error-banner">
              <AlertCircle size={16} />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="table-responsive">
            <table className="master-user-table">
              <thead>
                <tr>
                  <th>KARYAWAN &amp; NIK</th>
                  <th>USERNAME</th>
                  <th>PASSWORD</th>
                  <th>TGL LAHIR</th>
                  <th>ROLE AKSES</th>
                  <th>STATUS AKTIF</th>
                  <th>AKSI</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan="7" className="table-empty-state">
                      Memuat data pengguna...
                    </td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="table-empty-state">
                      Belum ada data pengguna yang tersedia.
                    </td>
                  </tr>
                ) : (
                  users.map((item) => {
                    const isSelected = editingUser?.id === item.id;
                    return (
                      <tr
                        key={item.id}
                        className={isSelected ? "row-selected" : ""}
                      >
                        <td>
                          <div className="emp-name">{item.nama_lengkap}</div>
                          <div className="emp-nik">NIK: {item.nik}</div>
                        </td>
                        <td>
                          <span className="mono-text">{item.username}</span>
                        </td>
                        <td>
                          <span className="password-encrypted-label">
                            DIENKRIPSI
                          </span>
                        </td>
                        <td>
                          <span className="mono-text">
                            {formatDisplayDate(item.tanggal_lahir)}
                          </span>
                        </td>
                        <td>
                          <span className={getRoleBadgeClass(item.role)}>
                            {item.role || "-"}
                          </span>
                        </td>
                        <td>
                          <span className="mono-text status-text">
                            {item.status_aktif_text ||
                              (item.is_active ? "Aktif" : "Nonaktif")}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className={`btn-edit-link ${
                              isSelected ? "is-active" : ""
                            }`}
                            onClick={() => handleOpenEditPanel(item)}
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="table-footer">
            <div className="pagination-info">
              Menampilkan <strong>{users.length}</strong> dari{" "}
              <strong>{pagination.total}</strong> pengguna
            </div>

            <div className="pagination-controls">
              <button
                type="button"
                className="page-btn"
                disabled={pagination.current_page <= 1}
                onClick={() =>
                  setPagination((p) => ({
                    ...p,
                    current_page: p.current_page - 1,
                  }))
                }
              >
                <ChevronLeft size={14} />
              </button>

              <button type="button" className="page-btn active">
                {pagination.current_page}
              </button>

              <button
                type="button"
                className="page-btn"
                disabled={pagination.current_page >= totalPages}
                onClick={() =>
                  setPagination((p) => ({
                    ...p,
                    current_page: p.current_page + 1,
                  }))
                }
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>

        {isPanelOpen && (
          <aside
            className="edit-side-panel"
            aria-label="Edit Kredensial & Role Pengguna"
          >
            <div className="panel-header">
              <div className="panel-title-group">
                <h2>Edit Kredensial &amp; Role Pengguna</h2>
                <span className="badge-admin-mode">MODE ADMIN</span>
              </div>
              <button
                type="button"
                className="btn-close-panel"
                onClick={handleClosePanel}
                title="Tutup panel"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="panel-form">
              <div className="panel-body">
                <div className="form-group">
                  <label>Nama Lengkap &amp; Gelar</label>
                  <input
                    type="text"
                    required
                    maxLength={150}
                    value={formData.nama_lengkap}
                    onChange={(e) =>
                      setFormData({ ...formData, nama_lengkap: e.target.value })
                    }
                    className="form-input"
                  />
                </div>

                <div className="form-row-2col">
                  <div className="form-group">
                    <label>Nomor Induk Karyawan (NIK)</label>
                    <input
                      type="text"
                      readOnly
                      value={formData.nik}
                      className="form-input mono-input readonly-input"
                      title="Ubah lewat menu Karyawan"
                    />
                  </div>

                  <div className="form-group">
                    <label>Tanggal Lahir</label>
                    <input
                      type="date"
                      readOnly
                      value={formData.tanggal_lahir}
                      className="form-input mono-input readonly-input"
                      title="Ubah lewat menu Karyawan"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Username Autentikasi</label>
                  <input
                    type="text"
                    readOnly
                    value={formData.username}
                    className="form-input mono-input readonly-input"
                    title="Hanya pemilik akun yang bisa mengganti username"
                  />
                </div>

                <div className="form-group">
                  <div className="label-with-action">
                    <label>Kata Sandi</label>
                    <button
                      type="button"
                      className="btn-reset-sandi"
                      onClick={handleResetPassword}
                      disabled={isSubmitting}
                    >
                      Reset Sandi
                    </button>
                  </div>
                  <input
                    type="password"
                    autoComplete="new-password"
                    maxLength={72}
                    placeholder="Kosongkan jika tidak ingin mengubah sandi"
                    value={formData.password}
                    onChange={(e) =>
                      setFormData({ ...formData, password: e.target.value })
                    }
                    className="form-input mono-input"
                  />
                </div>

                <div className="form-group">
                  <label>Peran Akses (RBAC)</label>
                  <select
                    required
                    value={formData.role}
                    onChange={(e) =>
                      setFormData({ ...formData, role: e.target.value })
                    }
                    className="form-select"
                  >
                    <option value="" disabled>
                      Pilih Peran Akses
                    </option>
                    {roles.map((r) => (
                      <option key={r.value || r} value={r.value || r}>
                        {r.label || r}
                      </option>
                    ))}
                  </select>
                  {editingUser &&
                    !roleTersedia(editingUser.role) &&
                    editingUser.role && (
                      <small className="role-hint">
                        Saat ini: {editingUser.role}. Menyimpan akan
                        menggantinya menjadi satu role.
                      </small>
                    )}
                </div>

                <div className="form-group">
                  <label>Status Akun</label>
                  <div className="radio-group">
                    <label className="radio-label">
                      <input
                        type="radio"
                        name="status_akun"
                        checked={formData.is_active === true}
                        onChange={() =>
                          setFormData({ ...formData, is_active: true })
                        }
                      />
                      <span>Aktif</span>
                    </label>
                    <label className="radio-label">
                      <input
                        type="radio"
                        name="status_akun"
                        checked={formData.is_active === false}
                        onChange={() =>
                          setFormData({ ...formData, is_active: false })
                        }
                      />
                      <span>Nonaktif</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="panel-footer">
                <button
                  type="button"
                  className="btn-delete-account"
                  onClick={handleDeleteAccount}
                  disabled={isSubmitting}
                >
                  Hapus Akun
                </button>

                <div className="panel-footer-right">
                  <button
                    type="button"
                    className="btn-cancel"
                    onClick={handleClosePanel}
                    disabled={isSubmitting}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="btn-save"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? "Menyimpan..." : "Simpan"}
                  </button>
                </div>
              </div>
            </form>
          </aside>
        )}
      </div>
    </div>
  );
};

export default MasterRolePengguna;
