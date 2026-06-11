import apiClient from '@/config/axios.config'
import type { ApiResponse } from '@/types/api.types'
import type {
  LoginRequest,
  RegisterRequest,
  GoogleAuthRequest,
  ForgotPasswordRequest,
  ResetPasswordRequest,
  AuthResponse,
} from '@/types/auth.types'

export const authService = {
  login: (payload: LoginRequest) =>
    apiClient.post<ApiResponse<AuthResponse>>('/auth/login', payload),

  register: (payload: RegisterRequest) =>
    apiClient.post<ApiResponse<AuthResponse>>('/auth/register', payload),

  googleAuth: (payload: GoogleAuthRequest) =>
    apiClient.post<ApiResponse<AuthResponse>>('/auth/google', payload),

  forgotPassword: (payload: ForgotPasswordRequest) =>
    apiClient.post<ApiResponse<null>>('/auth/forgot-password', payload),

  resetPassword: (payload: ResetPasswordRequest) =>
    apiClient.post<ApiResponse<null>>('/auth/reset-password', payload),

  verifyEmail: (token: string) =>
    apiClient.get<ApiResponse<null>>(`/auth/verify-email?token=${token}`),

  registroRapido: (data: {
    id_institucion: number
    nombre: string
    apellido: string
    email?: string
    telefono?: string
    dni?: string
  }) =>
    apiClient.post<ApiResponse<{ id_usuario: number; username: string }>>('/auth/registro-rapido', data),
}
