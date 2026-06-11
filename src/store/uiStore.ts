import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface UiState {
  sidebarOpen: boolean
  language: 'es' | 'en'
  activeInstitucionId: number | null
  toggleSidebar: () => void
  setLanguage: (lang: 'es' | 'en') => void
  setActiveInstitucion: (id: number) => void
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      sidebarOpen: true,
      language: 'es',
      activeInstitucionId: null,
      toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
      setLanguage: (lang) => {
        localStorage.setItem('agenda_lang', lang)
        set({ language: lang })
      },
      setActiveInstitucion: (id) => set({ activeInstitucionId: id }),
    }),
    { name: 'ui-store', partialize: (s) => ({ activeInstitucionId: s.activeInstitucionId }) },
  ),
)
