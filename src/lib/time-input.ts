export function maskTime(raw: string) {
  const digits = raw.replace(/\D/g, '').slice(0, 4)
  return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits
}

export function completeTime(raw: string) {
  const digits = raw.replace(/\D/g, '')
  if (digits.length === 0 || digits.length > 4) return raw
  if (digits.length <= 2) return `${digits.padStart(2, '0')}:00`
  const full = digits.padStart(4, '0')
  return `${full.slice(0, 2)}:${full.slice(2)}`
}
