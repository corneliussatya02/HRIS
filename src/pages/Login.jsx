import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getDefaultPathByRole } from "../utils/rbac";
import logoRspr from "../assets/Logo2.png";
import { Eye, EyeOff } from "lucide-react";
import "./Login.css";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const auth = useAuth() || {};
  const { currentUser, login, getDefaultRouteByRole } = auth;
  const navigate = useNavigate();

  useEffect(() => {
    if (currentUser) {
      const targetRoute =
        typeof getDefaultRouteByRole === "function"
          ? getDefaultRouteByRole(currentUser.role)
          : getDefaultPathByRole(currentUser.role);
      navigate(targetRoute || "/dashboard", { replace: true });
    }
  }, [currentUser, getDefaultRouteByRole, navigate]);

  function handleTogglePassword() {
    setShowPassword((prev) => !prev);
  }

  // function handleForgotPassword() {
  //   alert("Silahkan Hubungi Admin HRIS.");
  // }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!username.trim() || !password) {
      setError("Username dan kata sandi wajib diisi.");
      return;
    }

    if (typeof login !== "function") {
      setError("Layanan autentikasi belum tersedia.");
      return;
    }
    setSubmitting(true);
    try {
      const result = await login(username, password, rememberMe);
      if (result && result.success) {
        const roleRoute =
          result.user && typeof getDefaultRouteByRole === "function"
            ? getDefaultRouteByRole(result.user.role)
            : result.user
              ? getDefaultPathByRole(result.user.role)
              : "/dashboard";
        navigate(roleRoute || "/dashboard", { replace: true });
      } else {
        setError(result?.message || "Username atau kata sandi salah.");
      }
    } finally {
      setSubmitting(false);
    }
  }
  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-header">
          <img
            src={logoRspr}
            alt="Logo RS Panti Rapih"
            className="login-logo"
          />
          <h1 className="login-title">
            HRIS <span className="login-title-accent">RSPR</span>
          </h1>
          <p className="login-subtitle">
            Human Resource Information System Rumah Sakit Panti Rapih
          </p>
        </div>

        {error !== "" && <div className="login-error">{error}</div>}

        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label className="form-label">Username</label>
            <input
              type="text"
              placeholder="Username"
              maxLength={50}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              disabled={submitting}
              className="form-input"
            />
          </div>

          <div className="form-group">
            <div className="password-header">
              <label className="form-label">Kata Sandi</label>
              {/* <button
                type="button"
                onClick={handleForgotPassword}
                className="forgot-password-btn"
              >
                Lupa Sandi?
              </button> */}
            </div>

            <div className="password-wrapper">
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Password"
                maxLength={72}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={submitting}
                className="form-input password-input"
              />
              <button
                type="button"
                onClick={handleTogglePassword}
                className="toggle-password-btn"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          <div className="remember-wrapper">
            <input
              id="remember-me"
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="remember-checkbox"
            />
            <label htmlFor="remember-me" className="remember-label">
              Ingat sesi saya
            </label>
          </div>

          <button type="submit" disabled={submitting} className="submit-btn">
            {submitting ? "Memproses" : "Masuk"}
          </button>
        </form>

        <p className="login-footer">© 2026 RS Panti Rapih Yogyakarta</p>
      </div>
    </div>
  );
}
