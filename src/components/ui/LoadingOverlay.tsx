interface Props {
  message?: string
  color?: string
}

export function LoadingOverlay({ message = 'Cargando…', color = '#2563eb' }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white/75 backdrop-blur-sm">
      <div
        className="w-14 h-14 rounded-full border-4 animate-spin mb-4"
        style={{ borderColor: `${color}30`, borderTopColor: color }}
      />
      <p className="text-sm font-semibold text-gray-700">{message}</p>
    </div>
  )
}
