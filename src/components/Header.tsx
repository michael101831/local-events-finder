import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { fetchSuggestions, type Suggestion } from '../api/suggest.ts'
import { useDebounced } from '../hooks/useDebounced.ts'
import { AccountButton, AccountForm } from './AccountPanel.tsx'
import { chip, chipOn, field } from '../lib/styles.ts'

type Props = {
  keyword: string
  onKeyword: (value: string) => void
  locationLabel: string
  locating: boolean
  onUseLocation: () => void
  onCitySearch: (city: string) => void
  savedCount: number
  showSaved: boolean
  onToggleSaved: () => void
  mobileView: 'list' | 'map'
  onMobileView: (view: 'list' | 'map') => void
  accountEmail: string | null
  accountBusy: boolean
  accountError: string | null
  bookmarkError: string | null
  onCreateAccount: (email: string, password: string) => Promise<boolean>
  onSignIn: (email: string, password: string) => Promise<boolean>
  onSignOut: () => Promise<boolean>
  dark: boolean
  onToggleDark: () => void
}

export function Header({
  keyword,
  onKeyword,
  locationLabel,
  locating,
  onUseLocation,
  onCitySearch,
  savedCount,
  showSaved,
  onToggleSaved,
  mobileView,
  onMobileView,
  accountEmail,
  accountBusy,
  accountError,
  bookmarkError,
  onCreateAccount,
  onSignIn,
  onSignOut,
  dark,
  onToggleDark,
}: Props) {
  const [cityDraft, setCityDraft] = useState('')
  const [accountOpen, setAccountOpen] = useState(false)
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [suggestOpen, setSuggestOpen] = useState(false)
  const [activeSuggestion, setActiveSuggestion] = useState(-1)
  const searchRef = useRef<HTMLDivElement>(null)
  const suggestId = useId()
  const skipSuggest = useRef(false)
  const debouncedKeyword = useDebounced(keyword, 250)

  function submitCity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const next = cityDraft.trim()
    if (!next) return
    onCitySearch(next)
  }

  function chooseSuggestion(suggestion: Suggestion) {
    skipSuggest.current = true
    onKeyword(suggestion.label)
    setSuggestOpen(false)
    setActiveSuggestion(-1)
  }

  function onSearchKey(event: KeyboardEvent<HTMLInputElement>) {
    if (!suggestOpen || suggestions.length === 0) {
      if (event.key === 'Escape') setSuggestOpen(false)
      return
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveSuggestion((value) => (value + 1) % suggestions.length)
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveSuggestion((value) => (value <= 0 ? suggestions.length - 1 : value - 1))
      return
    }
    if (event.key === 'Enter' && activeSuggestion >= 0) {
      event.preventDefault()
      const suggestion = suggestions[activeSuggestion]
      if (suggestion) chooseSuggestion(suggestion)
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      setSuggestOpen(false)
      setActiveSuggestion(-1)
    }
  }

  useEffect(() => {
    if (skipSuggest.current) {
      skipSuggest.current = false
      return
    }
    const next = debouncedKeyword.trim()
    if (next.length < 2) return

    const controller = new AbortController()
    void fetchSuggestions(next, controller.signal)
      .then((rows) => {
        if (controller.signal.aborted) return
        setSuggestions(rows)
        setSuggestOpen(rows.length > 0)
        setActiveSuggestion(-1)
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setSuggestions([])
        setSuggestOpen(false)
      })
    return () => controller.abort()
  }, [debouncedKeyword])

  useEffect(() => {
    if (!suggestOpen) return
    const onPointer = (event: PointerEvent) => {
      if (!searchRef.current?.contains(event.target as Node)) setSuggestOpen(false)
    }
    window.addEventListener('pointerdown', onPointer)
    return () => window.removeEventListener('pointerdown', onPointer)
  }, [suggestOpen])

  return (
    <header className="relative z-40 col-span-full row-start-1 min-w-0 border-b border-ink/10 bg-paper/95 backdrop-blur">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
        <div className="min-w-0 shrink-0">
          <h1 className="flex min-w-0 items-center font-display text-2xl leading-none font-semibold tracking-tight sm:text-[1.7rem]">
            <svg className="mr-2 h-6 w-6 shrink-0 text-amber" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M12 2c-3.87 0-7 3.13-7 7 0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"
              />
              <circle cx="12" cy="9" r="2.5" className="fill-paper" />
            </svg>
            Waymark
          </h1>
          <p className="mt-1 pl-8 text-sm text-ink/65">Find Events Near You</p>
        </div>
        <div
          ref={searchRef}
          className="relative order-last w-full min-[900px]:order-none min-[900px]:w-auto min-[900px]:min-w-0 min-[900px]:flex-1"
        >
          <input
            className={`${field} w-full`}
            type="search"
            value={keyword}
            onChange={(event) => {
              const value = event.target.value
              skipSuggest.current = false
              onKeyword(value)
              if (value.trim().length < 2) {
                setSuggestions([])
                setSuggestOpen(false)
                setActiveSuggestion(-1)
                return
              }
              setSuggestOpen(true)
            }}
            onFocus={() => {
              if (suggestions.length > 0) setSuggestOpen(true)
            }}
            onKeyDown={onSearchKey}
            placeholder="Search artists, teams, venues"
            aria-label="Search events"
            aria-autocomplete="list"
            aria-controls={suggestId}
            aria-expanded={suggestOpen}
            aria-activedescendant={activeSuggestion >= 0 ? `${suggestId}-${activeSuggestion}` : undefined}
            autoComplete="off"
            role="combobox"
          />
          {suggestOpen && suggestions.length > 0 ? (
            <ul
              id={suggestId}
              role="listbox"
              aria-label="Search suggestions"
              className="absolute top-full right-0 left-0 z-30 mt-2 max-h-72 overflow-y-auto rounded-3xl border border-ink/10 bg-card py-2 shadow-[0_16px_50px_rgb(0_0_0_/_28%)]"
            >
              {suggestions.map((suggestion, index) => (
                <li key={suggestion.id} role="presentation">
                  <button
                    type="button"
                    id={`${suggestId}-${index}`}
                    role="option"
                    aria-selected={index === activeSuggestion}
                    className={`flex w-full items-center justify-between gap-3 px-4 py-2 text-left text-sm ${
                      index === activeSuggestion ? 'bg-ink text-paper' : 'text-ink hover:bg-ink/5'
                    }`}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => chooseSuggestion(suggestion)}
                  >
                    <span className="min-w-0 truncate">{suggestion.label}</span>
                    <span className={`shrink-0 text-xs ${index === activeSuggestion ? 'text-paper/70' : 'text-ink/55'}`}>
                      {suggestion.kind}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <div className="ml-auto flex max-w-full shrink-0 flex-wrap items-center justify-end gap-2 min-[900px]:ml-0">
          <AccountButton open={accountOpen} onToggle={() => setAccountOpen((value) => !value)} />
          <button
            type="button"
            className={showSaved ? chipOn : chip}
            aria-pressed={showSaved}
            onClick={onToggleSaved}
          >
            Saved
            <span className="ml-1 tabular-nums">{savedCount}</span>
          </button>
          <button
            type="button"
            className={`${dark ? chipOn : chip} inline-flex h-[38px] w-[38px] items-center justify-center px-0`}
            aria-pressed={dark}
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={onToggleDark}
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
              {dark ? (
                <>
                  <path
                    fill="currentColor"
                    d="M12 2.5a6.5 6.5 0 0 0-3.7 11.84c.5.36.8.9.8 1.5V17h5.8v-1.16c0-.6.3-1.14.8-1.5A6.5 6.5 0 0 0 12 2.5z"
                  />
                  <path fill="currentColor" d="M9.2 18.2h5.6v1.3H9.2zm.7 2h4.2V21.5H9.9z" />
                  <path
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    d="M12 1v1.1M4.6 4.6l.8.8M19.4 4.6l-.8.8M2.4 12H3.5M20.5 12h1.1"
                  />
                </>
              ) : (
                <>
                  <path
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 3.2a6 6 0 0 0-3.4 10.92c.46.33.74.84.74 1.4V16.7h5.32v-1.18c0-.56.28-1.07.74-1.4A6 6 0 0 0 12 3.2z"
                  />
                  <path
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    d="M9.4 18.4h5.2M10.2 20.6h3.6"
                  />
                </>
              )}
            </svg>
          </button>
          <div className="flex md:hidden" role="group" aria-label="View">
            <button
              type="button"
              className={`${mobileView === 'list' ? chipOn : chip} rounded-r-none`}
              aria-pressed={mobileView === 'list'}
              onClick={() => onMobileView('list')}
            >
              List
            </button>
            <button
              type="button"
              className={`${mobileView === 'map' ? chipOn : chip} rounded-l-none border-l-0`}
              aria-pressed={mobileView === 'map'}
              onClick={() => onMobileView('map')}
            >
              Map
            </button>
          </div>
        </div>
        {accountOpen ? (
          <AccountForm
            email={accountEmail}
            busy={accountBusy}
            error={accountError}
            onCreate={async (email, password) => {
              const ok = await onCreateAccount(email, password)
              if (ok) setAccountOpen(false)
              return ok
            }}
            onSignIn={async (email, password) => {
              const ok = await onSignIn(email, password)
              if (ok) setAccountOpen(false)
              return ok
            }}
            onSignOut={onSignOut}
          />
        ) : null}
        {bookmarkError ? (
          <p className="basis-full text-sm text-ink" role="alert">
            {bookmarkError}
          </p>
        ) : null}
      </div>
      <div className="flex flex-col gap-2 px-4 pb-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <p className="rounded-full bg-ink px-3 py-2 text-sm text-paper" aria-live="polite">
            {locationLabel}
          </p>
          <button type="button" className={chip} onClick={onUseLocation} disabled={locating}>
            {locating ? 'Locating…' : 'Use my location'}
          </button>
        </div>
        <form onSubmit={submitCity} className="flex min-w-0 flex-1 gap-2">
          <input
            className={`${field} flex-1`}
            value={cityDraft}
            onChange={(event) => setCityDraft(event.target.value)}
            placeholder="City, ST"
            aria-label="City"
            autoComplete="off"
          />
          <button type="submit" className={chip} disabled={!cityDraft.trim()}>
            Go
          </button>
        </form>
      </div>
    </header>
  )
}
