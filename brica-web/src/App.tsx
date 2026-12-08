import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LoginPage } from './auth/presentation/LoginPage';
import { ROUTES } from './config/clientConfig';
import { AuthSessionProvider } from './core/http/serverSession';
import { ProtectedRoute } from './core/navigation/ProtectedRoute';
import { ROUTE_PERMISSIONS } from './core/navigation/permissions';
import { AppShell } from './shell/presentation/AppShell';
import { HomePage } from './shell/presentation/HomePage';

function ModulePlaceholder({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-col flex-1">
      <header className="bg-surface-card border-b border-border-subtle px-6 py-4">
        <h1 className="font-headline text-headline-lg text-on-surface">{title}</h1>
        <p className="font-body text-body-md text-on-surface-variant">{description}</p>
      </header>
      <main className="p-8 max-w-4xl">
        <div className="bg-surface-card border border-border-subtle rounded-lg p-6 font-body text-body-md text-on-surface-variant">
          Vista habilitada con control de acceso por permisos en la estructura de navegación de BRICA.
        </div>
      </main>
    </div>
  );
}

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
              <ModulePlaceholder title="Clientes" description="Directorio de clientes registrados." />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.CLIENT_NEW}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.CLIENTS_WRITE}>
              <ModulePlaceholder title="Nuevo cliente" description="Registro de cliente." />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.CLIENT_DETAIL}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.CLIENTS}>
              <ModulePlaceholder title="Ficha de cliente" description="Consulta y edición de cliente." />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.WORKS}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.WORKS}>
              <ModulePlaceholder title="Obras" description="Listado y detalle de obras." />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.WORK_NEW}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.WORKS_WRITE}>
              <ModulePlaceholder title="Registrar obra" description="Asistente guiado de obra." />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.WORK_EDIT}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.WORKS_WRITE}>
              <ModulePlaceholder title="Editar obra" description="Actualización de obra." />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.WORK_GENERATION}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.GENERATION}>
              <ModulePlaceholder title="Generación documental" description="Elaboración documental de obra." />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.WORK_PREVIEW}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.GENERATION}>
              <ModulePlaceholder title="Previsualización documental" description="Vista previa de documentos." />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.PACKAGES}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.PACKAGES}>
              <ModulePlaceholder title="Paquetes" description="Paquetes, plantillas y versiones .docx." />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.HISTORY}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.HISTORY}>
              <ModulePlaceholder title="Historial" description="Historial de generaciones emitidas." />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.CATALOG}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.CATALOG}>
              <ModulePlaceholder title="Catálogo documental" description="Campos de referencia." />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.CATALOG_NEW}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.CATALOG}>
              <ModulePlaceholder title="Nuevo campo referencial" description="Alta de campo documental." />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.CATALOG_EDIT}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.CATALOG}>
              <ModulePlaceholder title="Editar campo referencial" description="Edición de campo documental." />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.SETTINGS}
          element={
            <ProtectedRoute access={ROUTE_PERMISSIONS.SETTINGS}>
              <ModulePlaceholder title="Configuraciones" description="Bajas lógicas controladas." />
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
