import { useSearchParams, useNavigate, useParams } from 'react-router-dom'

type EstadoPago = 'ok' | 'error' | 'pendiente'

const CONFIG: Record<EstadoPago, { emoji: string; title: string; desc: string; color: string }> = {
  ok: {
    emoji: '✓',
    title: '¡Pago realizado!',
    desc: 'Tu anticipo fue procesado correctamente. Recibirás un email con la confirmación de tu turno.',
    color: '#16a34a',
  },
  pendiente: {
    emoji: '⏳',
    title: 'Pago en proceso',
    desc: 'Tu pago está siendo procesado. Cuando se confirme recibirás un email con los detalles de tu turno.',
    color: '#d97706',
  },
  error: {
    emoji: '✕',
    title: 'Pago no completado',
    desc: 'No se pudo procesar el pago. Tu turno fue cancelado. Podés intentar reservar nuevamente.',
    color: '#dc2626',
  },
}

export default function PagoResultadoPage() {
  const { dns } = useParams<{ dns: string }>()
  const [params] = useSearchParams()
  const navigate = useNavigate()

  const rawEstado = params.get('estado') as EstadoPago | null
  const estado: EstadoPago = rawEstado && CONFIG[rawEstado] ? rawEstado : 'error'
  const { emoji, title, desc, color } = CONFIG[estado]

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-10 max-w-sm w-full text-center space-y-5">
        {/* Icono circular */}
        <div
          className="mx-auto flex items-center justify-center w-20 h-20 rounded-full text-white text-3xl font-bold"
          style={{ backgroundColor: color }}
        >
          {emoji}
        </div>

        <div className="space-y-2">
          <h1 className="text-xl font-bold text-gray-900">{title}</h1>
          <p className="text-sm text-gray-500 leading-relaxed">{desc}</p>
        </div>

        <div className="pt-2 flex flex-col gap-2">
          <button
            onClick={() => navigate(`/i/${dns}/mis-turnos`)}
            className="w-full rounded-lg py-2.5 text-sm font-medium text-white transition-colors"
            style={{ backgroundColor: color }}
          >
            Ver mis turnos
          </button>
          {estado === 'error' && (
            <button
              onClick={() => navigate(`/i/${dns}/reservar`)}
              className="w-full rounded-lg py-2.5 text-sm font-medium text-gray-700 border border-gray-200 hover:bg-gray-50 transition-colors"
            >
              Intentar nuevamente
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
