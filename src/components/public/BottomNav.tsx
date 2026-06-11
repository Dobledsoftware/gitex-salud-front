import { useNavigate, useLocation } from 'react-router-dom'

type Props = {
  dns: string
  accentColor: string
  moduloReparto?: boolean
}

function NavBtn({ onClick, active, color, icon, label }: {
  onClick: () => void
  active: boolean
  color: string
  icon: React.ReactNode
  label: string
}) {
  return (
    <button
      onClick={onClick}
      className="flex-1 flex flex-col items-center justify-center gap-1 h-full active:opacity-70 transition-opacity"
    >
      {icon}
      <span className="text-[10px] font-semibold" style={{ color: active ? color : '#9ca3af' }}>
        {label}
      </span>
    </button>
  )
}

export function BottomNav({ dns, accentColor, moduloReparto = false }: Props) {
  const navigate = useNavigate()
  const { pathname } = useLocation()

  if (moduloReparto) {
    const isMenu = pathname.includes('/menu')
    const isPedidos = pathname.includes('/mis-pedidos')
    const isDatos = pathname.includes('/mis-datos')

    return (
      <nav
        className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-gray-100 shadow-[0_-1px_12px_rgba(0,0,0,0.06)]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="max-w-lg mx-auto flex items-end h-16">
          <NavBtn
            onClick={() => navigate(`/i/${dns}/menu`)}
            active={isMenu}
            color={accentColor}
            label="Menú"
            icon={
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path d="M3 6h18M3 12h18M3 18h12" stroke={isMenu ? accentColor : '#9ca3af'} strokeWidth="2" strokeLinecap="round" />
              </svg>
            }
          />
          <NavBtn
            onClick={() => navigate(`/i/${dns}/mis-pedidos`)}
            active={isPedidos}
            color={accentColor}
            label="Mis pedidos"
            icon={
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4zM3 6h18M16 10a4 4 0 01-8 0" stroke={isPedidos ? accentColor : '#9ca3af'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            }
          />
          <NavBtn
            onClick={() => navigate(`/i/${dns}/mis-datos`)}
            active={isDatos}
            color={accentColor}
            label="Perfil"
            icon={
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path d="M20 21V19C20 16.7909 18.2091 15 16 15H8C5.79086 15 4 16.7909 4 19V21M16 7C16 9.20914 14.2091 11 12 11C9.79086 11 8 9.20914 8 7C8 4.79086 9.79086 3 12 3C14.2091 3 16 4.79086 16 7Z" stroke={isDatos ? accentColor : '#9ca3af'} strokeWidth="2" strokeLinecap="round" />
              </svg>
            }
          />
        </div>
      </nav>
    )
  }

  const isTurnos = pathname.includes('/mis-turnos') || pathname.includes('/historial')
  const isDatos = pathname.includes('/mis-datos')

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-gray-100 shadow-[0_-1px_12px_rgba(0,0,0,0.06)]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="max-w-lg mx-auto flex items-end h-16">
        <NavBtn
          onClick={() => navigate(`/i/${dns}/mis-turnos`)}
          active={isTurnos}
          color={accentColor}
          label="Turnos"
          icon={
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path d="M3 12L12 3L21 12V20C21 20.5523 20.5523 21 20 21H15V16C15 15.4477 14.5523 15 14 15H10C9.44772 15 9 15.4477 9 16V21H4C3.44772 21 3 20.5523 3 20V12Z" stroke={isTurnos ? accentColor : '#9ca3af'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          }
        />

        <div className="flex-1 flex flex-col items-center justify-end pb-1 gap-1">
          <button
            onClick={() => navigate(`/i/${dns}/reservar`)}
            className="w-14 h-14 rounded-full flex items-center justify-center shadow-lg -mt-6 active:scale-95 transition-transform"
            style={{ backgroundColor: accentColor }}
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
              <path d="M12 5V19M5 12H19" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          </button>
          <span className="text-[10px] font-semibold" style={{ color: accentColor }}>Reservar</span>
        </div>

        <NavBtn
          onClick={() => navigate(`/i/${dns}/mis-datos`)}
          active={isDatos}
          color={accentColor}
          label="Perfil"
          icon={
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path d="M20 21V19C20 16.7909 18.2091 15 16 15H8C5.79086 15 4 16.7909 4 19V21M16 7C16 9.20914 14.2091 11 12 11C9.79086 11 8 9.20914 8 7C8 4.79086 9.79086 3 12 3C14.2091 3 16 4.79086 16 7Z" stroke={isDatos ? accentColor : '#9ca3af'} strokeWidth="2" strokeLinecap="round" />
            </svg>
          }
        />
      </div>
    </nav>
  )
}
