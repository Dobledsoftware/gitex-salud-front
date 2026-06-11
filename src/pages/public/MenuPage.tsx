import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { ShoppingCart, Plus, Minus, Trash2, MapPin, X, UtensilsCrossed, Clock } from 'lucide-react'
import { institucionService } from '@/services/institucion.service'
import { repartoService } from '@/services/reparto.service'
import { personaService } from '@/services/persona.service'
import { useAuthStore } from '@/store/authStore'
import { BottomNav } from '@/components/public/BottomNav'
import { useT } from '@/i18n/LangContext'
import type { MenuItem } from '@/types/entities.types'

type Cart = Record<number, number>

const WA_ICON_SM = <svg viewBox="0 0 24 24" className="w-4 h-4 fill-white"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>

function formatPrice(n: number) {
  return `$${n.toLocaleString('es-AR', { minimumFractionDigits: 0 })}`
}

export default function MenuPage() {
  const { dns } = useParams<{ dns: string }>()
  const navigate = useNavigate()
  const { isAuthenticated, personaId } = useAuthStore()
  const t = useT()

  const [cart, setCart] = useState<Cart>({})
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [direccion, setDireccion] = useState('')
  const [observaciones, setObservaciones] = useState('')
  const [nombreCliente, setNombreCliente] = useState('')
  const [telefonoCliente, setTelefonoCliente] = useState('')
  const [loadingGeo, setLoadingGeo] = useState(false)
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [metodoPago, setMetodoPago] = useState<'EFECTIVO' | 'TRANSFERENCIA'>('EFECTIVO')
  const [pedidoExitoso, setPedidoExitoso] = useState(false)
  const [confirmTransferOpen, setConfirmTransferOpen] = useState(false)

  const { data: instData } = useQuery({
    queryKey: ['institucion-dns', dns],
    queryFn: () => institucionService.getByDns(dns!),
    enabled: !!dns,
  })
  const institucion = instData?.data?.data
  const accentColor = institucion?.color_tema ?? '#2563eb'

  const { data: personaData } = useQuery({
    queryKey: ['persona-me', personaId],
    queryFn: () => personaService.getById(personaId!),
    enabled: !!personaId && isAuthenticated,
  })
  useEffect(() => {
    const dir = personaData?.data?.data?.direccion
    if (dir) setDireccion(dir)
  }, [personaData])

  const { data: estadoData } = useQuery({
    queryKey: ['reparto-estado', dns],
    queryFn: () => repartoService.getEstado(dns!),
    enabled: !!dns,
    refetchInterval: 60_000,
  })
  const abierto = estadoData?.data?.abierto ?? true

  const { data: menuData, isLoading } = useQuery({
    queryKey: ['menu-publico', dns],
    queryFn: () => repartoService.getMenuPublico(dns!),
    enabled: !!dns,
  })
  const items: MenuItem[] = menuData?.data?.data ?? []

  const pedidoMutation = useMutation({
    mutationFn: () =>
      repartoService.crearPedido(dns!, {
        direccion_entrega: direccion || undefined,
        latitud: coords?.lat,
        longitud: coords?.lng,
        observaciones: observaciones || undefined,
        nombre_cliente: !isAuthenticated ? (nombreCliente || undefined) : undefined,
        telefono_cliente: !isAuthenticated ? (telefonoCliente || undefined) : undefined,
        metodo_pago: metodoPago,
        items: Object.entries(cart)
          .filter(([, qty]) => qty > 0)
          .map(([id, cantidad]) => ({ id_menu_item: Number(id), cantidad })),
      }),
    onSuccess: () => {
      setCart({})
      setDireccion('')
      setObservaciones('')
      setNombreCliente('')
      setTelefonoCliente('')
      setCoords(null)
      if (metodoPago === 'TRANSFERENCIA' && tieneTransferencia) {
        setConfirmTransferOpen(false)
        setPedidoExitoso(true)
      } else {
        toast.success(t('menuPublico.pedidoExito'))
        setCheckoutOpen(false)
        if (isAuthenticated) navigate(`/i/${dns}/mis-pedidos`)
      }
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? t('menuPublico.pedidoError')),
  })

  const addToCart = (id: number) => setCart((c) => ({ ...c, [id]: (c[id] ?? 0) + 1 }))
  const removeFromCart = (id: number) => setCart((c) => {
    const next = { ...c, [id]: (c[id] ?? 1) - 1 }
    if (next[id] <= 0) delete next[id]
    return next
  })
  const clearItem = (id: number) => setCart((c) => { const n = { ...c }; delete n[id]; return n })

  const cartCount = Object.values(cart).reduce((a, b) => a + b, 0)
  const cartItems = items.filter((i) => cart[i.id_menu_item])
  const cartTotal = cartItems.reduce((sum, i) => sum + i.precio * (cart[i.id_menu_item] ?? 0), 0)

  const tieneTransferencia = !!(
    institucion?.permite_transferencia &&
    institucion?.cbu_alias &&
    institucion?.whatsapp
  )

  function waLinkPedido() {
    const num = (institucion!.whatsapp ?? '').replace(/\D/g, '')
    const text = `Hola! Te mando el comprobante de la transferencia por mi pedido:\nTotal: ${formatPrice(cartTotal)}\n\n[Adjunto comprobante]`
    return `https://wa.me/${num}?text=${encodeURIComponent(text)}`
  }

  const handleGeo = () => {
    if (!navigator.geolocation) return toast.error(t('menuPublico.geoError'))
    setLoadingGeo(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        toast.success(t('menuPublico.geoExito'))
        setLoadingGeo(false)
      },
      () => {
        toast.error(t('menuPublico.geoFail'))
        setLoadingGeo(false)
      }
    )
  }

  const handlePedido = () => {
    if (cartCount === 0) return toast.error(t('menuPublico.carritoVacio'))
    if (metodoPago === 'TRANSFERENCIA' && tieneTransferencia) {
      setConfirmTransferOpen(true)
    } else {
      pedidoMutation.mutate()
    }
  }

  if (institucion && !institucion.modulo_reparto) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center text-gray-400 p-6">
        <UtensilsCrossed className="w-12 h-12 mb-3 opacity-30" />
        <p className="text-lg font-medium text-gray-600">{t('menuPublico.noDisponible')}</p>
        <p className="text-sm mt-1">{t('menuPublico.noDisponibleDesc')}</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-white border-b border-gray-100 px-4 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {institucion?.logo_url && (
            <img src={institucion.logo_url} alt={institucion.nombre} className="h-8 w-8 rounded-full object-contain" />
          )}
          <div>
            <p className="font-bold text-gray-900 text-sm">{institucion?.nombre}</p>
            <p className="text-xs text-gray-400">{t('menuPublico.subtitulo')}</p>
          </div>
        </div>
        {cartCount > 0 && (
          <button
            onClick={() => setCheckoutOpen(true)}
            className="relative flex items-center gap-2 px-3 py-2 rounded-xl text-white text-sm font-medium transition-colors"
            style={{ backgroundColor: accentColor }}
          >
            <ShoppingCart className="w-4 h-4" />
            <span>{formatPrice(cartTotal)}</span>
            <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
              {cartCount}
            </span>
          </button>
        )}
      </div>

      {/* Banner cerrado */}
      {!abierto && (
        <div className="max-w-xl mx-auto px-4 pt-4">
          <div className="flex items-center gap-3 bg-gray-800 text-white rounded-2xl px-4 py-3">
            <Clock className="w-5 h-5 shrink-0 text-gray-300" />
            <div>
              <p className="text-sm font-semibold">{t('menuPublico.cerrado')}</p>
              <p className="text-xs text-gray-400">{t('menuPublico.cerradoDesc')}</p>
            </div>
          </div>
        </div>
      )}

      {/* Menú */}
      <div className="max-w-xl mx-auto px-4 pt-6">
        {isLoading ? (
          <p className="text-center text-gray-400 py-10">{t('menuPublico.cargando')}</p>
        ) : items.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <UtensilsCrossed className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p>{t('menuPublico.vacio')}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <div key={item.id_menu_item} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex gap-3">
                {item.imagen1 ? (
                  <img src={item.imagen1} alt={item.nombre} className="w-24 h-24 object-cover shrink-0" />
                ) : (
                  <div className="w-24 h-24 bg-gray-100 flex items-center justify-center shrink-0">
                    <UtensilsCrossed className="w-7 h-7 text-gray-300" />
                  </div>
                )}
                <div className="flex-1 py-3 pr-3 flex flex-col justify-between min-w-0">
                  <div>
                    <p className="font-semibold text-gray-900 text-sm">{item.nombre}</p>
                    {item.descripcion && (
                      <p className="text-xs text-gray-400 mt-0.5 line-clamp-2">{item.descripcion}</p>
                    )}
                    {item.stock === 0 && (
                      <span className="text-[10px] font-medium text-red-400 bg-red-50 px-1.5 py-0.5 rounded mt-1 inline-block">
                        {t('menuPublico.sinStock')}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <span className="font-bold text-gray-900">{formatPrice(item.precio)}</span>
                    {cart[item.id_menu_item] ? (
                      <div className="flex items-center gap-2">
                        <button onClick={() => removeFromCart(item.id_menu_item)} className="w-7 h-7 rounded-full border border-gray-200 flex items-center justify-center hover:bg-gray-50 transition-colors">
                          <Minus className="w-3.5 h-3.5 text-gray-600" />
                        </button>
                        <span className="text-sm font-bold text-gray-900 w-5 text-center">{cart[item.id_menu_item]}</span>
                        <button
                          onClick={() => addToCart(item.id_menu_item)}
                          disabled={item.stock > 0 && cart[item.id_menu_item] >= item.stock}
                          className="w-7 h-7 rounded-full flex items-center justify-center text-white transition-colors disabled:opacity-40"
                          style={{ backgroundColor: accentColor }}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => addToCart(item.id_menu_item)}
                        disabled={item.stock === 0 || !abierto}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-white transition-colors disabled:opacity-40"
                        style={{ backgroundColor: (item.stock === 0 || !abierto) ? '#9ca3af' : accentColor }}
                      >
                        <Plus className="w-3 h-3" />
                        {t('menuPublico.agregar')}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="text-center py-8">
        <a href="https://dobledsoftware.com.ar" target="_blank" rel="noreferrer"
          className="text-xs text-gray-400 hover:text-gray-600 transition-colors">
          🇦🇷 Industria Argentina · Doble D Software
        </a>
      </div>

      {/* Floating cart button */}
      {cartCount > 0 && !checkoutOpen && (
        <div
          className="fixed left-0 right-0 z-40 px-4 flex justify-center"
          style={{ bottom: isAuthenticated ? '76px' : '16px' }}
        >
          <button
            onClick={() => setCheckoutOpen(true)}
            className="w-full max-w-xl flex items-center justify-between px-5 py-4 rounded-2xl text-white font-bold shadow-2xl active:opacity-80 transition-opacity"
            style={{ backgroundColor: accentColor }}
          >
            <span className="flex items-center justify-center w-7 h-7 rounded-full text-sm font-bold" style={{ backgroundColor: 'rgba(255,255,255,0.25)' }}>
              {cartCount}
            </span>
            <span className="text-sm">{t('menuPublico.verPedido')}</span>
            <span className="text-sm">{formatPrice(cartTotal)}</span>
          </button>
        </div>
      )}

      {/* Checkout drawer */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-[60] flex flex-col">
          <div className="flex-1 bg-black/50" onClick={() => !pedidoExitoso && setCheckoutOpen(false)} />
          <div className="bg-white rounded-t-2xl px-4 pt-5 pb-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-bold text-gray-900">{t('menuPublico.checkout.title')}</h2>
              {!pedidoExitoso && (
                <button onClick={() => setCheckoutOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100">
                  <X className="w-4 h-4 text-gray-500" />
                </button>
              )}
            </div>

            {pedidoExitoso ? (
              /* Pantalla de éxito con transferencia */
              <div className="space-y-4">
                <div className="bg-green-50 border border-green-200 rounded-xl px-4 py-4 space-y-3">
                  <p className="font-bold text-green-800">✅ {t('menuPublico.checkout.pedidoConfirmado')}</p>
                  <p className="text-sm text-green-700">
                    {t('menuPublico.checkout.instruccionTransferenciaPost').replace('${monto}', formatPrice(cartTotal))}
                  </p>
                  <div className="bg-white rounded-lg border border-green-200 px-3 py-2 space-y-1">
                    <p className="text-xs text-gray-500 mb-0.5">{t('menuPublico.checkout.cbuAliasLabel')}</p>
                    <p className="font-mono font-bold text-gray-900 select-all">{institucion?.cbu_alias}</p>
                    {institucion?.transferencia_titular && (
                      <p className="text-xs text-gray-600"><span className="font-medium">Titular:</span> {institucion.transferencia_titular}</p>
                    )}
                    {institucion?.transferencia_cuil && (
                      <p className="text-xs text-gray-600"><span className="font-medium">CUIL:</span> {institucion.transferencia_cuil}</p>
                    )}
                  </div>
                  <a
                    href={waLinkPedido()}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-center gap-2 w-full py-3 rounded-xl text-white font-semibold text-sm"
                    style={{ backgroundColor: '#25D366' }}
                  >
                    {WA_ICON_SM}
                    {t('menuPublico.checkout.enviarComprobante')}
                  </a>
                </div>
                <button
                  onClick={() => { setPedidoExitoso(false); setCheckoutOpen(false); if (isAuthenticated) navigate(`/i/${dns}/mis-pedidos`) }}
                  className="w-full text-center text-sm text-gray-500 underline"
                >
                  {t('menuPublico.checkout.verMisPedidos')}
                </button>
              </div>
            ) : (
              <>
                {/* Items del carrito */}
                <div className="space-y-3 mb-5">
                  {cartItems.map((item) => (
                    <div key={item.id_menu_item} className="flex items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{item.nombre}</p>
                        <p className="text-xs text-gray-400">{formatPrice(item.precio)} × {cart[item.id_menu_item]}</p>
                      </div>
                      <p className="text-sm font-bold text-gray-900 shrink-0">
                        {formatPrice(item.precio * cart[item.id_menu_item])}
                      </p>
                      <div className="flex items-center gap-1 shrink-0">
                        <button onClick={() => removeFromCart(item.id_menu_item)} className="w-6 h-6 rounded-full border flex items-center justify-center hover:bg-gray-50">
                          <Minus className="w-3 h-3 text-gray-500" />
                        </button>
                        <span className="w-5 text-center text-sm font-bold">{cart[item.id_menu_item]}</span>
                        <button onClick={() => addToCart(item.id_menu_item)} className="w-6 h-6 rounded-full border flex items-center justify-center hover:bg-gray-50">
                          <Plus className="w-3 h-3 text-gray-500" />
                        </button>
                        <button onClick={() => clearItem(item.id_menu_item)} className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-red-50 text-red-400 ml-1">
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <div className="border-t pt-3 flex justify-between font-bold text-gray-900">
                    <span>{t('menuPublico.checkout.total')}</span>
                    <span>{formatPrice(cartTotal)}</span>
                  </div>
                </div>

                {/* Datos de contacto */}
                {!isAuthenticated && (
                  <div className="space-y-3 mb-5">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">{t('menuPublico.checkout.nombre')}</label>
                      <input value={nombreCliente} onChange={(e) => setNombreCliente(e.target.value)}
                        placeholder={t('menuPublico.checkout.nombrePlaceholder')} maxLength={100}
                        className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2"
                        style={{ '--tw-ring-color': accentColor } as React.CSSProperties} />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">{t('menuPublico.checkout.telefono')}</label>
                      <input value={telefonoCliente} onChange={(e) => setTelefonoCliente(e.target.value)}
                        placeholder={t('menuPublico.checkout.telefonoPlaceholder')} maxLength={20}
                        className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2"
                        style={{ '--tw-ring-color': accentColor } as React.CSSProperties} />
                    </div>
                  </div>
                )}

                {/* Dirección */}
                <div className="space-y-3 mb-5">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('menuPublico.checkout.direccion')}</label>
                    <div className="flex gap-2">
                      <input value={direccion} onChange={(e) => setDireccion(e.target.value)}
                        placeholder={t('menuPublico.checkout.direccionPlaceholder')}
                        className="flex-1 border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2"
                        style={{ '--tw-ring-color': accentColor } as React.CSSProperties} />
                      <button onClick={handleGeo} disabled={loadingGeo}
                        title={t('menuPublico.checkout.usarUbicacion')}
                        className="px-3 py-2.5 border border-gray-200 rounded-xl text-gray-500 hover:bg-gray-50 transition-colors disabled:opacity-50">
                        {loadingGeo ? '…' : <MapPin className="w-4 h-4" />}
                      </button>
                    </div>
                    {coords && (
                      <p className="text-xs text-green-600 mt-1">
                        📍 {t('menuPublico.checkout.ubicacionObtenida')} ({coords.lat.toFixed(4)}, {coords.lng.toFixed(4)})
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('menuPublico.checkout.observaciones')}</label>
                    <textarea value={observaciones} onChange={(e) => setObservaciones(e.target.value)}
                      placeholder={t('menuPublico.checkout.observacionesPlaceholder')} rows={2}
                      className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 resize-none"
                      style={{ '--tw-ring-color': accentColor } as React.CSSProperties} />
                  </div>
                </div>

                {/* Método de pago */}
                {tieneTransferencia && (
                  <div className="mb-4 space-y-2">
                    <p className="text-sm font-medium text-gray-700">{t('menuPublico.checkout.metodoPago')}</p>
                    <div className="flex gap-3">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input type="radio" name="metodoPagoReparto" value="EFECTIVO"
                          checked={metodoPago === 'EFECTIVO'} onChange={() => setMetodoPago('EFECTIVO')}
                          style={{ accentColor }} />
                        <span className="text-sm text-gray-700">{t('menuPublico.checkout.efectivo')}</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input type="radio" name="metodoPagoReparto" value="TRANSFERENCIA"
                          checked={metodoPago === 'TRANSFERENCIA'} onChange={() => setMetodoPago('TRANSFERENCIA')}
                          style={{ accentColor }} />
                        <span className="text-sm text-gray-700">{t('menuPublico.checkout.transferencia')}</span>
                      </label>
                    </div>
                    {metodoPago === 'TRANSFERENCIA' && (
                      <div className="bg-gray-50 rounded-xl border border-gray-200 px-3 py-2.5 text-xs text-gray-700 space-y-1">
                        <p className="font-semibold mb-0.5">{t('menuPublico.checkout.cbuAlias')}</p>
                        <p className="font-mono text-sm font-bold text-gray-900 select-all">{institucion?.cbu_alias}</p>
                        {institucion?.transferencia_titular && (
                          <p className="text-gray-600"><span className="font-medium">Titular:</span> {institucion.transferencia_titular}</p>
                        )}
                        {institucion?.transferencia_cuil && (
                          <p className="text-gray-600"><span className="font-medium">CUIL:</span> {institucion.transferencia_cuil}</p>
                        )}
                        <p className="text-gray-500 pt-0.5">{t('menuPublico.checkout.instruccionTransferencia')}</p>
                      </div>
                    )}
                  </div>
                )}

                <button
                  onClick={handlePedido}
                  disabled={pedidoMutation.isPending || cartCount === 0}
                  className="w-full py-3.5 rounded-xl text-white font-semibold text-sm disabled:opacity-50 transition-colors"
                  style={{ backgroundColor: accentColor }}
                >
                  {pedidoMutation.isPending
                    ? t('menuPublico.checkout.enviando')
                    : `${t('menuPublico.checkout.pedir')} · ${formatPrice(cartTotal)}`}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal confirmación transferencia */}
      {confirmTransferOpen && (
        <div className="fixed inset-0 z-[60] flex flex-col">
          <div className="flex-1 bg-black/50" onClick={() => setConfirmTransferOpen(false)} />
          <div className="bg-white rounded-t-2xl px-5 pt-6 pb-10 space-y-5">
            <div>
              <p className="text-base font-bold text-gray-900">{t('menuPublico.checkout.confirmTransferenciaTitle')}</p>
              <p className="text-sm text-gray-500 mt-1">
                {t('menuPublico.checkout.confirmTransferenciaDesc').replace('${monto}', formatPrice(cartTotal))}
              </p>
            </div>
            <div className="bg-gray-50 rounded-xl border border-gray-200 px-4 py-3 space-y-1">
              <p className="text-xs text-gray-500">{t('menuPublico.checkout.cbuAliasLabel')}</p>
              <p className="font-mono font-bold text-gray-900 select-all">{institucion?.cbu_alias}</p>
            </div>
            <div className="space-y-2">
              <button
                onClick={() => pedidoMutation.mutate()}
                disabled={pedidoMutation.isPending}
                className="w-full py-3.5 rounded-2xl text-white font-bold text-sm disabled:opacity-50"
                style={{ backgroundColor: accentColor }}
              >
                {pedidoMutation.isPending ? t('menuPublico.checkout.enviando') : t('menuPublico.checkout.confirmBtn')}
              </button>
              <button onClick={() => setConfirmTransferOpen(false)} className="w-full py-3 text-sm text-gray-500">
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {isAuthenticated && <BottomNav dns={dns!} accentColor={accentColor} moduloReparto />}
    </div>
  )
}
