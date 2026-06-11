import { useState, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Plus, Pencil, Trash2, Power, UtensilsCrossed, Upload, X, Loader2, ChevronDown, Clock, Info, LayoutGrid, List } from 'lucide-react'
import { useUiStore } from '@/store/uiStore'
import { useAuthStore } from '@/store/authStore'
import { repartoService } from '@/services/reparto.service'
import { institucionService } from '@/services/institucion.service'
import { Modal } from '@/components/ui/Modal'
import { useT } from '@/i18n/LangContext'
import type { MenuItem, RepartoConfig } from '@/types/entities.types'

const EMPTY: Partial<MenuItem> = {
  nombre: '', descripcion: '', precio: 0, stock: 0, activo: true,
  imagen1: '', imagen2: '', imagen3: '',
}

function ImagenField({ label, value, onChange }: { label: string; value: string; onChange: (url: string) => void }) {
  const t = useT()
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const res = await repartoService.uploadImagen(file)
      onChange(res.data.url)
    } catch (err: any) {
      toast.error(err?.response?.data?.error ?? t('reparto.uploadError'))
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {value ? (
        <div className="relative rounded-xl overflow-hidden border border-gray-200">
          <img src={value} alt="" className="w-full h-32 object-cover" />
          <button type="button" onClick={() => onChange('')} className="absolute top-1.5 right-1.5 p-1 bg-black/50 rounded-full text-white hover:bg-black/70 transition-colors">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="w-full flex items-center justify-center gap-2 border-2 border-dashed border-gray-200 rounded-xl py-5 text-sm text-gray-400 hover:border-blue-400 hover:text-blue-500 disabled:opacity-50 transition-colors"
        >
          {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          {uploading ? t('reparto.uploading') : t('reparto.uploadImage')}
        </button>
      )}
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleFile} />
    </div>
  )
}

export default function MenusPage() {
  const t = useT()
  const qc = useQueryClient()
  const { activeInstitucionId } = useUiStore()
  const { rol } = useAuthStore()

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Partial<MenuItem>>(EMPTY)
  const [isNew, setIsNew] = useState(true)
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const [horarioOpen, setHorarioOpen] = useState(false)
  const [horarioEdit, setHorarioEdit] = useState<Partial<RepartoConfig>>({})
  const [confirmToggle, setConfirmToggle] = useState(false)
  const [confirmToggleItem, setConfirmToggleItem] = useState<MenuItem | null>(null)
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid')

  const { data: instData } = useQuery({
    queryKey: ['instituciones'],
    queryFn: () => institucionService.getAll(),
    enabled: rol === 'SUPER_ADMIN',
  })
  const { data: singleInstData } = useQuery({
    queryKey: ['institucion', activeInstitucionId],
    queryFn: () => institucionService.getById(activeInstitucionId!),
    enabled: !!activeInstitucionId && rol !== 'SUPER_ADMIN',
  })

  const allInst = instData?.data?.data ?? []
  const activeInst = rol === 'SUPER_ADMIN'
    ? allInst.find((i) => i.id_institucion === activeInstitucionId)
    : singleInstData?.data?.data

  const dns = activeInst?.dns

  const { data: menuData, isLoading } = useQuery({
    queryKey: ['menu-admin', dns],
    queryFn: () => repartoService.getMenuAdmin(dns!),
    enabled: !!dns,
  })
  const items: MenuItem[] = menuData?.data?.data ?? []

  const invalida = () => qc.invalidateQueries({ queryKey: ['menu-admin', dns] })

  const { data: configData } = useQuery({
    queryKey: ['reparto-config', dns],
    queryFn: () => repartoService.getConfig(dns!),
    enabled: !!dns,
  })
  const config = configData?.data as RepartoConfig | undefined

  const toggleMut = useMutation({
    mutationFn: () => repartoService.toggleAbierto(dns!),
    onSuccess: (res) => {
      toast.success(res.data.abierto ? t('reparto.toastLocalOpen') : t('reparto.toastLocalClosed'))
      qc.invalidateQueries({ queryKey: ['reparto-config', dns] })
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Error'),
  })

  const configMut = useMutation({
    mutationFn: (data: RepartoConfig) => repartoService.actualizarConfig(dns!, data),
    onSuccess: () => {
      toast.success(t('reparto.scheduleSaved'))
      setHorarioOpen(false)
      qc.invalidateQueries({ queryKey: ['reparto-config', dns] })
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Error'),
  })

  const abrirHorario = () => {
    setHorarioEdit(config ?? {
      abierto: true, usar_horario: false,
      lunes: true, martes: true, miercoles: true, jueves: true, viernes: true, sabado: false, domingo: false,
    })
    setHorarioOpen(true)
  }

  const DIAS = [
    { key: 'lunes',     labelKey: 'reparto.dayMon' },
    { key: 'martes',    labelKey: 'reparto.dayTue' },
    { key: 'miercoles', labelKey: 'reparto.dayWed' },
    { key: 'jueves',    labelKey: 'reparto.dayThu' },
    { key: 'viernes',   labelKey: 'reparto.dayFri' },
    { key: 'sabado',    labelKey: 'reparto.daySat' },
    { key: 'domingo',   labelKey: 'reparto.daySun' },
  ] as const

  const saveMutation = useMutation({
    mutationFn: (data: Partial<MenuItem>) =>
      isNew ? repartoService.crearItem(dns!, data) : repartoService.actualizarItem(dns!, editing.id_menu_item!, data),
    onSuccess: () => {
      toast.success(isNew ? t('reparto.toastItemCreated') : t('reparto.toastItemUpdated'))
      setModalOpen(false)
      invalida()
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Error'),
  })

  const toggleMutation = useMutation({
    mutationFn: (id: number) => repartoService.toggleActivo(dns!, id),
    onSuccess: () => { invalida() },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Error'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => repartoService.eliminarItem(dns!, id),
    onSuccess: () => { toast.success(t('reparto.toastItemDeleted')); setDeleteId(null); invalida() },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Error'),
  })

  const openNew = () => { setIsNew(true); setEditing(EMPTY); setModalOpen(true) }
  const openEdit = (item: MenuItem) => { setIsNew(false); setEditing({ ...item }); setModalOpen(true) }

  const handleSave = () => {
    if (!editing.nombre?.trim()) return toast.error(t('reparto.errorNombreReq'))
    if (!editing.precio || editing.precio <= 0) return toast.error(t('reparto.errorPrecioReq'))
    saveMutation.mutate(editing)
  }

  if (!dns) {
    return (
      <div className="text-center py-16 text-gray-400">
        <UtensilsCrossed className="w-10 h-10 mx-auto mb-3 opacity-30" />
        <p>{t('reparto.noInstitution')}</p>
      </div>
    )
  }

  if (activeInst && !activeInst.modulo_reparto) {
    return (
      <div className="text-center py-16 text-gray-400">
        <UtensilsCrossed className="w-10 h-10 mx-auto mb-3 opacity-30" />
        <p className="font-medium text-gray-600">{t('reparto.moduleDisabled')}</p>
        <p className="text-sm mt-1">{t('reparto.moduleDisabledHint')}</p>
      </div>
    )
  }

  const itemActions = (item: MenuItem) => (
    <>
      <button onClick={() => setConfirmToggleItem(item)} title={item.activo ? t('common.deactivate') : t('common.activate')} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors text-gray-400"><Power className="w-4 h-4" /></button>
      <button onClick={() => openEdit(item)} title={t('common.edit')} className="p-1.5 rounded-lg hover:bg-blue-50 transition-colors text-blue-500"><Pencil className="w-4 h-4" /></button>
      <button onClick={() => setDeleteId(item.id_menu_item)} title={t('common.delete')} className="p-1.5 rounded-lg hover:bg-red-50 transition-colors text-red-400"><Trash2 className="w-4 h-4" /></button>
    </>
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('reparto.title')}</h1>
          <p className="text-sm text-gray-500 mt-0.5">{activeInst?.nombre}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-gray-200 overflow-hidden">
            <button onClick={() => setViewMode('grid')} title={t('reparto.viewGrid')} className={`p-2 transition-colors ${viewMode === 'grid' ? 'bg-gray-100 text-gray-900' : 'text-gray-400 hover:bg-gray-50'}`}>
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button onClick={() => setViewMode('table')} title={t('reparto.viewTable')} className={`p-2 transition-colors ${viewMode === 'table' ? 'bg-gray-100 text-gray-900' : 'text-gray-400 hover:bg-gray-50'}`}>
              <List className="w-4 h-4" />
            </button>
          </div>
          <button onClick={openNew} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700 transition-colors">
            <Plus className="w-4 h-4" />
            {t('reparto.newItem')}
          </button>
        </div>
      </div>

      {/* Panel abierto/cerrado */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className={`w-2.5 h-2.5 rounded-full ${config?.abierto ? 'bg-green-500' : 'bg-gray-300'}`} />
            <span className="text-sm font-medium text-gray-900">
              {config?.abierto ? t('reparto.localOpen') : t('reparto.localClosed')}
            </span>
            <span title={t('reparto.localStatusInfo')} className="text-gray-400 hover:text-gray-600 cursor-help">
              <Info className="w-3.5 h-3.5" />
            </span>
            {config?.usar_horario && (
              <span className="text-xs text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full flex items-center gap-1">
                <Clock className="w-3 h-3" /> {t('reparto.autoScheduleBadge')}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button onClick={abrirHorario} className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 transition-colors">
              <ChevronDown className="w-3.5 h-3.5" />
              {t('reparto.configSchedule')}
            </button>
            <button
              onClick={() => setConfirmToggle(true)}
              disabled={toggleMut.isPending}
              title={config?.abierto ? t('reparto.closeLocal') : t('reparto.openLocal')}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors disabled:opacity-50 ${config?.abierto ? 'bg-green-500' : 'bg-gray-200'}`}
            >
              <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${config?.abierto ? 'translate-x-6' : 'translate-x-1'}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Items */}
      {isLoading ? (
        <p className="text-gray-400 text-sm">{t('common.loading')}</p>
      ) : items.length === 0 ? (
        <div className="text-center py-16 border-2 border-dashed border-gray-200 rounded-2xl text-gray-400">
          <UtensilsCrossed className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p>{t('reparto.noItems')}</p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => (
            <div key={item.id_menu_item} className={`bg-white rounded-2xl border shadow-sm overflow-hidden transition-opacity ${!item.activo ? 'opacity-50' : ''}`}>
              {item.imagen1 ? (
                <img src={item.imagen1} alt={item.nombre} className="w-full h-40 object-cover" />
              ) : (
                <div className="w-full h-40 bg-gray-100 flex items-center justify-center">
                  <UtensilsCrossed className="w-10 h-10 text-gray-300" />
                </div>
              )}
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-900 truncate">{item.nombre}</p>
                    {item.descripcion && <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{item.descripcion}</p>}
                  </div>
                  <span className={`shrink-0 text-xs font-medium px-2 py-0.5 rounded-full ${item.activo ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                    {item.activo ? t('common.active') : t('common.inactive')}
                  </span>
                </div>
                <div className="flex items-center justify-between mt-3">
                  <div>
                    <p className="text-lg font-bold text-gray-900">${item.precio.toLocaleString('es-AR')}</p>
                    <p className="text-xs text-gray-400">{t('reparto.stockLabel')}: {item.stock}</p>
                  </div>
                  <div className="flex gap-1.5">{itemActions(item)}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                <th className="text-left px-4 py-3 font-medium text-gray-500 w-16">{t('reparto.colImg')}</th>
                <th className="text-left px-4 py-3 font-medium text-gray-500">{t('common.name')}</th>
                <th className="text-left px-4 py-3 font-medium text-gray-500 hidden md:table-cell">{t('reparto.colDescription')}</th>
                <th className="text-right px-4 py-3 font-medium text-gray-500">{t('reparto.colPrice')}</th>
                <th className="text-right px-4 py-3 font-medium text-gray-500">{t('reparto.colStock')}</th>
                <th className="text-center px-4 py-3 font-medium text-gray-500">{t('reparto.colStatus')}</th>
                <th className="text-right px-4 py-3 font-medium text-gray-500">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {items.map((item) => (
                <tr key={item.id_menu_item} className={`hover:bg-gray-50 transition-colors ${!item.activo ? 'opacity-50' : ''}`}>
                  <td className="px-4 py-3">
                    {item.imagen1 ? (
                      <img src={item.imagen1} alt={item.nombre} className="w-10 h-10 rounded-lg object-cover" />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center">
                        <UtensilsCrossed className="w-4 h-4 text-gray-300" />
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 font-medium text-gray-900">{item.nombre}</td>
                  <td className="px-4 py-3 text-gray-400 hidden md:table-cell max-w-xs truncate">{item.descripcion ?? '—'}</td>
                  <td className="px-4 py-3 text-right font-bold text-gray-900">${item.precio.toLocaleString('es-AR')}</td>
                  <td className="px-4 py-3 text-right text-gray-500">{item.stock}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${item.activo ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                      {item.activo ? t('common.active') : t('common.inactive')}
                    </span>
                  </td>
                  <td className="px-4 py-3"><div className="flex justify-end gap-1">{itemActions(item)}</div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal crear/editar */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={isNew ? t('reparto.newItemTitle') : t('reparto.editItemTitle')} maxWidth="md">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('reparto.fieldNombre')}</label>
            <input value={editing.nombre ?? ''} onChange={(e) => setEditing((p) => ({ ...p, nombre: e.target.value }))} maxLength={150} className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('reparto.fieldDescripcion')}</label>
            <textarea value={editing.descripcion ?? ''} onChange={(e) => setEditing((p) => ({ ...p, descripcion: e.target.value }))} rows={2} className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('reparto.fieldPrecio')}</label>
              <input type="number" min={0} step="0.01" value={editing.precio ?? 0} onChange={(e) => setEditing((p) => ({ ...p, precio: parseFloat(e.target.value) || 0 }))} className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('reparto.fieldStock')}</label>
              <input type="number" min={0} value={editing.stock ?? 0} onChange={(e) => setEditing((p) => ({ ...p, stock: parseInt(e.target.value) || 0 }))} className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>
          <ImagenField label={t('reparto.fieldImagen1')} value={editing.imagen1 ?? ''} onChange={(url) => setEditing((p) => ({ ...p, imagen1: url }))} />
          <ImagenField label={t('reparto.fieldImagen2')} value={editing.imagen2 ?? ''} onChange={(url) => setEditing((p) => ({ ...p, imagen2: url }))} />
          <ImagenField label={t('reparto.fieldImagen3')} value={editing.imagen3 ?? ''} onChange={(url) => setEditing((p) => ({ ...p, imagen3: url }))} />
          <div className="flex items-center gap-2 pt-1">
            <input type="checkbox" id="activo-check" checked={editing.activo ?? true} onChange={(e) => setEditing((p) => ({ ...p, activo: e.target.checked }))} className="rounded" />
            <label htmlFor="activo-check" className="text-sm text-gray-700">{t('reparto.fieldActivo')}</label>
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={() => setModalOpen(false)} className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50 transition-colors">{t('common.cancel')}</button>
            <button onClick={handleSave} disabled={saveMutation.isPending} className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors">
              {saveMutation.isPending ? t('common.saving') : t('common.save')}
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal confirmación activar/desactivar ítem */}
      <Modal open={confirmToggleItem !== null} onClose={() => setConfirmToggleItem(null)} title={confirmToggleItem?.activo ? t('reparto.deactivateItemTitle') : t('reparto.activateItemTitle')} maxWidth="sm">
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            {confirmToggleItem?.activo
              ? <>{t('reparto.confirmDeactivateQ')} <span className="font-semibold">{confirmToggleItem?.nombre}</span>{t('reparto.confirmQ2')} {t('reparto.confirmDeactivateItemMsg')}</>
              : <>{t('reparto.confirmActivateQ')} <span className="font-semibold">{confirmToggleItem?.nombre}</span>{t('reparto.confirmQ2')} {t('reparto.confirmActivateItemMsg')}</>}
          </p>
          <div className="flex gap-3 pt-1">
            <button onClick={() => setConfirmToggleItem(null)} className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50">{t('common.cancel')}</button>
            <button
              onClick={() => { toggleMutation.mutate(confirmToggleItem!.id_menu_item); setConfirmToggleItem(null) }}
              disabled={toggleMutation.isPending}
              className={`flex-1 py-2.5 rounded-xl text-sm font-medium text-white disabled:opacity-50 transition-colors ${confirmToggleItem?.activo ? 'bg-gray-700 hover:bg-gray-800' : 'bg-green-600 hover:bg-green-700'}`}
            >
              {confirmToggleItem?.activo ? t('reparto.yesDeactivate') : t('reparto.yesActivate')}
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal confirmación toggle abierto/cerrado */}
      <Modal open={confirmToggle} onClose={() => setConfirmToggle(false)} title={config?.abierto ? t('reparto.closeLocal') : t('reparto.openLocal')} maxWidth="sm">
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            {config?.abierto ? t('reparto.confirmCloseMsg') : t('reparto.confirmOpenMsg')}
          </p>
          {config?.usar_horario && (
            <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5">
              <Info className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
              <p className="text-xs text-amber-700">{t('reparto.autoScheduleWarning')}</p>
            </div>
          )}
          <div className="flex gap-3 pt-1">
            <button onClick={() => setConfirmToggle(false)} className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50">{t('common.cancel')}</button>
            <button
              onClick={() => { toggleMut.mutate(); setConfirmToggle(false) }}
              disabled={toggleMut.isPending}
              className={`flex-1 py-2.5 rounded-xl text-sm font-medium text-white disabled:opacity-50 transition-colors ${config?.abierto ? 'bg-gray-700 hover:bg-gray-800' : 'bg-green-600 hover:bg-green-700'}`}
            >
              {config?.abierto ? t('reparto.yesClose') : t('reparto.yesOpen')}
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal configurar horario */}
      <Modal open={horarioOpen} onClose={() => setHorarioOpen(false)} title={t('reparto.scheduleModalTitle')} maxWidth="sm">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <label className="text-sm font-medium text-gray-700">{t('reparto.autoToggleLabel')}</label>
              <span title={t('reparto.autoToggleInfo')} className="text-gray-400 hover:text-gray-600 cursor-help">
                <Info className="w-3.5 h-3.5" />
              </span>
            </div>
            <button
              onClick={() => setHorarioEdit((p) => ({ ...p, usar_horario: !p.usar_horario }))}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${horarioEdit.usar_horario ? 'bg-blue-600' : 'bg-gray-200'}`}
            >
              <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${horarioEdit.usar_horario ? 'translate-x-6' : 'translate-x-1'}`} />
            </button>
          </div>

          {horarioEdit.usar_horario && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center gap-1 mb-1">
                    <label className="text-xs font-medium text-gray-600">{t('reparto.openTime')}</label>
                    <span title={t('reparto.openTimeInfo')} className="text-gray-400 hover:text-gray-600 cursor-help"><Info className="w-3 h-3" /></span>
                  </div>
                  <input type="time" value={horarioEdit.hora_apertura ?? ''} onChange={(e) => setHorarioEdit((p) => ({ ...p, hora_apertura: e.target.value }))} className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <div className="flex items-center gap-1 mb-1">
                    <label className="text-xs font-medium text-gray-600">{t('reparto.closeTime')}</label>
                    <span title={t('reparto.closeTimeInfo')} className="text-gray-400 hover:text-gray-600 cursor-help"><Info className="w-3 h-3" /></span>
                  </div>
                  <input type="time" value={horarioEdit.hora_cierre ?? ''} onChange={(e) => setHorarioEdit((p) => ({ ...p, hora_cierre: e.target.value }))} className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              </div>
              <div>
                <div className="flex items-center gap-1 mb-2">
                  <label className="text-xs font-medium text-gray-600">{t('reparto.attendanceDays')}</label>
                  <span title={t('reparto.attendanceDaysInfo')} className="text-gray-400 hover:text-gray-600 cursor-help"><Info className="w-3 h-3" /></span>
                </div>
                <div className="flex gap-1.5">
                  {DIAS.map(({ key, labelKey }) => (
                    <button
                      key={key}
                      onClick={() => setHorarioEdit((p) => ({ ...p, [key]: !p[key as keyof RepartoConfig] }))}
                      className={`w-9 h-9 rounded-full text-xs font-semibold transition-colors ${horarioEdit[key as keyof RepartoConfig] ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                    >
                      {t(labelKey as Parameters<typeof t>[0])}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          <div className="flex gap-3 pt-2">
            <button onClick={() => setHorarioOpen(false)} className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50">{t('common.cancel')}</button>
            <button onClick={() => configMut.mutate(horarioEdit as RepartoConfig)} disabled={configMut.isPending} className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700 disabled:opacity-50">
              {configMut.isPending ? t('common.saving') : t('common.save')}
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal confirmar eliminar */}
      <Modal open={deleteId !== null} onClose={() => setDeleteId(null)} title={t('reparto.deleteItemTitle')} maxWidth="sm">
        <p className="text-sm text-gray-600 mb-6">{t('reparto.confirmDeleteMsg')}</p>
        <div className="flex gap-3">
          <button onClick={() => setDeleteId(null)} className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50">{t('common.cancel')}</button>
          <button onClick={() => deleteMutation.mutate(deleteId!)} disabled={deleteMutation.isPending} className="flex-1 py-2.5 bg-red-500 text-white rounded-xl text-sm font-medium hover:bg-red-600 disabled:opacity-50">
            {deleteMutation.isPending ? t('reparto.deleting') : t('common.delete')}
          </button>
        </div>
      </Modal>
    </div>
  )
}
