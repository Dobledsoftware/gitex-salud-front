import { useState } from 'react'
import type { ComponentType } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { clsx } from 'clsx'
import {
  LayoutDashboard,
  CalendarDays,
  Clock,
  Users,
  Building2,
  Settings,
  ClipboardList,
  LogOut,
  ChevronLeft,
  ChevronDown,
  Check,
  Wallet,
  BarChart3,
  UtensilsCrossed,
  ShoppingBag,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/hooks/useAuth'
import { useUiStore } from '@/store/uiStore'
import { useAuthStore } from '@/store/authStore'
import { institucionService } from '@/services/institucion.service'
import { APP_NAME } from '@/config/constants'
import { useT, useLang } from '@/i18n/LangContext'
import type { Institucion } from '@/types/entities.types'

interface NavItem {
  labelKey: string
  href: string
  icon: ComponentType<{ className?: string }>
  roles?: string[]
  modulo?: 'agendas' | 'caja' | 'reparto' | 'dashboard'
}

const navItems: NavItem[] = [
  { labelKey: 'nav.dashboard',       href: '/dashboard',              icon: LayoutDashboard, modulo: 'dashboard' },
  { labelKey: 'nav.agendas',         href: '/agendas',                icon: CalendarDays,   modulo: 'agendas' },
  { labelKey: 'nav.myAppointments',  href: '/mis-turnos',             icon: Clock,          modulo: 'agendas' },
  { labelKey: 'nav.users',           href: '/admin/usuarios',         icon: Users,          roles: ['SUPER_ADMIN', 'OWNER_INSTITUCION'] },
  { labelKey: 'nav.institutions',    href: '/admin/instituciones',    icon: Building2,      roles: ['SUPER_ADMIN', 'OWNER_INSTITUCION'] },
  { labelKey: 'nav.auditoria',       href: '/admin/auditoria',        icon: ClipboardList,  roles: ['SUPER_ADMIN'] },
  { labelKey: 'nav.caja',            href: '/caja',                   icon: Wallet,         roles: ['SUPER_ADMIN', 'OWNER_INSTITUCION'], modulo: 'caja' },
  { labelKey: 'nav.cajaPlatforma',   href: '/admin/plataforma/caja',  icon: BarChart3,      roles: ['SUPER_ADMIN'] },
  { labelKey: 'nav.menus',           href: '/reparto/menus',          icon: UtensilsCrossed, roles: ['SUPER_ADMIN', 'OWNER_INSTITUCION'], modulo: 'reparto' },
  { labelKey: 'nav.pedidosReparto',  href: '/reparto/pedidos',        icon: ShoppingBag,    roles: ['SUPER_ADMIN', 'OWNER_INSTITUCION'], modulo: 'reparto' },
  { labelKey: 'nav.system',          href: '/sistema',                icon: Settings,       roles: ['SUPER_ADMIN'] },
]

export function Sidebar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { rol, logout, username } = useAuth()
  const { sidebarOpen, toggleSidebar, activeInstitucionId, setActiveInstitucion } = useUiStore()
  const { institucionId, instDns } = useAuthStore()

  const handleLogout = () => {
    logout()
    navigate(instDns ? `/i/${instDns}/login` : '/login', { replace: true })
  }
  const [switcherOpen, setSwitcherOpen] = useState(false)
  const t = useT()
  const { lang, setLang } = useLang()

  const { data } = useQuery({
    queryKey: ['instituciones-publicas'],
    queryFn: () => institucionService.getAll(),
  })

  const todasLasInstituciones: Institucion[] = data?.data?.data ?? []

  const misInstituciones =
    rol === 'SUPER_ADMIN'
      ? todasLasInstituciones.filter((i) => i.activo)
      : todasLasInstituciones.filter((i) => i.id_institucion === institucionId)

  const institucionActiva = misInstituciones.find((i) => i.id_institucion === activeInstitucionId)

  const visible = navItems.filter((item) => {
    if (item.roles && (!rol || !item.roles.includes(rol))) return false
    if (item.modulo) {
      // SUPER_ADMIN siempre ve el Dashboard (tiene su propio dashboard de plataforma)
      if (item.modulo === 'dashboard' && rol === 'SUPER_ADMIN') return true
      if (!institucionActiva) return false
      if (item.modulo === 'agendas'   && !institucionActiva.modulo_agendas)   return false
      if (item.modulo === 'caja'      && !institucionActiva.modulo_caja)      return false
      if (item.modulo === 'reparto'   && !institucionActiva.modulo_reparto)   return false
      if (item.modulo === 'dashboard' && !institucionActiva.modulo_dashboard) return false
    }
    return true
  })

  return (
    <aside
      className={clsx(
        'flex flex-col bg-gray-900 text-white transition-all duration-300',
        // Mobile: drawer fixed que desliza
        'fixed inset-y-0 left-0 z-40 w-64',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full',
        // Desktop: sidebar inline colapsable
        'lg:relative lg:inset-auto lg:z-auto lg:translate-x-0 lg:shrink-0',
        sidebarOpen ? 'lg:w-64' : 'lg:w-16',
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-700 min-h-[64px]">
        {sidebarOpen && (
          <span className="font-bold text-lg truncate">{APP_NAME}</span>
        )}
        <button
          onClick={toggleSidebar}
          className="p-1 rounded hover:bg-gray-700 transition-colors ml-auto"
        >
          <ChevronLeft
            className={clsx('w-5 h-5 transition-transform', !sidebarOpen && 'rotate-180')}
          />
        </button>
      </div>

      {/* Selector de institución activa */}
      {misInstituciones.length > 0 && (
        <div className="relative px-2 py-2 border-b border-gray-700">
          <button
            onClick={() => sidebarOpen && setSwitcherOpen((o) => !o)}
            title={!sidebarOpen ? (institucionActiva?.nombre ?? t('nav.noInstitution')) : undefined}
            className={clsx(
              'w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors',
              'bg-gray-800 hover:bg-gray-700',
              !sidebarOpen && 'justify-center',
            )}
          >
            <Building2 className="w-4 h-4 shrink-0 text-blue-400" />
            {sidebarOpen && (
              <>
                <span className="flex-1 text-left truncate text-gray-200 text-xs">
                  {institucionActiva?.nombre ?? t('nav.noInstitution')}
                </span>
                <ChevronDown
                  className={clsx('w-3.5 h-3.5 text-gray-400 transition-transform', switcherOpen && 'rotate-180')}
                />
              </>
            )}
          </button>

          {switcherOpen && sidebarOpen && (
            <div className="absolute left-2 right-2 top-full mt-1 z-50 bg-gray-800 border border-gray-700 rounded-lg shadow-xl overflow-hidden">
              {misInstituciones.map((inst) => (
                <button
                  key={inst.id_institucion}
                  onClick={() => {
                    setActiveInstitucion(inst.id_institucion)
                    setSwitcherOpen(false)
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-gray-200 hover:bg-gray-700 transition-colors"
                >
                  <Check
                    className={clsx(
                      'w-3.5 h-3.5 shrink-0',
                      inst.id_institucion === activeInstitucionId ? 'text-blue-400' : 'text-transparent',
                    )}
                  />
                  <span className="truncate">{inst.nombre}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 p-2 space-y-1">
        {visible.map((item) => (
          <Link
            key={item.href}
            to={item.href}
            onClick={() => {
              setSwitcherOpen(false)
              if (window.innerWidth < 1024) toggleSidebar()
            }}
            className={clsx(
              'flex items-center gap-3 px-3 py-2 rounded-lg transition-colors text-sm',
              pathname.startsWith(item.href)
                ? 'bg-blue-600 text-white'
                : 'text-gray-300 hover:bg-gray-700 hover:text-white',
              !sidebarOpen && 'justify-center',
            )}
            title={!sidebarOpen ? t((item.href === '/admin/instituciones' && rol === 'OWNER_INSTITUCION' ? 'nav.myInstitution' : item.labelKey) as Parameters<typeof t>[0]) : undefined}
          >
            <item.icon className="w-5 h-5 shrink-0" />
            {sidebarOpen && <span>{t((item.href === '/admin/instituciones' && rol === 'OWNER_INSTITUCION' ? 'nav.myInstitution' : item.labelKey) as Parameters<typeof t>[0])}</span>}
          </Link>
        ))}
      </nav>

      {/* Footer */}
      <div className="p-2 border-t border-gray-700 space-y-1">
        {/* Switch de idioma */}
        {sidebarOpen ? (
          <div className="flex rounded-lg border border-gray-700 overflow-hidden mx-1">
            {(['es', 'en'] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={clsx(
                  'flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium transition-colors',
                  lang === l ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-gray-200',
                )}
              >
                <span>{l === 'es' ? '🇦🇷' : '🇺🇸'}</span>
                <span>{l === 'es' ? 'Español' : 'English'}</span>
              </button>
            ))}
          </div>
        ) : (
          <button
            onClick={() => setLang(lang === 'es' ? 'en' : 'es')}
            title={lang === 'es' ? 'Switch to English' : 'Cambiar a Español'}
            className="flex items-center justify-center w-full py-1.5 text-gray-400 hover:text-white hover:bg-gray-700 rounded-lg transition-colors"
          >
            <span className="text-base">{lang === 'es' ? '🇺🇸' : '🇦🇷'}</span>
          </button>
        )}

        {sidebarOpen && (
          <p className="px-3 py-1 text-xs text-gray-400 truncate">{username}</p>
        )}
        <button
          onClick={handleLogout}
          className={clsx(
            'flex items-center gap-3 px-3 py-2 rounded-lg transition-colors text-sm text-gray-300 hover:bg-gray-700 hover:text-white w-full',
            !sidebarOpen && 'justify-center',
          )}
          title={!sidebarOpen ? t('nav.logout') : undefined}
        >
          <LogOut className="w-5 h-5 shrink-0" />
          {sidebarOpen && <span>{t('nav.logout')}</span>}
        </button>
      </div>
    </aside>
  )
}
