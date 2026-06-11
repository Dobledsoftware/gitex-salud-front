import { useAuthStore } from '@/store/authStore'

export function useAuth() {
  const store = useAuthStore()

  return {
    ...store,
    isSuperAdmin: store.rol === 'SUPER_ADMIN',
    isOwnerInstitucion: store.rol === 'OWNER_INSTITUCION',
    isOwnerAgenda: store.rol === 'OWNER_AGENDA',
    isSecretaria: store.rol === 'SECRETARIA',
    isPacienteOrCliente: store.rol === 'CLIENTE',
    canManageUsers: store.rol === 'SUPER_ADMIN',
    canManageAgendas:
      store.rol === 'SUPER_ADMIN' ||
      store.rol === 'OWNER_INSTITUCION' ||
      store.rol === 'OWNER_AGENDA',
  }
}
