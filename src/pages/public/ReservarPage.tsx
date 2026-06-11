import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { institucionService } from '@/services/institucion.service'
import { agendaService } from '@/services/agenda.service'
import { slotService } from '@/services/slot.service'
import { turnoService } from '@/services/turno.service'
import { useAuthStore } from '@/store/authStore'
import { DateStrip } from '@/components/public/DateStrip'
import { LoadingOverlay } from '@/components/ui/LoadingOverlay'
import { PullToRefresh } from '@/components/ui/PullToRefresh'
import { useT } from '@/i18n/LangContext'
import { ofertaService } from '@/services/oferta.service'
import type { Agenda, AgendaConfig, OfertaCalculoResponse, OfertaConfig, Slot } from '@/types/entities.types'

type Step = 1 | 2 | 3 | 4

const WA_ICON = <svg viewBox="0 0 24 24" className="w-5 h-5 fill-white"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T12:00:00')
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

function formatDate(dateStr: string): string {
  return new Date(dateStr + 'T12:00:00').toLocaleDateString('es-AR', {
    weekday: 'long', day: 'numeric', month: 'long',
  })
}

export default function ReservarPage() {
  const { dns } = useParams<{ dns: string }>()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const userId = useAuthStore((s) => s.userId)
  const t = useT()

  const [step, setStep] = useState<Step>(1)
  const [selectedAgenda, setSelectedAgenda] = useState<Agenda | null>(null)
  const [selectedDate, setSelectedDate] = useState<string>('')
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null)
  const [motivo, setMotivo] = useState('')
  const [metodoPago, setMetodoPago] = useState<'mp' | 'transfer'>('mp')
  const [turnoConfirmado, setTurnoConfirmado] = useState<{ monto: string } | null>(null)
  const [confirmTransferOpen, setConfirmTransferOpen] = useState(false)
  const [codigoPromo, setCodigoPromo] = useState('')
  const [descuento, setDescuento] = useState<OfertaCalculoResponse | null>(null)
  const [calculandoDesc, setCalculandoDesc] = useState(false)

  const { data: instData, isLoading: instLoading } = useQuery({
    queryKey: ['institucion-dns', dns],
    queryFn: () => institucionService.getByDns(dns!),
    enabled: !!dns,
  })
  const institucion = instData?.data?.data
  const accentColor = institucion?.color_tema ?? '#2563eb'

  const { data: agendasData, isLoading: agendasLoading } = useQuery({
    queryKey: ['agendas-inst', institucion?.id_institucion],
    queryFn: () => agendaService.getByInstitucion(institucion!.id_institucion),
    enabled: !!institucion,
  })
  const agendas = (agendasData?.data?.data ?? []).filter((a) => a.activo)

  const { data: ofertasData } = useQuery({
    queryKey: ['ofertas-publicas', dns, selectedAgenda?.id_agenda],
    queryFn: () => ofertaService.getOfertasPublicas(dns!, selectedAgenda!.id_agenda).then(r => r.data.data as OfertaConfig[]),
    enabled: !!dns && !!(institucion?.modulo_ofertas) && !!selectedAgenda,
  })
  const ofertasActivas = ofertasData ?? []
  const tieneOfertas = ofertasActivas.length > 0
  const tieneCodigoPromo = ofertasActivas.some(o => o.tipo === 'CODIGO_PROMOCIONAL')

  async function calcularDescuento(codigo?: string) {
    if (!dns || !selectedAgenda || !selectedSlot || !selectedDate) return
    setCalculandoDesc(true)
    try {
      const res = await ofertaService.calcularDescuento(dns, selectedAgenda.id_agenda, {
        id_agenda: selectedAgenda.id_agenda,
        id_usuario: userId ?? undefined,
        fecha_hora: `${selectedDate}T${selectedSlot.hora_inicio}`,
        codigo_promo: codigo ?? (codigoPromo || undefined),
      })
      setDescuento(res.data.data as OfertaCalculoResponse)
    } catch { /* ignore */ }
    finally { setCalculandoDesc(false) }
  }

  const { data: configData } = useQuery({
    queryKey: ['agenda-config', selectedAgenda?.id_agenda],
    queryFn: () => agendaService.getConfig(selectedAgenda!.id_agenda),
    enabled: !!selectedAgenda && step >= 2,
  })
  const config: AgendaConfig | undefined = configData?.data?.data

  const today = new Date().toISOString().slice(0, 10)
  const minDate = config ? addDays(today, config.dias_anticipacion_min) : today
  const maxDate = config ? addDays(today, config.dias_anticipacion_max) : addDays(today, 60)

  const { data: slotsData, isLoading: slotsLoading } = useQuery({
    queryKey: ['slots', selectedAgenda?.id_agenda, selectedDate],
    queryFn: () => slotService.getSlots(selectedAgenda!.id_agenda, selectedDate),
    enabled: !!selectedAgenda && !!selectedDate && step === 3,
  })
  const slots: Slot[] = slotsData?.data?.data ?? []

  const bookMutation = useMutation({
    mutationFn: () =>
      turnoService.create(selectedAgenda!.id_agenda, {
        id_usuario: userId!,
        fecha_hora_inicio: `${selectedDate}T${selectedSlot!.hora_inicio}`,
        fecha_hora_fin: `${selectedDate}T${selectedSlot!.hora_fin}`,
        motivo: motivo || undefined,
        codigo_promo: codigoPromo || undefined,
      }),
    onSuccess: (res) => {
      const turno = res.data?.data
      qc.invalidateQueries({ queryKey: ['slots'] })
      const montoMostrar = descuento && descuento.descuento_porcentaje > 0 && descuento.monto_final
        ? descuento.monto_final.toFixed(2)
        : montoAnticipo
      if (metodoPago === 'transfer' && montoMostrar) {
        setTurnoConfirmado({ monto: montoMostrar })
      } else if (turno?.mp_init_point) {
        window.location.href = turno.mp_init_point
      } else {
        toast.success(t('reservar.exito'))
        qc.invalidateQueries({ queryKey: ['mis-turnos'] })
        navigate(`/i/${dns}/mis-turnos`)
      }
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      toast.error(msg ?? t('reservar.errorReserva'))
    },
  })

  const montoAnticipo =
    config?.requiere_anticipo && config?.precio_turno
      ? ((config.precio_turno * (config.porcentaje_anticipo ?? 10)) / 100).toFixed(2)
      : null

  const tieneTransferencia = !!(
    institucion?.permite_transferencia &&
    institucion?.cbu_alias &&
    institucion?.whatsapp
  )

  function getServicioLabel(rubro?: string): string {
    if (!rubro) return t('reservar.servicioDefault')
    const r = rubro.toUpperCase()
    if (['SALUD', 'CLINICA', 'HOSPITAL'].includes(r)) return t('reservar.servicioSalud')
    if (['GYM', 'FITNESS', 'DEPORTE'].includes(r)) return t('reservar.servicioDeporte')
    return t('reservar.servicioDefault')
  }

  function waLinkTurno() {
    const num = (institucion!.whatsapp ?? '').replace(/\D/g, '')
    const agenda = selectedAgenda?.nombre ?? ''
    const fecha = selectedDate ? formatDate(selectedDate) : ''
    const hora = selectedSlot?.hora_inicio?.slice(0, 5) ?? ''
    const monto = montoAnticipo ?? ''
    const text = `Hola! Te mando el comprobante de la transferencia por la seña del turno:\nAgenda: ${agenda}\nFecha: ${fecha} a las ${hora}\nMonto: $${monto}\n\n[Adjunto comprobante]`
    return `https://wa.me/${num}?text=${encodeURIComponent(text)}`
  }

  function handleConfirmBtn() {
    if (metodoPago === 'transfer' && montoAnticipo && tieneTransferencia) {
      setConfirmTransferOpen(true)
    } else {
      bookMutation.mutate()
    }
  }

  if (instLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-300 border-t-transparent" />
      </div>
    )
  }

  const stepTitles = [
    t('reservar.step1'), t('reservar.step2'),
    t('reservar.step3'), t('reservar.step4'),
  ]

  const handleRefresh = async () => {
    await qc.invalidateQueries({ queryKey: ['agendas-inst', institucion?.id_institucion] })
    await qc.invalidateQueries({ queryKey: ['slots'] })
  }

  return (
    <PullToRefresh onRefresh={handleRefresh} color={accentColor}>
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {bookMutation.isPending && (
        <LoadingOverlay message={t('reservar.reservando')} color={accentColor} />
      )}

      {/* Header */}
      <header className="px-5 pt-12 pb-4 text-white" style={{ backgroundColor: accentColor }}>
        <div className="max-w-lg mx-auto">
          <div className="flex items-center gap-3 mb-4">
            <button
              onClick={() => step === 1 ? navigate(`/i/${dns}/mis-turnos`) : setStep((s) => (s - 1) as Step)}
              className="w-9 h-9 rounded-full flex items-center justify-center active:opacity-70 transition-opacity"
              style={{ backgroundColor: 'rgba(255,255,255,0.2)' }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M15 19L8 12L15 5" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <div>
              <p className="text-xs text-white/60 font-medium">
                {t('reservar.paso').replace('{n}', String(step))}
              </p>
              <h1 className="text-lg font-bold">{stepTitles[step - 1]}</h1>
            </div>
          </div>
          <div className="flex gap-1.5">
            {[1, 2, 3, 4].map((s) => (
              <div
                key={s}
                className="h-1 flex-1 rounded-full transition-all duration-300"
                style={{ backgroundColor: s <= step ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.25)' }}
              />
            ))}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-lg mx-auto w-full px-4 py-5 pb-8">

        {/* Step 1: Agenda */}
        {step === 1 && (
          <div className="space-y-3">
            {agendasLoading ? (
              <AgendaSkeleton />
            ) : agendas.length === 0 ? (
              <div className="text-center py-12 text-gray-400 text-sm">{t('reservar.noAgendas')}</div>
            ) : (
              agendas.map((ag) => (
                <button
                  key={ag.id_agenda}
                  onClick={() => { setSelectedAgenda(ag); setSelectedDate(''); setStep(2) }}
                  className="w-full text-left bg-white rounded-2xl p-4 shadow-sm border border-gray-100 active:scale-[0.98] transition-transform"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-gray-900">{ag.nombre}</p>
                      {ag.especialidad && (
                        <p className="text-sm font-medium mt-0.5" style={{ color: accentColor }}>{ag.especialidad}</p>
                      )}
                      {ag.descripcion && (
                        <p className="text-sm text-gray-400 mt-0.5 line-clamp-2">{ag.descripcion}</p>
                      )}
                    </div>
                    <div className="shrink-0 flex items-center gap-1 text-gray-400">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                        <path d="M12 6V12L16 14M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                      </svg>
                      <span className="text-xs">{ag.duracion_turno_minutos} min</span>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-end">
                    <span className="text-xs font-semibold px-3 py-1 rounded-full" style={{ backgroundColor: `${accentColor}18`, color: accentColor }}>
                      {t('reservar.seleccionar')}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
        )}

        {/* Step 2: Fecha */}
        {step === 2 && selectedAgenda && (
          <div className="space-y-5">
            <div className="bg-white rounded-2xl px-4 py-3 shadow-sm border border-gray-100">
              <p className="text-xs text-gray-400">{t('reservar.labelAgenda')}</p>
              <p className="font-semibold text-gray-800">{selectedAgenda.nombre}</p>
            </div>
            <DateStrip minDate={minDate} maxDate={maxDate} value={selectedDate} onChange={setSelectedDate} accentColor={accentColor} />
            <button
              disabled={!selectedDate}
              onClick={() => setStep(3)}
              className="w-full py-4 rounded-2xl text-white font-semibold text-sm shadow-md disabled:opacity-40 active:opacity-80 transition-opacity"
              style={{ backgroundColor: accentColor }}
            >
              {t('reservar.verHorarios')}
            </button>
          </div>
        )}

        {/* Step 3: Slot */}
        {step === 3 && selectedAgenda && selectedDate && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl px-4 py-3 shadow-sm border border-gray-100">
              <p className="text-xs text-gray-400">{t('reservar.labelFecha')}</p>
              <p className="font-semibold text-gray-800 capitalize">{formatDate(selectedDate)}</p>
            </div>
            {slotsLoading ? (
              <SlotSkeleton />
            ) : slots.length === 0 ? (
              <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center shadow-sm">
                <p className="text-gray-400 text-sm">{t('reservar.noHorarios')}</p>
                <button onClick={() => setStep(2)} className="mt-3 text-sm font-semibold" style={{ color: accentColor }}>
                  {t('reservar.elegirOtraFecha')}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2.5">
                {slots.map((slot) => {
                  const isSelected = selectedSlot?.hora_inicio === slot.hora_inicio
                  return (
                    <button
                      key={slot.hora_inicio}
                      onClick={() => { setSelectedSlot(slot); setStep(4); setDescuento(null); setCodigoPromo(''); if (institucion?.modulo_ofertas) calcularDescuento('') }}
                      className="py-4 rounded-2xl text-sm font-bold shadow-sm transition-all active:scale-95 border"
                      style={isSelected
                        ? { backgroundColor: accentColor, color: 'white', borderColor: accentColor }
                        : { backgroundColor: 'white', color: '#374151', borderColor: '#f3f4f6' }
                      }
                    >
                      {slot.hora_inicio.slice(0, 5)}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* Step 4: Confirmar */}
        {step === 4 && selectedAgenda && selectedDate && selectedSlot && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-5 py-4 space-y-3">
                <ConfirmRow icon="👤" label={t('reservar.labelAgenda')} value={selectedAgenda.nombre} />
                {selectedAgenda.especialidad && (
                  <ConfirmRow icon="🏷️" label={getServicioLabel(institucion?.rubro)} value={selectedAgenda.especialidad} />
                )}
                <ConfirmRow icon="📅" label={t('reservar.labelFecha')} value={formatDate(selectedDate)} capitalize />
                <ConfirmRow icon="🕐" label={t('reservar.labelHorario')} value={`${selectedSlot.hora_inicio.slice(0, 5)} – ${selectedSlot.hora_fin.slice(0, 5)}`} />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                {t('reservar.motivo')} <span className="text-gray-400 font-normal">{t('reservar.motivoOpcional')}</span>
              </label>
              <textarea
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                rows={3}
                placeholder={t('reservar.motivoPlaceholder')}
                className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-base focus:outline-none focus:ring-2 resize-none shadow-sm"
                style={{ '--tw-ring-color': accentColor } as React.CSSProperties}
              />
            </div>

            {/* Ofertas / descuentos */}
            {tieneOfertas && montoAnticipo && !turnoConfirmado && (
              <div className="rounded-2xl bg-green-50 border border-green-200 px-4 py-3.5 space-y-3">
                <p className="text-sm font-semibold text-green-800">{t('ofertas.badge')}</p>
                {tieneCodigoPromo && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={codigoPromo}
                      onChange={e => setCodigoPromo(e.target.value.toUpperCase())}
                      placeholder={t('ofertas.codigoPlaceholder')}
                      className="flex-1 border border-green-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-green-500 outline-none bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => calcularDescuento(codigoPromo)}
                      disabled={calculandoDesc}
                      className="bg-green-600 hover:bg-green-700 text-white text-sm px-4 py-2 rounded-lg disabled:opacity-50"
                    >
                      {t('ofertas.aplicar')}
                    </button>
                  </div>
                )}
                {descuento && descuento.descuento_porcentaje > 0 && (
                  <div className="bg-green-100 rounded-lg px-3 py-2 text-sm text-green-800">
                    <span className="font-semibold">{t('ofertas.descuentoAplicado')} {descuento.descuento_porcentaje}%</span>
                    {descuento.descripcion && <p className="text-xs mt-0.5 text-green-700">{descuento.descripcion}</p>}
                    <p className="text-xs mt-1">
                      <span className="line-through text-green-600">${montoAnticipo}</span>
                      {' → '}
                      <span className="font-bold">${descuento.monto_final?.toFixed(2)}</span>
                    </p>
                  </div>
                )}
                {descuento?.codigo_invalido && (
                  <p className="text-xs text-red-600 font-medium">{t('ofertas.codigoInvalido')}</p>
                )}
              </div>
            )}

            {/* Anticipo */}
            {montoAnticipo && !turnoConfirmado && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3.5 space-y-3">
                <p className="font-bold text-amber-800 text-sm">
                  {t('reservar.anticipoRequerido')} ${descuento && descuento.descuento_porcentaje > 0 && descuento.monto_final ? descuento.monto_final.toFixed(2) : montoAnticipo}
                </p>

                {tieneTransferencia && (
                  <div className="space-y-2">
                    <p className="text-xs text-amber-700 font-medium">{t('reservar.comoQueryesPagar')}</p>
                    <div className="flex flex-col gap-2">
                      <label className="flex items-center gap-2.5 cursor-pointer">
                        <input type="radio" name="metodoPago" value="mp" checked={metodoPago === 'mp'} onChange={() => setMetodoPago('mp')} className="accent-amber-600" />
                        <span className="text-sm text-amber-800 font-medium">{t('reservar.mercadoPago')}</span>
                      </label>
                      <label className="flex items-center gap-2.5 cursor-pointer">
                        <input type="radio" name="metodoPago" value="transfer" checked={metodoPago === 'transfer'} onChange={() => setMetodoPago('transfer')} className="accent-amber-600" />
                        <span className="text-sm text-amber-800 font-medium">{t('reservar.transferenciaBancaria')}</span>
                      </label>
                    </div>
                    {metodoPago === 'transfer' && (
                      <div className="bg-white rounded-xl border border-amber-200 px-3 py-2.5 text-xs text-gray-700 space-y-1.5 mt-1">
                        <p className="font-semibold text-gray-800">{t('reservar.cbuParaTransferir')}</p>
                        <p className="font-mono text-base text-gray-900 select-all">{institucion!.cbu_alias}</p>
                        {institucion!.transferencia_titular && (
                          <p className="text-gray-600"><span className="font-medium">Titular:</span> {institucion!.transferencia_titular}</p>
                        )}
                        {institucion!.transferencia_cuil && (
                          <p className="text-gray-600"><span className="font-medium">CUIL:</span> {institucion!.transferencia_cuil}</p>
                        )}
                        <p className="text-gray-500 pt-0.5">{t('reservar.instruccionTransferencia')}</p>
                      </div>
                    )}
                  </div>
                )}

                {!tieneTransferencia && (
                  <p className="text-xs text-amber-600">{t('reservar.anticipoRedirectMP')}</p>
                )}
              </div>
            )}

            {/* Pantalla post-booking: instrucciones de transferencia */}
            {turnoConfirmado && (
              <div className="rounded-2xl border border-green-200 bg-green-50 px-4 py-5 space-y-4">
                <div>
                  <p className="font-bold text-green-800">✅ {t('reservar.turnoReservado')}</p>
                  <p className="text-sm text-green-700 mt-0.5">
                    {t('reservar.instruccionTransferenciaPost').replace('${monto}', turnoConfirmado.monto)}
                  </p>
                </div>
                <div className="bg-white rounded-xl border border-green-200 px-3 py-2.5 space-y-1">
                  <p className="text-xs text-gray-500 mb-0.5">{t('reservar.cbuAlias')}</p>
                  <p className="font-mono text-base font-bold text-gray-900 select-all">{institucion!.cbu_alias}</p>
                  {institucion!.transferencia_titular && (
                    <p className="text-xs text-gray-600"><span className="font-medium">Titular:</span> {institucion!.transferencia_titular}</p>
                  )}
                  {institucion!.transferencia_cuil && (
                    <p className="text-xs text-gray-600"><span className="font-medium">CUIL:</span> {institucion!.transferencia_cuil}</p>
                  )}
                </div>
                <a
                  href={waLinkTurno()}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-center gap-2 w-full py-3.5 rounded-2xl text-white font-bold text-base shadow-md"
                  style={{ backgroundColor: '#25D366' }}
                >
                  {WA_ICON}
                  {t('reservar.enviarComprobante')}
                </a>
                <button
                  onClick={() => { qc.invalidateQueries({ queryKey: ['mis-turnos'] }); navigate(`/i/${dns}/mis-turnos`) }}
                  className="w-full text-center text-sm text-gray-500 underline"
                >
                  {t('reservar.verMisTurnos')}
                </button>
              </div>
            )}

            {!turnoConfirmado && (
              <button
                disabled={bookMutation.isPending}
                onClick={handleConfirmBtn}
                className="w-full py-4 rounded-2xl text-white font-bold text-base shadow-lg disabled:opacity-50 active:opacity-80 transition-opacity"
                style={{ backgroundColor: accentColor }}
              >
                {bookMutation.isPending
                  ? t('reservar.reservando')
                  : montoAnticipo && metodoPago === 'mp'
                  ? `${t('reservar.pagarAnticipo')} $${montoAnticipo}`
                  : montoAnticipo && metodoPago === 'transfer'
                  ? `${t('reservar.reservarYTransferir')} $${montoAnticipo}`
                  : t('reservar.confirmarReserva')}
              </button>
            )}
          </div>
        )}
      </main>

      {/* Modal confirmación transferencia */}
      {confirmTransferOpen && (
        <div className="fixed inset-0 z-50 flex flex-col">
          <div className="flex-1 bg-black/50" onClick={() => setConfirmTransferOpen(false)} />
          <div className="bg-white rounded-t-2xl px-5 pt-6 pb-10 space-y-5">
            <div>
              <p className="text-base font-bold text-gray-900">{t('reservar.confirmTransferenciaTitle')}</p>
              <p className="text-sm text-gray-500 mt-1">
                {t('reservar.confirmTransferenciaDesc').replace('${monto}', montoAnticipo ?? '')}
              </p>
            </div>
            <div className="bg-gray-50 rounded-xl border border-gray-200 px-4 py-3 space-y-1">
              <p className="text-xs text-gray-500">{t('reservar.cbuAlias')}</p>
              <p className="font-mono font-bold text-gray-900 select-all">{institucion?.cbu_alias}</p>
            </div>
            <div className="space-y-2">
              <button
                onClick={() => { setConfirmTransferOpen(false); bookMutation.mutate() }}
                disabled={bookMutation.isPending}
                className="w-full py-3.5 rounded-2xl text-white font-bold text-sm disabled:opacity-50"
                style={{ backgroundColor: accentColor }}
              >
                {bookMutation.isPending ? t('reservar.reservando') : t('reservar.confirmBtn')}
              </button>
              <button
                onClick={() => setConfirmTransferOpen(false)}
                className="w-full py-3 text-sm text-gray-500"
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </PullToRefresh>
  )
}

function ConfirmRow({ icon, label, value, capitalize }: { icon: string; label: string; value: string; capitalize?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-xl w-8 text-center">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs text-gray-400">{label}</p>
        <p className={`text-sm font-semibold text-gray-800 ${capitalize ? 'capitalize' : ''}`}>{value}</p>
      </div>
    </div>
  )
}

function AgendaSkeleton() {
  return (
    <div className="space-y-3">
      {[1, 2].map(i => (
        <div key={i} className="bg-white rounded-2xl p-4 shadow-sm animate-pulse space-y-2">
          <div className="h-4 bg-gray-200 rounded-full w-40" />
          <div className="h-3 bg-gray-100 rounded-full w-28" />
          <div className="h-3 bg-gray-100 rounded-full w-52" />
        </div>
      ))}
    </div>
  )
}

function SlotSkeleton() {
  return (
    <div className="grid grid-cols-3 gap-2.5">
      {Array.from({ length: 9 }).map((_, i) => (
        <div key={i} className="h-14 rounded-2xl bg-white animate-pulse shadow-sm" />
      ))}
    </div>
  )
}
