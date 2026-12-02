import { Check } from 'lucide-react'

export interface CheckoutStepsProps {
  /** Visible step names, in order. Keep them to one or two words. */
  steps: readonly string[]
  /** Zero-based index of the current step. `steps.length` marks every step complete. */
  active: number
  labels: {
    /** Accessible name of the list, e.g. "Checkout progress". */
    progress: string
    /** Appended to completed steps for screen readers, e.g. "completed". */
    completed: string
  }
  className?: string
}

/**
 * Compact, non-interactive progress indicator for a checkout. The current step
 * carries `aria-current="step"`; completed steps announce their state.
 */
export function CheckoutSteps({ steps, active, labels, className }: CheckoutStepsProps) {
  return (
    <ol aria-label={labels.progress} className={['misebako-checkout-steps', className].filter(Boolean).join(' ')}>
      {steps.map((step, index) => {
        const state = index < active ? 'complete' : index === active ? 'current' : 'upcoming'
        return (
          <li key={step} data-state={state} aria-current={state === 'current' ? 'step' : undefined}>
            <span className="misebako-checkout-step-marker" aria-hidden="true">
              {state === 'complete' ? <Check size={12} strokeWidth={3} /> : index + 1}
            </span>
            <span className="misebako-checkout-step-label">
              {step}
              {state === 'complete' && <span className="misebako-visually-hidden">, {labels.completed}</span>}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
