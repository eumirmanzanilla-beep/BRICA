import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LoginPage } from './auth/presentation/LoginPage';
import { ClientDetailPage } from './clients/presentation/ClientDetailPage';
import { ClientsPage } from './clients/presentation/ClientsPage';
import { ROUTES } from './config/clientConfig';
import { AuthSessionProvider } from './core/http/serverSession';
import { ProtectedRoute } from './core/navigation/ProtectedRoute';
import { ROUTE_PERMISSIONS } from './core/navigation/permissions';
import { PackagesPage } from './documents/presentation/PackagesPage';
import { ReferenceCatalogPage } from './documents/presentation/ReferenceCatalogPage';
import { ReferenceFieldFormPage } from './documents/presentation/ReferenceFieldFormPage';
import { GenerationPage } from './generation/presentation/GenerationPage';
import { HistoryPage } from './generation/presentation/HistoryPage';
import { PreviewPage } from './generation/presentation/PreviewPage';
import { SettingsPage } from './settings/presentation/SettingsPage';
import { AppShell } from './shell/presentation/AppShell';
import { HomePage } from './shell/presentation/HomePage';
import { WorksPage } from './works/presentation/WorksPage';
import { WorkWizardPage } from './works/presentation/WorkWizardPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path={ROUTES.LOGIN} element={<LoginPage />} />
      <Route path="/" element={<Navigate to={ROUTES.HOME} replace />} />
      <Route
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route path={ROUTES.HOME} element={<HomePage />} />
        <Route
          path={ROUTES.CLIENTS}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.CLIENTS}>
              <ClientsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.CLIENT_NEW}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.CLIENTS_WRITE}>
              <ClientDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.CLIENT_DETAIL}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.CLIENTS}>
              <ClientDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.WORKS}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.WORKS}>
              <WorksPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.WORK_NEW}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.WORKS_WRITE}>
              <WorkWizardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.WORK_EDIT}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.WORKS_WRITE}>
              <WorkWizardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.WORK_GENERATION}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.GENERATION}>
              <GenerationPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.WORK_PREVIEW}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.GENERATION}>
              <PreviewPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.PACKAGES}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.PACKAGES}>
              <PackagesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.HISTORY}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.HISTORY}>
              <HistoryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.CATALOG}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.CATALOG}>
              <ReferenceCatalogPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.CATALOG_NEW}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.CATALOG}>
              <ReferenceFieldFormPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.CATALOG_EDIT}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.CATALOG}>
              <ReferenceFieldFormPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.SETTINGS}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.SETTINGS}>
              <SettingsPage />
            </ProtectedRoute>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to={ROUTES.HOME} replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthSessionProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthSessionProvider>
  );
}
