/**
 * WorldMap — Globe 3D consultable (rues, frontières, labels)
 * MapLibre GL JS + projection globe + CARTO / OSM
 */

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';

// Styles de carte — vraies cartes consultables (rues, pays, labels)
const MAP_STYLES = {
  dark: {
    version: 8,
    projection: { type: 'globe' },
    sources: {
      'carto-dark': {
        type: 'raster',
        tiles: [
          'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png',
          'https://b.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png',
          'https://c.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png'
        ],
        tileSize: 256,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
      }
    },
    layers: [
      { id: 'carto-layer', type: 'raster', source: 'carto-dark', minzoom: 0, maxzoom: 22 }
    ]
  },
  satellite: {
    version: 8,
    projection: { type: 'globe' },
    sources: {
      'esri-satellite': {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        ],
        tileSize: 256,
        attribution: '&copy; Esri'
      }
    },
    layers: [
      { id: 'satellite-layer', type: 'raster', source: 'esri-satellite', minzoom: 0, maxzoom: 19 }
    ]
  },
  terrain: {
    version: 8,
    projection: { type: 'globe' },
    sources: {
      'opentopomap': {
        type: 'raster',
        tiles: [
          'https://a.tile.opentopomap.org/{z}/{x}/{y}.png',
          'https://b.tile.opentopomap.org/{z}/{x}/{y}.png',
          'https://c.tile.opentopomap.org/{z}/{x}/{y}.png'
        ],
        tileSize: 256,
        attribution: '&copy; <a href="https://opentopomap.org">OpenTopoMap</a>'
      }
    },
    layers: [
      { id: 'terrain-layer', type: 'raster', source: 'opentopomap', minzoom: 0, maxzoom: 17 }
    ]
  }
};

let map;
let markers = [];
let locationMarker = null;
let locationAccuracyCircle = null;
let watchId = null;
let searchAbortController;

function initMap() {
  map = new maplibregl.Map({
    container: 'map',
    style: JSON.parse(JSON.stringify(MAP_STYLES.dark)),
    center: [2.35, 48.85],
    zoom: 2.5
  });

  map.on('load', () => {
    try { map.setProjection({ type: 'globe' }); } catch (e) { console.warn('Globe:', e); }
    updateFooter();
  });

  map.on('move', updateFooter);
  map.on('zoom', updateFooter);

  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');

  window.addEventListener('resize', () => map.resize());
}

function setMapStyleFull(key) {
  const style = MAP_STYLES[key];
  if (!style) return;
  const hadLocation = locationMarker;
  const locPos = hadLocation ? locationMarker.getLngLat() : null;
  if (hadLocation) { locationMarker.remove(); locationMarker = null; }
  locationAccuracyCircle = null;
  markers.forEach(m => m.remove());
  markers = [];

  map.setStyle(JSON.parse(JSON.stringify(style)));
  map.once('style.load', () => {
    map.setProjection({ type: 'globe' });
    if (hadLocation && locPos) locationMarker = addMarker(locPos.lat, locPos.lng, true);
  });
}

function addMarker(lat, lng, isLocation = false) {
  const el = document.createElement('div');
  el.className = 'custom-marker' + (isLocation ? ' marker-location' : '');
  el.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>`;
  const m = new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).addTo(map);
  if (isLocation) locationMarker = m;
  else markers.push(m);
  return m;
}

function addAccuracyCircle(lat, lng, radiusMeters) {
  if (locationAccuracyCircle) {
    try {
      map.removeLayer('location-accuracy-line');
      map.removeLayer('location-accuracy');
      map.removeSource('location-accuracy');
    } catch (e) {}
    locationAccuracyCircle = null;
  }
  if (radiusMeters <= 0 || radiusMeters > 5000) return;
  const radiusDeg = (radiusMeters / 111320) / Math.cos((lat * Math.PI) / 180);
  const points = 64;
  const coords = [];
  for (let i = 0; i <= points; i++) {
    const a = (i / points) * 2 * Math.PI;
    coords.push([lng + radiusDeg * Math.cos(a), lat + radiusDeg * Math.sin(a)]);
  }
  coords.push(coords[0]);
  const id = 'location-accuracy';
  if (!map.getSource(id)) {
    map.addSource(id, { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [coords] } } });
    map.addLayer({ id, type: 'fill', source: id, paint: { 'fill-color': '#22c55e', 'fill-opacity': 0.08 } });
    map.addLayer({ id: id + '-line', type: 'line', source: id, paint: { 'line-color': 'rgba(34, 197, 94, 0.5)', 'line-width': 2 } });
  } else {
    map.getSource(id).setData({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [coords] } });
  }
  locationAccuracyCircle = { id };
}

function clearMarkers(keepLocation = false) {
  markers.forEach(m => m.remove());
  markers = [];
  if (locationAccuracyCircle) {
    try { map.removeLayer('location-accuracy-line'); map.removeLayer('location-accuracy'); map.removeSource('location-accuracy'); } catch (e) {}
    locationAccuracyCircle = null;
  }
  if (!keepLocation && locationMarker) {
    locationMarker.remove();
    locationMarker = null;
  }
}

function flyTo(lat, lng, zoom = 12) {
  map.flyTo({ center: [lng, lat], zoom, duration: 1500 });
}

function updateFooter() {
  const center = map.getCenter();
  const zoom = map.getZoom();
  const coordsEl = document.getElementById('coords');
  const zoomEl = document.getElementById('zoomLevel');
  if (coordsEl) coordsEl.textContent = `${center.lat.toFixed(4)}°, ${center.lng.toFixed(4)}°`;
  if (zoomEl) zoomEl.textContent = `Niveau ${Math.round(zoom)}`;
}

function zoomIn() {
  map.zoomIn({ duration: 200 });
}

function zoomOut() {
  map.zoomOut({ duration: 200 });
}

async function searchPlace(query) {
  if (!query.trim()) {
    document.getElementById('searchResults').hidden = true;
    return;
  }
  if (searchAbortController) searchAbortController.abort();
  searchAbortController = new AbortController();
  const params = new URLSearchParams({ q: query, format: 'json', addressdetails: 1, limit: 8 });
  try {
    const res = await fetch(`${NOMINATIM_URL}?${params}`, {
      signal: searchAbortController.signal,
      headers: { 'Accept-Language': 'fr' }
    });
    const data = await res.json();
    showSearchResults(data);
  } catch (e) {
    if (e.name !== 'AbortError') showSearchResults([]);
  }
}

function showSearchResults(results) {
  const container = document.getElementById('searchResults');
  container.hidden = false;
  container.innerHTML = '';
  if (!results.length) {
    container.innerHTML = '<div class="search-no-results">Aucun résultat.</div>';
    return;
  }
  results.forEach(item => {
    const lat = parseFloat(item.lat);
    const lon = parseFloat(item.lon);
    const title = item.display_name || item.name || 'Lieu';
    const subtitle = item.address ? [item.address.city || item.address.town || item.address.village, item.address.country].filter(Boolean).join(', ') : '';
    const el = document.createElement('div');
    el.className = 'search-result-item';
    el.innerHTML = `
      <span class="icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg></span>
      <div class="text"><div class="title">${escapeHtml(title)}</div>${subtitle ? `<div class="subtitle">${escapeHtml(subtitle)}</div>` : ''}</div>`;
    el.addEventListener('click', () => {
      clearMarkers(false);
      addMarker(lat, lon);
      flyTo(lat, lon);
      container.hidden = true;
      container.innerHTML = '';
      document.getElementById('searchInput').value = '';
      document.getElementById('searchClear').hidden = true;
    });
    container.appendChild(el);
  });
}

function escapeHtml(s) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

function showToast(message, isError = false) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.toggle('error', isError);
  toast.classList.add('visible');
  clearTimeout(toast._hide);
  toast._hide = setTimeout(() => toast.classList.remove('visible'), 3500);
}

function goToMyLocation() {
  if (!navigator.geolocation) {
    showToast('Géolocalisation non supportée.', true);
    return;
  }
  const btn = document.getElementById('locationBtn');
  btn.classList.add('loading');
  const options = {
    enableHighAccuracy: true,
    timeout: 15000,
    maximumAge: 0
  };
  navigator.geolocation.getCurrentPosition(
    pos => {
      btn.classList.remove('loading');
      const { latitude, longitude, accuracy } = pos.coords;
      clearMarkers(false);
      locationMarker = addMarker(latitude, longitude, true);
      if (accuracy != null && accuracy > 0) {
        if (map.isStyleLoaded && map.isStyleLoaded()) {
          addAccuracyCircle(latitude, longitude, accuracy);
        } else {
          map.once('load', () => addAccuracyCircle(latitude, longitude, accuracy));
        }
      }
      flyTo(latitude, longitude, 16);
      showToast(accuracy != null ? `Position trouvée (±${Math.round(accuracy)} m)` : 'Position trouvée.');
    },
    err => {
      btn.classList.remove('loading');
      const msg = err.code === 1 ? 'Autorisation refusée.' : err.code === 2 ? 'Position indisponible.' : err.code === 3 ? 'Délai dépassé. Réessayez.' : 'Impossible d\'obtenir la position.';
      showToast(msg, true);
    },
    options
  );
}

function toggleSearchClear() {
  const v = document.getElementById('searchInput').value.trim();
  document.getElementById('searchClear').hidden = !v;
}

function setupUI() {
  const input = document.getElementById('searchInput');
  const clearBtn = document.getElementById('searchClear');
  let debounce;
  input.addEventListener('input', () => {
    toggleSearchClear();
    clearTimeout(debounce);
    const q = input.value.trim();
    if (!q) { document.getElementById('searchResults').hidden = true; return; }
    debounce = setTimeout(() => searchPlace(q), 320);
  });
  input.addEventListener('focus', () => { if (input.value.trim()) searchPlace(input.value); });
  clearBtn.addEventListener('click', () => {
    input.value = '';
    input.focus();
    toggleSearchClear();
    document.getElementById('searchResults').hidden = true;
  });
  document.addEventListener('click', e => {
    if (!input.contains(e.target) && !document.getElementById('searchResults').contains(e.target))
      document.getElementById('searchResults').hidden = true;
  });

  document.getElementById('layersBtn').addEventListener('click', () => document.getElementById('layersPanel').classList.toggle('open'));
  document.getElementById('closeLayers').addEventListener('click', () => document.getElementById('layersPanel').classList.remove('open'));
  document.querySelectorAll('input[name="layer"]').forEach(r => {
    r.addEventListener('change', e => {
      setMapStyleFull(e.target.value);
      document.getElementById('layersPanel').classList.remove('open');
    });
  });

  document.getElementById('locationBtn').addEventListener('click', goToMyLocation);
  document.getElementById('zoomIn').addEventListener('click', zoomIn);
  document.getElementById('zoomOut').addEventListener('click', zoomOut);
  toggleSearchClear();
}

function init() {
  initMap();
  setupUI();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
