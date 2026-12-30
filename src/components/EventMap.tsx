import { useEffect } from 'react'
import { divIcon, type Map as LeafletMap } from 'leaflet'
import { MapContainer, Marker, TileLayer, ZoomControl, useMap, useMapEvents } from 'react-leaflet'
import type { Coords, EventItem } from '../types.ts'

type Props = {
  events: EventItem[]
  selectedId: string | null
  onSelect: (id: string) => void
  onMapClick: (coords: Coords) => void
  userCoords: Coords | null
  searching: boolean
  active: boolean
  leftInset: number
}

function pointsOf(events: EventItem[]): [number, number][] {
  const points: [number, number][] = []
  for (const event of events) {
    if (event.lat != null && event.lng != null) points.push([event.lat, event.lng])
  }
  return points
}

function pinIcon(selected: boolean) {
  const size = selected ? 22 : 16
  return divIcon({
    className: 'localfind-pin',
    html: `<span class="pin${selected ? ' pin-selected' : ''}"></span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  })
}

function originIcon(searching: boolean) {
  return divIcon({
    className: 'localfind-pin',
    html: `<span class="pin pin-origin${searching ? ' pin-origin-searching' : ''}"></span>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  })
}

function MapClick({ onMapClick }: { onMapClick: (coords: Coords) => void }) {
  useMapEvents({
    click(event) {
      onMapClick({ lat: event.latlng.lat, lng: event.latlng.lng })
    },
  })
  return null
}

function MapResizer({ active }: { active: boolean }) {
  const map = useMap()

  useEffect(() => {
    const container = map.getContainer()
    const refresh = () => {
      window.requestAnimationFrame(() => {
        map.invalidateSize()
      })
    }
    refresh()
    const observer = new ResizeObserver(refresh)
    observer.observe(container)
    window.addEventListener('resize', refresh)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', refresh)
    }
  }, [active, map])

  return null
}

function MapView({
  events,
  selectedId,
  selectedLat,
  selectedLng,
  userCoords,
  active,
  leftInset,
}: {
  events: EventItem[]
  selectedId: string | null
  selectedLat: number | null
  selectedLng: number | null
  userCoords: Coords | null
  active: boolean
  leftInset: number
}) {
  const map = useMap()
  const boundsKey = events.map((event) => `${event.id}:${event.lat}:${event.lng}`).join('|')

  useEffect(() => {
    if (!active || selectedLat == null || selectedLng == null) return
    const id = window.setTimeout(() => {
      map.invalidateSize()
      map.flyTo(offsetLatLng(map, selectedLat, selectedLng, leftInset), Math.max(map.getZoom(), 13), {
        duration: 0.45,
      })
    }, 60)
    return () => window.clearTimeout(id)
  }, [active, selectedLat, selectedLng, leftInset, map])

  useEffect(() => {
    if (!active || selectedId) return
    const id = window.setTimeout(() => {
      map.invalidateSize()
      fitEvents(map, events, userCoords, leftInset)
    }, 60)
    return () => window.clearTimeout(id)
  }, [active, selectedId, boundsKey, events, userCoords, leftInset, map])

  return null
}

function offsetLatLng(map: LeafletMap, lat: number, lng: number, leftInset: number): [number, number] {
  if (leftInset <= 0) return [lat, lng]
  const point = map.latLngToContainerPoint([lat, lng])
  point.x -= leftInset / 2
  const next = map.containerPointToLatLng(point)
  return [next.lat, next.lng]
}

function fitEvents(map: LeafletMap, events: EventItem[], userCoords: Coords | null, leftInset: number) {
  const points = pointsOf(events)
  const paddingTopLeft: [number, number] = [36 + leftInset, 36]
  const paddingBottomRight: [number, number] = [36, 36]
  if (points.length === 1) {
    const [lat, lng] = points[0]
    map.setView(offsetLatLng(map, lat, lng, leftInset), 12)
    return
  }
  if (points.length > 1) {
    map.fitBounds(points, { paddingTopLeft, paddingBottomRight, maxZoom: 13 })
    return
  }
  if (userCoords) map.setView(offsetLatLng(map, userCoords.lat, userCoords.lng, leftInset), 11)
}

export function EventMap({
  events,
  selectedId,
  onSelect,
  onMapClick,
  userCoords,
  searching,
  active,
  leftInset,
}: Props) {
  const points = pointsOf(events)
  const selected = events.find((event) => event.id === selectedId)
  const center: [number, number] = userCoords ? [userCoords.lat, userCoords.lng] : [39.8, -98.6]

  if (!active) return null

  return (
    <div className="absolute inset-0">
      <MapContainer
        center={center}
        zoom={userCoords ? 11 : 4}
        className="h-full w-full"
        scrollWheelZoom
        zoomControl={false}
        aria-label="Map of events"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ZoomControl position="topright" />
        <MapResizer active={active} />
        <MapClick onMapClick={onMapClick} />
        <MapView
          events={events}
          selectedId={selectedId}
          selectedLat={selected?.lat ?? null}
          selectedLng={selected?.lng ?? null}
          userCoords={userCoords}
          active={active}
          leftInset={leftInset}
        />
        {userCoords ? (
          <Marker
            key={searching ? 'origin-searching' : 'origin'}
            position={[userCoords.lat, userCoords.lng]}
            icon={originIcon(searching)}
            title={searching ? 'Searching this area' : 'Search area'}
            interactive={false}
            zIndexOffset={400}
          />
        ) : null}
        {events.map((event) =>
          event.lat != null && event.lng != null ? (
            <Marker
              key={`${event.id}-${event.id === selectedId ? 'on' : 'off'}`}
              position={[event.lat, event.lng]}
              icon={pinIcon(event.id === selectedId)}
              title={event.name}
              zIndexOffset={event.id === selectedId ? 500 : 0}
              bubblingMouseEvents={false}
              eventHandlers={{ click: () => onSelect(event.id) }}
            />
          ) : null,
        )}
      </MapContainer>
      {events.length > 0 && points.length === 0 ? (
        <p className="pointer-events-none absolute bottom-8 left-1/2 z-10 max-w-xs -translate-x-1/2 rounded-full bg-[#f4efe6]/90 px-4 py-2 text-center text-sm text-[#12202b]/70 shadow">
          These events have no venue coordinates.
        </p>
      ) : null}
    </div>
  )
}
