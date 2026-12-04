import type * as React from 'react'

import { Input } from '@/components/ui/input'
import { completeTime, maskTime } from '@/lib/time-input'
import { cn } from '@/lib/utils'

type TimeInputProps = Omit<React.ComponentProps<'input'>, 'value' | 'onChange' | 'type'> & {
  value: string
  onValueChange: (value: string) => void
}

export function TimeInput({ value, onValueChange, onBlur, className, ...props }: TimeInputProps) {
  return (
    <Input
      {...props}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      maxLength={5}
      placeholder="HH:MM"
      className={cn('tabular w-20 text-center', className)}
      value={value}
      onChange={(event) => onValueChange(maskTime(event.target.value))}
      onBlur={(event) => {
        const completed = completeTime(event.target.value)
        if (completed !== event.target.value) onValueChange(completed)
        onBlur?.(event)
      }}
    />
  )
}
