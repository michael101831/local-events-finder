export type SuggestionKind = 'Artist' | 'Venue' | 'Event'

export type Suggestion = {
  id: string
  label: string
  kind: SuggestionKind
}

type Named = {
  id?: string
  name?: string
}

type SuggestPayload = {
  _embedded?: {
    attractions?: Named[]
    venues?: Named[]
    events?: Named[]
  }
}

function clip(value: string, max: number): string {
  return value.length > max ? value.slice(0, max) : value
}

function takeNamed(rows: Named[] | undefined, kind: SuggestionKind, into: Suggestion[], seen: Set<string>) {
  if (!rows) return
  for (const row of rows) {
    const id = typeof row.id === 'string' ? row.id : ''
    const label = typeof row.name === 'string' ? clip(row.name.trim(), 120) : ''
    if (!id || !label) continue
    const key = `${kind}:${label.toLowerCase()}`
    if (seen.has(key)) continue
    seen.add(key)
    into.push({ id: `${kind}:${id}`, label, kind })
    if (into.length >= 8) return
  }
}

export function sanitizeSuggestKeyword(raw: string | null): string {
  return (raw ?? '').trim().slice(0, 80)
}

export async function suggestPublic(
  keyword: string,
  apiKey: string,
): Promise<{ status: number; body: { suggestions: Suggestion[] } | { error: string; message: string } }> {
  if (!apiKey) {
    return { status: 503, body: { error: 'missing_key', message: 'Add TICKETMASTER_API_KEY to .env, then search again.' } }
  }
  if (keyword.length < 2) {
    return { status: 200, body: { suggestions: [] } }
  }

  const query = new URLSearchParams({
    apikey: apiKey,
    keyword,
    countryCode: 'US',
  })

  let response: Response
  try {
    response = await fetch(`https://app.ticketmaster.com/discovery/v2/suggest?${query.toString()}`, {
      signal: AbortSignal.timeout(6_000),
    })
  } catch {
    return { status: 502, body: { error: 'upstream', message: 'Could not reach Ticketmaster.' } }
  }

  const payload: unknown = await response.json().catch(() => null)
  if (!response.ok || !payload || typeof payload !== 'object') {
    return { status: 502, body: { error: 'upstream', message: 'Could not load search suggestions.' } }
  }

  const embedded = (payload as SuggestPayload)._embedded
  const suggestions: Suggestion[] = []
  const seen = new Set<string>()
  takeNamed(embedded?.attractions, 'Artist', suggestions, seen)
  takeNamed(embedded?.venues, 'Venue', suggestions, seen)
  takeNamed(embedded?.events, 'Event', suggestions, seen)
  return { status: 200, body: { suggestions } }
}
