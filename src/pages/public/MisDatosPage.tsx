import { useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { institucionService } from '@/services/institucion.service'
import { personaService } from '@/services/persona.service'
import { useAuthStore } from '@/store/authStore'
import { BottomNav } from '@/components/public/BottomNav'
import { LoadingOverlay } from '@/components/ui/LoadingOverlay'
import { PullToRefresh } from '@/components/ui/PullToRefresh'
import { dniOptional, phoneOptional } from '@/utils/validators'

const schema = z.object({
  nombre: z.string().min(2, 'Mínimo 2 caracteres'),
  apellido: z.string().min(2, 'Mínimo 2 caracteres'),
  telefono: phoneOptional,
  dni: dniOptional,
  direccion: z.string().max(255).optional(),
})

type FormValues = z.infer<typeof schema>

export default function MisDatosPage() {
  const { dns } = useParams<{ dns: string }>()
  const navigate = useNavigate()
  const { personaId, username, logout } = useAuthStore()
  const qc = useQueryClient()

  const { data: instData } = useQuery({
    queryKey: ['institucion-dns', dns],
    queryFn: () => institucionService.getByDns(dns!),
    enabled: !!dns,
  })
  const institucion = instData?.data?.data
  const accentColor = institucion?.color_tema ?? '#2563eb'

  const { data: personaData, isLoading } = useQuery({
    queryKey: ['persona-me', personaId],
    queryFn: () => personaService.getById(personaId!),
    enabled: !!personaId,
  })
  const persona = personaData?.data?.data

  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { nombre: '', apellido: '', telefono: '', dni: '', direccion: '' },
  })

  useEffect(() => {
    if (persona) {
      reset({
        nombre: persona.nombre ?? '',
        apellido: persona.apellido ?? '',
        telefono: persona.telefono ?? '',
        dni: persona.dni ?? '',
        direccion: persona.direccion ?? '',
      })
    }
  }, [persona, reset])

  const updateMutation = useMutation({
    mutationFn: (values: FormValues) => personaService.updateMe(values),
    onSuccess: () => {
      toast.success('Datos actualizados')
      qc.invalidateQueries({ queryKey: ['persona-me', personaId] })
    },
    onError: (e: unknown) => {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message
      toast.error(msg ?? 'No se pudieron actualizar los datos')
    },
  })

  const handleLogout = () => {
    logout()
    navigate(`/i/${dns}`)
  }

  const handleRefresh = async () => {
    await qc.invalidateQueries({ queryKey: ['persona-me', personaId] })
  }

  return (
    <PullToRefresh onRefresh={handleRefresh} color={accentColor}>
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {updateMutation.isPending && (
        <LoadingOverlay message="Guardando datos…" color={accentColor} />
      )}
      {/* Header */}
      <header className="px-5 pt-12 pb-5 text-white" style={{ backgroundColor: accentColor }}>
        <div className="max-w-lg mx-auto flex items-center gap-3">
          {institucion?.logo_url && (
            <img src={institucion.logo_url} alt="" className="h-8 object-contain shrink-0" />
          )}
          <div>
            <h1 className="text-lg font-bold leading-tight">{institucion?.nombre ?? '...'}</h1>
            <p className="text-xs text-white/70">Mi perfil</p>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-lg mx-auto w-full px-4 py-5 pb-28 space-y-4">
        {/* Avatar / email card */}
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 px-5 py-5 flex items-center gap-4">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 text-white text-xl font-bold"
            style={{ backgroundColor: accentColor }}
          >
            {persona?.nombre?.[0]?.toUpperCase() ?? '?'}
          </div>
          <div className="min-w-0">
            {isLoading ? (
              <div className="space-y-1.5">
                <div className="h-4 bg-gray-200 rounded-full w-32 animate-pulse" />
                <div className="h-3 bg-gray-100 rounded-full w-44 animate-pulse" />
              </div>
            ) : (
              <>
                <p className="font-bold text-gray-900 truncate">{persona?.nombre} {persona?.apellido}</p>
                <p className="text-xs text-gray-400 truncate">{username}</p>
              </>
            )}
          </div>
        </div>

        {/* Form */}
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 px-5 py-5">
          <p className="text-sm font-bold text-gray-700 mb-4">Datos personales</p>
          <form onSubmit={handleSubmit((v) => updateMutation.mutate(v))} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Nombre" error={errors.nombre?.message}>
                <input
                  {...register('nombre')}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:bg-white transition-colors"
                  style={{ '--tw-ring-color': accentColor } as React.CSSProperties}
                />
              </Field>
              <Field label="Apellido" error={errors.apellido?.message}>
                <input
                  {...register('apellido')}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:bg-white transition-colors"
                  style={{ '--tw-ring-color': accentColor } as React.CSSProperties}
                />
              </Field>
            </div>
            <Field label="Teléfono" error={errors.telefono?.message}>
              <input
                {...register('telefono')}
                type="tel"
                inputMode="tel"
                maxLength={20}
                placeholder="+54 11 1234 5678"
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:bg-white transition-colors"
                style={{ '--tw-ring-color': accentColor } as React.CSSProperties}
              />
            </Field>
            <Field label="DNI" error={errors.dni?.message}>
              <input
                {...register('dni')}
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={8}
                placeholder="12345678"
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:bg-white transition-colors"
                style={{ '--tw-ring-color': accentColor } as React.CSSProperties}
              />
            </Field>
            <Field label="Dirección habitual" error={errors.direccion?.message}>
              <input
                {...register('direccion')}
                maxLength={255}
                placeholder="Ej: Av. Siempreviva 742"
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:bg-white transition-colors"
                style={{ '--tw-ring-color': accentColor } as React.CSSProperties}
              />
            </Field>
            <Field label="Email">
              <input
                type="text"
                value={username ?? ''}
                disabled
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-3 text-sm text-gray-400 cursor-not-allowed"
              />
            </Field>

            <button
              type="submit"
              disabled={updateMutation.isPending || !isDirty}
              className="w-full py-4 rounded-2xl text-white font-bold text-sm shadow-md disabled:opacity-40 active:opacity-80 transition-opacity mt-1"
              style={{ backgroundColor: accentColor }}
            >
              {updateMutation.isPending ? 'Guardando…' : 'Guardar cambios'}
            </button>
          </form>
        </div>

        {/* Logout */}
        <button
          onClick={handleLogout}
          className="w-full py-4 rounded-2xl border border-red-100 bg-white text-red-500 font-semibold text-sm shadow-sm active:bg-red-50 transition-colors"
        >
          Cerrar sesión
        </button>
      </main>

      <BottomNav dns={dns!} accentColor={accentColor} moduloReparto={institucion?.modulo_reparto} />
    </div>
    </PullToRefresh>
  )
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-semibold text-gray-500">{label}</label>
      {children}
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  )
}
