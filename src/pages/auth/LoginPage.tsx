import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { authService } from '@/services/auth.service'
import { useAuthStore } from '@/store/authStore'
import { useT } from '@/i18n/LangContext'

const schema = z.object({
  username: z.string().email('Email inválido'),
  password: z.string().min(1, 'Campo requerido'),
})

type FormValues = z.infer<typeof schema>

export default function LoginPage() {
  const navigate = useNavigate()
  const { setToken, setRequiresOnboarding } = useAuthStore()
  const [loading, setLoading] = useState(false)
  const t = useT()

  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
  })

  const afterAuth = (token: string, requiresOnboarding: boolean) => {
    setToken(token)
    setRequiresOnboarding(requiresOnboarding)
    navigate(requiresOnboarding ? '/onboarding' : '/dashboard')
  }

  const onSubmit = async (values: FormValues) => {
    setLoading(true)
    try {
      const res = await authService.login({
        username: values.username,
        password: values.password,
      })
      afterAuth(res.data.data.token, res.data.data.requiresOnboarding)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title={t('auth.login.title')} subtitle={t('auth.login.subtitle')}>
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

        <Button type="submit" loading={loading} className="w-full" size="lg">
          {t('auth.login.signIn')}
        </Button>
      </form>
    </AuthLayout>
  )
}
