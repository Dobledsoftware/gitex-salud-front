export interface LoginRequest {
  username: string
  password: string
  id_institucion?: number
}

export interface RegisterRequest {
  nombre: string
  apellido: string
  dni?: string
  email: string
  password: string
  id_institucion: number
}

export interface GoogleAuthRequest {
  token: string
  id_institucion?: number
}

export interface ForgotPasswordRequest {
  email: string
  id_institucion?: number
}

export interface ResetPasswordRequest {
  token: string
  newPassword: string
}

export interface AuthResponse {
  token: string
  requiresOnboarding: boolean
}

export type Rol =
  | 'SUPER_ADMIN'
  | 'OWNER_INSTITUCION'
  | 'OWNER_AGENDA'
  | 'SECRETARIA'
  | 'CLIENTE'
  | 'INVITADO'

export interface JwtPayload {
  sub: string
  rol: Rol
  id_usuario: number
  id_persona: number
  id_institucion: number | null
  iat: number
  exp: number
}
