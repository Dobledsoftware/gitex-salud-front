import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { ShoppingBag, ChevronDown, ChevronUp, RefreshCw } from 'lucide-react'
import { useUiStore } from '@/store/uiStore'
import { useAuthStore } from '@/store/authStore'
import { repartoService } from '@/services/reparto.service'
import { institucionService } from '@/services/institucion.service'
import type { EstadoPedido, Pedido } from '@/types/entities.types'

const ESTADOS: { value: EstadoPedido | ''; label: string; color: string }[] = [
  { value: '', label: 'Todos', color: 'bg-gray-100 text-gray-700' },
  { value: 'PENDIENTE', label: 'Pendiente', color: 'bg-yellow-100 text-yellow-700' },
  { value: 'EN_PREPARACION', label: 'En preparación', color: 'bg-blue-100 text-blue-700' },
  { value: 'LISTO', label: 'Listo', color: 'bg-purple-100 text-purple-700' },
  { value: 'ENTREGADO', label: 'Entregado', color: 'bg-green-100 text-green-700' },
  { value: 'CANCELADO', label: 'Cancelado', color: 'bg-red-100 text-red-600' },
]

const SIGUIENTE: Partial<Record<EstadoPedido, EstadoPedido>> = {
  PENDIENTE: 'EN_PREPARACION',
  EN_PREPARACION: 'LISTO',
  LISTO: 'ENTREGADO',
}

const LABEL_SIGUIENTE: Partial<Record<EstadoPedido, string>> = {
  PENDIENTE: 'Iniciar preparación →',
  EN_PREPARACION: 'Marcar listo →',
  LISTO: 'Marcar entregado →',
}

function EstadoBadge({ estado }: { estado: EstadoPedido }) {
  const e = ESTADOS.find((s) => s.value === estado)
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${e?.color ?? 'bg-gray-100 text-gray-600'}`}>
      {e?.label ?? estado}
    </span>
  )
}

const METODOS_PAGO = [
  { value: 'EFECTIVO',      label: 'Efectivo' },
  { value: 'TARJETA',       label: 'Tarjeta' },
  { value: 'TRANSFERENCIA', label: 'Transferencia' },
] as const

function PedidoCard({ pedido, dns, onUpdate }: { pedido: Pedido; dns: string; onUpdate: () => void }) {
  const [expanded, setExpanded] = useState(false)
  const [eligiendoPago, setEligiendoPago] = useState(false)
  const qc = useQueryClient()

  const estadoMutation = useMutation({
    mutationFn: ({ estado, metodoPago }: { estado: string; metodoPago?: string }) =>
      repartoService.actualizarEstado(dns, pedido.id_pedido, estado, metodoPago),
    onSuccess: () => { onUpdate(); qc.invalidateQueries({ queryKey: ['pedidos-admin', dns] }) },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Error'),
  })

  function handleSiguiente() {
    const siguiente = SIGUIENTE[pedido.estado]
    if (!siguiente) return
    if (siguiente === 'ENTREGADO') {
      setEligiendoPago(true)
    } else {
      estadoMutation.mutate({ estado: siguiente })
    }
  }

  function confirmarEntrega(metodoPago: string) {
    setEligiendoPago(false)
    estadoMutation.mutate({ estado: 'ENTREGADO', metodoPago })
  }

  const siguiente = SIGUIENTE[pedido.estado]

  return (
    <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-gray-900">#{pedido.id_pedido}</span>
              <EstadoBadge estado={pedido.estado} />
              {pedido.metodo_pago && (
                <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">
                  {pedido.metodo_pago.charAt(0) + pedido.metodo_pago.slice(1).toLowerCase()}
                </span>
              )}
            </div>
            <p className="text-sm text-gray-600 mt-0.5 truncate">
              {pedido.nombre_cliente || 'Cliente sin nombre'}
              {pedido.telefono_cliente && ` · ${pedido.telefono_cliente}`}
            </p>
            {pedido.direccion_entrega && (
              <p className="text-xs text-gray-400 mt-0.5 truncate">📍 {pedido.direccion_entrega}</p>
            )}
            {pedido.latitud && pedido.longitud && (
              <a
                href={`https://www.google.com/maps?q=${pedido.latitud},${pedido.longitud}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-blue-500 hover:underline mt-0.5"
              >
                <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" fill="currentColor"/></svg>
                Ver en mapa
              </a>
            )}
          </div>
          <div className="text-right shrink-0">
            <p className="font-bold text-gray-900">${pedido.total.toLocaleString('es-AR')}</p>
            <p className="text-xs text-gray-400">{new Date(pedido.fecha_alta).toLocaleString('es-AR', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}</p>
          </div>
        </div>

        {pedido.observaciones && (
          <p className="text-xs text-gray-500 mt-2 bg-gray-50 rounded-lg px-3 py-2 italic">
            "{pedido.observaciones}"
          </p>
        )}

        <div className="flex items-center justify-between mt-3 gap-2">
          <button
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 transition-colors"
          >
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {pedido.items.length} ítem{pedido.items.length !== 1 ? 's' : ''}
          </button>
          <div className="flex flex-col items-end gap-2">
            {/* Selector de método de pago al entregar */}
            {eligiendoPago && (
              <div className="flex items-center gap-1.5 bg-green-50 border border-green-200 rounded-xl px-3 py-2">
                <span className="text-xs text-green-700 font-medium mr-1">¿Cómo pagó?</span>
                {METODOS_PAGO.map((m) => (
                  <button
                    key={m.value}
                    onClick={() => confirmarEntrega(m.value)}
                    disabled={estadoMutation.isPending}
                    className="text-xs px-2.5 py-1 rounded-lg bg-green-600 text-white hover:bg-green-700 transition-colors disabled:opacity-50 font-medium"
                  >
                    {m.label}
                  </button>
                ))}
                <button
                  onClick={() => setEligiendoPago(false)}
                  className="text-xs px-2 py-1 rounded-lg text-green-600 hover:bg-green-100 transition-colors"
                >
                  ✕
                </button>
              </div>
            )}
            {!eligiendoPago && (
              <div className="flex gap-2">
                {pedido.estado !== 'CANCELADO' && pedido.estado !== 'ENTREGADO' && (
                  <button
                    onClick={() => estadoMutation.mutate({ estado: 'CANCELADO' })}
                    disabled={estadoMutation.isPending}
                    className="text-xs px-3 py-1.5 rounded-lg border border-red-200 text-red-500 hover:bg-red-50 transition-colors disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                )}
                {SIGUIENTE[pedido.estado] && (
                  <button
                    onClick={handleSiguiente}
                    disabled={estadoMutation.isPending}
                    className="text-xs px-3 py-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors disabled:opacity-50 font-medium"
                  >
                    {estadoMutation.isPending ? '…' : LABEL_SIGUIENTE[pedido.estado]}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-gray-100 px-4 py-3 bg-gray-50">
          <table className="w-full text-xs text-gray-600">
            <thead>
              <tr className="text-gray-400 uppercase text-[10px]">
                <th className="text-left pb-1.5">Ítem</th>
                <th className="text-center pb-1.5">Cant.</th>
                <th className="text-right pb-1.5">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {pedido.items.map((item) => (
                <tr key={item.id_pedido_item}>
                  <td className="py-1">{item.nombre_item}</td>
                  <td className="text-center py-1">{item.cantidad}</td>
                  <td className="text-right py-1 font-medium">${item.subtotal.toLocaleString('es-AR')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default function PedidosPage() {
  const { activeInstitucionId } = useUiStore()
  const { rol } = useAuthStore()
  const [estadoFilter, setEstadoFilter] = useState<EstadoPedido | ''>('')

  const { data: instData } = useQuery({
    queryKey: ['instituciones'],
    queryFn: () => institucionService.getAll(),
    enabled: rol === 'SUPER_ADMIN',
  })
  const { data: singleInstData } = useQuery({
    queryKey: ['institucion', activeInstitucionId],
    queryFn: () => institucionService.getById(activeInstitucionId!),
    enabled: !!activeInstitucionId && rol !== 'SUPER_ADMIN',
  })

  const allInst = instData?.data?.data ?? []
  const activeInst = rol === 'SUPER_ADMIN'
    ? allInst.find((i) => i.id_institucion === activeInstitucionId)
    : singleInstData?.data?.data

  const dns = activeInst?.dns

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['pedidos-admin', dns, estadoFilter],
    queryFn: () => repartoService.getPedidos(dns!, { estado: estadoFilter || undefined, size: 50 }),
    enabled: !!dns,
    refetchInterval: 30_000,
  })
  const pedidos: Pedido[] = data?.data?.data?.content ?? []

  if (!dns) {
    return (
      <div className="text-center py-16 text-gray-400">
        <ShoppingBag className="w-10 h-10 mx-auto mb-3 opacity-30" />
        <p>Seleccioná una institución desde el menú lateral.</p>
      </div>
    )
  }

  if (activeInst && !activeInst.modulo_reparto) {
    return (
      <div className="text-center py-16 text-gray-400">
        <ShoppingBag className="w-10 h-10 mx-auto mb-3 opacity-30" />
        <p className="font-medium text-gray-600">Módulo Reparto deshabilitado</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Pedidos</h1>
          <p className="text-sm text-gray-500 mt-0.5">{activeInst?.nombre} · se actualiza cada 30s</p>
        </div>
        <button
          onClick={() => refetch()}
          className="flex items-center gap-1.5 px-3 py-2 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Actualizar
        </button>
      </div>

      {/* Filtro estados */}
      <div className="flex gap-2 flex-wrap">
        {ESTADOS.map((e) => (
          <button
            key={e.value}
            onClick={() => setEstadoFilter(e.value as EstadoPedido | '')}
            className={`text-xs px-3 py-1.5 rounded-full font-medium transition-colors border ${estadoFilter === e.value ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'}`}
          >
            {e.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <p className="text-gray-400 text-sm">Cargando…</p>
      ) : pedidos.length === 0 ? (
        <div className="text-center py-16 border-2 border-dashed border-gray-200 rounded-2xl text-gray-400">
          <ShoppingBag className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p>No hay pedidos{estadoFilter ? ` con estado "${ESTADOS.find(e => e.value === estadoFilter)?.label}"` : ''}.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {pedidos.map((pedido) => (
            <PedidoCard key={pedido.id_pedido} pedido={pedido} dns={dns} onUpdate={() => {}} />
          ))}
        </div>
      )}
    </div>
  )
}
