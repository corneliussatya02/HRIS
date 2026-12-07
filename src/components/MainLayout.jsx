import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getMenusByRole, ROLE_LABELS } from "../utils/rbac";
import logoRspr from "../assets/Logo2.png";
import "./MainLayout.css";

export default function MainLayout({
  children,
  searchValue = "",
  onSearchChange,
  searchPlaceholder = "Cari NIK / Nama Karyawan...",
  showSearch = true,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser, logout } = useAuth() || {};
  const [localSearch, setLocalSearch] = useState("");

  const visibleMenus = getMenusByRole(currentUser?.role);

  const activeSearch = onSearchChange ? searchValue : localSearch;
  const handleSearchInput = (e) => {
    const val = e.target.value;
    if (onSearchChange) {
      onSearchChange(val);
    } else {
      setLocalSearch(val);
    }
  };
  const handleLogout = () => {
    if (logout) logout();
    navigate("/login", { replace: true });
  };
  const displayRole =
    ROLE_LABELS[currentUser?.role] || currentUser?.role || "ADMIN";

  return (
    <div className="rspr-shell">
      <aside className="rspr-sidebar">
        <div>
          <div
            className="rspr-brand"
            onClick={() => navigate("/dashboard")}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === "Enter" && navigate("/dashboard")}
          >
            <img
              src={logoRspr}
              alt="Logo RS Panti Rapih"
              className="rspr-brand-logo"
            />
            <div className="rspr-brand-copy">
              <span>Human Resource Information System Panti Rapih</span>
            </div>
          </div>
          <nav className="rspr-nav" aria-label="Menu Utama">
            {visibleMenus.map((item) => {
              const isActive =
                location.pathname === item.path ||
                location.pathname.startsWith(`${item.path}/`);
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`rspr-nav-btn ${isActive ? "is-active" : ""}`}
                  onClick={() => navigate(item.path)}
                >
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
        <div className="rspr-sidebar-bottom">
          <button
            type="button"
            className="rspr-logout-btn"
            onClick={handleLogout}
          >
            <span>Logout</span>
          </button>
        </div>
      </aside>
      <div className="rspr-main-wrap">
        <header className="rspr-topbar">
          <div />
          <div className="rspr-topbar-right">
            <button
              type="button"
              className="rspr-notif-btn"
              aria-label="Notifikasi"
            />
            <div className="rspr-profile">
              <div className="rspr-profile-text">
                <strong>{currentUser?.nama || "Niko"}</strong>
                <span>{displayRole}</span>
              </div>
              <div className="rspr-avatar" aria-hidden="true" />
            </div>
          </div>
        </header>
        <main className="rspr-content">{children}</main>
      </div>
    </div>
  );
}
