import { useState } from 'react'
import { Modal } from './Modal'
import { Button } from './Button'
import { Input } from './Input'

interface Props {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  loading?: boolean
  onConfirm: (password: string) => void
  onCancel: () => void
}

export function ConfirmPasswordModal({
  open, title, message,
  confirmLabel = 'Confirmar',
  loading = false,
  onConfirm, onCancel,
}: Props) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  const handleConfirm = () => {
    if (!password) { setError('Ingresá tu contraseña'); return }
    setError('')
    onConfirm(password)
  }

  const handleCancel = () => {
    setPassword('')
    setError('')
    onCancel()
  }

  return (
    <Modal open={open} onClose={handleCancel} title={title} maxWidth="sm">
      <div className="space-y-4">
        <p className="text-sm text-gray-600">{message}</p>
        <Input
          label="Contraseña de confirmación"
          type="password"
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleConfirm()}
          error={error}
          autoFocus
        />
        <div className="flex justify-end gap-3 pt-1">
          <Button type="button" variant="secondary" onClick={handleCancel}>
            Cancelar
          </Button>
          <Button type="button" variant="danger" onClick={handleConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
