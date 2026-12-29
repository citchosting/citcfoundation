import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext.js';
import { AdminLayout } from './components/AdminLayout.js';
import { LoginPage } from './pages/LoginPage.js';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage.js';
import { ResetPasswordPage } from './pages/ResetPasswordPage.js';
import { DashboardPage } from './pages/DashboardPage.js';
import { UsersPage } from './pages/UsersPage.js';
import { AuditLogsPage } from './pages/AuditLogsPage.js';
import { MediaPage } from './pages/MediaPage.js';
import { PagesListPage } from './pages/PagesListPage.js';
import { PageEditorPage } from './pages/PageEditorPage.js';
import { MenusPage } from './pages/MenusPage.js';
import { SettingsPage } from './pages/SettingsPage.js';
import { GalleryPage } from './pages/GalleryPage.js';
import { AlbumEditorPage } from './pages/AlbumEditorPage.js';
import { ContentPage } from './pages/ContentPage.js';
import { CampaignsPage } from './pages/CampaignsPage.js';
import { FormsPage } from './pages/FormsPage.js';
import { NewsletterPage } from './pages/NewsletterPage.js';

function ProtectedRoutes() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-600">
        Loading...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <AdminLayout>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/pages" element={<PagesListPage />} />
        <Route path="/pages/:id" element={<PageEditorPage />} />
        <Route path="/gallery" element={<GalleryPage />} />
        <Route path="/gallery/:id" element={<AlbumEditorPage />} />
        <Route path="/media" element={<MediaPage />} />
        <Route path="/content" element={<ContentPage />} />
        <Route path="/campaigns" element={<CampaignsPage />} />
        <Route path="/menus" element={<MenusPage />} />
        <Route path="/forms" element={<FormsPage />} />
        <Route path="/newsletter" element={<NewsletterPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/users" element={<UsersPage />} />
        <Route path="/audit-logs" element={<AuditLogsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AdminLayout>
  );
}

export function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/*" element={<ProtectedRoutes />} />
      </Routes>
    </AuthProvider>
  );
}
