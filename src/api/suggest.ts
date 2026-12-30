export type Suggestion = {
  id: string
  label: string
  kind: 'Artist' | 'Venue' | 'Event'
}

function isSuggestion(value: unknown): value is Suggestion {
  if (!value || typeof value !== 'object') return false
  const item = value as Record<string, unknown>
  return (
    typeof item.id === 'string' &&
    typeof item.label === 'string' &&
    (item.kind === 'Artist' || item.kind === 'Venue' || item.kind === 'Event')
  )
}

export async function fetchSuggestions(keyword: string, signal?: AbortSignal): Promise<Suggestion[]> {
  const params = new URLSearchParams({ keyword })
  const response = await fetch(`/api/suggest?${params.toString()}`, { signal })
  const payload: unknown = await response.json().catch(() => null)
  if (!response.ok || !payload || typeof payload !== 'object') return []
  const suggestions = (payload as { suggestions?: unknown }).suggestions
  if (!Array.isArray(suggestions)) return []
  return suggestions.filter(isSuggestion)
}
