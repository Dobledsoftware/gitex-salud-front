import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { authService } from '@/services/auth.service'
import { institucionService } from '@/services/institucion.service'
import { useAuthStore } from '@/store/authStore'
import { useT } from '@/i18n/LangContext'

const schema = z
  .object({
    id_institucion: z.string().min(1, 'Seleccioná una institución'),
    nombre: z.string().min(2, 'Mínimo 2 caracteres'),
    apellido: z.string().min(2, 'Mínimo 2 caracteres'),
    dni: z.string().optional(),
    email: z.string().email('Email inválido'),
    password: z.string().min(8, 'Mínimo 8 caracteres'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Las contraseñas no coinciden',
    path: ['confirmPassword'],
  })

type FormValues = z.infer<typeof schema>

export default function RegisterPage() {
  const navigate = useNavigate()
  const { setToken, setRequiresOnboarding } = useAuthStore()
  const [loading, setLoading] = useState(false)
  const t = useT()

  const { data: institucionesRes, isLoading: loadingInstituciones } = useQuery({
    queryKey: ['instituciones-publicas'],
    queryFn: () => institucionService.getAll(),
  })

  const instituciones = institucionesRes?.data?.data ?? []

  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
  })

  const onSubmit = async (values: FormValues) => {
    setLoading(true)
    try {
      const res = await authService.register({
        nombre: values.nombre,
        apellido: values.apellido,
        dni: values.dni,
        email: values.email,
        password: values.password,
        id_institucion: Number(values.id_institucion),
      })
      const { token, requiresOnboarding } = res.data.data
      setToken(token)
      setRequiresOnboarding(requiresOnboarding)
      toast.success(t('auth.register.created'))
      navigate(requiresOnboarding ? '/onboarding' : '/dashboard')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title={t('auth.register.title')} subtitle={t('auth.register.subtitle')}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">

        <div className="space-y-1">
          <label className="block text-sm font-medium text-gray-700">
            {t('auth.login.institution')} <span className="text-red-500">*</span>
          </label>
          <select
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-50 disabled:text-gray-400"
            disabled={loadingInstituciones}
            {...register('id_institucion')}
          >
            <option value="">
              {loadingInstituciones ? t('common.loading') : t('auth.login.selectInstitution')}
            </option>
            {instituciones.filter((i) => i.activo).map((inst) => (
              <option key={inst.id_institucion} value={inst.id_institucion}>
                {inst.nombre}
              </option>
            ))}
          </select>
          {errors.id_institucion && (
            <p className="text-xs text-red-600">{errors.id_institucion.message}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Input
            label={t('auth.register.firstName')}
            placeholder="Juan"
            error={errors.nombre?.message}
            {...register('nombre')}
          />
          <Input
            label={t('auth.register.lastName')}
            placeholder="Pérez"
            error={errors.apellido?.message}
            {...register('apellido')}
          />
        </div>

        <Input
          label={t('auth.register.dniOptional')}
          placeholder="12345678"
          error={errors.dni?.message}
          {...register('dni')}
        />
        <Input
          label={t('auth.login.email')}
          type="email"
          placeholder="tu@email.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <Input
          label={t('auth.login.password')}
          type="password"
          placeholder={t('auth.register.passwordPlaceholder')}
          error={errors.password?.message}
          {...register('password')}
        />
        <Input
          label={t('auth.resetPassword.confirm')}
          type="password"
          placeholder={t('auth.register.confirmPasswordPlaceholder')}
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <Button type="submit" loading={loading} className="w-full" size="lg">
          {t('auth.register.createButton')}
        </Button>

        <p className="text-center text-sm text-gray-500">
          {t('auth.register.alreadyHaveAccount')}{' '}
          <Link to="/login" className="text-blue-600 hover:text-blue-700 font-medium">
            {t('auth.register.signIn')}
          </Link>
        </p>
      </form>
    </AuthLayout>
  )
}
