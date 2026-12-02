'use client'

import { useEffect, useRef } from 'react'
import 'leaflet/dist/leaflet.css'

type Station = { name: string; lat: number; lon: number; walk: string }

/**
 * Where the home is: a map with a soft circle over its area (never a pin on the house: the centre is rounded to
 * about 100 m and the map stops at street level), and the nearest stations. Mapbox's map when a token is set,
 * OpenStreetMap's otherwise.
 */
export function PropertyMap({ lat, lon, label, stations, token }: { lat: number; lon: number; label: string; stations: Station[]; token: string | null }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let map: import('leaflet').Map | null = null
    let gone = false
    import('leaflet').then((L) => {
      if (gone || !box.current) return
      map = L.map(box.current, { scrollWheelZoom: false, maxZoom: 16, minZoom: 11, attributionControl: true }).setView([lat, lon], 15)
      map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>')
      if (token) {
        L.tileLayer(`https://api.mapbox.com/styles/v1/mapbox/light-v11/tiles/256/{z}/{x}/{y}@2x?access_token=${token}`, {
          maxZoom: 16, attribution: '© <a href="https://www.mapbox.com/about/maps/" target="_blank" rel="noopener">Mapbox</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
        }).addTo(map)
      } else {
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 16, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
        }).addTo(map)
      }
      L.circle([lat, lon], { radius: 260, color: '#A47B1D', weight: 2, fillColor: '#C4972F', fillOpacity: 0.18 }).addTo(map).bindTooltip(label, { direction: 'top', sticky: true })
      const pts: [number, number][] = [[lat, lon]]
      for (const s of stations) {
        L.circleMarker([s.lat, s.lon], { radius: 7, color: '#fff', weight: 2, fillColor: '#211F19', fillOpacity: 1 }).addTo(map).bindTooltip(`${s.name} · ${s.walk}`, { direction: 'top' })
        pts.push([s.lat, s.lon])
      }
      // Fit the home's area and the nearest station, without zooming out too far.
      if (stations[0]) map.fitBounds(L.latLngBounds([pts[0], pts[1]]).pad(0.35), { maxZoom: 15 })
    })
    return () => { gone = true; map?.remove() }
  }, [lat, lon, label, stations, token])
  return <div ref={box} className="pmap" role="img" aria-label={`Map of the area around ${label}, with the nearest stations`} />
}
