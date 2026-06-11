import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { institucionService } from '@/services/institucion.service'
import { authService } from '@/services/auth.service'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { LangToggle } from '@/components/ui/LangToggle'
import { useT } from '@/i18n/LangContext'

const schema = z.object({ email: z.string().email('Email inválido') })
type FormValues = z.infer<typeof schema>

export default function RecuperarContrasenaInstitucionPage() {
  const { dns } = useParams<{ dns: string }>()
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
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
      await authService.forgotPassword({ email: values.email, id_institucion: institucion.id_institucion })
      setSent(true)
    } catch {
      toast.error(t('publico.recuperar.notFound'))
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
      </header>

      <main className="flex-1 flex items-start justify-center px-4 py-12">
        <div className="w-full max-w-sm">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 space-y-5">
            {sent ? (
              <div className="text-center space-y-4 py-4">
                <div className="text-5xl">📩</div>
                <h2 className="text-lg font-bold text-gray-900">{t('publico.recuperar.sentTitle')}</h2>
                <p className="text-sm text-gray-500">{t('publico.recuperar.sentDesc')}</p>
                <Link to={`/i/${dns}/login`} className="block text-sm font-medium hover:underline" style={{ color: accentColor }}>
                  {t('publico.recuperar.backToLogin')}
                </Link>
              </div>
            ) : (
              <>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">{t('publico.recuperar.title')}</h2>
                  <p className="text-sm text-gray-500 mt-1">{t('publico.recuperar.subtitle')}</p>
                </div>
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                  <Input label={t('publico.recuperar.email')} type="email" placeholder="tu@email.com" autoComplete="email" error={errors.email?.message} {...register('email')} />
                  <Button type="submit" loading={loading} className="w-full" size="lg" style={{ backgroundColor: accentColor, borderColor: accentColor }}>
                    {t('publico.recuperar.sendBtn')}
                  </Button>
                </form>
                <Link to={`/i/${dns}/login`} className="flex items-center justify-center gap-2 w-full py-3 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">
                  {t('publico.recuperar.back')}
                </Link>
              </>
            )}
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
