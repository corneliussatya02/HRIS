import { createContext, useContext, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import MainLayout from "./components/MainLayout";
import Dashboard from "./pages/Dashboard";
import Karyawan from "./pages/Karyawan";
import Kondite from "./pages/Kondite";
import PengaturanAkun from "./pages/PengaturanAkun";
import Profile from "./pages/Profile";
import VisiMisi from "./pages/VisiMisi";
import Rekrutmen from "./pages/Rekrutmen";
import Login from "./pages/Login";

const SearchContext = createContext({
  searchQuery: "",
  setSearchQuery: () => {},
});

export function useGlobalSearch() {
  return useContext(SearchContext);
}

function LayoutRoute({ children, showSearch = true, searchPlaceholder }) {
  const { searchQuery, setSearchQuery } = useGlobalSearch();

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

function MasterKaryawanPlaceholder() {
  return (
    <div>
      <h1>Master Karyawan & Role</h1>
      <p>Kelola akun pengguna dan hak akses role RS Panti Rapih.</p>
    </div>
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
              <LayoutRoute searchPlaceholder="Cari NIK / Nama Karyawan...">
                <Dashboard />
              </LayoutRoute>
            }
          />
          <Route
            path="/master-karyawan"
            element={
              <LayoutRoute searchPlaceholder="Cari NIK / Nama / Role...">
                <MasterKaryawanPlaceholder />
              </LayoutRoute>
            }
          />
          <Route
            path="/visi-misi"
            element={
              <LayoutRoute showSearch={false}>
                <VisiMisi />
              </LayoutRoute>
            }
          />
          <Route
            path="/rekrutmen"
            element={
              <LayoutRoute searchPlaceholder="Cari posisi atau kandidat...">
                <Rekrutmen />
              </LayoutRoute>
            }
          />
          <Route
            path="/karyawan"
            element={
              <LayoutRoute searchPlaceholder="Cari NIK / Nama Karyawan...">
                <Karyawan />
              </LayoutRoute>
            }
          />
          <Route
            path="/kondite-karyawan"
            element={
              <LayoutRoute searchPlaceholder="Cari Kondite / NIK Karyawan...">
                <Kondite />
              </LayoutRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <LayoutRoute showSearch={false}>
                <Profile />
              </LayoutRoute>
            }
          />
          <Route
            path="/pengaturan-akun"
            element={
              <LayoutRoute showSearch={false}>
                <PengaturanAkun />
              </LayoutRoute>
            }
          />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </SearchContext.Provider>
  );
}
