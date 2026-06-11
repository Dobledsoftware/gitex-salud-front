import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { InstitucionRoute } from '@/components/auth/InstitucionRoute'
import { ModuloRoute } from '@/components/auth/ModuloRoute'
import { MainLayout } from '@/components/layout/MainLayout'
import LoginPage from '@/pages/auth/LoginPage'
import RegisterPage from '@/pages/auth/RegisterPage'
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage'
import ResetPasswordPage from '@/pages/auth/ResetPasswordPage'
import OnboardingPage from '@/pages/auth/OnboardingPage'
import DashboardPage from '@/pages/dashboard/DashboardPage'
import AgendasPage from '@/pages/agendas/AgendasPage'
import AgendaDetailPage from '@/pages/agendas/AgendaDetailPage'
import InstitutionPage from '@/pages/public/InstitutionPage'
import LoginInstitucionPage from '@/pages/public/LoginInstitucionPage'
import RegistroInstitucionPage from '@/pages/public/RegistroInstitucionPage'
import RecuperarContrasenaInstitucionPage from '@/pages/public/RecuperarContrasenaInstitucionPage'
import ReservarPage from '@/pages/public/ReservarPage'
import MisTurnosPage from '@/pages/public/MisTurnosPage'
import PagoResultadoPage from '@/pages/public/PagoResultadoPage'
import MisDatosPage from '@/pages/public/MisDatosPage'
import HistorialPage from '@/pages/public/HistorialPage'
import SistemaPage from '@/pages/sistema/SistemaPage'
import InstitucionesPage from '@/pages/admin/InstitucionesPage'
import UsuariosPage from '@/pages/admin/UsuariosPage'
import AuditoriaPage from '@/pages/admin/AuditoriaPage'
import CajaPage from '@/pages/caja/CajaPage'
import CajaPlatformaPage from '@/pages/admin/CajaPlatformaPage'
import MenusPage from '@/pages/reparto/MenusPage'
import PedidosPage from '@/pages/reparto/PedidosPage'
import MenuPage from '@/pages/public/MenuPage'
import MisPedidosPage from '@/pages/public/MisPedidosPage'
import NotFoundPage from '@/pages/NotFoundPage'
import PrivacidadPage from '@/pages/legal/PrivacidadPage'

export default function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />

        <Route path="/login" element={<LoginPage />} />
        <Route path="/privacidad" element={<PrivacidadPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/i/:dns" element={<InstitutionPage />} />
        <Route path="/i/:dns/menu" element={<MenuPage />} />
        <Route path="/i/:dns/login" element={<LoginInstitucionPage />} />
        <Route path="/i/:dns/registro" element={<RegistroInstitucionPage />} />
        <Route path="/i/:dns/recuperar-contrasena" element={<RecuperarContrasenaInstitucionPage />} />

        {/* Rutas institucionales: redirigen a /i/:dns/login si no autenticado */}
        <Route element={<InstitucionRoute />}>
          <Route path="/i/:dns/mis-turnos" element={<MisTurnosPage />} />
          <Route path="/i/:dns/historial" element={<HistorialPage />} />
          <Route path="/i/:dns/mis-datos" element={<MisDatosPage />} />
          <Route path="/i/:dns/reservar" element={<ReservarPage />} />
          <Route path="/i/:dns/pago/resultado" element={<PagoResultadoPage />} />
          <Route path="/i/:dns/mis-pedidos" element={<MisPedidosPage />} />
        </Route>
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<MainLayout />}>
            <Route element={<ModuloRoute modulo="modulo_dashboard" />}>
              <Route path="/dashboard" element={<DashboardPage />} />
            </Route>
            <Route element={<ModuloRoute modulo="modulo_agendas" />}>
              <Route path="/agendas" element={<AgendasPage />} />
              <Route path="/agendas/:id" element={<AgendaDetailPage />} />
              <Route path="/mis-turnos" element={<PlaceholderPage title="Mis Turnos" />} />
            </Route>
            <Route element={<ModuloRoute modulo="modulo_caja" />}>
              <Route path="/caja" element={<CajaPage />} />
            </Route>
            <Route element={<ModuloRoute modulo="modulo_reparto" />}>
              <Route path="/reparto/menus" element={<MenusPage />} />
              <Route path="/reparto/pedidos" element={<PedidosPage />} />
            </Route>
            <Route path="/admin/usuarios" element={<UsuariosPage />} />
            <Route path="/admin/instituciones" element={<InstitucionesPage />} />
            <Route path="/admin/auditoria" element={<AuditoriaPage />} />
            <Route path="/admin/plataforma/caja" element={<CajaPlatformaPage />} />
            <Route path="/sistema" element={<SistemaPage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  )
}

function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
      <div className="bg-white rounded-xl p-8 border border-dashed border-gray-300 text-center text-gray-400">
        Esta sección está en desarrollo
      </div>
    </div>
  )
}
