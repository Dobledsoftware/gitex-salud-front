import { useState } from 'react'
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery } from '@tanstack/react-query'
import { GoogleLogin } from '@react-oauth/google'
import type { CredentialResponse } from '@react-oauth/google'
import toast from 'react-hot-toast'
import { institucionService } from '@/services/institucion.service'
import { authService } from '@/services/auth.service'
import { useAuthStore } from '@/store/authStore'
import { useUiStore } from '@/store/uiStore'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { LangToggle } from '@/components/ui/LangToggle'
import { useT } from '@/i18n/LangContext'

const schema = z.object({
  username: z.string().email('Email inválido'),
  password: z.string().min(1, 'Campo requerido'),
})
type FormValues = z.infer<typeof schema>

export default function LoginInstitucionPage() {
  const { dns } = useParams<{ dns: string }>()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { setToken, setInstDns, setRequiresOnboarding } = useAuthStore()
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

  const afterAuth = (token: string, requiresOnboarding: boolean) => {
    if (!institucion) return
    setToken(token)
    if (dns) setInstDns(dns)
    setRequiresOnboarding(requiresOnboarding)
    setActiveInstitucion(institucion.id_institucion)
    const from = searchParams.get('from')
    if (from) { navigate(from); return }
    const { rol } = useAuthStore.getState()
    if (rol === 'OWNER_INSTITUCION' || rol === 'SUPER_ADMIN') {
      navigate('/dashboard')
      return
    }
    const defaultPath = institucion.modulo_reparto
      ? `/i/${dns}/menu`
      : `/i/${dns}/mis-turnos`
    navigate(defaultPath)
  }

  const onSubmit = async (values: FormValues) => {
    if (!institucion) return
    setLoading(true)
    try {
      const res = await authService.login({
        username: values.username,
        password: values.password,
        id_institucion: institucion.id_institucion,
      })
      afterAuth(res.data.data.token, res.data.data.requiresOnboarding)
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message
      toast.error(msg ?? t('auth.login.instCredInvalidas'))
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleSuccess = async (cr: CredentialResponse) => {
    if (!cr.credential || !institucion) return
    setLoading(true)
    try {
      const res = await authService.googleAuth({
        token: cr.credential,
        id_institucion: institucion.id_institucion,
      })
      afterAuth(res.data.data.token, res.data.data.requiresOnboarding)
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
        <p className="text-gray-500 text-lg">{t('auth.login.instNotFound')}</p>
        <a href="/" className="text-sm text-blue-600 hover:underline">{t('auth.login.instBackLink')}</a>
      </div>
    )
  }

  const accentColor = institucion.color_tema ?? '#2563eb'

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header
        className="py-6 px-6 text-white text-center"
        style={{ backgroundColor: accentColor }}
      >
        {institucion.logo_url && (
          <img
            src={institucion.logo_url}
            alt={institucion.nombre}
            className="h-12 mx-auto mb-3 object-contain"
          />
        )}
        <h1 className="text-xl font-bold">{institucion.nombre}</h1>
      </header>

      <main className="flex-1 flex items-start justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 space-y-5">
            <div>
              <h2 className="text-xl font-bold text-gray-900">{t('auth.login.signIn')}</h2>
              <p className="text-sm text-gray-500 mt-1">{t('auth.login.instSubtitle')} {institucion.nombre}</p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <Input
                label={t('auth.login.email')}
                type="email"
                placeholder="tu@email.com"
                autoComplete="email"
                error={errors.username?.message}
                {...register('username')}
              />
              <Input
                label={t('auth.login.password')}
                type="password"
                placeholder="••••••••"
                autoComplete="current-password"
                error={errors.password?.message}
                {...register('password')}
              />

              <Button
                type="submit"
                loading={loading}
                className="w-full"
                size="lg"
                style={{ backgroundColor: accentColor, borderColor: accentColor }}
              >
                {t('auth.login.signIn')}
              </Button>

              <div className="text-right">
                <Link
                  to={`/i/${dns}/recuperar-contrasena`}
                  className="text-xs hover:underline"
                  style={{ color: accentColor }}
                >
                  {t('auth.login.forgotPassword')}
                </Link>
              </div>
            </form>

            <div className="flex items-center gap-3">
              <div className="flex-1 h-px bg-gray-200" />
              <span className="text-xs text-gray-400">{t('auth.login.orContinueWith')}</span>
              <div className="flex-1 h-px bg-gray-200" />
            </div>

            <div className="flex justify-center">
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={() => toast.error(t('auth.login.googleError'))}
              />
            </div>

            <p className="text-center text-sm text-gray-500">
              {t('auth.login.noAccount')}{' '}
              <Link
                to={`/i/${dns}/registro`}
                className="font-medium hover:underline"
                style={{ color: accentColor }}
              >
                {t('auth.login.register')}
              </Link>
            </p>

            <Link
              to={`/i/${dns}`}
              className="flex items-center justify-center gap-2 w-full py-3 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors"
            >
              {t('auth.login.instBack')}
            </Link>
          </div>
        </div>
      </main>

      <footer className="py-4 flex items-center justify-center gap-4">
        <a href="https://dobledsoftware.com.ar" target="_blank" rel="noreferrer"
          className="text-xs text-gray-400 hover:text-gray-600 transition-colors">
          🇦🇷 Industria Argentina · Doble D Software
        </a>
        <LangToggle />
      </footer>
    </div>
  )
}
