import { Outlet } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/store/authStore'
import { useUiStore } from '@/store/uiStore'
import { institucionService } from '@/services/institucion.service'
import type { Institucion } from '@/types/entities.types'

type Modulo = 'modulo_agendas' | 'modulo_caja' | 'modulo_reparto' | 'modulo_dashboard'

interface Props {
  modulo: Modulo
  onlySuperAdmin?: boolean
}

export function ModuloRoute({ modulo, onlySuperAdmin }: Props) {
  const { rol } = useAuthStore()
  const { activeInstitucionId } = useUiStore()

  const { data, isLoading } = useQuery({
    queryKey: ['institucion', activeInstitucionId],
    queryFn: () => institucionService.getById(activeInstitucionId!),
    enabled: !!activeInstitucionId && rol !== 'SUPER_ADMIN',
  })

  if (onlySuperAdmin && rol !== 'SUPER_ADMIN') {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-gray-400 gap-3">
        <svg className="w-12 h-12 opacity-30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M12 15v2m0 0v2m0-2h2m-2 0H10m2-9a3 3 0 110 6 3 3 0 010-6zm0 0V4" />
        </svg>
        <p className="font-medium text-gray-500">Acceso restringido</p>
        <p className="text-sm">Esta sección es solo para administradores de plataforma.</p>
      </div>
    )
  }

  if (rol === 'SUPER_ADMIN') return <Outlet />

  if (isLoading) return null

  const inst: Institucion | undefined = data?.data?.data
  if (inst && !inst[modulo]) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-gray-400 gap-3">
        <svg className="w-12 h-12 opacity-30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M12 15v2m0 0v2m0-2h2m-2 0H10m2-9a3 3 0 110 6 3 3 0 010-6zm0 0V4" />
        </svg>
        <p className="font-medium text-gray-500">Módulo no habilitado</p>
        <p className="text-sm">Este módulo no está activo para tu institución.</p>
      </div>
    )
  }

  return <Outlet />
}
