import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { authService } from '@/services/auth.service'
import { useT } from '@/i18n/LangContext'

const schema = z.object({ email: z.string().email('Email inválido') })
type FormValues = z.infer<typeof schema>

export default function ForgotPasswordPage() {
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const t = useT()

  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
  })

  const onSubmit = async (values: FormValues) => {
    setLoading(true)
    try {
      await authService.forgotPassword({ email: values.email })
      setSent(true)
      toast.success(t('auth.forgotPassword.toastSent'))
    } finally {
      setLoading(false)
    }
  }

  if (sent) {
    return (
      <AuthLayout title={t('auth.forgotPassword.sent')} subtitle={t('auth.forgotPassword.sentSubtitle')}>
        <div className="text-center space-y-4">
          <div className="text-5xl">📩</div>
          <p className="text-sm text-gray-600">
            {t('auth.forgotPassword.sentMessage')}
          </p>
          <Link to="/login" className="text-blue-600 hover:text-blue-700 text-sm font-medium">
            {t('auth.forgotPassword.backToHome')}
          </Link>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title={t('auth.forgotPassword.title')} subtitle={t('auth.forgotPassword.subtitle')}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Input
          label={t('auth.login.email')}
          type="email"
          placeholder="tu@email.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <Button type="submit" loading={loading} className="w-full" size="lg">
          {t('auth.forgotPassword.send')}
        </Button>
        <p className="text-center text-sm">
          <Link to="/login" className="text-blue-600 hover:text-blue-700">
            {t('auth.forgotPassword.backToHome')}
          </Link>
        </p>
      </form>
    </AuthLayout>
  )
}
