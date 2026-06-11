import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'react-hot-toast'
import { useT } from '@/i18n/LangContext'
import { ofertaService } from '@/services/oferta.service'
import type { TipoOferta, OfertaConfig } from '@/types/entities.types'
function Toggle({ checked, onChange, disabled }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      disabled={disabled}
      className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed ${checked ? 'bg-blue-600' : 'bg-gray-300'}`}
    >
      <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${checked ? 'translate-x-5' : 'translate-x-0'}`} />
    </button>
  )
}

interface Props {
  idAgenda: number
}

const TIPOS: TipoOferta[] = ['DESCUENTO_PORCENTUAL', 'HORARIO_PROMOCIONAL', 'PRIMERA_VEZ', 'CODIGO_PROMOCIONAL']

const DIAS_ISO = [1, 2, 3, 4, 5, 6, 7]

function parseConfig(config: string): Record<string, unknown> {
  try { return JSON.parse(config) } catch { return {} }
}

export default function OfertasSection({ idAgenda }: Props) {
  const t = useT()
  const qc = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['ofertas', idAgenda],
    queryFn: () => ofertaService.getConfiguraciones(idAgenda).then(r => r.data.data),
  })

  const mutation = useMutation({
    mutationFn: ({ tipo, activo, config }: { tipo: TipoOferta; activo: boolean; config: string }) =>
      ofertaService.upsertOferta(idAgenda, tipo, activo, config),
    onSuccess: () => {
      toast.success(t('ofertas.saved'))
      qc.invalidateQueries({ queryKey: ['ofertas', idAgenda] })
    },
    onError: () => toast.error(t('ofertas.saveError')),
  })

  if (isLoading) return <p className="text-sm text-gray-400 py-4">Cargando ofertas…</p>

  const ofertaMap = Object.fromEntries((data ?? []).map(o => [o.tipo, o])) as Record<TipoOferta, OfertaConfig>

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-500">{t('ofertas.subtitle')}</p>
      {TIPOS.map(tipo => (
        <OfertaCard
          key={tipo}
          tipo={tipo}
          oferta={ofertaMap[tipo]}
          onSave={(activo, config) => mutation.mutate({ tipo, activo, config })}
          saving={mutation.isPending}
          t={t}
        />
      ))}
    </div>
  )
}

interface CardProps {
  tipo: TipoOferta
  oferta?: OfertaConfig
  onSave: (activo: boolean, config: string) => void
  saving: boolean
  t: ReturnType<typeof useT>
}

function OfertaCard({ tipo, oferta, onSave, saving, t }: CardProps) {
  const cfg = parseConfig(oferta?.config ?? '{}')
  const [activo, setActivo] = useState(oferta?.activo ?? false)
  const [localCfg, setLocalCfg] = useState({ ...cfg })
  const [dirty, setDirty] = useState(false)

  function set(key: string, value: unknown) {
    setLocalCfg(prev => ({ ...prev, [key]: value }))
    setDirty(true)
  }

  function toggleDia(dia: number) {
    const dias = (localCfg.dias as number[] | undefined) ?? []
    const next = dias.includes(dia) ? dias.filter(d => d !== dia) : [...dias, dia].sort()
    set('dias', next)
  }

  function handleToggle(val: boolean) {
    setActivo(val)
    setDirty(true)
  }

  function handleSave() {
    onSave(activo, JSON.stringify(localCfg))
    setDirty(false)
  }

  const typeName = (t as unknown as (k: string) => string)(`ofertas.types.${tipo}`)
  const typeDesc = (t as unknown as (k: string) => string)(`ofertas.descriptions.${tipo}`)

  return (
    <div className={`border rounded-xl p-4 transition-all ${activo ? 'border-blue-200 bg-blue-50/30' : 'border-gray-200 bg-white'}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-medium text-gray-800 text-sm">{typeName}</span>
            {activo && (
              <span className="text-[10px] font-semibold bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">ACTIVO</span>
            )}
          </div>
          <p className="text-xs text-gray-500">{typeDesc}</p>
        </div>
        <Toggle checked={activo} onChange={handleToggle} disabled={saving} />
      </div>

      {activo && (
        <div className="mt-4 space-y-3 pt-3 border-t border-blue-100">
          <ConfigFields tipo={tipo} cfg={localCfg} set={set} toggleDia={toggleDia} t={t} />

          {dirty && (
            <div className="flex justify-end pt-1">
              <button
                onClick={handleSave}
                disabled={saving}
                className="text-sm bg-blue-600 hover:bg-blue-700 text-white px-4 py-1.5 rounded-lg disabled:opacity-50"
              >
                {t('ofertas.saveBtn')}
              </button>
            </div>
          )}
        </div>
      )}

      {!activo && dirty && (
        <div className="flex justify-end mt-3 pt-3 border-t border-gray-100">
          <button
            onClick={handleSave}
            disabled={saving}
            className="text-sm bg-gray-600 hover:bg-gray-700 text-white px-4 py-1.5 rounded-lg disabled:opacity-50"
          >
            {t('ofertas.saveBtn')}
          </button>
        </div>
      )}
    </div>
  )
}

interface FieldProps {
  tipo: TipoOferta
  cfg: Record<string, unknown>
  set: (key: string, value: unknown) => void
  toggleDia: (dia: number) => void
  t: ReturnType<typeof useT>
}

function ConfigFields({ tipo, cfg, set, toggleDia, t }: FieldProps) {
  const dias = (cfg.dias as number[] | undefined) ?? []

  const field = (label: string, key: string, placeholder?: string, inputType = 'number') => (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>
      <input
        type={inputType}
        value={(cfg[key] as string | number) ?? ''}
        placeholder={placeholder}
        min={inputType === 'number' ? 1 : undefined}
        max={key === 'porcentaje' ? 100 : undefined}
        onChange={e => set(key, inputType === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)}
        className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
      />
    </div>
  )

  switch (tipo) {
    case 'DESCUENTO_PORCENTUAL':
      return field(t('ofertas.fields.porcentaje'), 'porcentaje', t('ofertas.fields.porcentajePlaceholder'))

    case 'HORARIO_PROMOCIONAL':
      return (
        <div className="space-y-3">
          {field(t('ofertas.fields.porcentaje'), 'porcentaje', t('ofertas.fields.porcentajePlaceholder'))}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-2">{t('ofertas.fields.dias')}</label>
            <div className="flex flex-wrap gap-2">
              {DIAS_ISO.map(d => {
                const label = (t as unknown as (k: string) => string)(`ofertas.dias.${d}`)
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDia(d)}
                    className={`text-xs px-3 py-1 rounded-full border transition-colors ${
                      dias.includes(d)
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'
                    }`}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {field(t('ofertas.fields.horaInicio'), 'horaInicio', '14:00', 'time')}
            {field(t('ofertas.fields.horaFin'), 'horaFin', '18:00', 'time')}
          </div>
        </div>
      )

    case 'PRIMERA_VEZ':
      return field(t('ofertas.fields.porcentaje'), 'porcentaje', t('ofertas.fields.porcentajePlaceholder'))

    case 'CODIGO_PROMOCIONAL':
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            {field(t('ofertas.fields.codigo'), 'codigo', t('ofertas.fields.codigoPlaceholder'), 'text')}
            {field(t('ofertas.fields.porcentaje'), 'porcentaje', t('ofertas.fields.porcentajePlaceholder'))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {field(t('ofertas.fields.usosMax'), 'usosMax', '100')}
            {field(t('ofertas.fields.fechaVencimiento'), 'fechaVencimiento', '', 'date')}
          </div>
        </div>
      )
  }
}
