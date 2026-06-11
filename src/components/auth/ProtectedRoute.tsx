import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { TOKEN_KEY } from '@/config/constants'
import type { Rol } from '@/types/auth.types'

interface ProtectedRouteProps {
  roles?: Rol[]
}

function isTokenExpired(): boolean {
  const token = localStorage.getItem(TOKEN_KEY)
  if (!token) return true
  try {
    const payload = JSON.parse(atob(token.split('.')[1]))
    return !payload.exp || payload.exp < Math.floor(Date.now() / 1000)
  } catch {
    return true
  }
}

export function ProtectedRoute({ roles }: ProtectedRouteProps) {
  const { isAuthenticated, rol, logout, instDns } = useAuthStore()

  if (!isAuthenticated || isTokenExpired()) {
    if (isAuthenticated) logout()
    return <Navigate to={instDns ? `/i/${instDns}/login` : '/login'} replace />
  }

  if (roles && rol && !roles.includes(rol)) {
    return <Navigate to="/dashboard" replace />
  }

  return <Outlet />
}
