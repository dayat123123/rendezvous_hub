import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'

import { completeTime, maskTime } from '@/lib/time-input'

import { TimeInput } from './time-input'

describe('maskTime', () => {
  it('adds the colon after the hour while typing digits', () => {
    expect(maskTime('09')).toBe('09')
    expect(maskTime('093')).toBe('09:3')
    expect(maskTime('0930')).toBe('09:30')
    expect(maskTime('09:30')).toBe('09:30')
    expect(maskTime('9.30')).toBe('93:0')
    expect(maskTime('093015')).toBe('09:30')
  })
})

describe('completeTime', () => {
  it('fills short entries into HH:MM', () => {
    expect(completeTime('9')).toBe('09:00')
    expect(completeTime('14')).toBe('14:00')
    expect(completeTime('93:0')).toBe('09:30')
    expect(completeTime('0930')).toBe('09:30')
    expect(completeTime('24:00')).toBe('24:00')
    expect(completeTime('')).toBe('')
  })
})

function Harness() {
  const [value, setValue] = useState('')
  return (
    <>
      <TimeInput aria-label="Jam" value={value} onValueChange={setValue} />
      <button type="button">lain</button>
    </>
  )
}

describe('TimeInput', () => {
  it('formats 0930 as 09:30 while typing', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.type(screen.getByLabelText('Jam'), '0930')
    expect(screen.getByLabelText('Jam')).toHaveValue('09:30')
  })

  it('completes 930 to 09:30 when leaving the field', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.type(screen.getByLabelText('Jam'), '930')
    await user.click(screen.getByRole('button', { name: 'lain' }))
    expect(screen.getByLabelText('Jam')).toHaveValue('09:30')
  })
})
