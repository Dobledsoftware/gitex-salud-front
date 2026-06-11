import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useAuthStore } from '@/store/authStore'
import { personaService } from '@/services/persona.service'
import { useT } from '@/i18n/LangContext'
import { dniRequired, phoneRequired } from '@/utils/validators'

const schema = z.object({
  dni: dniRequired,
  telefono: phoneRequired,
})

type FormValues = z.infer<typeof schema>

export default function OnboardingPage() {
  const navigate = useNavigate()
  const { setRequiresOnboarding, personaId } = useAuthStore()
  const [loading, setLoading] = useState(false)
  const t = useT()

  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
  })

  const onSubmit = async (values: FormValues) => {
    if (!personaId) return
    setLoading(true)
    try {
      await personaService.update(personaId, { dni: values.dni, telefono: values.telefono })
      toast.success(t('auth.onboarding.completed'))
      setRequiresOnboarding(false)
      navigate('/dashboard')
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      toast.error(msg ?? 'Error al guardar los datos')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title={t('auth.onboarding.title')} subtitle={t('auth.onboarding.subtitle')}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Input
          label={t('auth.onboarding.dni')}
          placeholder="12345678"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={8}
          required
          error={errors.dni?.message}
          {...register('dni')}
        />
        <Input
          label={t('auth.onboarding.phone')}
          type="tel"
          inputMode="tel"
          placeholder="+54 9 11 1234-5678"
          required
          error={errors.telefono?.message}
          {...register('telefono')}
        />
        <Button type="submit" loading={loading} className="w-full" size="lg">
          {t('auth.onboarding.submit')}
        </Button>
      </form>
    </AuthLayout>
  )
}
