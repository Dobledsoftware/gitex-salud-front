# Checklist de desarrollo — Agenda-front (Frontend)

Revisá esta lista **antes de hacer commit** de cualquier cambio.

---

## 1. i18n — Obligatorio para todo texto visible

Cada string que ve el usuario **debe estar en ambos archivos**:

- [ ] `src/i18n/locales/es.ts`
- [ ] `src/i18n/locales/en.ts`

TypeScript fuerza paridad: si agregás una clave en `es.ts` y no en `en.ts`, el proyecto no compila.

```tsx
// ✅ Correcto
const t = useT()
<h1>{t('agendas.title')}</h1>

// ❌ Incorrecto
<h1>Agendas</h1>
```

Reglas del diccionario:
- Claves en `camelCase` agrupadas por sección (`nav`, `common`, `auth`, `agendas`...)
- Para listas usar `item1`, `item2`... (no arrays — `t()` solo devuelve `string`)
- Para claves dinámicas: `t(\`turnos.status.${estado}\` as Parameters<typeof t>[0])`
- Los mensajes de error de Zod pueden quedar en español por ahora — baja prioridad

---

## 2. Constantes

Nunca hardcodear valores que tienen significado o que se repiten.

```ts
// ✅ Correcto — en src/config/constants.ts
export const APP_NAME = 'Agenda SaaS'
export const TOKEN_KEY = 'agenda_auth_token'

// ❌ Incorrecto
localStorage.setItem('agenda_auth_token', token)
```

Para URLs de API: nunca escribir `/api/usuarios` en un componente — usar siempre el service correspondiente.

---

## 3. Arquitectura — Delegación de responsabilidades

```
Página/Componente  →  UI, estado local, llama al service via useQuery/useMutation
Service (*.service.ts)  →  llamadas HTTP con axios, construye la URL
Store (Zustand)  →  estado global persistido (auth, UI preferences)
Types  →  interfaces y tipos, sin lógica
```

Reglas:
- [ ] Los componentes **no** hacen llamadas axios directas (siempre via service)
- [ ] Los services **no** tienen lógica de UI (no llaman a `toast`, no manejan estado)
- [ ] La lógica de negocio/validación está en Zod schemas o en el service, no en el JSX
- [ ] Los tipos de entidades nuevas van en `src/types/entities.types.ts`
- [ ] Las mutaciones usan `useMutation` con `onSuccess`/`onError` para feedback al usuario

---

## 4. Comentarios en código

Solo comentar el **POR QUÉ**, no el qué.

```tsx
// ✅ Útil
// useT() no soporta arrays — usamos item1/item2 en el diccionario
<li>{t('privacidad.s2.item1')}</li>

// ❌ Innecesario
// Renderiza la lista de items
{items.map(...)}
```

---

## 5. Queries y mutaciones (TanStack Query)

- [ ] `queryKey` consistente con el nombre de la entidad: `['usuarios']`, `['turnos', agendaId]`
- [ ] Siempre manejar estado `isLoading` (spinner o skeleton)
- [ ] Siempre manejar estado vacío (mensaje + ícono, no silencio)
- [ ] Invalidar queries relacionadas en `onSuccess` de mutaciones
- [ ] Errores de mutación: extraer `e.response?.data?.message` y mostrar con `toast.error`

```tsx
// ✅ Patrón de error estándar del proyecto
onError: (e: unknown) => {
  const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message
  toast.error(msg ?? t('common.errorGenerico'))
}
```

---

## 6. Formularios

- [ ] React Hook Form + Zod para todo formulario
- [ ] El schema Zod define la validación — no duplicar validación en el submit handler
- [ ] Mostrar errores de campo inline (`error={errors.campo?.message}`)
- [ ] Botón submit con `loading={mutation.isPending}` para prevenir doble submit

---

## 7. Al agregar una página nueva

- [ ] Agregar la ruta en `src/router/AppRouter.tsx`
- [ ] Definir si es pública, protegida o requiere un rol específico
- [ ] Agregar la sección de textos en `es.ts` **y** `en.ts`
- [ ] Si aparece en el sidebar: agregar en `navItems` de `Sidebar.tsx` con `roles` apropiados
- [ ] Si tiene llamadas a la API: crear o extender el service correspondiente
- [ ] Si usa tipos nuevos: agregarlos en `entities.types.ts`

---

## 8. Al agregar un campo nuevo de la API

- [ ] Actualizar la interfaz en `src/types/entities.types.ts`
- [ ] Si es un campo visible: agregar traducciones en `es.ts` y `en.ts`
- [ ] Si es un campo de formulario: agregar al schema Zod del formulario

---

## 9. Accesibilidad y UX mínimos

- [ ] Inputs con `label` asociado (usar componente `Input` del proyecto que ya lo incluye)
- [ ] Botones con `title` cuando no tienen texto visible (ej: íconos)
- [ ] Tablas con `th` semánticos
- [ ] Estados de loading y empty siempre presentes en listas

---

## 10. Sugerencias Claude (buenas prácticas pendientes)

Estas no bloquean pero vale tenerlas en cuenta:

- **Error boundaries:** envolver secciones críticas con `<ErrorBoundary>` para que un error en un componente no tire toda la pantalla.

- **Skeletons en lugar de spinners:** en listas y tablas, usar un skeleton loader (bloque gris animado) en vez del texto "Cargando..." — mejor UX percibida.

- **Optimistic updates:** en mutaciones simples (habilitar/deshabilitar usuario, confirmar turno) actualizar la UI inmediatamente y revertir si falla, en lugar de esperar el `invalidateQueries`.

- **Rutas de instituciones:** el `ProtectedRoute` de `/i/:dns/*` redirige a `/login` en vez de `/i/:dns` cuando no está autenticado — mejorar para mantener el contexto del DNS.

- **Zod i18n:** los mensajes de error de Zod están hardcodeados en español. Se puede resolver con `z.setErrorMap()` global usando `useT()`.

- **`React.lazy` + `Suspense`:** las páginas de admin son pesadas. Lazy loading por ruta reduciría el bundle inicial significativamente.

- **Tipos de error tipados:** en lugar del cast manual `e as { response?: ... }`, definir un tipo `ApiError` reutilizable en `src/types/api.types.ts`.
