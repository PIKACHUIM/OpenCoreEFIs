import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "./contexts/theme";
import { I18nProvider } from "./contexts/i18n";
import { AuthProvider } from "./contexts/auth";
import { Header } from "./components/layout/Header";
import { Footer } from "./components/layout/Footer";
import { Home } from "./pages/Home";
import { Browse } from "./pages/Browse";
import { ConfigDetail } from "./pages/ConfigDetail";
import { Submit } from "./pages/Submit";
import { Login } from "./pages/Login";
import { Register } from "./pages/Register";
import { IgpuBrowse } from "./pages/IgpuBrowse";
import { MySubmissions } from "./pages/MySubmissions";
import { AdminDashboard } from "./pages/admin/Dashboard";
import { AdminSubmissions } from "./pages/admin/Submissions";
import { AdminUsers } from "./pages/admin/Users";
import { AdminDataManager } from "./pages/admin/DataManager";
import { AdminImportExport } from "./pages/admin/ImportExport";
import { AdminLayout } from "./components/admin/AdminLayout";

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <I18nProvider>
          <AuthProvider>
            <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0A0A0F] text-[#0F172A] dark:text-[#F1F5F9]">
              <Header />
              <main className="pt-16 min-h-[calc(100vh-4rem)]">
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/browse" element={<Browse />} />
                  <Route path="/igpu" element={<IgpuBrowse />} />
                  <Route path="/config/:id" element={<ConfigDetail />} />
                  <Route path="/submit" element={<Submit />} />
                  <Route path="/my-submissions" element={<MySubmissions />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/register" element={<Register />} />
                  <Route path="/admin" element={<AdminLayout />}>
                    <Route index element={<AdminDashboard />} />
                    <Route path="submissions" element={<AdminSubmissions />} />
                    <Route path="users" element={<AdminUsers />} />
                    <Route path="data" element={<AdminDataManager />} />
                    <Route path="import" element={<AdminImportExport />} />
                  </Route>
                </Routes>
              </main>
              <Footer />
            </div>
          </AuthProvider>
        </I18nProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
