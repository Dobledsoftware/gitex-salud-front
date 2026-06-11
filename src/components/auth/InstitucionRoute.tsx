import { Navigate, Outlet, useParams, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'

export function InstitucionRoute() {
  const { dns } = useParams<{ dns: string }>()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const location = useLocation()

  if (!isAuthenticated) {
    return <Navigate to={`/i/${dns}/login?from=${encodeURIComponent(location.pathname)}`} replace />
  }

  return <Outlet />
}
