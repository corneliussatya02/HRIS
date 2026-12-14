import { createContext, useContext, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import MainLayout from "./components/MainLayout";
import Dashboard from "./pages/Dashboard";
import Karyawan from "./pages/Karyawan";
import Kondite from "./pages/Kondite";
import Profile from "./pages/Profile";
import VisiMisi from "./pages/VisiMisi";
import Rekrutmen from "./pages/Rekrutmen";
import Login from "./pages/Login";
import MasterRole from "./pages/masterrole";
import { useAuth } from "./context/AuthContext";
import { canAccessPath, mapWewenangToRole } from "./utils/rbac";

const SearchContext = createContext({
  searchQuery: "",
  setSearchQuery: () => {},
});

export function useGlobalSearch() {
  return useContext(SearchContext);
}

function LayoutRoute({ children, showSearch = true, searchPlaceholder, path }) {
  const { searchQuery, setSearchQuery } = useGlobalSearch();
  const { currentUser, token } = useAuth();

  const currentRole =
    currentUser?.role ||
    mapWewenangToRole(
      currentUser?.wewenang || currentUser?.hakAkses || currentUser?.role_name,
    );

  // Jika sudah login dan role diketahui tetapi tidak punya akses ke path ini
  if (token && path && currentRole && !canAccessPath(currentRole, path)) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <ProtectedRoute>
      <MainLayout
        showSearch={showSearch}
        searchPlaceholder={searchPlaceholder}
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
      >
        {children}
      </MainLayout>
    </ProtectedRoute>
  );
}

export default function App() {
  const [searchQuery, setSearchQuery] = useState("");

  return (
    <SearchContext.Provider value={{ searchQuery, setSearchQuery }}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<Navigate to="/dashboard" replace />} />

          <Route
            path="/dashboard"
            element={
              <LayoutRoute
                path="/dashboard"
                searchPlaceholder="Cari NIK / Nama Karyawan..."
              >
                <Dashboard />
              </LayoutRoute>
            }
          />
          <Route
            path="/master-karyawan"
            element={
              <LayoutRoute
                path="/master-karyawan"
                searchPlaceholder="Cari NIK / Nama / Role..."
              >
                <MasterRole />
              </LayoutRoute>
            }
          />
          <Route
            path="/visi-misi"
            element={
              <LayoutRoute path="/visi-misi" showSearch={false}>
                <VisiMisi />
              </LayoutRoute>
            }
          />
          <Route
            path="/rekrutmen"
            element={
              <LayoutRoute
                path="/rekrutmen"
                searchPlaceholder="Cari posisi atau kandidat..."
              >
                <Rekrutmen />
              </LayoutRoute>
            }
          />
          <Route
            path="/karyawan"
            element={
              <LayoutRoute
                path="/karyawan"
                searchPlaceholder="Cari NIK / Nama Karyawan..."
              >
                <Karyawan />
              </LayoutRoute>
            }
          />
          <Route
            path="/kondite-karyawan"
            element={
              <LayoutRoute
                path="/kondite-karyawan"
                searchPlaceholder="Cari Kondite / NIK Karyawan..."
              >
                <Kondite />
              </LayoutRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <LayoutRoute path="/profile" showSearch={false}>
                <Profile />
              </LayoutRoute>
            }
          />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </SearchContext.Provider>
  );
}
