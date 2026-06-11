import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { authService } from '@/services/auth.service'
import { useT } from '@/i18n/LangContext'

const schema = z
  .object({
    newPassword: z.string().min(8, 'Mínimo 8 caracteres'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Las contraseñas no coinciden',
    path: ['confirmPassword'],
  })

type FormValues = z.infer<typeof schema>

export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const [loading, setLoading] = useState(false)
  const t = useT()

  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
  })

  const onSubmit = async (values: FormValues) => {
    if (!token) { toast.error(t('auth.resetPassword.invalidToken')); return }
    setLoading(true)
    try {
      await authService.resetPassword({ token, newPassword: values.newPassword })
      toast.success(t('auth.resetPassword.updated'))
      navigate('/login')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title={t('auth.resetPassword.title')} subtitle={t('auth.resetPassword.subtitle')}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Input
          label={t('auth.resetPassword.newPassword')}
          type="password"
          placeholder={t('auth.resetPassword.passwordPlaceholder')}
          error={errors.newPassword?.message}
          {...register('newPassword')}
        />
        <Input
          label={t('auth.resetPassword.confirm')}
          type="password"
          placeholder={t('auth.resetPassword.confirmPlaceholder')}
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <Button type="submit" loading={loading} className="w-full" size="lg">
          {t('auth.resetPassword.save')}
        </Button>
        <p className="text-center text-sm">
          <Link to="/login" className="text-blue-600 hover:text-blue-700">
            {t('auth.resetPassword.backToHome')}
          </Link>
        </p>
      </form>
    </AuthLayout>
  )
}
