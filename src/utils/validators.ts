import { z } from 'zod'

// DNI: solo dígitos, 7-8 caracteres (Argentina: 7 dígitos anteriores, 8 actuales)
export const dniRequired = z
  .string()
  .min(1, 'El DNI es requerido')
  .regex(/^\d{7,8}$/, 'El DNI debe tener 7 u 8 dígitos numéricos')

export const dniOptional = z.preprocess(
  (v) => (v === '' ? undefined : v),
  z.string().regex(/^\d{7,8}$/, 'El DNI debe tener 7 u 8 dígitos numéricos').optional()
)

// Teléfono: E.164 / ITU-T
// Permite: dígitos, +, espacios, guiones, paréntesis
// + solo al inicio · entre 7 y 15 dígitos reales
const PHONE_CHARS = /^[+\d\s\-().]+$/
const phoneDigits = (v: string) => v.replace(/\D/g, '').length

export const phoneRequired = z
  .string()
  .min(1, 'El teléfono es requerido')
  .refine((v) => PHONE_CHARS.test(v), 'Solo dígitos, +, espacios, guiones y paréntesis')
  .refine((v) => !v.includes('+') || v.startsWith('+'), 'El + solo se permite al inicio')
  .refine((v) => phoneDigits(v) >= 7, 'Debe tener al menos 7 dígitos')
  .refine((v) => phoneDigits(v) <= 15, 'Máximo 15 dígitos (estándar internacional E.164)')

export const phoneOptional = z.preprocess(
  (v) => (v === '' ? undefined : v),
  z
    .string()
    .refine((v) => PHONE_CHARS.test(v), 'Solo dígitos, +, espacios, guiones y paréntesis')
    .refine((v) => !v.includes('+') || v.startsWith('+'), 'El + solo se permite al inicio')
    .refine((v) => phoneDigits(v) >= 7, 'Debe tener al menos 7 dígitos')
    .refine((v) => phoneDigits(v) <= 15, 'Máximo 15 dígitos (estándar internacional E.164)')
    .optional()
)
