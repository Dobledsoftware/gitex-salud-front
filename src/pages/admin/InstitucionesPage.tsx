import React, { useState } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { institucionService } from '@/services/institucion.service'
import { usuarioService } from '@/services/usuario.service'
import { useAuthStore } from '@/store/authStore'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { PhoneCountryInput } from '@/components/ui/PhoneCountryInput'
import { Modal } from '@/components/ui/Modal'
import { Badge } from '@/components/ui/Badge'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { HistorialModal } from '@/components/instituciones/HistorialModal'
import type { Institucion, Usuario } from '@/types/entities.types'
import { useT } from '@/i18n/LangContext'

// ── Componentes auxiliares del formulario ────────────────────────────────────

function InfoTooltip({ text }: { text: string }) {
  return (
    <span className="group relative inline-flex items-center">
      <span className="ml-1 flex h-4 w-4 cursor-default items-center justify-center rounded-full bg-gray-200 text-gray-500 text-[10px] font-bold hover:bg-blue-100 hover:text-blue-600 transition-colors">
        i
      </span>
      <span className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1.5 -translate-x-1/2 w-60 rounded-lg bg-gray-800 px-3 py-2 text-xs text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
        {text}
        <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-800" />
      </span>
    </span>
  )
}

function LabelWithInfo({ label, tooltip, required }: { label: string; tooltip: string; required?: boolean }) {
  return (
    <label className="flex items-center text-sm font-medium text-gray-700">
      {label}
      {required && <span className="ml-0.5 text-red-500">*</span>}
      <InfoTooltip text={tooltip} />
    </label>
  )
}

function Section({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-gray-100 text-gray-500">
          {icon}
        </span>
        <span className="text-sm font-semibold text-gray-700">{title}</span>
        <div className="flex-1 h-px bg-gray-100" />
      </div>
      <div className="space-y-3 pl-1">{children}</div>
    </div>
  )
}

const BuildingIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
  </svg>
)
const ContactIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
  </svg>
)
const PaletteIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
  </svg>
)
const GearIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
  </svg>
)
const MpIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
  </svg>
)
const BankIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 14v3m4-3v3m4-3v3M3 21h18M3 10h18M3 7l9-4 9 4M4 10h16v11H4V10z" />
  </svg>
)
const ModulosIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
  </svg>
)

// Toggle switch reutilizable
function ToggleSwitch({
  checked,
  onChange,
  disabled,
}: {
  checked: boolean
  onChange: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onChange}
      disabled={disabled}
      className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed ${
        checked ? 'bg-blue-600' : 'bg-gray-300'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform duration-200 ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  )
}

// ─────────────────────────────────────────────────────────────────────────────

const TIPOS = ['PRIVADA', 'ESTATAL', 'ONG', 'MIXTA'] as const
const ZONAS = [
  'America/Argentina/Buenos_Aires',
  'America/Argentina/Cordoba',
  'America/Argentina/Mendoza',
  'America/Argentina/Salta',
  'America/Argentina/Tucuman',
  'America/Argentina/Jujuy',
  'America/Argentina/San_Juan',
]

const schema = z.object({
  nombre: z.string().min(2, 'Mínimo 2 caracteres'),
  dns: z
    .string()
    .min(2, 'Mínimo 2 caracteres')
    .regex(/^[a-z0-9.-]+$/, 'Solo minúsculas, números, puntos y guiones'),
  tipo: z.string().optional(),
  rubro: z.string().optional(),
  direccion: z.string().optional(),
  telefono: z.string().optional(),
  whatsapp: z.string().optional(),
  cbu_alias: z.string().optional(),
  transferencia_titular: z.string().optional(),
  transferencia_cuil: z.string().optional(),
  permite_transferencia: z.boolean().optional(),
  email_contacto: z.string().email('Email inválido').optional().or(z.literal('')),
  cuit: z.string().optional(),
  zona_horaria: z.string().optional(),
  token_expiration_minutes: z.coerce.number().min(5).max(10080).optional(),
  permite_registro_rapido: z.boolean().optional(),
  color_tema: z.string().optional(),
  logo_url: z.string().url('URL inválida').optional().or(z.literal('')),
})

type FormValues = z.infer<typeof schema>

const EMPTY: FormValues = {
  nombre: '',
  dns: '',
  tipo: '',
  rubro: '',
  direccion: '',
  telefono: '',
  whatsapp: '',
  cbu_alias: '',
  transferencia_titular: '',
  transferencia_cuil: '',
  permite_transferencia: false,
  email_contacto: '',
  cuit: '',
  zona_horaria: 'America/Argentina/Buenos_Aires',
  token_expiration_minutes: 1440,
  permite_registro_rapido: false,
  color_tema: '',
  logo_url: '',
}

type TabKey = 'datos' | 'config' | 'modulos'

export default function InstitucionesPage() {
  const qc = useQueryClient()
  const t = useT()
  const { rol, userId, institucionId: misInstitucionId } = useAuthStore()
  const esSuperAdmin = rol === 'SUPER_ADMIN'

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Institucion | null>(null)
  const [activeTab, setActiveTab] = useState<TabKey>('datos')
  const [editandoBancarios, setEditandoBancarios] = useState(false)
  const [confirmCierreOpen, setConfirmCierreOpen] = useState(false)
  const [pendingCierre, setPendingCierre] = useState<{ cierre_automatico_caja: boolean; horario_cierre_caja?: string } | null>(null)
  const [horarioError, setHorarioError] = useState<string | null>(null)
  const [historialOpen, setHistorialOpen] = useState(false)
  const [ownerGestModalOpen, setOwnerGestModalOpen] = useState(false)
  const [ownerSearch, setOwnerSearch] = useState('')
  const [pendingSubmit, setPendingSubmit] = useState<FormValues | null>(null)
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false)
  const [pendingOwner, setPendingOwner] = useState<Usuario | null>(null)
  const [pendingOwnerAction, setPendingOwnerAction] = useState<'agregar' | 'quitar' | null>(null)
  const [confirmOwnerGestOpen, setConfirmOwnerGestOpen] = useState(false)
  const [pendingToggle, setPendingToggle] = useState<{ id: number; activo: boolean; nombre: string } | null>(null)
  const [confirmToggleOpen, setConfirmToggleOpen] = useState(false)
  const [pendingModulo, setPendingModulo] = useState<{
    field: 'modulo_agendas' | 'modulo_caja' | 'modulo_reparto' | 'modulo_dashboard' | 'modulo_ofertas'
    newValue: boolean
    label: string
  } | null>(null)
  const [confirmModuloOpen, setConfirmModuloOpen] = useState(false)

  const { data, isLoading } = useQuery({
    queryKey: ['instituciones'],
    queryFn: () => institucionService.getAll(),
  })

  const { data: ultimaModData } = useQuery({
    queryKey: ['historial-institucion', editing?.id_institucion, 0, '', ''],
    queryFn: () => institucionService.getHistorial(editing!.id_institucion, { page: 0, size: 1 }),
    enabled: !!editing,
  })

  const { data: usuariosInstData, isLoading: loadingUsuarios } = useQuery({
    queryKey: ['usuarios-institucion', editing?.id_institucion],
    queryFn: () => usuarioService.getByInstitucion(editing!.id_institucion),
    enabled: !!editing,
  })
  const usuariosInstitucion = (usuariosInstData?.data?.data ?? []).filter((u) => u.activo)

  const todas: Institucion[] = data?.data?.data ?? []
  const instituciones = esSuperAdmin
    ? todas
    : todas.filter((i) => i.id_institucion === misInstitucionId)

  const {
    register,
    handleSubmit,
    reset,
    watch,
    control,
    formState: { errors, isDirty },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const invalida = () => qc.invalidateQueries({ queryKey: ['instituciones'] })

  const createMutation = useMutation({
    mutationFn: (values: FormValues) =>
      institucionService.create({
        nombre: values.nombre,
        dns: values.dns,
        tipo: values.tipo || undefined,
        rubro: values.rubro || undefined,
        direccion: values.direccion || undefined,
        telefono: values.telefono || undefined,
        whatsapp: values.whatsapp || undefined,
        cbu_alias: values.cbu_alias || undefined,
        transferencia_titular: values.transferencia_titular || undefined,
        transferencia_cuil: values.transferencia_cuil || undefined,
        permite_transferencia: values.permite_transferencia,
        email_contacto: values.email_contacto || undefined,
        cuit: values.cuit || undefined,
        zona_horaria: values.zona_horaria || undefined,
        token_expiration_minutes: values.token_expiration_minutes,
        permite_registro_rapido: values.permite_registro_rapido,
        color_tema: values.color_tema || undefined,
        logo_url: values.logo_url || undefined,
        responsables: userId ? [userId] : [],
      }),
    onSuccess: () => {
      toast.success(t('instituciones.created'))
      invalida()
      cerrarModal()
    },
    onError: (e: any) => {
      toast.error(e?.response?.data?.message ?? t('instituciones.createError'))
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: number; values: FormValues }) =>
      institucionService.update(id, {
        nombre: values.nombre,
        dns: values.dns,
        tipo: values.tipo || undefined,
        rubro: values.rubro || undefined,
        direccion: values.direccion || undefined,
        telefono: values.telefono || undefined,
        whatsapp: values.whatsapp || undefined,
        cbu_alias: values.cbu_alias || undefined,
        transferencia_titular: values.transferencia_titular || undefined,
        transferencia_cuil: values.transferencia_cuil || undefined,
        permite_transferencia: values.permite_transferencia,
        email_contacto: values.email_contacto || undefined,
        cuit: values.cuit || undefined,
        zona_horaria: values.zona_horaria || undefined,
        token_expiration_minutes: values.token_expiration_minutes,
        permite_registro_rapido: values.permite_registro_rapido,
        color_tema: values.color_tema || undefined,
        logo_url: values.logo_url || undefined,
      }),
    onSuccess: (_, { values }) => {
      toast.success(t('instituciones.updated'))
      invalida()
      setEditandoBancarios(false)
      setEditing((prev) => prev ? {
        ...prev,
        cbu_alias: values.cbu_alias || prev.cbu_alias,
        transferencia_titular: values.transferencia_titular || prev.transferencia_titular,
        transferencia_cuil: values.transferencia_cuil || prev.transferencia_cuil,
        permite_transferencia: values.permite_transferencia ?? prev.permite_transferencia,
      } : prev)
    },
    onError: (e: any) => {
      toast.error(e?.response?.data?.message ?? t('instituciones.updateError'))
    },
  })

  const toggleMutation = useMutation({
    mutationFn: ({ id, activo }: { id: number; activo: boolean }) =>
      activo ? institucionService.disable(id) : institucionService.enable(id),
    onSuccess: (_, vars) => {
      toast.success(vars.activo ? t('instituciones.deactivated') : t('instituciones.activated'))
      invalida()
    },
  })

  const mutAgregar = useMutation({
    mutationFn: ({ institucionId, usuarioId }: { institucionId: number; usuarioId: number }) =>
      institucionService.agregarResponsable(institucionId, usuarioId, null),
    onSuccess: (_, vars) => {
      toast.success(t('instituciones.updated'))
      invalida()
      qc.invalidateQueries({ queryKey: ['usuarios-institucion', editing?.id_institucion] })
      setEditing((prev) => prev ? { ...prev, responsables: [...(prev.responsables ?? []), vars.usuarioId] } : null)
      setConfirmOwnerGestOpen(false)
      setOwnerGestModalOpen(true)
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? t('instituciones.updateError')),
  })

  const mutQuitar = useMutation({
    mutationFn: ({ institucionId, usuarioId }: { institucionId: number; usuarioId: number }) =>
      institucionService.quitarResponsable(institucionId, usuarioId, null),
    onSuccess: (_, vars) => {
      toast.success(t('instituciones.ownerRemoved'))
      invalida()
      qc.invalidateQueries({ queryKey: ['usuarios-institucion', editing?.id_institucion] })
      setEditing((prev) => prev ? { ...prev, responsables: (prev.responsables ?? []).filter((id) => id !== vars.usuarioId) } : null)
      setConfirmOwnerGestOpen(false)
      setOwnerGestModalOpen(true)
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? t('instituciones.updateError')),
  })

  const [mpToken, setMpToken] = useState('')
  const [showToken, setShowToken] = useState(false)
  const [showTutorial, setShowTutorial] = useState(false)
  const [confirmMpAction, setConfirmMpAction] = useState<'vincular' | 'desvincular' | null>(null)

  const saveMpTokenMutation = useMutation({
    mutationFn: ({ id, token }: { id: number; token: string }) =>
      institucionService.saveMpToken(id, token),
    onSuccess: () => {
      toast.success(t('instituciones.mp.savedOk'))
      setMpToken('')
      setShowToken(false)
      setShowTutorial(false)
      setEditing((prev) => prev ? { ...prev, mp_conectado: true } : null)
      invalida()
    },
    onError: () => toast.error(t('instituciones.mp.saveError')),
  })

  const removeMpTokenMutation = useMutation({
    mutationFn: (id: number) => institucionService.removeMpToken(id),
    onSuccess: () => {
      toast.success(t('instituciones.mp.unlinkedOk'))
      setEditing((prev) => prev ? { ...prev, mp_conectado: false } : null)
      invalida()
    },
    onError: () => toast.error(t('instituciones.mp.unlinkError')),
  })

  const modulosMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: { modulo_agendas?: boolean; modulo_caja?: boolean; modulo_reparto?: boolean; modulo_dashboard?: boolean; modulo_ofertas?: boolean } }) =>
      institucionService.toggleModulos(id, data),
    onSuccess: (res) => {
      const updated = res.data.data
      toast.success('Módulo actualizado')
      setEditing((prev) => prev ? {
        ...prev,
        modulo_agendas: updated.modulo_agendas,
        modulo_caja: updated.modulo_caja,
        modulo_reparto: updated.modulo_reparto,
        modulo_dashboard: updated.modulo_dashboard,
        modulo_ofertas: updated.modulo_ofertas,
      } : null)
      invalida()
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? t('instituciones.updateError')),
  })

  const planConfigMutation = useMutation({
    mutationFn: ({ id, plan_tipo, plan_valor }: { id: number; plan_tipo: string; plan_valor?: number }) =>
      institucionService.update(id, { plan_tipo: plan_tipo as any, plan_valor }),
    onSuccess: (res) => {
      const updated = res.data.data
      toast.success(t('instituciones.modulos.planSaved'))
      setEditing((prev) => prev ? {
        ...prev,
        plan_tipo: updated.plan_tipo,
        plan_valor: updated.plan_valor,
      } : null)
      invalida()
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? t('instituciones.updateError')),
  })

  const cierreConfigMutation = useMutation({
    mutationFn: ({ id, cierre_automatico_caja, horario_cierre_caja }: { id: number; cierre_automatico_caja: boolean; horario_cierre_caja?: string }) =>
      institucionService.update(id, { cierre_automatico_caja, horario_cierre_caja }),
    onSuccess: (res) => {
      const updated = res.data.data
      toast.success(t('instituciones.modulos.cierreAutoSaved'))
      setEditing((prev) => prev ? {
        ...prev,
        cierre_automatico_caja: updated.cierre_automatico_caja,
        horario_cierre_caja: updated.horario_cierre_caja,
      } : null)
      invalida()
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? t('instituciones.updateError')),
  })

  const facturacionConfigMutation = useMutation({
    mutationFn: ({ id, facturacion_dia_cierre, facturacion_dia_vencimiento, facturacion_base_calculo, facturacion_permite_mp, facturacion_permite_manual }: {
      id: number; facturacion_dia_cierre?: number; facturacion_dia_vencimiento?: number
      facturacion_base_calculo?: string; facturacion_permite_mp?: boolean; facturacion_permite_manual?: boolean
    }) => institucionService.update(id, { facturacion_dia_cierre, facturacion_dia_vencimiento, facturacion_base_calculo: facturacion_base_calculo as any, facturacion_permite_mp, facturacion_permite_manual }),
    onSuccess: (res) => {
      const updated = res.data.data
      toast.success(t('instituciones.modulos.facturacionSaved'))
      setEditing((prev) => prev ? {
        ...prev,
        facturacion_dia_cierre: updated.facturacion_dia_cierre,
        facturacion_dia_vencimiento: updated.facturacion_dia_vencimiento,
        facturacion_base_calculo: updated.facturacion_base_calculo,
        facturacion_permite_mp: updated.facturacion_permite_mp,
        facturacion_permite_manual: updated.facturacion_permite_manual,
      } : null)
      invalida()
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? t('instituciones.updateError')),
  })

  const abrirCrear = () => {
    setEditing(null)
    setEditandoBancarios(true)
    reset(EMPTY)
    setActiveTab('datos')
    setModalOpen(true)
  }

  const abrirEditar = (inst: Institucion) => {
    setEditing(inst)
    setEditandoBancarios(false)
    reset({
      nombre: inst.nombre,
      dns: inst.dns,
      tipo: inst.tipo ?? '',
      rubro: inst.rubro ?? '',
      direccion: inst.direccion ?? '',
      telefono: inst.telefono ?? '',
      whatsapp: inst.whatsapp ?? '',
      cbu_alias: inst.cbu_alias ?? '',
      transferencia_titular: inst.transferencia_titular ?? '',
      transferencia_cuil: inst.transferencia_cuil ?? '',
      permite_transferencia: inst.permite_transferencia ?? false,
      email_contacto: inst.email_contacto ?? '',
      cuit: inst.cuit ?? '',
      zona_horaria: inst.zona_horaria ?? 'America/Argentina/Buenos_Aires',
      token_expiration_minutes: inst.token_expiration_minutes ?? 1440,
      permite_registro_rapido: inst.permite_registro_rapido ?? false,
      color_tema: inst.color_tema ?? '',
      logo_url: inst.logo_url ?? '',
    })
    setActiveTab('datos')
    setModalOpen(true)
  }

  const cerrarModal = () => {
    setModalOpen(false)
    setEditing(null)
    setEditandoBancarios(false)
    setMpToken('')
    setShowToken(false)
    setShowTutorial(false)
    setHistorialOpen(false)
    setActiveTab('datos')
  }

  const onSubmit = (values: FormValues) => {
    setPendingSubmit(values)
    setConfirmSaveOpen(true)
  }

  const confirmarGuardado = () => {
    if (!pendingSubmit) return
    setConfirmSaveOpen(false)
    if (editing) {
      updateMutation.mutate({ id: editing.id_institucion, values: pendingSubmit })
    } else {
      createMutation.mutate(pendingSubmit)
    }
    setPendingSubmit(null)
  }

  const isSaving = createMutation.isPending || updateMutation.isPending
  const colorTema = watch('color_tema')
  const ultimaMod = ultimaModData?.data?.data?.content?.[0]

  // Tabs disponibles según contexto
  const tabs: { key: TabKey; label: string }[] = [
    { key: 'datos', label: 'Datos' },
    { key: 'config', label: 'Configuración' },
    ...(editing ? [{ key: 'modulos' as TabKey, label: esSuperAdmin ? 'Módulos y Pagos' : 'Módulos' }] : []),
  ]

  const solicitarToggleModulo = (
    field: 'modulo_agendas' | 'modulo_caja' | 'modulo_reparto' | 'modulo_dashboard' | 'modulo_ofertas',
    newValue: boolean,
    label: string
  ) => {
    setPendingModulo({ field, newValue, label })
    setConfirmModuloOpen(true)
  }

  const confirmarModulo = () => {
    if (!pendingModulo || !editing) return
    modulosMutation.mutate({
      id: editing.id_institucion,
      data: { [pendingModulo.field]: pendingModulo.newValue },
    })
    setConfirmModuloOpen(false)
    setPendingModulo(null)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {esSuperAdmin ? t('instituciones.title') : t('instituciones.titleOwner')}
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {esSuperAdmin ? t('instituciones.subtitleAdmin') : t('instituciones.subtitleOwnerSingle')}
          </p>
        </div>
        {esSuperAdmin && <Button onClick={abrirCrear}>{t('instituciones.newButton')}</Button>}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
        </div>
      ) : instituciones.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
          <p className="text-gray-400 text-sm">{t('instituciones.emptyState')}</p>
          {esSuperAdmin && (
            <Button variant="secondary" size="sm" className="mt-4" onClick={abrirCrear}>
              {t('instituciones.createFirst')}
            </Button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="text-left px-4 py-3 font-semibold text-gray-500 uppercase text-xs tracking-wide">
                  {t('instituciones.table.institution')}
                </th>
                <th className="text-left px-4 py-3 font-semibold text-gray-500 uppercase text-xs tracking-wide">
                  {t('instituciones.table.dns')}
                </th>
                <th className="text-left px-4 py-3 font-semibold text-gray-500 uppercase text-xs tracking-wide hidden md:table-cell">
                  {t('instituciones.table.typeRubro')}
                </th>
                <th className="text-left px-4 py-3 font-semibold text-gray-500 uppercase text-xs tracking-wide hidden lg:table-cell">
                  {t('instituciones.table.contact')}
                </th>
                <th className="text-center px-4 py-3 font-semibold text-gray-500 uppercase text-xs tracking-wide hidden xl:table-cell">
                  {t('instituciones.table.mercadoPago')}
                </th>
                <th className="text-center px-4 py-3 font-semibold text-gray-500 uppercase text-xs tracking-wide">
                  {t('instituciones.table.status')}
                </th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {instituciones.map((inst) => (
                <tr key={inst.id_institucion} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {inst.color_tema && (
                        <span
                          className="inline-block w-3 h-3 rounded-full flex-shrink-0"
                          style={{ backgroundColor: inst.color_tema }}
                        />
                      )}
                      <span className="font-medium text-gray-900">{inst.nombre}</span>
                    </div>
                    {inst.cuit && (
                      <p className="text-xs text-gray-400 mt-0.5">CUIT: {inst.cuit}</p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <code className="text-xs bg-gray-100 px-1.5 py-0.5 rounded text-gray-700">
                      {inst.dns}
                    </code>
                  </td>
                  <td className="px-4 py-3 hidden md:table-cell text-gray-600">
                    <div>{inst.tipo ?? '—'}</div>
                    {inst.rubro && <div className="text-xs text-gray-400">{inst.rubro}</div>}
                  </td>
                  <td className="px-4 py-3 hidden lg:table-cell text-gray-600">
                    {inst.email_contacto ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-center hidden xl:table-cell">
                    <Badge variant={inst.mp_conectado ? 'success' : 'default'}>
                      {inst.mp_conectado ? t('instituciones.mp.connected') : t('instituciones.mp.notConnected')}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Badge variant={inst.activo ? 'success' : 'default'}>
                      {inst.activo ? t('common.active') : t('common.inactive')}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <Button variant="ghost" size="sm" onClick={() => abrirEditar(inst)}>
                        {t('common.configure')}
                      </Button>
                      {esSuperAdmin && (
                        <Button
                          variant={inst.activo ? 'danger' : 'secondary'}
                          size="sm"
                          loading={toggleMutation.isPending && pendingToggle?.id === inst.id_institucion}
                          onClick={() => {
                            setPendingToggle({ id: inst.id_institucion, activo: inst.activo, nombre: inst.nombre })
                            setConfirmToggleOpen(true)
                          }}
                        >
                          {inst.activo ? t('common.deactivate') : t('common.activate')}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Modal de edición / creación ─────────────────────────────────────── */}
      <Modal
        open={modalOpen}
        onClose={cerrarModal}
        title={editing ? `${t('instituciones.editTitle')} — ${editing.nombre}` : t('instituciones.newTitle')}
        maxWidth="4xl"
      >
        {/* Tab bar */}
        <div className="flex gap-0 border-b border-gray-200 -mt-2 -mx-6 px-6 mb-6">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`px-5 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
                activeTab === tab.key
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">

          {/* ── Tab: Datos ──────────────────────────────────────────────────── */}
          {activeTab === 'datos' && (
            <>
              <Section icon={<BuildingIcon />} title={t('instituciones.sections.basicInfo')}>
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label={t('instituciones.fields.name')}
                    placeholder={t('instituciones.fields.namePlaceholder')}
                    required
                    error={errors.nombre?.message}
                    {...register('nombre')}
                  />
                  <div className="space-y-1">
                    <LabelWithInfo
                      label={t('instituciones.fields.dns')}
                      required
                      tooltip={t('instituciones.fields.dnsTooltip')}
                    />
                    <Input
                      placeholder={t('instituciones.fields.dnsPlaceholder')}
                      error={errors.dns?.message}
                      {...register('dns')}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-sm font-medium text-gray-700">{t('instituciones.fields.type')}</label>
                    <select
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      {...register('tipo')}
                    >
                      <option value="">{t('common.noType')}</option>
                      {TIPOS.map((tp) => (
                        <option key={tp} value={tp}>{tp}</option>
                      ))}
                    </select>
                  </div>
                  <Input
                    label={t('instituciones.fields.rubro')}
                    placeholder={t('instituciones.fields.rubroPlaceholder')}
                    error={errors.rubro?.message}
                    {...register('rubro')}
                  />
                </div>
                <Input
                  label={t('instituciones.fields.address')}
                  placeholder={t('instituciones.fields.addressPlaceholder')}
                  error={errors.direccion?.message}
                  {...register('direccion')}
                />
              </Section>

              <Section icon={<ContactIcon />} title={t('instituciones.sections.contact')}>
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label={t('instituciones.fields.phone')}
                    placeholder={t('instituciones.fields.phonePlaceholder')}
                    error={errors.telefono?.message}
                    {...register('telefono')}
                  />
                  <Input
                    label={t('instituciones.fields.email')}
                    type="email"
                    placeholder={t('instituciones.fields.emailPlaceholder')}
                    error={errors.email_contacto?.message}
                    {...register('email_contacto')}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4 mt-3">
                  <Controller
                    control={control}
                    name="whatsapp"
                    render={({ field }) => (
                      <PhoneCountryInput
                        label={t('instituciones.fields.whatsapp')}
                        tooltip={t('instituciones.fields.whatsappTooltip')}
                        error={errors.whatsapp?.message}
                        value={field.value ?? ''}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        name={field.name}
                      />
                    )}
                  />
                  <Input
                    label={t('instituciones.fields.cuit')}
                    placeholder={t('instituciones.fields.cuitPlaceholder')}
                    error={errors.cuit?.message}
                    {...register('cuit')}
                  />
                </div>
              </Section>

              {/* ── Datos bancarios ─────────────────────────────────────────── */}
              <Section icon={<BankIcon />} title={t('instituciones.sections.banking')}>

                {/* Encabezado con botón de edición */}
                <div className="flex items-center justify-between -mt-1 mb-3">
                  <p className="text-xs text-gray-400">
                    Estos datos se muestran al cliente cuando elige pagar por transferencia.
                  </p>
                  {!editandoBancarios && (
                    <button
                      type="button"
                      onClick={() => setEditandoBancarios(true)}
                      className="flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-700 font-medium shrink-0 ml-4"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                      </svg>
                      Editar datos bancarios
                    </button>
                  )}
                </div>

                {/* Tres campos en una fila */}
                <div className="grid grid-cols-3 gap-4">
                  {/* CBU / CVU / Alias */}
                  <div className="space-y-1">
                    <label className="block text-sm font-medium text-gray-700">
                      {t('instituciones.fields.cbuAlias')}
                    </label>
                    {editandoBancarios ? (
                      <input
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm placeholder-gray-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder={t('instituciones.fields.cbuAliasPlaceholder')}
                        {...register('cbu_alias')}
                      />
                    ) : (
                      <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-800 font-mono select-all min-h-[38px]">
                        {watch('cbu_alias') || <span className="text-gray-400 font-sans italic">Sin cargar</span>}
                      </div>
                    )}
                    {errors.cbu_alias?.message && (
                      <p className="text-xs text-red-600">{errors.cbu_alias.message}</p>
                    )}
                  </div>

                  {/* Titular */}
                  <div className="space-y-1">
                    <label className="block text-sm font-medium text-gray-700">
                      {t('instituciones.fields.transferenciaTitular')}
                    </label>
                    {editandoBancarios ? (
                      <input
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm placeholder-gray-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder={t('instituciones.fields.transferenciaTitularPlaceholder')}
                        {...register('transferencia_titular')}
                      />
                    ) : (
                      <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-800 min-h-[38px]">
                        {watch('transferencia_titular') || <span className="text-gray-400 italic">Sin cargar</span>}
                      </div>
                    )}
                  </div>

                  {/* CUIL / CUIT */}
                  <div className="space-y-1">
                    <label className="block text-sm font-medium text-gray-700">
                      {t('instituciones.fields.transferenciaCuil')}
                    </label>
                    {editandoBancarios ? (
                      <input
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm placeholder-gray-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder={t('instituciones.fields.transferenciaCuilPlaceholder')}
                        {...register('transferencia_cuil')}
                      />
                    ) : (
                      <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-800 min-h-[38px]">
                        {watch('transferencia_cuil') || <span className="text-gray-400 italic">Sin cargar</span>}
                      </div>
                    )}
                  </div>
                </div>

                {/* Aviso mientras edita */}
                {editandoBancarios && (
                  <div className="flex items-center gap-2 mt-3 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2">
                    <svg className="w-4 h-4 text-amber-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                    </svg>
                    <p className="text-xs text-amber-700 font-medium">
                      Datos bancarios en edición — verificá cada campo antes de guardar.
                    </p>
                  </div>
                )}

                {/* Habilitar transferencia */}
                <label className="flex items-start gap-3 cursor-pointer mt-4 select-none">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    {...register('permite_transferencia')}
                  />
                  <div>
                    <span className="text-sm font-medium text-gray-700">
                      {t('instituciones.fields.permiteTransferencia')}
                    </span>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {t('instituciones.fields.permiteTransferenciaHint')}
                    </p>
                  </div>
                </label>

              </Section>

              <Section icon={<PaletteIcon />} title={t('instituciones.sections.appearance')}>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-sm font-medium text-gray-700">{t('instituciones.fields.colorTheme')}</label>
                    <div className="flex gap-3 items-center">
                      <input
                        type="color"
                        className="h-9 w-12 rounded border border-gray-300 cursor-pointer p-0.5"
                        {...register('color_tema')}
                      />
                      <span className="text-sm text-gray-500 font-mono">{colorTema || '—'}</span>
                    </div>
                  </div>
                  <Input
                    label={t('instituciones.fields.logoUrl')}
                    placeholder={t('instituciones.fields.logoPlaceholder')}
                    error={errors.logo_url?.message}
                    {...register('logo_url')}
                  />
                </div>
              </Section>
            </>
          )}

          {/* ── Tab: Configuración ──────────────────────────────────────────── */}
          {activeTab === 'config' && (
            <>
              <Section icon={<GearIcon />} title={t('instituciones.sections.config')}>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <LabelWithInfo
                      label={t('instituciones.fields.timezone')}
                      tooltip={t('instituciones.fields.timezoneTooltip')}
                    />
                    <select
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      {...register('zona_horaria')}
                    >
                      {ZONAS.map((z) => (
                        <option key={z} value={z}>{z.replace('America/Argentina/', '')}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <LabelWithInfo
                      label={t('instituciones.fields.sessionTimeout')}
                      tooltip={t('instituciones.fields.sessionTimeoutTooltip')}
                    />
                    <Input
                      type="number"
                      min={5}
                      max={10080}
                      error={errors.token_expiration_minutes?.message}
                      {...register('token_expiration_minutes')}
                    />
                  </div>
                </div>
                <div className="flex items-start gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="permite_registro_rapido"
                    className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    {...register('permite_registro_rapido')}
                  />
                  <div>
                    <label htmlFor="permite_registro_rapido" className="text-sm font-medium text-gray-700 cursor-pointer">
                      {t('instituciones.fields.quickReg')}
                    </label>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {t('instituciones.fields.quickRegDesc')}
                    </p>
                  </div>
                </div>
              </Section>

              {/* Responsables — solo SUPER_ADMIN cuando edita */}
              {esSuperAdmin && editing && (() => {
                const responsablesIds = editing.responsables ?? []
                const responsablesActuales = usuariosInstitucion.filter((u) => responsablesIds.includes(u.id_usuario))
                return (
                  <Section icon={<BuildingIcon />} title={t('instituciones.fields.ownerId')}>
                    <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-xs text-gray-400">
                          {responsablesActuales.length === 0
                            ? t('instituciones.fields.ownerNotResolved')
                            : `${responsablesActuales.length} responsable${responsablesActuales.length !== 1 ? 's' : ''} asignado${responsablesActuales.length !== 1 ? 's' : ''}`}
                        </p>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => setOwnerGestModalOpen(true)}
                        >
                          + {t('instituciones.fields.ownerManage')}
                        </Button>
                      </div>
                      {loadingUsuarios ? (
                        <p className="text-sm text-gray-400">{t('common.loading')}</p>
                      ) : responsablesActuales.length === 0 ? (
                        <div className="flex items-center gap-3 p-3 rounded-lg border border-dashed border-gray-300">
                          <p className="text-sm text-gray-400 italic">{t('instituciones.fields.ownerNotResolved')}</p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {responsablesActuales.map((u) => (
                            <div key={u.id_usuario} className="flex items-center gap-3 p-2.5 rounded-lg border border-gray-200 bg-white">
                              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-blue-700 text-sm font-semibold flex-shrink-0">
                                {(u.nombre?.[0] ?? u.username[0]).toUpperCase()}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <p className="text-sm font-medium text-gray-800">
                                    {u.nombre && u.apellido ? `${u.nombre} ${u.apellido}` : u.username}
                                  </p>
                                  <Badge variant="info">{u.rol}</Badge>
                                </div>
                                <p className="text-xs text-gray-400 truncate">{u.username}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </Section>
                )
              })()}
            </>
          )}

          {/* ── Tab: Módulos (editing) ──────────────────────────────────────── */}
          {activeTab === 'modulos' && editing && (
            <>
              <Section icon={<ModulosIcon />} title={t('instituciones.sections.modulos')}>
                {esSuperAdmin && (
                  <p className="text-xs text-gray-400 -mt-1">
                    Solo el administrador de la plataforma puede habilitar o deshabilitar módulos.
                  </p>
                )}

                {/* Módulo Agendas */}
                {(esSuperAdmin || (editing.modulo_agendas ?? true)) && (
                <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-white px-4 py-4 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${(editing.modulo_agendas ?? true) ? 'bg-blue-50' : 'bg-gray-100'}`}>
                      <svg className={`w-5 h-5 ${(editing.modulo_agendas ?? true) ? 'text-blue-600' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-800">{t('instituciones.modulos.agendas')}</p>
                      <p className="text-xs text-gray-400">{t('instituciones.modulos.agendasDesc')}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {esSuperAdmin ? (
                      <>
                        <span className={`text-xs font-medium ${(editing.modulo_agendas ?? true) ? 'text-blue-600' : 'text-gray-400'}`}>
                          {(editing.modulo_agendas ?? true) ? t('instituciones.modulos.enabled') : t('instituciones.modulos.disabled')}
                        </span>
                        <ToggleSwitch
                          checked={editing.modulo_agendas ?? true}
                          disabled={modulosMutation.isPending}
                          onChange={() => solicitarToggleModulo('modulo_agendas', !(editing.modulo_agendas ?? true), t('instituciones.modulos.agendas'))}
                        />
                      </>
                    ) : (
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${(editing.modulo_agendas ?? true) ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'}`}>
                        {(editing.modulo_agendas ?? true) ? t('instituciones.modulos.enabled') : t('instituciones.modulos.disabled')}
                      </span>
                    )}
                  </div>
                </div>
                )}

                {/* Módulo Caja */}
                {(esSuperAdmin || (editing.modulo_caja ?? false)) && (
                <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-white px-4 py-4 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${(editing.modulo_caja ?? false) ? 'bg-green-50' : 'bg-gray-100'}`}>
                      <svg className={`w-5 h-5 ${(editing.modulo_caja ?? false) ? 'text-green-600' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-800">{t('instituciones.modulos.caja')}</p>
                      <p className="text-xs text-gray-400">{t('instituciones.modulos.cajaDesc')}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {esSuperAdmin ? (
                      <>
                        <span className={`text-xs font-medium ${(editing.modulo_caja ?? false) ? 'text-green-600' : 'text-gray-400'}`}>
                          {(editing.modulo_caja ?? false) ? t('instituciones.modulos.enabled') : t('instituciones.modulos.disabled')}
                        </span>
                        <ToggleSwitch
                          checked={editing.modulo_caja ?? false}
                          disabled={modulosMutation.isPending}
                          onChange={() => solicitarToggleModulo('modulo_caja', !(editing.modulo_caja ?? false), t('instituciones.modulos.caja'))}
                        />
                      </>
                    ) : (
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${(editing.modulo_caja ?? false) ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                        {(editing.modulo_caja ?? false) ? t('instituciones.modulos.enabled') : t('instituciones.modulos.disabled')}
                      </span>
                    )}
                  </div>
                </div>
                )}

                {/* Módulo Reparto */}
                {(esSuperAdmin || (editing.modulo_reparto ?? false)) && (
                <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-white px-4 py-4 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${(editing.modulo_reparto ?? false) ? 'bg-orange-50' : 'bg-gray-100'}`}>
                      <svg className={`w-5 h-5 ${(editing.modulo_reparto ?? false) ? 'text-orange-500' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-800">{t('instituciones.modulos.reparto')}</p>
                      <p className="text-xs text-gray-400">{t('instituciones.modulos.repartoDesc')}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {esSuperAdmin ? (
                      <>
                        <span className={`text-xs font-medium ${(editing.modulo_reparto ?? false) ? 'text-orange-500' : 'text-gray-400'}`}>
                          {(editing.modulo_reparto ?? false) ? t('instituciones.modulos.enabled') : t('instituciones.modulos.disabled')}
                        </span>
                        <ToggleSwitch
                          checked={editing.modulo_reparto ?? false}
                          disabled={modulosMutation.isPending}
                          onChange={() => solicitarToggleModulo('modulo_reparto', !(editing.modulo_reparto ?? false), t('instituciones.modulos.reparto'))}
                        />
                      </>
                    ) : (
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${(editing.modulo_reparto ?? false) ? 'bg-orange-100 text-orange-700' : 'bg-gray-100 text-gray-500'}`}>
                        {(editing.modulo_reparto ?? false) ? t('instituciones.modulos.enabled') : t('instituciones.modulos.disabled')}
                      </span>
                    )}
                  </div>
                </div>
                )}

                {/* Módulo Dashboard */}
                {(esSuperAdmin || (editing.modulo_dashboard ?? false)) && (
                <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-white px-4 py-4 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${(editing.modulo_dashboard ?? false) ? 'bg-blue-50' : 'bg-gray-100'}`}>
                      <svg className={`w-5 h-5 ${(editing.modulo_dashboard ?? false) ? 'text-blue-500' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-800">Dashboard</p>
                      <p className="text-xs text-gray-400">Panel de métricas y estadísticas</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {esSuperAdmin ? (
                      <>
                        <span className={`text-xs font-medium ${(editing.modulo_dashboard ?? false) ? 'text-blue-500' : 'text-gray-400'}`}>
                          {(editing.modulo_dashboard ?? false) ? t('instituciones.modulos.enabled') : t('instituciones.modulos.disabled')}
                        </span>
                        <ToggleSwitch
                          checked={editing.modulo_dashboard ?? false}
                          disabled={modulosMutation.isPending}
                          onChange={() => solicitarToggleModulo('modulo_dashboard', !(editing.modulo_dashboard ?? false), 'Dashboard')}
                        />
                      </>
                    ) : (
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${(editing.modulo_dashboard ?? false) ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'}`}>
                        {(editing.modulo_dashboard ?? false) ? t('instituciones.modulos.enabled') : t('instituciones.modulos.disabled')}
                      </span>
                    )}
                  </div>
                </div>
                )}

                {/* Módulo Ofertas */}
                {(esSuperAdmin || (editing.modulo_ofertas ?? false)) && (
                <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-white px-4 py-4 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${(editing.modulo_ofertas ?? false) ? 'bg-green-50' : 'bg-gray-100'}`}>
                      <svg className={`w-5 h-5 ${(editing.modulo_ofertas ?? false) ? 'text-green-500' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-800">{t('ofertas.title')}</p>
                      <p className="text-xs text-gray-400">{t('ofertas.subtitle')}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {esSuperAdmin ? (
                      <>
                        <span className={`text-xs font-medium ${(editing.modulo_ofertas ?? false) ? 'text-green-500' : 'text-gray-400'}`}>
                          {(editing.modulo_ofertas ?? false) ? t('instituciones.modulos.enabled') : t('instituciones.modulos.disabled')}
                        </span>
                        <ToggleSwitch
                          checked={editing.modulo_ofertas ?? false}
                          disabled={modulosMutation.isPending}
                          onChange={() => solicitarToggleModulo('modulo_ofertas', !(editing.modulo_ofertas ?? false), t('ofertas.title'))}
                        />
                      </>
                    ) : (
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${(editing.modulo_ofertas ?? false) ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                        {(editing.modulo_ofertas ?? false) ? t('instituciones.modulos.enabled') : t('instituciones.modulos.disabled')}
                      </span>
                    )}
                  </div>
                </div>
                )}

{/* Cierre automático — visible si caja habilitado (SA y OI) */}
                {(editing.modulo_caja ?? false) && (
                  <div className="ml-2 rounded-xl border border-gray-200 bg-gray-50 px-4 py-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-gray-700">{t('instituciones.modulos.cierreAutoTitle')}</p>
                        <p className="text-xs text-gray-400">{t('instituciones.modulos.cierreAutoDesc')}</p>
                      </div>
                      <ToggleSwitch
                        checked={editing.cierre_automatico_caja ?? false}
                        disabled={cierreConfigMutation.isPending}
                        onChange={() => {
                          const newVal = !(editing.cierre_automatico_caja ?? false)
                          if (newVal && !editing.horario_cierre_caja) {
                            setHorarioError('Configurá el horario de cierre antes de activar.')
                            setEditing((prev) => prev ? { ...prev, cierre_automatico_caja: true } : null)
                            return
                          }
                          setHorarioError(null)
                          setPendingCierre({ cierre_automatico_caja: newVal, horario_cierre_caja: editing.horario_cierre_caja })
                          setConfirmCierreOpen(true)
                        }}
                      />
                    </div>
                    {(editing.cierre_automatico_caja ?? false) && (
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center gap-3">
                          <label className="text-sm text-gray-600 font-medium whitespace-nowrap">
                            {t('instituciones.modulos.cierreAutoHorario')}
                          </label>
                          {/* Selector 24h: dos selects HH y MM */}
                          <div className={`flex items-center gap-1 rounded-lg border px-2 py-1 bg-white ${horarioError ? 'border-red-400' : 'border-gray-200'}`}>
                            <select
                              value={editing.horario_cierre_caja?.split(':')[0] ?? ''}
                              onChange={(e) => {
                                setHorarioError(null)
                                const mm = editing.horario_cierre_caja?.split(':')[1] ?? '00'
                                setEditing((prev) => prev ? { ...prev, horario_cierre_caja: `${e.target.value}:${mm}` } : null)
                              }}
                              className="text-sm bg-transparent focus:outline-none cursor-pointer"
                            >
                              <option value="">HH</option>
                              {Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')).map((h) => (
                                <option key={h} value={h}>{h}</option>
                              ))}
                            </select>
                            <span className="text-gray-400 font-medium text-sm select-none">:</span>
                            <select
                              value={editing.horario_cierre_caja?.split(':')[1] ?? ''}
                              onChange={(e) => {
                                setHorarioError(null)
                                const hh = editing.horario_cierre_caja?.split(':')[0] ?? '00'
                                setEditing((prev) => prev ? { ...prev, horario_cierre_caja: `${hh}:${e.target.value}` } : null)
                              }}
                              className="text-sm bg-transparent focus:outline-none cursor-pointer"
                            >
                              <option value="">MM</option>
                              {['00', '15', '30', '45'].map((m) => (
                                <option key={m} value={m}>{m}</option>
                              ))}
                            </select>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            disabled={cierreConfigMutation.isPending}
                            onClick={() => {
                              if (!editing.horario_cierre_caja) {
                                setHorarioError('El horario de cierre es obligatorio.')
                                return
                              }
                              setHorarioError(null)
                              setPendingCierre({
                                cierre_automatico_caja: editing.cierre_automatico_caja ?? false,
                                horario_cierre_caja: editing.horario_cierre_caja,
                              })
                              setConfirmCierreOpen(true)
                            }}
                          >
                            {t('common.save')}
                          </Button>
                        </div>
                        {horarioError && (
                          <p className="text-xs text-red-600 flex items-center gap-1">
                            <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                            </svg>
                            {horarioError}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Plan y Facturación — solo SUPER_ADMIN */}
                {esSuperAdmin && (
                  <>
                    <div className="ml-2 rounded-xl border border-gray-200 bg-gray-50 px-4 py-4 space-y-3">
                      <div>
                        <p className="text-sm font-semibold text-gray-700">{t('instituciones.modulos.planTitle')}</p>
                        <p className="text-xs text-gray-400">{t('instituciones.modulos.planDesc')}</p>
                      </div>
                      <div className="flex items-center gap-3 flex-wrap">
                        <div className="flex-1 min-w-[160px]">
                          <label className="block text-xs font-medium text-gray-500 mb-1">{t('instituciones.modulos.planTipo')}</label>
                          <select
                            value={editing.plan_tipo ?? 'GRATUITO'}
                            onChange={(e) => setEditing((prev) => prev ? { ...prev, plan_tipo: e.target.value as any } : null)}
                            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                          >
                            <option value="GRATUITO">{t('instituciones.modulos.planGratuito')}</option>
                            <option value="MENSUAL">{t('instituciones.modulos.planMensual')}</option>
                            <option value="PORCENTAJE">{t('instituciones.modulos.planPorcentaje')}</option>
                          </select>
                        </div>
                        {(editing.plan_tipo === 'MENSUAL' || editing.plan_tipo === 'PORCENTAJE') && (
                          <div className="flex-1 min-w-[120px]">
                            <label className="block text-xs font-medium text-gray-500 mb-1">
                              {t('instituciones.modulos.planValor')}
                              <span className="ml-1 text-gray-400">({t('instituciones.modulos.planValorHint')})</span>
                            </label>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={editing.plan_valor ?? ''}
                              onChange={(e) => setEditing((prev) => prev ? { ...prev, plan_valor: e.target.value ? Number(e.target.value) : undefined } : null)}
                              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                            />
                          </div>
                        )}
                        <div className="self-end">
                          <Button
                            type="button"
                            size="sm"
                            disabled={planConfigMutation.isPending}
                            onClick={() => planConfigMutation.mutate({
                              id: editing.id_institucion,
                              plan_tipo: editing.plan_tipo ?? 'GRATUITO',
                              plan_valor: editing.plan_valor,
                            })}
                          >
                            {t('common.save')}
                          </Button>
                        </div>
                      </div>
                    </div>

                    <div className="ml-2 rounded-xl border border-gray-200 bg-gray-50 px-4 py-4 space-y-3">
                      <div>
                        <p className="text-sm font-semibold text-gray-700">{t('instituciones.modulos.facturacionTitle')}</p>
                        <p className="text-xs text-gray-400">{t('instituciones.modulos.facturacionDesc')}</p>
                      </div>
                      <div className="flex flex-wrap gap-3">
                        <div className="flex-1 min-w-[120px]">
                          <label className="block text-xs font-medium text-gray-500 mb-1">{t('instituciones.modulos.facturacionDiaCierre')}</label>
                          <input
                            type="number" min="1" max="31"
                            value={editing.facturacion_dia_cierre ?? 30}
                            onChange={(e) => setEditing((prev) => prev ? { ...prev, facturacion_dia_cierre: Number(e.target.value) } : null)}
                            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                          />
                        </div>
                        <div className="flex-1 min-w-[120px]">
                          <label className="block text-xs font-medium text-gray-500 mb-1">{t('instituciones.modulos.facturacionDiaVencimiento')}</label>
                          <input
                            type="number" min="1" max="31"
                            value={editing.facturacion_dia_vencimiento ?? 10}
                            onChange={(e) => setEditing((prev) => prev ? { ...prev, facturacion_dia_vencimiento: Number(e.target.value) } : null)}
                            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                          />
                        </div>
                        <div className="flex-1 min-w-[160px]">
                          <label className="block text-xs font-medium text-gray-500 mb-1">{t('instituciones.modulos.facturacionBaseCalculo')}</label>
                          <select
                            value={editing.facturacion_base_calculo ?? 'INGRESOS_BRUTOS'}
                            onChange={(e) => setEditing((prev) => prev ? { ...prev, facturacion_base_calculo: e.target.value as any } : null)}
                            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                          >
                            <option value="INGRESOS_BRUTOS">{t('instituciones.modulos.baseIngresosBrutos')}</option>
                            <option value="BALANCE_NETO">{t('instituciones.modulos.baseBalanceNeto')}</option>
                          </select>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-4">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editing.facturacion_permite_mp ?? true}
                            onChange={(e) => setEditing((prev) => prev ? { ...prev, facturacion_permite_mp: e.target.checked } : null)}
                            className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span className="text-sm text-gray-700">{t('instituciones.modulos.facturacionPermiteMP')}</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editing.facturacion_permite_manual ?? false}
                            onChange={(e) => setEditing((prev) => prev ? { ...prev, facturacion_permite_manual: e.target.checked } : null)}
                            className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span className="text-sm text-gray-700">{t('instituciones.modulos.facturacionPermiteManual')}</span>
                        </label>
                        <div className="ml-auto">
                          <Button
                            type="button"
                            size="sm"
                            disabled={facturacionConfigMutation.isPending}
                            onClick={() => facturacionConfigMutation.mutate({
                              id: editing.id_institucion,
                              facturacion_dia_cierre: editing.facturacion_dia_cierre,
                              facturacion_dia_vencimiento: editing.facturacion_dia_vencimiento,
                              facturacion_base_calculo: editing.facturacion_base_calculo,
                              facturacion_permite_mp: editing.facturacion_permite_mp,
                              facturacion_permite_manual: editing.facturacion_permite_manual,
                            })}
                          >
                            {t('common.save')}
                          </Button>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </Section>

              <Section icon={<MpIcon />} title={t('instituciones.sections.mercadoPago')}>
                {editing.mp_conectado ? (
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-green-100">
                        <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                      </span>
                      <div>
                        <p className="text-sm text-green-700 font-semibold">{t('instituciones.mp.linked')}</p>
                        <p className="text-xs text-gray-400">{t('instituciones.mp.linkedDesc')}</p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={() => setConfirmMpAction('desvincular')}
                    >
                      {t('instituciones.mp.unlink')}
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => setShowTutorial((v) => !v)}
                      className="flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 font-medium"
                    >
                      <svg className={`w-3.5 h-3.5 transition-transform ${showTutorial ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                      {t('instituciones.mp.howToGetToken')}
                    </button>

                    {showTutorial && (
                      <div className="rounded-md bg-blue-50 border border-blue-100 px-3 py-2.5 space-y-1.5">
                        <ol className="text-xs text-blue-600 space-y-1 list-decimal list-inside">
                          <li>{t('instituciones.mp.step1')}</li>
                          <li>{t('instituciones.mp.step2')}</li>
                          <li>{t('instituciones.mp.step3')}</li>
                          <li>{t('instituciones.mp.step4')}</li>
                          <li>{t('instituciones.mp.step5')}</li>
                        </ol>
                        <p className="text-xs text-blue-500 pt-0.5">{t('instituciones.mp.testNote')}</p>
                      </div>
                    )}

                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <input
                          type={showToken ? 'text' : 'password'}
                          value={mpToken}
                          onChange={(e) => setMpToken(e.target.value)}
                          placeholder={t('instituciones.mp.tokenPlaceholder')}
                          className="w-full rounded-lg border border-gray-300 px-3 py-2 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => setShowToken((v) => !v)}
                          className="absolute inset-y-0 right-2 flex items-center text-gray-400 hover:text-gray-600"
                          tabIndex={-1}
                        >
                          {showToken ? (
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                            </svg>
                          ) : (
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                          )}
                        </button>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        disabled={!mpToken.trim()}
                        onClick={() => { if (mpToken.trim()) setConfirmMpAction('vincular') }}
                      >
                        {t('instituciones.mp.saveToken')}
                      </Button>
                    </div>
                  </div>
                )}
              </Section>
            </>
          )}

          {/* ── Pie del modal ───────────────────────────────────────────────── */}
          {editing && activeTab !== 'modulos' && (
            <div className="flex items-center justify-between border-t border-gray-100 pt-2">
              <div className="text-xs text-gray-400">
                {ultimaMod ? (
                  <>
                    <span className="font-medium text-gray-500">
                      {t('instituciones.historial.lastModified')}:
                    </span>{' '}
                    {new Date(ultimaMod.fecha).toLocaleString('es-AR', {
                      day: '2-digit', month: '2-digit', year: 'numeric',
                      hour: '2-digit', minute: '2-digit',
                    })}{' '}
                    {t('instituciones.historial.by')}{' '}
                    <span className="font-medium text-gray-600">{ultimaMod.username}</span>
                  </>
                ) : (
                  <span>{t('instituciones.historial.empty')}</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setHistorialOpen(true)}
                className="text-xs text-blue-600 hover:text-blue-800 font-medium underline underline-offset-2"
              >
                {t('instituciones.historial.viewHistory')}
              </button>
            </div>
          )}

          {activeTab !== 'modulos' && (
            <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
              <Button type="button" variant="secondary" onClick={cerrarModal}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" loading={isSaving} disabled={!!editing && !isDirty}>
                {editing ? t('common.saveChanges') : t('instituciones.newTitle')}
              </Button>
            </div>
          )}

          {activeTab === 'modulos' && (
            <div className="flex justify-end pt-2 border-t border-gray-100">
              <Button type="button" variant="secondary" onClick={cerrarModal}>
                {t('common.cancel')}
              </Button>
            </div>
          )}

        </form>
      </Modal>

      {/* ── Historial ───────────────────────────────────────────────────────── */}
      {editing && (
        <HistorialModal
          open={historialOpen}
          onClose={() => setHistorialOpen(false)}
          institucionId={editing.id_institucion}
          institucionNombre={editing.nombre}
        />
      )}

      {/* ── Confirm: activar/desactivar institución ─────────────────────────── */}
      <ConfirmModal
        open={confirmToggleOpen}
        title={pendingToggle?.activo ? t('instituciones.confirm.deactivateTitle') : t('instituciones.confirm.activateTitle')}
        message={
          pendingToggle?.activo
            ? t('instituciones.confirm.deactivateMessage').replace('{nombre}', pendingToggle.nombre)
            : t('instituciones.confirm.activateMessage').replace('{nombre}', pendingToggle?.nombre ?? '')
        }
        confirmLabel={pendingToggle?.activo ? t('common.deactivate') : t('common.activate')}
        confirmVariant={pendingToggle?.activo ? 'danger' : 'primary'}
        onConfirm={() => {
          if (!pendingToggle) return
          setConfirmToggleOpen(false)
          toggleMutation.mutate({ id: pendingToggle.id, activo: pendingToggle.activo })
          setPendingToggle(null)
        }}
        onCancel={() => { setConfirmToggleOpen(false); setPendingToggle(null) }}
      />

      {/* ── Confirm: guardar datos ──────────────────────────────────────────── */}
      <ConfirmModal
        open={confirmSaveOpen}
        title={t('instituciones.confirm.saveTitle')}
        message={
          editing
            ? t('instituciones.confirm.saveMessage').replace('{nombre}', editing.nombre)
            : t('instituciones.confirm.createMessage')
        }
        confirmLabel={t('instituciones.confirm.saveConfirm')}
        onConfirm={confirmarGuardado}
        onCancel={() => { setConfirmSaveOpen(false); setPendingSubmit(null) }}
      />

      {/* ── Confirm: gestión de responsables ───────────────────────────────── */}
      <ConfirmModal
        open={confirmOwnerGestOpen}
        title={pendingOwnerAction === 'agregar' ? 'Asignar responsable' : 'Quitar responsable'}
        message={
          pendingOwnerAction === 'agregar'
            ? `¿Asignar a ${pendingOwner ? (pendingOwner.nombre && pendingOwner.apellido ? `${pendingOwner.nombre} ${pendingOwner.apellido}` : pendingOwner.username) : ''} como responsable de ${editing?.nombre ?? ''}? Su rol pasará a OWNER_INSTITUCION.`
            : `¿Quitar a ${pendingOwner ? (pendingOwner.nombre && pendingOwner.apellido ? `${pendingOwner.nombre} ${pendingOwner.apellido}` : pendingOwner.username) : ''} como responsable?${pendingOwner?.rol === 'OWNER_INSTITUCION' ? ' Su rol volverá a CLIENTE (o OWNER_AGENDA si gestiona agendas).' : ''}`
        }
        confirmLabel={pendingOwnerAction === 'agregar' ? 'Asignar' : 'Quitar'}
        confirmVariant={pendingOwnerAction === 'quitar' ? 'danger' : 'primary'}
        loading={mutAgregar.isPending || mutQuitar.isPending}
        onConfirm={() => {
          if (!pendingOwner || !editing) return
          if (pendingOwnerAction === 'agregar') {
            mutAgregar.mutate({ institucionId: editing.id_institucion, usuarioId: pendingOwner.id_usuario })
          } else {
            mutQuitar.mutate({ institucionId: editing.id_institucion, usuarioId: pendingOwner.id_usuario })
          }
        }}
        onCancel={() => {
          setConfirmOwnerGestOpen(false)
          setPendingOwner(null)
          setPendingOwnerAction(null)
          setOwnerGestModalOpen(true)
        }}
      />

      {/* ── Confirm: toggle módulo ──────────────────────────────────────────── */}
      <ConfirmModal
        open={confirmModuloOpen}
        title={pendingModulo?.newValue ? `Habilitar módulo ${pendingModulo?.label}` : `Deshabilitar módulo ${pendingModulo?.label}`}
        message={
          pendingModulo?.newValue
            ? `¿Habilitás el módulo de ${pendingModulo?.label} para ${editing?.nombre ?? 'esta institución'}?${pendingModulo?.field === 'modulo_caja' ? ' Se creará una caja principal automáticamente.' : ''}`
            : `¿Deshabilitás el módulo de ${pendingModulo?.label} para ${editing?.nombre ?? 'esta institución'}? Los datos existentes no se borrarán.`
        }
        confirmLabel={pendingModulo?.newValue ? 'Habilitar' : 'Deshabilitar'}
        confirmVariant={pendingModulo?.newValue ? 'primary' : 'danger'}
        loading={modulosMutation.isPending}
        onConfirm={confirmarModulo}
        onCancel={() => { setConfirmModuloOpen(false); setPendingModulo(null) }}
      />

      {/* ── Confirm: cierre automático de caja ─────────────────────────────── */}
      <ConfirmModal
        open={confirmCierreOpen}
        title={
          pendingCierre?.cierre_automatico_caja
            ? 'Activar cierre automático de caja'
            : 'Desactivar cierre automático de caja'
        }
        message={
          pendingCierre?.cierre_automatico_caja
            ? `¿Activás el cierre automático de caja a las ${pendingCierre.horario_cierre_caja}? La caja se cerrará todos los días a esa hora y se enviará el resumen por email.`
            : '¿Desactivás el cierre automático de caja? La caja ya no se cerrará automáticamente.'
        }
        confirmLabel={pendingCierre?.cierre_automatico_caja ? 'Activar' : 'Desactivar'}
        confirmVariant={pendingCierre?.cierre_automatico_caja ? 'primary' : 'danger'}
        loading={cierreConfigMutation.isPending}
        onConfirm={() => {
          if (!pendingCierre || !editing) return
          cierreConfigMutation.mutate({
            id: editing.id_institucion,
            cierre_automatico_caja: pendingCierre.cierre_automatico_caja,
            horario_cierre_caja: pendingCierre.horario_cierre_caja,
          })
          setConfirmCierreOpen(false)
          setPendingCierre(null)
        }}
        onCancel={() => {
          setConfirmCierreOpen(false)
          setPendingCierre(null)
        }}
      />

      {/* ── Confirm: MP vincular / desvincular ─────────────────────────────── */}
      <ConfirmModal
        open={confirmMpAction === 'vincular'}
        title="Vincular Mercado Pago"
        message="¿Vincular este access token a la institución? A partir de ahora los pagos se procesarán a través de esta cuenta de Mercado Pago."
        confirmLabel="Vincular"
        onConfirm={() => {
          if (editing && mpToken.trim()) {
            saveMpTokenMutation.mutate({ id: editing.id_institucion, token: mpToken.trim() })
          }
          setConfirmMpAction(null)
        }}
        onCancel={() => setConfirmMpAction(null)}
      />
      <ConfirmModal
        open={confirmMpAction === 'desvincular'}
        title="Desvincular Mercado Pago"
        message="¿Desvincular Mercado Pago? Los pagos dejarán de procesarse automáticamente y las opciones de anticipo quedarán deshabilitadas."
        confirmLabel="Desvincular"
        confirmVariant="danger"
        onConfirm={() => {
          if (editing) removeMpTokenMutation.mutate(editing.id_institucion)
          setConfirmMpAction(null)
        }}
        onCancel={() => setConfirmMpAction(null)}
      />

      {/* ── Modal: gestión de responsables ─────────────────────────────────── */}
      {editing && (() => {
        const responsablesIds = editing.responsables ?? []
        const filtrados = usuariosInstitucion.filter((u) => {
          const q = ownerSearch.toLowerCase()
          return (
            u.username.toLowerCase().includes(q) ||
            (u.nombre ?? '').toLowerCase().includes(q) ||
            (u.apellido ?? '').toLowerCase().includes(q)
          )
        })
        return (
          <Modal
            open={ownerGestModalOpen}
            onClose={() => { setOwnerGestModalOpen(false); setOwnerSearch('') }}
            title={t('instituciones.fields.ownerModalTitle')}
            maxWidth="2xl"
          >
            <div className="space-y-4">
              <input
                type="text"
                value={ownerSearch}
                onChange={(e) => setOwnerSearch(e.target.value)}
                placeholder={t('instituciones.fields.ownerSearchPlaceholder')}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                autoFocus
              />
              <div className="max-h-96 overflow-y-auto space-y-2 pr-1">
                {loadingUsuarios ? (
                  <div className="flex justify-center py-10">
                    <div className="h-6 w-6 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
                  </div>
                ) : filtrados.length === 0 ? (
                  <p className="py-8 text-center text-sm text-gray-400">
                    {usuariosInstitucion.length === 0
                      ? t('instituciones.fields.ownerNoUsers')
                      : t('instituciones.fields.ownerNoResults')}
                  </p>
                ) : (
                  filtrados.map((u) => {
                    const esResponsable = responsablesIds.includes(u.id_usuario)
                    return (
                      <div
                        key={u.id_usuario}
                        className={`flex items-center gap-3 p-3 rounded-lg border ${esResponsable ? 'border-blue-200 bg-blue-50' : 'border-gray-200 bg-gray-50'}`}
                      >
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-blue-700 text-sm font-semibold flex-shrink-0">
                          {(u.nombre?.[0] ?? u.username[0]).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-semibold text-gray-900">
                              {u.nombre && u.apellido ? `${u.nombre} ${u.apellido}` : u.username}
                            </p>
                            <Badge variant="info">{u.rol}</Badge>
                            {esResponsable && (
                              <span className="text-xs font-medium text-blue-600">✓ Responsable</span>
                            )}
                          </div>
                          <p className="text-xs text-gray-500 truncate mt-0.5">{u.username}</p>
                        </div>
                        {esResponsable ? (
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            loading={mutQuitar.isPending && pendingOwner?.id_usuario === u.id_usuario}
                            onClick={() => {
                              setPendingOwner(u)
                              setPendingOwnerAction('quitar')
                              setOwnerGestModalOpen(false)
                              setConfirmOwnerGestOpen(true)
                            }}
                          >
                            Quitar
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            loading={mutAgregar.isPending && pendingOwner?.id_usuario === u.id_usuario}
                            onClick={() => {
                              setPendingOwner(u)
                              setPendingOwnerAction('agregar')
                              setOwnerGestModalOpen(false)
                              setConfirmOwnerGestOpen(true)
                            }}
                          >
                            Asignar
                          </Button>
                        )}
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          </Modal>
        )
      })()}
    </div>
  )
}
