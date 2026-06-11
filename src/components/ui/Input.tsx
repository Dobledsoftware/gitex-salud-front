import { forwardRef } from 'react'
import type { InputHTMLAttributes } from 'react'
import { clsx } from 'clsx'
import { InfoTooltip } from './InfoTooltip'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  hint?: string
  tooltip?: string
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, tooltip, className, ...props }, ref) => (
    <div className="space-y-1">
      {label && (
        <label className="flex items-center text-sm font-medium text-gray-700">
          <span>{label}</span>
          {props.required && <span className="ml-1 text-red-500">*</span>}
          {tooltip && <InfoTooltip text={tooltip} />}
        </label>
      )}
      <input
        ref={ref}
        className={clsx(
          'w-full rounded-lg border px-3 py-2 text-sm placeholder-gray-400 shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500',
          error
            ? 'border-red-400 focus:border-red-400 focus:ring-red-400'
            : 'border-gray-300 focus:border-blue-500',
          className,
        )}
        {...props}
      />
      {error && <p className="text-xs text-red-600">{error}</p>}
      {hint && !error && <p className="text-xs text-gray-500">{hint}</p>}
    </div>
  ),
)
Input.displayName = 'Input'
