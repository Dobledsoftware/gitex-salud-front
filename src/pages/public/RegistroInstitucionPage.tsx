import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { institucionService } from '@/services/institucion.service'
import { authService } from '@/services/auth.service'
import { dniRequired } from '@/utils/validators'
import { useAuthStore } from '@/store/authStore'
import { useUiStore } from '@/store/uiStore'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { LangToggle } from '@/components/ui/LangToggle'
import { useT } from '@/i18n/LangContext'

const schema = z
  .object({
    nombre: z.string().min(2, 'Mínimo 2 caracteres'),
    apellido: z.string().min(2, 'Mínimo 2 caracteres'),
    email: z.string().email('Email inválido'),
    dni: dniRequired,
    password: z.string().min(8, 'Mínimo 8 caracteres'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Las contraseñas no coinciden',
    path: ['confirmPassword'],
  })

type FormValues = z.infer<typeof schema>

export default function RegistroInstitucionPage() {
  const { dns } = useParams<{ dns: string }>()
  const navigate = useNavigate()
  const { setToken, setRequiresOnboarding } = useAuthStore()
  const { setActiveInstitucion } = useUiStore()
  const [loading, setLoading] = useState(false)
  const t = useT()

  const { data, isLoading, isError } = useQuery({
    queryKey: ['institucion-dns', dns],
    queryFn: () => institucionService.getByDns(dns!),
    enabled: !!dns,
    retry: false,
  })

  const institucion = data?.data?.data

  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
  })

  const onSubmit = async (values: FormValues) => {
    if (!institucion) return
    setLoading(true)
    try {
      const res = await authService.register({
        nombre: values.nombre,
        apellido: values.apellido,
        email: values.email,
        dni: values.dni,
        password: values.password,
        id_institucion: institucion.id_institucion,
      })
      const { token, requiresOnboarding } = res.data.data
      setToken(token)
      setRequiresOnboarding(requiresOnboarding)
      setActiveInstitucion(institucion.id_institucion)
      toast.success(t('publico.registro.exito'))
      const defaultPath = institucion.modulo_reparto
        ? `/i/${dns}/menu`
        : `/i/${dns}/mis-turnos`
      navigate(defaultPath)
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message
      toast.error(msg ?? t('publico.registro.error'))
    } finally {
      setLoading(false)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
      </div>
    )
  }

  if (isError || !institucion) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 gap-4">
        <p className="text-gray-500 text-lg">{t('publico.instNotFound')}</p>
        <a href="/" className="text-sm text-blue-600 hover:underline">{t('publico.backToHome')}</a>
      </div>
    )
  }

  const accentColor = institucion.color_tema ?? '#2563eb'

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="py-8 px-6 text-white text-center" style={{ backgroundColor: accentColor }}>
        {institucion.logo_url && (
          <img src={institucion.logo_url} alt={institucion.nombre} className="h-16 mx-auto mb-4 object-contain" />
        )}
        <h1 className="text-2xl font-bold">{institucion.nombre}</h1>
        {institucion.direccion && <p className="text-sm opacity-80 mt-1">{institucion.direccion}</p>}
      </header>

      <main className="flex-1 flex items-start justify-center px-4 py-12">
        <div className="w-full max-w-sm">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 space-y-5">
            <div>
              <h2 className="text-xl font-bold text-gray-900">{t('publico.registro.title')}</h2>
              <p className="text-sm text-gray-500 mt-1">{t('publico.registro.subtitle')} {institucion.nombre}</p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Input label={t('publico.registro.nombre')} placeholder="Juan" error={errors.nombre?.message} {...register('nombre')} />
                <Input label={t('publico.registro.apellido')} placeholder="Pérez" error={errors.apellido?.message} {...register('apellido')} />
              </div>
              <Input label={t('publico.registro.email')} type="email" placeholder="tu@email.com" autoComplete="email" error={errors.email?.message} {...register('email')} />
              <Input label={t('publico.registro.dni')} required placeholder="12345678" inputMode="numeric" pattern="[0-9]*" maxLength={8} error={errors.dni?.message} {...register('dni')} />
              <Input label={t('publico.registro.password')} type="password" placeholder={t('publico.registro.passwordPlaceholder')} autoComplete="new-password" error={errors.password?.message} {...register('password')} />
              <Input label={t('publico.registro.confirmPassword')} type="password" placeholder={t('publico.registro.confirmPlaceholder')} autoComplete="new-password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />
              <Button type="submit" loading={loading} className="w-full" size="lg" style={{ backgroundColor: accentColor, borderColor: accentColor }}>
                {t('publico.registro.createBtn')}
              </Button>
            </form>

            <p className="text-center text-sm text-gray-500">
              {t('publico.registro.alreadyAccount')}{' '}
              <Link to={`/i/${dns}/login`} className="font-medium hover:underline" style={{ color: accentColor }}>
                {t('publico.registro.signIn')}
              </Link>
            </p>
            <Link to={`/i/${dns}`} className="flex items-center justify-center gap-2 w-full py-3 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">
              {t('publico.registro.back')}
            </Link>
          </div>
        </div>
      </main>

      <footer className="py-4 flex items-center justify-center gap-4">
        <a href="https://dobledsoftware.com.ar" target="_blank" rel="noreferrer" className="text-xs text-gray-400 hover:text-gray-600 transition-colors">🇦🇷 Industria Argentina · Doble D Software</a>
        <LangToggle />
      </footer>
    </div>
  )
}
