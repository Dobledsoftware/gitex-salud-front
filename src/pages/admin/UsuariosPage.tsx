import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { usuarioService } from '@/services/usuario.service'
import { personaService } from '@/services/persona.service'
import { authService } from '@/services/auth.service'
import { institucionService } from '@/services/institucion.service'
import { useAuthStore } from '@/store/authStore'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Badge } from '@/components/ui/Badge'
import { ModalDetalleUsuario } from '@/components/usuarios/ModalDetalleUsuario'
import { useT } from '@/i18n/LangContext'
import type { Usuario, Institucion } from '@/types/entities.types'

// ── Helpers ──────────────────────────────────────────────────────────────────

// Todos los roles posibles (para display y validación Zod — incluyendo legacy)
const ROLES = ['CLIENTE', 'OWNER_AGENDA', 'OWNER_INSTITUCION', 'SUPER_ADMIN', 'SECRETARIA', 'INVITADO'] as const
type RolOption = typeof ROLES[number]

// Roles asignables desde la UI (SECRETARIA e INVITADO están deprecated)
const ROLES_ASIGNABLES = ['CLIENTE', 'OWNER_AGENDA', 'OWNER_INSTITUCION'] as const

const ROL_VARIANT: Record<RolOption, 'success' | 'info' | 'warning' | 'danger' | 'default'> = {
  CLIENTE: 'default',
  OWNER_AGENDA: 'warning',
  OWNER_INSTITUCION: 'warning',
  SUPER_ADMIN: 'danger',
  SECRETARIA: 'info',
  INVITADO: 'default',
}

type StatusFilter = 'all' | 'active' | 'pending' | 'inactive'

function userStatusBadge(u: Usuario, t: ReturnType<typeof useT>) {
  if (u.is_disabled) {
    return <Badge variant="danger">{t('usuarios.status.inactive')}</Badge>
  }
  if (!u.cuenta_activada) {
    return <Badge variant="warning">{t('usuarios.status.pendingActivation')}</Badge>
  }
  return <Badge variant="success">{t('usuarios.status.active')}</Badge>
}

// ── Schemas ───────────────────────────────────────────────────────────────────

const nuevoSchema = z.object({
  nombre: z.string().min(1, 'Requerido'),
  apellido: z.string().min(1, 'Requerido'),
  email: z.string().email('Email inválido'),
  dni: z.string().optional(),
  telefono: z.string().optional(),
  id_institucion: z.coerce.number().min(1, 'Seleccione una institución'),
  rol: z.enum(ROLES),
})
type NuevoForm = z.infer<typeof nuevoSchema>

const editarPersonaSchema = z.object({
  nombre: z.string().min(1, 'Requerido'),
  apellido: z.string().min(1, 'Requerido'),
  dni: z.string().optional(),
  telefono: z.string().optional(),
})
type EditarPersonaForm = z.infer<typeof editarPersonaSchema>

const editarUsuarioSchema = z.object({
  rol: z.enum(ROLES),
  id_institucion: z.coerce.number().min(1, 'Seleccione una institución'),
})
type EditarUsuarioForm = z.infer<typeof editarUsuarioSchema>

// ── Modal Nuevo Usuario ───────────────────────────────────────────────────────

function ModalNuevo({
  open,
  onClose,
  instituciones,
}: {
  open: boolean
  onClose: () => void
  instituciones: Institucion[]
}) {
  const t = useT()
  const qc = useQueryClient()
  const { register, handleSubmit, reset, formState: { errors } } = useForm<NuevoForm>({
    resolver: zodResolver(nuevoSchema),
    defaultValues: { rol: 'CLIENTE' },
  })

  const mutation = useMutation({
    mutationFn: (data: NuevoForm) =>
      authService.registroRapido({
        nombre: data.nombre,
        apellido: data.apellido,
        email: data.email,
        dni: data.dni || undefined,
        telefono: data.telefono || undefined,
        id_institucion: data.id_institucion,
      }),
    onSuccess: async (res, variables) => {
      const idUsuario = res.data.data?.id_usuario
      if (idUsuario && variables.rol !== 'CLIENTE') {
        await usuarioService.update(idUsuario, { rol: variables.rol } as Partial<Usuario>)
      }
      toast.success(t('usuarios.nuevo.successMsg'))
      qc.invalidateQueries({ queryKey: ['usuarios'] })
      reset()
      onClose()
    },
    onError: (e: unknown) => {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message
      toast.error(msg ?? t('usuarios.nuevo.errorMsg'))
    },
  })

  return (
    <Modal open={open} onClose={onClose} title={t('usuarios.nuevo.title')} maxWidth="lg">
      <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <Input
            label={t('usuarios.nuevo.firstName')}
            required
            error={errors.nombre?.message}
            {...register('nombre')}
          />
          <Input
            label={t('usuarios.nuevo.lastName')}
            required
            error={errors.apellido?.message}
            {...register('apellido')}
          />
        </div>
        <Input
          label={t('usuarios.nuevo.email')}
          type="email"
          required
          error={errors.email?.message}
          {...register('email')}
        />
        <div className="grid grid-cols-2 gap-4">
          <Input label={t('usuarios.nuevo.dni')} error={errors.dni?.message} {...register('dni')} />
          <Input label={t('usuarios.nuevo.phone')} error={errors.telefono?.message} {...register('telefono')} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('usuarios.nuevo.institution')} <span className="text-red-500">*</span>
            </label>
            <select
              {...register('id_institucion')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">{t('usuarios.nuevo.selectInstitution')}</option>
              {instituciones.map((i) => (
                <option key={i.id_institucion} value={i.id_institucion}>{i.nombre}</option>
              ))}
            </select>
            {errors.id_institucion && (
              <p className="mt-1 text-xs text-red-500">{errors.id_institucion.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('usuarios.nuevo.rol')} <span className="text-red-500">*</span>
            </label>
            <select
              {...register('rol')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {ROLES_ASIGNABLES.map((r) => (
                <option key={r} value={r}>{t(`usuarios.roles.${r}` as Parameters<typeof t>[0])}</option>
              ))}
            </select>
          </div>
        </div>

        <p className="text-xs text-gray-500">{t('usuarios.activationNote')}</p>

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" loading={mutation.isPending}>{t('usuarios.nuevo.submit')}</Button>
        </div>
      </form>
    </Modal>
  )
}

// ── Modal Editar Usuario ──────────────────────────────────────────────────────

function ModalEditar({
  usuario,
  onClose,
  instituciones,
}: {
  usuario: Usuario | null
  onClose: () => void
  instituciones: Institucion[]
}) {
  const t = useT()
  const qc = useQueryClient()

  const personaForm = useForm<EditarPersonaForm>({
    resolver: zodResolver(editarPersonaSchema),
    values: usuario
      ? {
          nombre: usuario.nombre ?? '',
          apellido: usuario.apellido ?? '',
          dni: usuario.dni ?? '',
          telefono: usuario.telefono ?? '',
        }
      : undefined,
  })

  const usuarioForm = useForm<EditarUsuarioForm>({
    resolver: zodResolver(editarUsuarioSchema),
    values: usuario
      ? {
          rol: (usuario.rol as RolOption) ?? 'CLIENTE',
          id_institucion: usuario.id_institucion ?? 0,
        }
      : undefined,
  })

  const invalidate = () => qc.invalidateQueries({ queryKey: ['usuarios'] })

  const mutPersona = useMutation({
    mutationFn: (data: EditarPersonaForm) =>
      personaService.update(usuario!.id_persona!, {
        nombre: data.nombre,
        apellido: data.apellido,
        dni: data.dni || undefined,
        telefono: data.telefono || undefined,
      }),
    onSuccess: () => {
      toast.success(t('usuarios.editar.successPersona'))
      invalidate()
    },
    onError: (e: unknown) => {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message
      toast.error(msg ?? t('usuarios.editar.errorPersona'))
    },
  })

  const mutUsuario = useMutation({
    mutationFn: (data: EditarUsuarioForm) =>
      usuarioService.update(usuario!.id_usuario, {
        rol: data.rol,
        id_institucion: data.id_institucion,
      } as Partial<Usuario>),
    onSuccess: () => {
      toast.success(t('usuarios.editar.successAcceso'))
      invalidate()
    },
    onError: (e: unknown) => {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message
      toast.error(msg ?? t('usuarios.editar.errorAcceso'))
    },
  })

  if (!usuario) return null

  return (
    <Modal
      open={!!usuario}
      onClose={onClose}
      title={`${t('usuarios.editar.title')} — ${usuario.nombre} ${usuario.apellido}`}
      maxWidth="lg"
    >
      <div className="space-y-6">
        {/* Datos personales */}
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
            {t('usuarios.editar.sectionPersona')}
          </p>
          <form
            onSubmit={personaForm.handleSubmit((d) => mutPersona.mutate(d))}
            className="space-y-4"
          >
            <div className="grid grid-cols-2 gap-4">
              <Input
                label={t('usuarios.nuevo.firstName')}
                required
                error={personaForm.formState.errors.nombre?.message}
                {...personaForm.register('nombre')}
              />
              <Input
                label={t('usuarios.nuevo.lastName')}
                required
                error={personaForm.formState.errors.apellido?.message}
                {...personaForm.register('apellido')}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Input
                label={t('usuarios.nuevo.dni')}
                error={personaForm.formState.errors.dni?.message}
                {...personaForm.register('dni')}
              />
              <Input
                label={t('usuarios.nuevo.phone')}
                error={personaForm.formState.errors.telefono?.message}
                {...personaForm.register('telefono')}
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" size="sm" loading={mutPersona.isPending}>
                {t('usuarios.editar.savePersona')}
              </Button>
            </div>
          </form>
        </div>

        <hr className="border-gray-100" />

        {/* Rol e instituciones */}
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
            {t('usuarios.editar.sectionAcceso')}
          </p>
          <form
            onSubmit={usuarioForm.handleSubmit((d) => mutUsuario.mutate(d))}
            className="space-y-4"
          >
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('usuarios.nuevo.rol')}
              </label>
              <select
                {...usuarioForm.register('rol')}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {ROLES_ASIGNABLES.map((r) => (
                  <option key={r} value={r}>
                    {t(`usuarios.roles.${r}` as Parameters<typeof t>[0])}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('usuarios.nuevo.institution')}
              </label>
              <select
                {...usuarioForm.register('id_institucion')}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">{t('usuarios.nuevo.selectInstitution')}</option>
                {instituciones.map((inst) => (
                  <option key={inst.id_institucion} value={inst.id_institucion}>
                    {inst.nombre}
                  </option>
                ))}
              </select>
              {usuarioForm.formState.errors.id_institucion && (
                <p className="mt-1 text-xs text-red-500">
                  {usuarioForm.formState.errors.id_institucion.message}
                </p>
              )}
            </div>

            <div className="flex justify-end">
              <Button type="submit" size="sm" loading={mutUsuario.isPending}>
                {t('usuarios.editar.saveAcceso')}
              </Button>
            </div>
          </form>
        </div>

        <div className="flex justify-end pt-1">
          <Button variant="ghost" size="sm" onClick={onClose}>{t('usuarios.editar.close')}</Button>
        </div>
      </div>
    </Modal>
  )
}

// ── Página principal ──────────────────────────────────────────────────────────

export default function UsuariosPage() {
  const t = useT()
  const { rol, institucionId: misInstitucionId } = useAuthStore()
  const esSuperAdmin = rol === 'SUPER_ADMIN'
  const qc = useQueryClient()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [instFilter, setInstFilter] = useState<number | null>(null)
  const [modalNuevo, setModalNuevo] = useState(false)
  const [editando, setEditando] = useState<Usuario | null>(null)
  const [confirmDisable, setConfirmDisable] = useState<Usuario | null>(null)
  const [detalle, setDetalle] = useState<Usuario | null>(null)

  const { data: instData } = useQuery({
    queryKey: ['instituciones'],
    queryFn: () => institucionService.getAll(),
  })
  const todasInstituciones: Institucion[] = instData?.data?.data ?? []
  const instituciones = esSuperAdmin
    ? todasInstituciones
    : todasInstituciones.filter((i) => i.id_institucion === misInstitucionId)

  const { data, isLoading } = useQuery({
    queryKey: ['usuarios'],
    queryFn: async () => {
      if (esSuperAdmin) {
        const res = await usuarioService.getAll()
        return res.data.data ?? []
      }
      if (misInstitucionId) {
        const res = await usuarioService.getByInstitucion(misInstitucionId)
        return res.data.data ?? []
      }
      return []
    },
  })
  const usuarios: Usuario[] = data ?? []

  const mutToggle = useMutation({
    mutationFn: (u: Usuario) =>
      u.is_disabled ? usuarioService.enable(u.id_usuario) : usuarioService.disable(u.id_usuario),
    onSuccess: (_, u) => {
      toast.success(u.is_disabled ? t('usuarios.toggle.enabled') : t('usuarios.toggle.disabled'))
      qc.invalidateQueries({ queryKey: ['usuarios'] })
      setConfirmDisable(null)
    },
    onError: () => toast.error(t('usuarios.toggle.error')),
  })

  const handleToggle = (u: Usuario) => {
    if (u.is_disabled) {
      mutToggle.mutate(u)
    } else {
      setConfirmDisable(u)
    }
  }

  const instName = (id: number) =>
    todasInstituciones.find((i) => i.id_institucion === id)?.nombre ?? `#${id}`

  const filtered = usuarios.filter((u) => {
    if (statusFilter === 'active' && (u.is_disabled || !u.cuenta_activada)) return false
    if (statusFilter === 'pending' && (u.is_disabled || u.cuenta_activada)) return false
    if (statusFilter === 'inactive' && !u.is_disabled) return false
    if (instFilter !== null && u.id_institucion !== instFilter) return false
    if (!search) return true
    const q = search.toLowerCase()
    return (
      (u.nombre ?? '').toLowerCase().includes(q) ||
      (u.apellido ?? '').toLowerCase().includes(q) ||
      (u.username ?? '').toLowerCase().includes(q) ||
      (u.dni ?? '').includes(q)
    )
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('usuarios.title')}</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {esSuperAdmin ? t('usuarios.subtitleAdmin') : t('usuarios.subtitleOwner')}
          </p>
        </div>
        <Button onClick={() => setModalNuevo(true)}>{t('usuarios.newButton')}</Button>
      </div>

      {/* Buscador + filtros */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
        <input
          type="text"
          placeholder={t('usuarios.searchPlaceholder')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />

        {/* Filtro por institución — solo visible cuando hay más de una */}
        {instituciones.length > 1 && (
          <div className="flex items-center gap-3">
            <label className="text-xs text-gray-500 whitespace-nowrap flex-shrink-0">
              {t('usuarios.filter.institution')}:
            </label>
            <select
              value={instFilter ?? ''}
              onChange={(e) => setInstFilter(e.target.value ? Number(e.target.value) : null)}
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
            >
              <option value="">{t('usuarios.filter.allInstitutions')}</option>
              {instituciones.map((inst) => (
                <option key={inst.id_institucion} value={inst.id_institucion}>
                  {inst.nombre}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Filtro por estado */}
        <div className="flex gap-2 flex-wrap">
          {(['all', 'active', 'pending', 'inactive'] as StatusFilter[]).map((f) => (
            <button
              key={f}
              onClick={() => setStatusFilter(f)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                statusFilter === f
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {t(`usuarios.filter.${f}` as Parameters<typeof t>[0])}
              {' '}
              <span className="opacity-70">
                ({usuarios.filter((u) => {
                  if (f === 'active') return !u.is_disabled && u.cuenta_activada
                  if (f === 'pending') return !u.is_disabled && !u.cuenta_activada
                  if (f === 'inactive') return u.is_disabled
                  return true
                }).length})
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Tabla */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-gray-400 text-sm">{t('usuarios.loading')}</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-gray-400 text-sm">
            {search ? t('usuarios.emptySearch') : t('usuarios.empty')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="px-4 py-3 text-left font-semibold text-gray-600">{t('usuarios.cols.person')}</th>
                  <th className="hidden sm:table-cell px-4 py-3 text-left font-semibold text-gray-600">{t('usuarios.cols.dniPhone')}</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600">{t('usuarios.cols.rol')}</th>
                  <th className="hidden sm:table-cell px-4 py-3 text-left font-semibold text-gray-600">{t('usuarios.cols.institutions')}</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600">{t('usuarios.cols.status')}</th>
                  <th className="px-4 py-3 text-right font-semibold text-gray-600">{t('usuarios.cols.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map((u) => (
                  <tr key={u.id_usuario} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900">{u.nombre} {u.apellido}</p>
                      <p className="text-xs text-gray-400">{u.username}</p>
                      {/* Solo en mobile: DNI + institución inline */}
                      <div className="sm:hidden mt-1 flex flex-wrap gap-1.5">
                        {u.dni && <span className="text-xs text-gray-500">DNI: {u.dni}</span>}
                        {u.id_institucion && (
                          <span className="inline-flex items-center rounded-full bg-blue-50 px-1.5 py-0.5 text-xs text-blue-700">
                            {instName(u.id_institucion)}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="hidden sm:table-cell px-4 py-3 text-gray-600">
                      <p>{u.dni ?? <span className="text-gray-300">—</span>}</p>
                      <p className="text-xs text-gray-400">{u.telefono ?? ''}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={ROL_VARIANT[u.rol as RolOption] ?? 'default'}>
                        {t(`usuarios.roles.${u.rol}` as Parameters<typeof t>[0])}
                      </Badge>
                    </td>
                    <td className="hidden sm:table-cell px-4 py-3">
                      {u.id_institucion ? (
                        <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-xs text-blue-700">
                          {instName(u.id_institucion)}
                        </span>
                      ) : (
                        <span className="text-gray-300 text-xs">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">{userStatusBadge(u, t)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setDetalle(u)}
                          title={t('common.viewDetail')}
                          className="p-1 text-gray-400 hover:text-blue-600 transition-colors rounded-full hover:bg-blue-50"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a.75.75 0 000 1.5h.253a.25.25 0 01.244.304l-.459 2.066A1.75 1.75 0 0010.747 15H11a.75.75 0 000-1.5h-.253a.25.25 0 01-.244-.304l.459-2.066A1.75 1.75 0 009.253 9H9z" clipRule="evenodd" />
                          </svg>
                        </button>
                        <button
                          onClick={() => setEditando(u)}
                          className="text-xs text-blue-600 hover:text-blue-800 font-medium transition-colors"
                        >
                          {t('common.edit')}
                        </button>
                        <button
                          onClick={() => handleToggle(u)}
                          className={`text-xs font-medium transition-colors ${
                            u.is_disabled
                              ? 'text-green-600 hover:text-green-800'
                              : 'text-red-500 hover:text-red-700'
                          }`}
                        >
                          {u.is_disabled ? t('usuarios.toggle.enable') : t('usuarios.toggle.disable')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ModalNuevo
        open={modalNuevo}
        onClose={() => setModalNuevo(false)}
        instituciones={instituciones}
      />
      <ModalEditar
        usuario={editando}
        onClose={() => setEditando(null)}
        instituciones={todasInstituciones}
      />
      <ModalDetalleUsuario
        usuario={detalle}
        onClose={() => setDetalle(null)}
        instituciones={todasInstituciones}
      />

      {/* Confirmación deshabilitar */}
      <Modal
        open={!!confirmDisable}
        onClose={() => setConfirmDisable(null)}
        title={t('usuarios.toggle.confirmTitle')}
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-700">
            {t('usuarios.toggle.confirmMsg')}{' '}
            <span className="font-semibold">
              {confirmDisable?.nombre} {confirmDisable?.apellido}
            </span>
            {'?'}
          </p>
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setConfirmDisable(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              loading={mutToggle.isPending}
              onClick={() => confirmDisable && mutToggle.mutate(confirmDisable)}
            >
              {t('usuarios.toggle.confirmBtn')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
