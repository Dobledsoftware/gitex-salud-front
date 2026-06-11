import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { usuarioService } from '@/services/usuario.service'
import { authService } from '@/services/auth.service'
import { slotService } from '@/services/slot.service'
import { turnoService } from '@/services/turno.service'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import type { Slot, Usuario } from '@/types/entities.types'
import { useT } from '@/i18n/LangContext'

interface Props {
  open: boolean
  onClose: () => void
  agendaId: number
  institucionId: number
  permiteRegistroRapido: boolean
  onSuccess: () => void
  slotPreseleccionado?: { fecha: string; horaInicio: string }
}

export function NuevoTurnoModal({ open, onClose, agendaId, institucionId, permiteRegistroRapido, onSuccess, slotPreseleccionado }: Props) {
  const qc = useQueryClient()
  const t = useT()

  // Persona state
  const [query, setQuery] = useState('')
  const [resultados, setResultados] = useState<Usuario[]>([])
  const [searched, setSearched] = useState(false)
  const [buscando, setBuscando] = useState(false)
  const [personaId, setPersonaId] = useState<number | null>(null)
  const [personaLabel, setPersonaLabel] = useState('')
  const [showCrearForm, setShowCrearForm] = useState(false)
  const [nombreNuevo, setNombreNuevo] = useState('')
  const [apellidoNuevo, setApellidoNuevo] = useState('')
  const [emailNuevo, setEmailNuevo] = useState('')

  // Slot state
  const [fecha, setFecha] = useState('')
  const [slot, setSlot] = useState<Slot | null>(null)
  const [motivo, setMotivo] = useState('')
  const [pendingHora, setPendingHora] = useState<string | null>(null)

  useEffect(() => {
    if (open && slotPreseleccionado) {
      setFecha(slotPreseleccionado.fecha)
      setPendingHora(slotPreseleccionado.horaInicio)
      setSlot(null)
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const today = new Date().toISOString().slice(0, 10)

  const { data: slotsData, isLoading: slotsLoading } = useQuery({
    queryKey: ['slots', agendaId, fecha],
    queryFn: () => slotService.getSlots(agendaId, fecha),
    enabled: !!fecha,
  })
  const slots: Slot[] = slotsData?.data?.data ?? []

  useEffect(() => {
    if (pendingHora && slots.length > 0) {
      const match = slots.find(s => s.hora_inicio.startsWith(pendingHora))
      if (match) { setSlot(match); setPendingHora(null) }
    }
  }, [slots, pendingHora])

  const buscar = async () => {
    if (!query.trim() || query.trim().length < 2) return
    setBuscando(true)
    setSearched(false)
    try {
      const res = await usuarioService.buscarPorQuery(query.trim(), institucionId)
      setResultados(res.data.data ?? [])
      setSearched(true)
    } catch {
      setResultados([])
      setSearched(true)
    } finally {
      setBuscando(false)
    }
  }

  const seleccionar = (u: Usuario) => {
    setPersonaId(u.id_usuario)
    setPersonaLabel(`${u.apellido ?? ''} ${u.nombre ?? ''}`.trim() || u.username)
    setResultados([])
    setSearched(false)
    setQuery('')
  }

  const crearMutation = useMutation({
    mutationFn: () =>
      authService.registroRapido({
        id_institucion: institucionId,
        nombre: nombreNuevo.trim(),
        apellido: apellidoNuevo.trim() || 'S/A',
        email: emailNuevo.trim() || undefined,
      }),
    onSuccess: (res) => {
      const u = res.data.data
      setPersonaId(u.id_usuario)
      setPersonaLabel(`${apellidoNuevo} ${nombreNuevo}`.trim() || nombreNuevo)
      setShowCrearForm(false)
      toast.success(t('turnos.personCreatedOk'))
    },
    onError: () => toast.error(t('turnos.personCreateError')),
  })

  const turnoMutation = useMutation({
    mutationFn: () =>
      turnoService.create(agendaId, {
        id_usuario: personaId!,
        fecha_hora_inicio: `${fecha}T${slot!.hora_inicio}`,
        fecha_hora_fin: `${fecha}T${slot!.hora_fin}`,
        motivo: motivo.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success(t('turnos.createdOk'))
      qc.invalidateQueries({ queryKey: ['turnos-rango', agendaId] })
      onSuccess()
      handleClose()
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      toast.error(msg ?? t('turnos.createError'))
    },
  })

  const handleClose = () => {
    setQuery('')
    setResultados([])
    setSearched(false)
    setBuscando(false)
    setPersonaId(null)
    setPersonaLabel('')
    setShowCrearForm(false)
    setNombreNuevo('')
    setApellidoNuevo('')
    setEmailNuevo('')
    setFecha('')
    setSlot(null)
    setMotivo('')
    setPendingHora(null)
    onClose()
  }

  const personaConfirmada = personaId !== null
  const puedeConfirmar = personaConfirmada && !!fecha && !!slot
  const isSlotFijo = !!slotPreseleccionado

  return (
    <Modal open={open} onClose={handleClose} title={t('turnos.newManual')}>
      <div className="space-y-5">

        {/* ── Persona ── */}
        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            {t('turnos.personSection')}
          </h3>

          {/* Persona confirmada */}
          {personaConfirmada && (
            <div className="flex items-center justify-between rounded-lg bg-green-50 border border-green-200 px-3 py-2">
              <div>
                <p className="text-sm font-medium text-green-800">{personaLabel}</p>
                <p className="text-xs text-green-600">{t('turnos.personFound')}</p>
              </div>
              <button
                onClick={() => { setPersonaId(null); setPersonaLabel('') }}
                className="text-xs text-green-600 hover:text-green-800 underline"
              >
                {t('turnos.change')}
              </button>
            </div>
          )}

          {/* Formulario de creación */}
          {!personaConfirmada && showCrearForm && (
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-blue-800">{t('turnos.personCreateTitle')}</p>
                <button
                  onClick={() => { setShowCrearForm(false); setNombreNuevo(''); setApellidoNuevo(''); setEmailNuevo('') }}
                  className="text-xs text-blue-600 hover:text-blue-800 underline"
                >
                  {t('common.cancel')}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={nombreNuevo}
                  onChange={(e) => setNombreNuevo(e.target.value)}
                  placeholder={`${t('auth.register.firstName')} *`}
                  className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
                <input
                  type="text"
                  value={apellidoNuevo}
                  onChange={(e) => setApellidoNuevo(e.target.value)}
                  placeholder={t('auth.register.lastName')}
                  className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>
              <input
                type="email"
                value={emailNuevo}
                onChange={(e) => setEmailNuevo(e.target.value)}
                placeholder={t('turnos.emailOptionalConfirm')}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              />
              <Button
                size="sm"
                loading={crearMutation.isPending}
                disabled={!nombreNuevo.trim()}
                onClick={() => crearMutation.mutate()}
              >
                {t('turnos.createPerson')}
              </Button>
            </div>
          )}

          {/* Búsqueda */}
          {!personaConfirmada && !showCrearForm && (
            <div className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => { setQuery(e.target.value); setSearched(false) }}
                  onKeyDown={(e) => e.key === 'Enter' && buscar()}
                  placeholder={t('turnos.personSearchPlaceholder')}
                  className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <Button size="sm" loading={buscando} onClick={buscar} disabled={query.trim().length < 2}>
                  {t('turnos.search')}
                </Button>
              </div>

              {/* Resultados */}
              {searched && resultados.length === 0 && (
                <p className="text-xs text-gray-400 px-1">{t('turnos.personNotFound')}</p>
              )}
              {resultados.length > 0 && (
                <div className="rounded-lg border border-gray-200 divide-y divide-gray-100 max-h-44 overflow-y-auto">
                  {resultados.map((u) => (
                    <button
                      key={u.id_usuario}
                      onClick={() => seleccionar(u)}
                      className="w-full flex items-center justify-between px-3 py-2 text-left hover:bg-blue-50 transition-colors group"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-800 truncate">
                          {u.apellido && u.nombre ? `${u.apellido}, ${u.nombre}` : u.nombre ?? u.username}
                        </p>
                        <p className="text-xs text-gray-400 truncate">{u.username}{u.dni ? ` · DNI ${u.dni}` : ''}</p>
                      </div>
                      <span className="text-xs text-blue-600 font-medium shrink-0 ml-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        Seleccionar
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Crear nuevo */}
              {permiteRegistroRapido ? (
                <button
                  onClick={() => setShowCrearForm(true)}
                  className="text-xs text-blue-600 hover:text-blue-800 hover:underline transition-colors"
                >
                  {t('turnos.personCreateNew')}
                </button>
              ) : (
                <p className="text-xs text-gray-400 italic">
                  {t('turnos.registroRapidoDisabled')}
                </p>
              )}
            </div>
          )}
        </section>

        {/* ── Fecha y horario ── */}
        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            {t('turnos.dateSection')}
          </h3>

          {isSlotFijo ? (
            <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 space-y-0.5">
              <p className="text-sm font-semibold text-blue-900 capitalize">
                {fecha
                  ? new Date(fecha + 'T12:00:00').toLocaleDateString('es-AR', {
                      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
                    })
                  : ''}
              </p>
              {slot ? (
                <p className="text-sm text-blue-700">
                  {slot.hora_inicio.slice(0, 5)} – {slot.hora_fin.slice(0, 5)}
                </p>
              ) : slotsLoading ? (
                <p className="text-xs text-blue-400">{t('common.loading')}</p>
              ) : (
                <p className="text-sm text-blue-600">{slotPreseleccionado?.horaInicio}</p>
              )}
            </div>
          ) : (
            <>
              <input
                type="date"
                min={today}
                value={fecha}
                onChange={(e) => { setFecha(e.target.value); setSlot(null) }}
                className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />

              {fecha && (
                slotsLoading ? (
                  <div className="flex justify-center py-4">
                    <div className="h-5 w-5 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
                  </div>
                ) : slots.length === 0 ? (
                  <p className="text-sm text-gray-400 text-center py-2">{t('turnos.noSlots')}</p>
                ) : (
                  <div className="grid grid-cols-4 gap-1.5">
                    {slots.map((s) => (
                      <button
                        key={s.hora_inicio}
                        onClick={() => setSlot(s)}
                        className={`rounded-lg py-2 text-sm font-medium border transition-all ${
                          slot?.hora_inicio === s.hora_inicio
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white text-gray-700 border-gray-200 hover:border-blue-400'
                        }`}
                      >
                        {s.hora_inicio.slice(0, 5)}
                      </button>
                    ))}
                  </div>
                )
              )}

              {slot && (
                <p className="text-xs text-blue-600 font-medium">
                  {t('turnos.selectedSlot')} {slot.hora_inicio.slice(0, 5)} – {slot.hora_fin.slice(0, 5)}
                </p>
              )}
            </>
          )}
        </section>

        {/* ── Motivo ── */}
        <section className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            {t('turnos.reasonSection')}
          </h3>
          <input
            type="text"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder={t('turnos.reasonPlaceholder')}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </section>

        {/* ── Acciones ── */}
        <div className="flex justify-end gap-2 pt-1 border-t border-gray-100">
          <Button variant="ghost" onClick={handleClose}>{t('common.cancel')}</Button>
          <Button
            loading={turnoMutation.isPending}
            disabled={!puedeConfirmar}
            onClick={() => turnoMutation.mutate()}
          >
            {t('turnos.createButton')}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
