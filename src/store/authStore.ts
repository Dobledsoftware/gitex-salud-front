import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { TOKEN_KEY } from '@/config/constants'
import type { Rol, JwtPayload } from '@/types/auth.types'

interface AuthState {
  token: string | null
  userId: number | null
  personaId: number | null
  username: string | null
  rol: Rol | null
  institucionId: number | null
  instDns: string | null
  requiresOnboarding: boolean
  isAuthenticated: boolean
  setToken: (token: string) => void
  setInstDns: (dns: string) => void
  setRequiresOnboarding: (value: boolean) => void
  logout: () => void
}

function decodeJwt(token: string): JwtPayload | null {
  try {
    const base64 = token.split('.')[1]
    return JSON.parse(atob(base64)) as JwtPayload
  } catch {
    return null
  }
}

function isStoredTokenExpired(): boolean {
  const token = localStorage.getItem(TOKEN_KEY)
  if (!token) return true
  try {
    const payload = JSON.parse(atob(token.split('.')[1]))
    return !payload.exp || payload.exp < Math.floor(Date.now() / 1000)
  } catch {
    return true
  }
}

const CLEAR_STATE = {
  token: null,
  userId: null,
  personaId: null,
  username: null,
  rol: null,
  institucionId: null,
  instDns: null,
  requiresOnboarding: false,
  isAuthenticated: false,
}

// Captured during store creation; used in onRehydrateStorage to fix stale auth
let _set: ((partial: Partial<AuthState>) => void) | null = null

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => {
      _set = set
      return {
        ...CLEAR_STATE,

        setToken: (token: string) => {
          localStorage.setItem(TOKEN_KEY, token)
          const payload = decodeJwt(token)
          if (!payload) return
          set({
            token,
            userId: payload.id_usuario,
            personaId: payload.id_persona ?? null,
            username: payload.sub,
            rol: payload.rol,
            institucionId: payload.id_institucion ?? null,
            isAuthenticated: true,
          })
        },

        setInstDns: (dns: string) => set({ instDns: dns }),

        setRequiresOnboarding: (value) => set({ requiresOnboarding: value }),

        logout: () => {
          localStorage.removeItem(TOKEN_KEY)
          set(CLEAR_STATE)
        },
      }
    },
    {
      name: 'auth-store',
      onRehydrateStorage: () => (state) => {
        if (state?.isAuthenticated && isStoredTokenExpired()) {
          localStorage.removeItem(TOKEN_KEY)
          _set?.(CLEAR_STATE)
        }
      },
    },
  ),
)
