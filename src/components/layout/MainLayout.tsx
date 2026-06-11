import { Outlet } from 'react-router-dom'
import { Menu } from 'lucide-react'
import { Sidebar } from './Sidebar'
import { useUiStore } from '@/store/uiStore'
import { APP_NAME } from '@/config/constants'

export function MainLayout() {
  const { sidebarOpen, toggleSidebar } = useUiStore()

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Mobile overlay — cierra el drawer al tocar fuera */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={toggleSidebar}
        />
      )}

      <Sidebar />

      <main className="flex-1 overflow-auto min-w-0">
        {/* Top bar solo en mobile */}
        <div className="lg:hidden flex items-center gap-3 px-4 h-14 bg-gray-900 text-white sticky top-0 z-20 shrink-0">
          <button
            onClick={toggleSidebar}
            className="p-1.5 rounded hover:bg-gray-700 transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-bold text-base">{APP_NAME}</span>
        </div>

        <div className="p-4 lg:p-6 max-w-7xl mx-auto">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
