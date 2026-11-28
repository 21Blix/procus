export function focusDuration(ms: number) {
  const seconds = Math.floor(Math.max(0, ms) / 1000)
  if (ms > 0 && seconds === 0) return '<1 sec'
  if (seconds < 60) return seconds + ' sec'
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const parts = []
  if (hours) parts.push(hours + ' hr')
  if (minutes % 60) parts.push(minutes % 60 + ' min')
  if (seconds % 60) parts.push(seconds % 60 + ' sec')
  return parts.join(' ')
}
