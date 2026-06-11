import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown, ChevronUp, ShoppingBag, ArrowLeft } from 'lucide-react'
import { institucionService } from '@/services/institucion.service'
import { repartoService } from '@/services/reparto.service'
import { BottomNav } from '@/components/public/BottomNav'
import { PullToRefresh } from '@/components/ui/PullToRefresh'
import type { EstadoPedido, Pedido } from '@/types/entities.types'

const ESTADO_CONFIG: Record<EstadoPedido, { label: string; color: string }> = {
  PENDIENTE: { label: 'Pendiente', color: 'bg-yellow-100 text-yellow-700' },
  EN_PREPARACION: { label: 'En preparación', color: 'bg-blue-100 text-blue-700' },
  LISTO: { label: 'Listo para retirar', color: 'bg-purple-100 text-purple-700' },
  ENTREGADO: { label: 'Entregado', color: 'bg-green-100 text-green-700' },
  CANCELADO: { label: 'Cancelado', color: 'bg-red-100 text-red-500' },
}

function PedidoCard({ pedido }: { pedido: Pedido }) {
  const [expanded, setExpanded] = useState(false)
  const cfg = ESTADO_CONFIG[pedido.estado]

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-gray-900 text-sm">Pedido #{pedido.id_pedido}</span>
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${cfg.color}`}>{cfg.label}</span>
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              {new Date(pedido.fecha_alta).toLocaleString('es-AR', {
                day: '2-digit', month: '2-digit', year: 'numeric',
                hour: '2-digit', minute: '2-digit',
              })}
            </p>
          </div>
          <p className="font-bold text-gray-900 shrink-0">${pedido.total.toLocaleString('es-AR')}</p>
        </div>

        <button
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 transition-colors mt-3"
        >
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          {pedido.items.length} ítem{pedido.items.length !== 1 ? 's' : ''}
        </button>
      </div>

      {expanded && (
        <div className="border-t border-gray-100 px-4 py-3 bg-gray-50">
          <div className="space-y-1.5">
            {pedido.items.map((item) => (
              <div key={item.id_pedido_item} className="flex justify-between text-xs text-gray-600">
                <span>{item.cantidad}× {item.nombre_item}</span>
                <span className="font-medium">${item.subtotal.toLocaleString('es-AR')}</span>
              </div>
            ))}
          </div>
          {pedido.direccion_entrega && (
            <p className="text-xs text-gray-400 mt-2 border-t pt-2">📍 {pedido.direccion_entrega}</p>
          )}
          {pedido.observaciones && (
            <p className="text-xs text-gray-400 mt-1 italic">"{pedido.observaciones}"</p>
          )}
        </div>
      )}
    </div>
  )
}

export default function MisPedidosPage() {
  const { dns } = useParams<{ dns: string }>()
  const navigate = useNavigate()

  const { data: instData } = useQuery({
    queryKey: ['institucion-dns', dns],
    queryFn: () => institucionService.getByDns(dns!),
    enabled: !!dns,
  })
  const institucion = instData?.data?.data
  const accentColor = institucion?.color_tema ?? '#2563eb'

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['mis-pedidos', dns],
    queryFn: () => repartoService.getMisPedidos(dns!),
    enabled: !!dns,
  })
  const pedidos: Pedido[] = data?.data?.data ?? []

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <div className="sticky top-0 z-20 bg-white border-b border-gray-100 px-4 py-4 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-1 rounded-lg hover:bg-gray-100 transition-colors">
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </button>
        <div>
          <p className="font-bold text-gray-900 text-sm">Mis pedidos</p>
          <p className="text-xs text-gray-400">{institucion?.nombre}</p>
        </div>
      </div>

      <PullToRefresh onRefresh={async () => { await refetch() }}>
        <div className="max-w-xl mx-auto px-4 pt-6 space-y-3">
          {isLoading ? (
            <p className="text-center text-gray-400 py-10">Cargando…</p>
          ) : pedidos.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <ShoppingBag className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p>No tenés pedidos aún.</p>
              <button
                onClick={() => navigate(`/i/${dns}/menu`)}
                className="mt-4 text-sm font-medium transition-colors"
                style={{ color: accentColor }}
              >
                Ver el menú →
              </button>
            </div>
          ) : (
            pedidos.map((p) => <PedidoCard key={p.id_pedido} pedido={p} />)
          )}
        </div>
      </PullToRefresh>

      <BottomNav dns={dns!} accentColor={accentColor} moduloReparto />
    </div>
  )
}
