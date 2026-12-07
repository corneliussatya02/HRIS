import { useAuth } from "../context/AuthContext";
import { ROLE_LABELS } from "../utils/rbac";
import Card from "../components/Card";
import "./Dashboard.css";

export default function PengaturanAkun() {
  const { currentUser } = useAuth() || {};

  const roleLabel =
    ROLE_LABELS[currentUser?.role] || currentUser?.role || "ADMIN";

  return (
    <>
      <div className="rspr-page-title">
        <h1>Pengaturan Akun</h1>
        <p>Informasi profil dan hak akses pengguna HRIS RS Panti Rapih</p>
      </div>

      <Card className="rspr-card--compact">
        <div className="rspr-card-head">
          <div>
            <h2>Profil Pengguna</h2>
            <p>Detail akun aktif saat ini</p>
          </div>
        </div>

        <div style={{ display: "grid", gap: "10px", fontSize: "13px" }}>
          <div>
            <strong>NIK:</strong> {currentUser?.nik || "RSPR-001"}
          </div>
          <div>
            <strong>Nama Lengkap:</strong> {currentUser?.nama || "Niko"}
          </div>
          <div>
            <strong>Username:</strong> {currentUser?.username || "admin"}
          </div>
          <div>
            <strong>Role / Hak Akses:</strong> {roleLabel}
          </div>
        </div>
      </Card>
    </>
  );
}
