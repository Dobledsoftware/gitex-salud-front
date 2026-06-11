import axios from 'axios'
import { TOKEN_KEY, LANGUAGE_KEY, API_URL } from './constants'

const apiClient = axios.create({
  baseURL: `${API_URL}/api`,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
})

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`

  const lang = localStorage.getItem(LANGUAGE_KEY) ?? 'es'
  config.headers['Accept-Language'] = lang

  return config
})

function getStoredInstDns(): string | null {
  try {
    const raw = localStorage.getItem('auth-store')
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed?.state?.instDns ?? null
  } catch {
    return null
  }
}

function isTokenExpiredOrMissing(): boolean {
  const token = localStorage.getItem(TOKEN_KEY)
  if (!token) return true
  try {
    const payload = JSON.parse(atob(token.split('.')[1]))
    const now = Math.floor(Date.now() / 1000)
    return !payload.exp || payload.exp < now
  } catch {
    return true
  }
}

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status

    if (status === 401) {
      if (isTokenExpiredOrMissing()) {
        localStorage.removeItem(TOKEN_KEY)
        const instDns = getStoredInstDns()
        window.location.href = instDns ? `/i/${instDns}/login` : '/login'
      }
      // Token válido pero 401 del backend (ej. institución sin acceso): no cerrar sesión
    }

    return Promise.reject(error)
  },
)

export default apiClient
