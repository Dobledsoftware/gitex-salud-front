import { useEffect, useRef, useState, ReactNode, useCallback } from 'react'

interface Props {
  onRefresh: () => Promise<void>
  color?: string
  children: ReactNode
}

const THRESHOLD = 72
const MAX_PULL = 120
const FRICTION = 0.45

export function PullToRefresh({ onRefresh, color = '#2563eb', children }: Props) {
  const [pullY, setPullY] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const s = useRef({ startY: 0, active: false, refreshing: false })

  const triggerRefresh = useCallback(async () => {
    if (s.current.refreshing) return
    s.current.refreshing = true
    setRefreshing(true)
    try {
      await onRefresh()
    } finally {
      s.current.refreshing = false
      setRefreshing(false)
      setPullY(0)
    }
  }, [onRefresh])

  useEffect(() => {
    const onTouchStart = (e: TouchEvent) => {
      const scrollTop = document.documentElement.scrollTop || document.body.scrollTop
      if (scrollTop === 0 && !s.current.refreshing) {
        s.current.startY = e.touches[0].clientY
        s.current.active = true
      }
    }

    const onTouchMove = (e: TouchEvent) => {
      if (!s.current.active || s.current.refreshing) return
      const dy = e.touches[0].clientY - s.current.startY
      if (dy <= 0) {
        s.current.active = false
        setPullY(0)
        return
      }
      e.preventDefault()
      setPullY(Math.min(dy * FRICTION, MAX_PULL))
    }

    const onTouchEnd = () => {
      if (!s.current.active) return
      s.current.active = false
      setPullY((current) => {
        if (current >= THRESHOLD) {
          triggerRefresh()
          return 0
        }
        return 0
      })
    }

    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', onTouchEnd)
    return () => {
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
    }
  }, [triggerRefresh])

  const progress = Math.min(pullY / THRESHOLD, 1)
  const visible = pullY > 4 || refreshing

  return (
    <>
      <div
        className="fixed left-1/2 z-50 flex items-center gap-2 px-4 py-2 rounded-full bg-white shadow-md border border-gray-100 pointer-events-none select-none"
        style={{
          top: 14,
          transform: `translateX(-50%) translateY(${visible ? 0 : -72}px)`,
          transition: pullY === 0 ? 'transform 0.3s ease, opacity 0.25s ease' : 'none',
          opacity: refreshing ? 1 : Math.min(progress * 2, 1),
        }}
      >
        <div
          className={refreshing ? 'animate-spin' : ''}
          style={{
            width: 16,
            height: 16,
            borderRadius: '50%',
            border: `2px solid ${color}30`,
            borderTopColor: color,
            flexShrink: 0,
            transform: !refreshing ? `rotate(${progress * 270}deg)` : undefined,
          }}
        />
        <span className="text-xs font-medium text-gray-600 whitespace-nowrap">
          {refreshing
            ? 'Actualizando…'
            : progress >= 1
            ? 'Soltar para actualizar'
            : 'Deslizá para actualizar'}
        </span>
      </div>

      {children}
    </>
  )
}
