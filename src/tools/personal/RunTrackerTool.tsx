import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Geolocation } from '@capacitor/geolocation';
import {
  Play,
  Pause,
  Square,
  RotateCcw,
  Footprints,
  Bike,
  PersonStanding,
  Download,
  Share2,
  Trash2,
  MapPin,
  Trophy,
  Flame,
  Pencil,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Flag,
  Crosshair,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
  Mountain,
  Gauge,
  Map as MapIcon,
  Save,
  X
} from 'lucide-react';
import { SharedFilePayload, ToolId } from '../../types';
import {
  STORAGE_KEYS,
  readStorage,
  writeStorage
} from '../../utils/personalStorage';
import { dataUrlToFile, downloadBlob, downloadDataUrl } from '../../utils/helpers';
import { hapticTap, isNativeAndroid } from '../../utils/nativeBridge';
import { ChainWorkflowBar } from '../../components/ChainWorkflowBar';

interface RunTrackerToolProps {
  onContinueToTool: (targetToolId: ToolId, payload: SharedFilePayload) => void;
  onLogActivity: (action: string, fileName: string) => void;
}

type SportType = 'run' | 'walk' | 'ride';
type SubTab = 'record' | 'history' | 'story';
type StoryTheme = 'transparent' | 'dark' | 'sunset';
type MapLayerId = 'standard' | 'satellite' | 'dark' | 'offline';

interface CachedLoc {
  lat: number;
  lng: number;
  acc?: number;
}

interface GpsPoint {
  lat: number;
  lng: number;
  alt?: number | null;
  ts: number;
  acc?: number;
}

interface KmSplit {
  km: number;
  paceSec: number;
}

interface RunActivity {
  id: string;
  sport: SportType;
  title: string;
  startedAt: string;
  durationSec: number;
  distanceMeters: number;
  avgPaceSecPerKm: number;
  avgSpeedKmh: number;
  maxSpeedKmh?: number;
  elevationGainM?: number;
  calories: number;
  splits: KmSplit[];
  points: GpsPoint[];
}

interface RunStore {
  weeklyGoalKm: number;
  activities: RunActivity[];
}

interface ActiveCheckpoint {
  sport: SportType;
  startedAt: string;
  elapsedSec: number;
  points: GpsPoint[];
}

const SPORT_META: Record<
  SportType,
  { label: string; icon: React.ReactNode; calPerKm: number; maxSpeedMs: number }
> = {
  run: { label: 'Lari', icon: <Footprints className="h-4 w-4" />, calPerKm: 65, maxSpeedMs: 45 },
  walk: { label: 'Jalan', icon: <PersonStanding className="h-4 w-4" />, calPerKm: 42, maxSpeedMs: 45 },
  ride: { label: 'Sepeda', icon: <Bike className="h-4 w-4" />, calPerKm: 28, maxSpeedMs: 60 }
};

const TILE_LAYERS: Record<
  Exclude<MapLayerId, 'offline'>,
  { label: string; url: string; options: L.TileLayerOptions }
> = {
  standard: {
    label: 'Standar',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    options: { maxZoom: 19 }
  },
  satellite: {
    label: 'Satelit',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    options: { maxZoom: 19 }
  },
  dark: {
    label: 'Gelap',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    options: { maxZoom: 19, subdomains: 'abcd' }
  }
};

// Generates a realistic ~1.2 km loop centered right around the user's real GPS location
function generateLoopAround(centerLat: number, centerLng: number): GpsPoint[] {
  const cosLat = Math.max(0.2, Math.cos((centerLat * Math.PI) / 180));
  const radiusLat = 0.00175; // ~195 m
  const radiusLng = radiusLat / cosLat;
  const totalSteps = 32;
  const startMs = Date.now();
  const pts: GpsPoint[] = [];

  for (let i = 0; i <= totalSteps; i++) {
    const theta = (i / totalSteps) * Math.PI * 2;
    // Slight organic oval wobble
    const wobble = 1 + 0.14 * Math.sin(theta * 2) + 0.06 * Math.cos(theta * 3);
    const lat = centerLat + Math.sin(theta) * radiusLat * wobble;
    const lng = centerLng + Math.cos(theta) * radiusLng * wobble;
    pts.push({
      lat,
      lng,
      alt: 12 + Math.sin(theta * 2) * 5,
      acc: 6,
      ts: startMs + i * 14000
    });
  }
  return pts;
}

function haversineMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function computeTelemetry(points: GpsPoint[]): {
  distanceMeters: number;
  splits: KmSplit[];
  elevationGainM: number;
  maxSpeedKmh: number;
  livePaceSecPerKm: number;
} {
  let total = 0;
  let elevationGainM = 0;
  let maxSpeedKmh = 0;
  const splits: KmSplit[] = [];
  let nextKmMark = 1000;
  let splitStartTs = points[0]?.ts || Date.now();
  let lastValidAlt: number | null = typeof points[0]?.alt === 'number' ? points[0].alt! : null;

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const seg = haversineMeters(prev, curr);
    total += seg;

    const dtSec = (curr.ts - prev.ts) / 1000;
    if (dtSec >= 1) {
      const kmh = (seg / dtSec) * 3.6;
      if (kmh > maxSpeedKmh && kmh < 90) {
        maxSpeedKmh = kmh;
      }
    }

    if (typeof curr.alt === 'number') {
      if (lastValidAlt !== null) {
        const diff = curr.alt - lastValidAlt;
        if (diff > 1.5 && diff < 35) {
          elevationGainM += diff;
          lastValidAlt = curr.alt;
        } else if (diff < -1.5) {
          lastValidAlt = curr.alt;
        }
      } else {
        lastValidAlt = curr.alt;
      }
    }

    if (total >= nextKmMark) {
      const elapsedSec = Math.max(1, Math.round((curr.ts - splitStartTs) / 1000));
      splits.push({ km: nextKmMark / 1000, paceSec: elapsedSec });
      nextKmMark += 1000;
      splitStartTs = curr.ts;
    }
  }

  // Rolling live pace from last up to 5 points
  let livePaceSecPerKm = 0;
  if (points.length >= 2) {
    const startIdx = Math.max(0, points.length - 5);
    let recentDist = 0;
    for (let i = startIdx + 1; i < points.length; i++) {
      recentDist += haversineMeters(points[i - 1], points[i]);
    }
    const recentSec = (points[points.length - 1].ts - points[startIdx].ts) / 1000;
    if (recentDist >= 10 && recentSec >= 2) {
      livePaceSecPerKm = recentSec / (recentDist / 1000);
    }
  }

  return {
    distanceMeters: total,
    splits,
    elevationGainM: Math.round(elevationGainM),
    maxSpeedKmh,
    livePaceSecPerKm
  };
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function formatPace(secPerKm: number): string {
  if (!Number.isFinite(secPerKm) || secPerKm <= 0 || secPerKm > 3600) return '--:--';
  const m = Math.floor(secPerKm / 60);
  const s = Math.round(secPerKm % 60);
  if (s === 60) return `${m + 1}:00`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function speakIndonesian(text: string) {
  try {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'id-ID';
    utter.rate = 1.0;
    window.speechSynthesis.speak(utter);
  } catch {
    // Speech optional
  }
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildGpxXml(activity: RunActivity): string {
  const trkpts = activity.points
    .map((p) => {
      const eleTag = typeof p.alt === 'number' ? `<ele>${p.alt.toFixed(1)}</ele>` : '';
      return `      <trkpt lat="${p.lat.toFixed(7)}" lon="${p.lng.toFixed(7)}">${eleTag}<time>${new Date(p.ts).toISOString()}</time></trkpt>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Aura By Juxxx" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${escapeXml(activity.title)}</name>
    <time>${new Date(activity.startedAt).toISOString()}</time>
  </metadata>
  <trk>
    <name>${escapeXml(activity.title)}</name>
    <type>${activity.sport === 'ride' ? 'cycling' : activity.sport === 'walk' ? 'walking' : 'running'}</type>
    <trkseg>
${trkpts}
    </trkseg>
  </trk>
</gpx>`;
}

function normalizeRouteCoords(
  points: GpsPoint[],
  width: number,
  height: number,
  pad: number
): Array<{ x: number; y: number }> {
  if (points.length === 0) return [];
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);

  const avgLatRad = (((minLat + maxLat) / 2) * Math.PI) / 180;
  const lngScale = Math.cos(avgLatRad);

  const spanX = Math.max(0.0001, (maxLng - minLng) * lngScale);
  const spanY = Math.max(0.0001, maxLat - minLat);
  const availW = width - pad * 2;
  const availH = height - pad * 2;
  const scale = Math.min(availW / spanX, availH / spanY);

  const drawnW = spanX * scale;
  const drawnH = spanY * scale;
  const offsetX = (width - drawnW) / 2;
  const offsetY = (height - drawnH) / 2;

  return points.map((p) => ({
    x: offsetX + (p.lng - minLng) * lngScale * scale,
    y: offsetY + (maxLat - p.lat) * scale
  }));
}

const OfflineRouteSvg: React.FC<{ points: GpsPoint[]; className?: string; stroke?: string }> = ({
  points,
  className = 'h-64 w-full',
  stroke = '#F97316'
}) => {
  const normalized = useMemo(() => normalizeRouteCoords(points, 360, 220, 26), [points]);
  const pathD = useMemo(() => {
    if (normalized.length < 2) return '';
    return normalized
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');
  }, [normalized]);

  const start = normalized[0];
  const end = normalized[normalized.length - 1];

  return (
    <div className={`flex items-center justify-center rounded-2xl bg-slate-950 p-3 ${className}`}>
      {normalized.length < 2 ? (
        <div className="text-center text-xs text-slate-400">
          <MapPin className="mx-auto mb-1.5 h-6 w-6 text-orange-500 opacity-80" />
          <p>Menunggu pergerakan GPS...</p>
          <p className="mt-0.5 text-[10px] text-slate-500">
            Atau tekan "Simulasi" di sekitarmu
          </p>
        </div>
      ) : (
        <svg viewBox="0 0 360 220" className="h-full w-full">
          <path
            d={pathD}
            fill="none"
            stroke={stroke}
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {start && <circle cx={start.x} cy={start.y} r="6" fill="#22c55e" stroke="#fff" strokeWidth="2" />}
          {end && <circle cx={end.x} cy={end.y} r="6" fill="#f43f5e" stroke="#fff" strokeWidth="2" />}
        </svg>
      )}
    </div>
  );
};

const HistoryMiniMap: React.FC<{ points: GpsPoint[]; layer: Exclude<MapLayerId, 'offline'> }> = ({
  points,
  layer
}) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current || points.length < 2) return;
    const map = L.map(ref.current, {
      zoomControl: false,
      attributionControl: false
    });
    const cfg = TILE_LAYERS[layer];
    L.tileLayer(cfg.url, cfg.options).addTo(map);
    const latLngs: Array<[number, number]> = points.map((p) => [p.lat, p.lng]);
    const poly = L.polyline(latLngs, { color: '#F97316', weight: 5, opacity: 0.95 }).addTo(map);
    L.circleMarker(latLngs[0], { radius: 6, color: '#fff', weight: 2, fillColor: '#22c55e', fillOpacity: 1 }).addTo(map);
    L.circleMarker(latLngs[latLngs.length - 1], { radius: 6, color: '#fff', weight: 2, fillColor: '#f43f5e', fillOpacity: 1 }).addTo(map);
    map.fitBounds(poly.getBounds(), { padding: [24, 24] });
    setTimeout(() => map.invalidateSize(), 120);
    return () => {
      map.remove();
    };
  }, [points, layer]);

  return <div ref={ref} className="z-0 h-52 w-full overflow-hidden rounded-2xl bg-slate-100 dark:bg-slate-950" />;
};

export const RunTrackerTool: React.FC<RunTrackerToolProps> = ({
  onContinueToTool,
  onLogActivity
}) => {
  const [store, setStore] = useState<RunStore>(() => {
    const raw = readStorage<Partial<RunStore>>(STORAGE_KEYS.RUNS, {});
    return {
      weeklyGoalKm: typeof raw.weeklyGoalKm === 'number' ? raw.weeklyGoalKm : 15,
      activities: Array.isArray(raw.activities) ? raw.activities : []
    };
  });

  const [tab, setTab] = useState<SubTab>('record');
  const [sport, setSport] = useState<SportType>('run');
  const [mapLayer, setMapLayer] = useState<MapLayerId>('standard');
  const [mapExpanded, setMapExpanded] = useState(false);
  const [autoFollow, setAutoFollow] = useState(true);

  // User real location state (cached in localStorage — NO hardcoded GBK!)
  const [userLoc, setUserLoc] = useState<CachedLoc | null>(() =>
    readStorage<CachedLoc | null>(STORAGE_KEYS.LAST_LOC, null)
  );
  const [locStatus, setLocStatus] = useState<string>('Mencari lokasi GPS kamu...');
  const [isLocating, setIsLocating] = useState(false);

  // Options
  const [voiceCoach, setVoiceCoach] = useState(true);
  const [autoPauseEnabled, setAutoPauseEnabled] = useState(true);
  const [isAutoPaused, setIsAutoPaused] = useState(false);

  // Tracking state
  const [status, setStatus] = useState<'idle' | 'recording' | 'paused'>('idle');
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [points, setPoints] = useState<GpsPoint[]>([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [startedAt, setStartedAt] = useState<string>('');
  const [customTitle, setCustomTitle] = useState<string>('');
  const [lastAccuracy, setLastAccuracy] = useState<number | null>(null);
  const [gpsError, setGpsError] = useState<string>('');
  const [savedToast, setSavedToast] = useState<string>('');
  const [resumePrompt, setResumePrompt] = useState<ActiveCheckpoint | null>(() =>
    readStorage<ActiveCheckpoint | null>(STORAGE_KEYS.RUN_ACTIVE, null)
  );

  // History state
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(store.weeklyGoalKm));
  const [expandedMapId, setExpandedMapId] = useState<string | null>(null);
  const [editingTitleId, setEditingTitleId] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState('');

  // Story Card state
  const [selectedActivityId, setSelectedActivityId] = useState<string>('');
  const [storyTheme, setStoryTheme] = useState<StoryTheme>('transparent');
  const [storyPreviewUrl, setStoryPreviewUrl] = useState<string>('');
  const [storyFile, setStoryFile] = useState<File | null>(null);

  // Refs
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const polylineRef = useRef<L.Polyline | null>(null);
  const startMarkerRef = useRef<L.CircleMarker | null>(null);
  const userMarkerRef = useRef<L.CircleMarker | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);
  const watchIdRef = useRef<string | number | null>(null);
  const demoTimerRef = useRef<number | null>(null);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  const pointsRef = useRef<GpsPoint[]>([]);
  const sportRef = useRef<SportType>('run');
  const autoFollowRef = useRef<boolean>(true);
  const lastMoveTsRef = useRef<number>(Date.now());
  const announcedKmRef = useRef<number>(0);
  const storyCanvasRef = useRef<HTMLCanvasElement>(null);

  pointsRef.current = points;
  sportRef.current = sport;
  autoFollowRef.current = autoFollow;

  useEffect(() => {
    writeStorage(STORAGE_KEYS.RUNS, store);
  }, [store]);

  useEffect(() => {
    if (!selectedActivityId && store.activities.length > 0) {
      setSelectedActivityId(store.activities[0].id);
    }
  }, [store.activities, selectedActivityId]);

  const updateUserLocationMarker = (loc: CachedLoc, flyTo = false, zoom = 17) => {
    const map = mapRef.current;
    if (!map) return;
    const latLng: [number, number] = [loc.lat, loc.lng];

    if (!accuracyCircleRef.current) {
      accuracyCircleRef.current = L.circle(latLng, {
        radius: Math.max(8, Math.min(200, loc.acc || 20)),
        color: '#3B82F6',
        weight: 1,
        fillColor: '#3B82F6',
        fillOpacity: 0.14
      }).addTo(map);
    } else {
      accuracyCircleRef.current.setLatLng(latLng);
      accuracyCircleRef.current.setRadius(Math.max(8, Math.min(200, loc.acc || 20)));
    }

    if (!userMarkerRef.current) {
      userMarkerRef.current = L.circleMarker(latLng, {
        radius: 8,
        color: '#FFFFFF',
        weight: 3,
        fillColor: '#2563EB',
        fillOpacity: 1
      }).addTo(map);
    } else {
      userMarkerRef.current.setLatLng(latLng);
    }

    if (flyTo) {
      map.flyTo(latLng, zoom, { duration: 0.9 });
    }
  };

  // Fetch user's real GPS position immediately on open or when tapping Recenter
  const locateMyPosition = async (flyTo = true) => {
    setIsLocating(true);
    setLocStatus('Mencari lokasi GPS kamu...');
    setGpsError('');
    const opts = { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 };

    const handleSuccess = (lat: number, lng: number, acc?: number) => {
      const next: CachedLoc = { lat, lng, acc };
      setUserLoc(next);
      writeStorage(STORAGE_KEYS.LAST_LOC, next);
      if (typeof acc === 'number') setLastAccuracy(Math.round(acc));
      setLocStatus(typeof acc === 'number' ? `Lokasi ditemukan (±${Math.round(acc)}m)` : 'Lokasi ditemukan');
      updateUserLocationMarker(next, flyTo, 17);
      setIsLocating(false);
    };

    try {
      if (isNativeAndroid()) {
        const perm = await Geolocation.requestPermissions();
        if (perm.location === 'denied' && perm.coarseLocation === 'denied') {
          setGpsError('Izin lokasi ditolak. Aktifkan izin Lokasi untuk aplikasi Aura di Pengaturan HP.');
          setLocStatus('Izin lokasi ditolak');
          setIsLocating(false);
          return;
        }
        const pos = await Geolocation.getCurrentPosition(opts);
        handleSuccess(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
      } else if (navigator.geolocation) {
        await new Promise<void>((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              handleSuccess(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
              resolve();
            },
            () => {
              setLocStatus('GPS belum terkunci — aktifkan lokasi HP');
              setIsLocating(false);
              resolve();
            },
            opts
          );
        });
      } else {
        setLocStatus('Browser tidak mendukung GPS');
        setIsLocating(false);
      }
    } catch {
      setLocStatus('Gagal mengunci GPS — pastikan di area terbuka');
      setIsLocating(false);
    }
  };

  // Auto-locate on mount so map goes straight to user's home/area
  useEffect(() => {
    void locateMyPosition(true);
  }, []);

  // Init / Destroy Leaflet map (neutral Indonesia view ONLY if no cached location yet)
  useEffect(() => {
    if (tab !== 'record' || mapLayer === 'offline') {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        tileLayerRef.current = null;
        polylineRef.current = null;
        startMarkerRef.current = null;
        userMarkerRef.current = null;
        accuracyCircleRef.current = null;
      }
      return;
    }
    if (!mapContainerRef.current || mapRef.current) return;

    const latestPt = pointsRef.current[pointsRef.current.length - 1];
    const cached = readStorage<CachedLoc | null>(STORAGE_KEYS.LAST_LOC, null);
    const hasKnown = Boolean(latestPt || cached);
    const initialCenter: [number, number] = latestPt
      ? [latestPt.lat, latestPt.lng]
      : cached
      ? [cached.lat, cached.lng]
      : [-2.5, 118.0];
    const initialZoom = hasKnown ? 17 : 5;

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: initialZoom,
      zoomControl: false,
      attributionControl: false
    });

    const cfg = TILE_LAYERS[mapLayer];
    tileLayerRef.current = L.tileLayer(cfg.url, cfg.options).addTo(map);

    polylineRef.current = L.polyline([], {
      color: '#F97316',
      weight: 5,
      opacity: 0.96,
      lineCap: 'round',
      lineJoin: 'round'
    }).addTo(map);

    map.on('dragstart', () => {
      setAutoFollow(false);
    });

    mapRef.current = map;

    if (cached && !latestPt) {
      updateUserLocationMarker(cached, false);
    }

    setTimeout(() => map.invalidateSize(), 160);

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      polylineRef.current = null;
      startMarkerRef.current = null;
      userMarkerRef.current = null;
      accuracyCircleRef.current = null;
    };
  }, [tab, mapLayer === 'offline']);

  // Hot-swap Leaflet tile layer when switching Standar / Satelit / Gelap
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mapLayer === 'offline') return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const cfg = TILE_LAYERS[mapLayer];
    tileLayerRef.current = L.tileLayer(cfg.url, cfg.options).addTo(map);
    tileLayerRef.current.bringToBack();
  }, [mapLayer]);

  // Resize Leaflet smoothly when expanding/collapsing map
  useEffect(() => {
    if (mapRef.current) {
      setTimeout(() => mapRef.current?.invalidateSize(), 220);
    }
  }, [mapExpanded]);

  // Live timer + auto-pause detection
  useEffect(() => {
    if (status !== 'recording') {
      setIsAutoPaused(false);
      return;
    }
    const id = window.setInterval(() => {
      if (autoPauseEnabled && !isDemoMode && pointsRef.current.length > 1) {
        const idleMs = Date.now() - lastMoveTsRef.current;
        if (idleMs > 10000) {
          setIsAutoPaused(true);
          return;
        }
      }
      setIsAutoPaused(false);
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [status, autoPauseEnabled, isDemoMode]);

  // Auto-checkpoint active session to localStorage
  useEffect(() => {
    if ((status === 'recording' || status === 'paused') && points.length > 0 && !isDemoMode) {
      const checkpoint: ActiveCheckpoint = {
        sport,
        startedAt: startedAt || new Date().toISOString(),
        elapsedSec,
        points
      };
      writeStorage(STORAGE_KEYS.RUN_ACTIVE, checkpoint);
    }
  }, [points, elapsedSec, status, sport, startedAt, isDemoMode]);

  // Sync GPS points onto Leaflet map
  useEffect(() => {
    const map = mapRef.current;
    const poly = polylineRef.current;
    if (!map || !poly) return;

    const latLngs: Array<[number, number]> = points.map((p) => [p.lat, p.lng]);
    poly.setLatLngs(latLngs);

    if (latLngs.length > 0) {
      const first = latLngs[0];
      const last = latLngs[latLngs.length - 1];

      if (!startMarkerRef.current) {
        startMarkerRef.current = L.circleMarker(first, {
          radius: 7,
          color: '#FFFFFF',
          weight: 2,
          fillColor: '#22C55E',
          fillOpacity: 1
        }).addTo(map);
      } else {
        startMarkerRef.current.setLatLng(first);
      }

      updateUserLocationMarker(
        { lat: last[0], lng: last[1], acc: points[points.length - 1].acc },
        autoFollowRef.current,
        Math.max(map.getZoom(), 16)
      );
    }
  }, [points, tab, mapLayer]);

  const liveStats = useMemo(() => {
    const { distanceMeters, splits, elevationGainM, maxSpeedKmh, livePaceSecPerKm } =
      computeTelemetry(points);
    const distKm = distanceMeters / 1000;
    const avgPaceSecPerKm = distKm > 0.02 ? elapsedSec / distKm : 0;
    const avgSpeedKmh = elapsedSec > 0 ? distKm / (elapsedSec / 3600) : 0;
    const calories = Math.round(distKm * SPORT_META[sport].calPerKm);
    return {
      distanceMeters,
      distKm,
      splits,
      elevationGainM,
      maxSpeedKmh,
      livePaceSecPerKm,
      avgPaceSecPerKm,
      avgSpeedKmh,
      calories
    };
  }, [points, elapsedSec, sport]);

  // Voice Coach announcement per completed kilometer split
  useEffect(() => {
    if (status !== 'recording' || !voiceCoach) return;
    const completed = liveStats.splits.length;
    if (completed > announcedKmRef.current) {
      const latest = liveStats.splits[completed - 1];
      announcedKmRef.current = completed;
      const mins = Math.floor(latest.paceSec / 60);
      const secs = latest.paceSec % 60;
      void hapticTap('medium');
      speakIndonesian(
        `Kilometer ${latest.km} selesai. Pace ${mins} menit ${secs} detik per kilometer.`
      );
    }
  }, [liveStats.splits, status, voiceCoach]);

  // Cleanup GPS watch, demo interval & wake lock on unmount
  useEffect(() => {
    return () => {
      stopGpsWatch();
      if (demoTimerRef.current !== null) {
        window.clearInterval(demoTimerRef.current);
      }
      void releaseWakeLock();
    };
  }, []);

  const requestWakeLock = async () => {
    try {
      const nav = navigator as unknown as {
        wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
      };
      if (nav.wakeLock) {
        wakeLockRef.current = await nav.wakeLock.request('screen');
      }
    } catch {
      // Optional
    }
  };

  const releaseWakeLock = async () => {
    try {
      await wakeLockRef.current?.release();
      wakeLockRef.current = null;
    } catch {
      // Optional
    }
  };

  const stopGpsWatch = () => {
    const wid = watchIdRef.current;
    watchIdRef.current = null;
    if (wid === null) return;
    if (isNativeAndroid() && typeof wid === 'string') {
      Geolocation.clearWatch({ id: wid }).catch(() => {});
    } else if (typeof wid === 'number' && navigator.geolocation) {
      navigator.geolocation.clearWatch(wid);
    }
  };

  const acceptNewPoint = (pt: GpsPoint) => {
    if (typeof pt.acc === 'number') {
      setLastAccuracy(Math.round(pt.acc));
    }

    setUserLoc({ lat: pt.lat, lng: pt.lng, acc: pt.acc });
    writeStorage(STORAGE_KEYS.LAST_LOC, { lat: pt.lat, lng: pt.lng, acc: pt.acc });

    setPoints((prev) => {
      if (prev.length === 0) {
        lastMoveTsRef.current = Date.now();
        return [pt];
      }
      if (typeof pt.acc === 'number' && pt.acc > 45) return prev;
      const last = prev[prev.length - 1];
      const dist = haversineMeters(last, pt);
      if (dist < 3) return prev;
      const dtSec = Math.max(0.5, (pt.ts - last.ts) / 1000);
      const speedMs = dist / dtSec;
      if (speedMs > SPORT_META[sportRef.current].maxSpeedMs) return prev;
      lastMoveTsRef.current = Date.now();
      setIsAutoPaused(false);
      return [...prev, pt];
    });
  };

  const startGpsWatch = async () => {
    setGpsError('');
    const opts = { enableHighAccuracy: true, timeout: 15000, maximumAge: 1000 };

    if (isNativeAndroid()) {
      try {
        const perm = await Geolocation.requestPermissions();
        if (perm.location === 'denied' && perm.coarseLocation === 'denied') {
          setGpsError('Izin lokasi ditolak. Aktifkan izin Lokasi di Pengaturan Android untuk Aura.');
          return false;
        }
        const id = await Geolocation.watchPosition(opts, (pos, err) => {
          if (err) {
            setGpsError('Sinyal GPS belum terkunci. Pastikan GPS HP aktif & di area terbuka.');
            return;
          }
          if (pos) {
            setGpsError('');
            acceptNewPoint({
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              alt: pos.coords.altitude,
              acc: pos.coords.accuracy,
              ts: pos.timestamp || Date.now()
            });
          }
        });
        watchIdRef.current = id;
        return true;
      } catch {
        setGpsError('Gagal mengakses GPS native. Pastikan layanan lokasi HP aktif.');
        return false;
      }
    } else {
      if (!navigator.geolocation) {
        setGpsError('Browser ini tidak mendukung GPS. Gunakan Simulasi Rute untuk mencoba.');
        return false;
      }
      const id = navigator.geolocation.watchPosition(
        (pos) => {
          setGpsError('');
          acceptNewPoint({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            alt: pos.coords.altitude,
            acc: pos.coords.accuracy,
            ts: pos.timestamp || Date.now()
          });
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            setGpsError('Izin lokasi ditolak di browser. Aktifkan lokasi atau coba Simulasi Rute.');
          } else {
            setGpsError('Mencari sinyal GPS... pastikan di area terbuka atau coba Simulasi Rute.');
          }
        },
        opts
      );
      watchIdRef.current = id;
      return true;
    }
  };

  const handleStart = async () => {
    void hapticTap('medium');
    setSavedToast('');
    setResumePrompt(null);
    setIsDemoMode(false);
    setAutoFollow(true);
    announcedKmRef.current = 0;
    lastMoveTsRef.current = Date.now();
    setPoints([]);
    setElapsedSec(0);
    setStartedAt(new Date().toISOString());
    setStatus('recording');
    if (voiceCoach) {
      speakIndonesian(`Tracking ${SPORT_META[sport].label} dimulai.`);
    }
    await requestWakeLock();
    await startGpsWatch();
  };

  const handleResumeCheckpoint = async () => {
    if (!resumePrompt) return;
    void hapticTap('light');
    setSport(resumePrompt.sport);
    setPoints(resumePrompt.points);
    setElapsedSec(resumePrompt.elapsedSec);
    setStartedAt(resumePrompt.startedAt);
    setResumePrompt(null);
    setIsDemoMode(false);
    setAutoFollow(true);
    lastMoveTsRef.current = Date.now();
    setStatus('recording');
    await requestWakeLock();
    await startGpsWatch();
  };

  const handleDiscardCheckpoint = () => {
    setResumePrompt(null);
    localStorage.removeItem(STORAGE_KEYS.RUN_ACTIVE);
  };

  const handlePause = () => {
    void hapticTap('light');
    stopGpsWatch();
    if (demoTimerRef.current !== null) {
      window.clearInterval(demoTimerRef.current);
      demoTimerRef.current = null;
    }
    void releaseWakeLock();
    setStatus('paused');
  };

  const handleResume = async () => {
    void hapticTap('light');
    lastMoveTsRef.current = Date.now();
    setStatus('recording');
    await requestWakeLock();
    if (!isDemoMode) {
      await startGpsWatch();
    }
  };

  const handleSimulateDemo = () => {
    void hapticTap('light');
    stopGpsWatch();
    if (demoTimerRef.current !== null) window.clearInterval(demoTimerRef.current);
    setGpsError('');
    setSavedToast('');
    setResumePrompt(null);
    setIsDemoMode(true);
    setAutoFollow(true);
    announcedKmRef.current = 0;
    setPoints([]);
    setElapsedSec(0);
    setStartedAt(new Date().toISOString());
    setStatus('recording');

    // Center demo loop directly on user's real/cached GPS position!
    const baseLat = userLoc?.lat ?? -6.2;
    const baseLng = userLoc?.lng ?? 106.8166;
    const demoPoints = generateLoopAround(baseLat, baseLng);
    let idx = 0;
    setPoints([demoPoints[0]]);
    setLastAccuracy(6);
    idx = 1;

    demoTimerRef.current = window.setInterval(() => {
      if (idx >= demoPoints.length) {
        if (demoTimerRef.current !== null) {
          window.clearInterval(demoTimerRef.current);
          demoTimerRef.current = null;
        }
        setStatus('paused');
        return;
      }
      const p = demoPoints[idx++];
      setPoints((prev) => [...prev, p]);
      setElapsedSec((prev) => prev + 14);
    }, 350);
  };

  const handleCancel = () => {
    void hapticTap('medium');
    stopGpsWatch();
    if (demoTimerRef.current !== null) {
      window.clearInterval(demoTimerRef.current);
      demoTimerRef.current = null;
    }
    void releaseWakeLock();
    localStorage.removeItem(STORAGE_KEYS.RUN_ACTIVE);
    setStatus('idle');
    setIsDemoMode(false);
    setPoints([]);
    setElapsedSec(0);
    setGpsError('');
    setIsAutoPaused(false);
  };

  const handleFinishAndSave = () => {
    void hapticTap('heavy');
    stopGpsWatch();
    if (demoTimerRef.current !== null) {
      window.clearInterval(demoTimerRef.current);
      demoTimerRef.current = null;
    }
    void releaseWakeLock();
    localStorage.removeItem(STORAGE_KEYS.RUN_ACTIVE);

    if (points.length < 2) {
      setGpsError('Belum ada cukup titik GPS untuk disimpan.');
      setStatus('idle');
      return;
    }

    const now = new Date();
    const hour = now.getHours();
    const timeLabel = hour < 11 ? 'Pagi' : hour < 15 ? 'Siang' : hour < 18 ? 'Sore' : 'Malam';
    const defaultTitle = `${SPORT_META[sport].label} ${timeLabel}${isDemoMode ? ' (Simulasi)' : ''}`;
    const activity: RunActivity = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sport,
      title: customTitle.trim() || defaultTitle,
      startedAt: startedAt || now.toISOString(),
      durationSec: Math.max(1, elapsedSec),
      distanceMeters: liveStats.distanceMeters,
      avgPaceSecPerKm: liveStats.avgPaceSecPerKm,
      avgSpeedKmh: liveStats.avgSpeedKmh,
      maxSpeedKmh: liveStats.maxSpeedKmh,
      elevationGainM: liveStats.elevationGainM,
      calories: liveStats.calories,
      splits: liveStats.splits,
      points
    };

    setStore((prev) => ({
      ...prev,
      activities: [activity, ...prev.activities]
    }));
    setSelectedActivityId(activity.id);
    setCustomTitle('');
    setStatus('idle');
    setIsDemoMode(false);
    setPoints([]);
    setElapsedSec(0);
    setSavedToast(
      `Aktivitas "${activity.title}" (${(activity.distanceMeters / 1000).toFixed(2)} km) tersimpan!`
    );
    if (voiceCoach) {
      speakIndonesian(
        `Selesai! Total jarak ${(activity.distanceMeters / 1000).toFixed(2)} kilometer.`
      );
    }
    onLogActivity('Simpan Aura Run GPS', activity.title);
    setTab('story');
  };

  const handleSaveEditedTitle = (id: string) => {
    const trimmed = titleDraft.trim();
    if (!trimmed) {
      setEditingTitleId(null);
      return;
    }
    setStore((prev) => ({
      ...prev,
      activities: prev.activities.map((a) => (a.id === id ? { ...a, title: trimmed } : a))
    }));
    setEditingTitleId(null);
  };

  const handleDeleteActivity = (id: string) => {
    void hapticTap('light');
    setStore((prev) => {
      const next = prev.activities.filter((a) => a.id !== id);
      if (selectedActivityId === id) {
        setSelectedActivityId(next[0]?.id || '');
      }
      return { ...prev, activities: next };
    });
  };

  const handleExportGpx = (activity: RunActivity) => {
    const xml = buildGpxXml(activity);
    const blob = new Blob([xml], { type: 'application/gpx+xml' });
    const slug = activity.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadBlob(blob, `aura-${slug}.gpx`);
    onLogActivity('Export GPX Aura Run', `${slug}.gpx`);
  };

  const weeklyMetrics = useMemo(() => {
    const sevenDaysAgo = Date.now() - 7 * 86400000;
    const weekKm = store.activities
      .filter((a) => new Date(a.startedAt).getTime() >= sevenDaysAgo)
      .reduce((s, a) => s + a.distanceMeters / 1000, 0);
    const longestKm = store.activities.reduce(
      (max, a) => Math.max(max, a.distanceMeters / 1000),
      0
    );
    const bestPace = store.activities
      .filter((a) => a.distanceMeters >= 500 && a.avgPaceSecPerKm > 0)
      .reduce((min, a) => (min === 0 || a.avgPaceSecPerKm < min ? a.avgPaceSecPerKm : min), 0);
    const pct =
      store.weeklyGoalKm > 0 ? Math.min(100, Math.round((weekKm / store.weeklyGoalKm) * 100)) : 0;
    return { weekKm, longestKm, bestPace, pct };
  }, [store]);

  const activeStoryActivity =
    store.activities.find((a) => a.id === selectedActivityId) || store.activities[0] || null;

  // Render 1080x1920 Strava-style Story Card canvas
  useEffect(() => {
    if (tab !== 'story' || !activeStoryActivity) return;
    const canvas = storyCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1080;
    const H = 1920;
    canvas.width = W;
    canvas.height = H;
    ctx.clearRect(0, 0, W, H);

    if (storyTheme === 'dark') {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, '#090D16');
      grad.addColorStop(0.5, '#111827');
      grad.addColorStop(1, '#1E1B4B');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    } else if (storyTheme === 'sunset') {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, '#431407');
      grad.addColorStop(0.45, '#C2410C');
      grad.addColorStop(1, '#BE123C');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    const accentColor = storyTheme === 'sunset' ? '#FDE68A' : '#F97316';
    const textMain = '#FFFFFF';
    const textMuted =
      storyTheme === 'transparent' ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.68)';

    if (storyTheme === 'transparent') {
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 18;
    } else {
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = accentColor;
    ctx.font = '800 34px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('AURA RUN  •  BY JUXXX', W / 2, 230);

    ctx.fillStyle = textMain;
    ctx.font = '800 60px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(activeStoryActivity.title.toUpperCase(), W / 2, 325);

    const dateStr = new Date(activeStoryActivity.startedAt).toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
    ctx.fillStyle = textMuted;
    ctx.font = '600 34px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(dateStr, W / 2, 385);

    const routePts = normalizeRouteCoords(activeStoryActivity.points, 820, 620, 50);
    if (routePts.length >= 2) {
      ctx.save();
      ctx.translate((W - 820) / 2, 470);
      ctx.shadowColor = accentColor;
      ctx.shadowBlur = 26;
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      routePts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 5;
      ctx.stroke();

      const st = routePts[0];
      const en = routePts[routePts.length - 1];
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.arc(st.x, st.y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.arc(en.x, en.y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = textMuted;
    ctx.font = '700 34px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('JARAK TEMPUH', W / 2, 1210);

    ctx.fillStyle = textMain;
    ctx.font = '800 175px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(`${(activeStoryActivity.distanceMeters / 1000).toFixed(2)}`, W / 2, 1375);

    ctx.fillStyle = accentColor;
    ctx.font = '800 52px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('KILOMETER', W / 2, 1440);

    const stats = [
      { label: 'WAKTU', value: formatDuration(activeStoryActivity.durationSec) },
      { label: 'PACE /KM', value: formatPace(activeStoryActivity.avgPaceSecPerKm) },
      { label: 'KALORI', value: `${activeStoryActivity.calories} kcal` }
    ];

    const colW = W / 3;
    stats.forEach((st, idx) => {
      const cx = colW * idx + colW / 2;
      ctx.fillStyle = textMuted;
      ctx.font = '700 30px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(st.label, cx, 1595);

      ctx.fillStyle = textMain;
      ctx.font = '800 58px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(st.value, cx, 1665);
    });

    const elevLabel =
      typeof activeStoryActivity.elevationGainM === 'number' &&
      activeStoryActivity.elevationGainM > 0
        ? `  •  +${activeStoryActivity.elevationGainM}m ELEV`
        : '';
    ctx.fillStyle = textMuted;
    ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(
      SPORT_META[activeStoryActivity.sport].label.toUpperCase() +
        elevLabel +
        '  •  100% LOCAL GPS',
      W / 2,
      1805
    );

    const url = canvas.toDataURL('image/png');
    setStoryPreviewUrl(url);
    dataUrlToFile(
      url,
      `aura-story-${(activeStoryActivity.distanceMeters / 1000).toFixed(2)}km.png`,
      'image/png'
    ).then(setStoryFile);
  }, [tab, activeStoryActivity, storyTheme]);

  return (
    <div className="space-y-5">
      {/* Top Sub Tabs */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'record', label: 'Rekam Live', icon: <MapPin className="h-4 w-4" /> },
            {
              id: 'history',
              label: `Riwayat (${store.activities.length})`,
              icon: <Trophy className="h-4 w-4" />
            },
            { id: 'story', label: 'Kartu Story', icon: <Share2 className="h-4 w-4" /> }
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition ${
              tab === t.id
                ? 'bg-gradient-to-r from-orange-500 to-rose-600 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {savedToast && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedToast}</span>
        </div>
      )}

      {/* ==================== TAB 1: RECORD LIVE ==================== */}
      {tab === 'record' && (
        <div className="space-y-4">
          {/* Resume checkpoint alert */}
          {resumePrompt && status === 'idle' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs dark:border-amber-500/40 dark:bg-amber-950/30">
              <div>
                <p className="font-extrabold text-amber-900 dark:text-amber-200">
                  Sesi belum selesai ditemukan
                </p>
                <p className="text-amber-700 dark:text-amber-300">
                  {SPORT_META[resumePrompt.sport].label} • {formatDuration(resumePrompt.elapsedSec)} •{' '}
                  {resumePrompt.points.length} titik GPS
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleResumeCheckpoint}
                  className="rounded-xl bg-amber-600 px-3.5 py-2 font-bold text-white"
                >
                  Lanjutkan
                </button>
                <button
                  type="button"
                  onClick={handleDiscardCheckpoint}
                  className="rounded-xl border border-amber-300 bg-white px-3 py-2 font-bold text-amber-800 dark:bg-slate-900 dark:text-amber-300"
                >
                  Buang
                </button>
              </div>
            </div>
          )}

          {/* Sport Picker + Voice Coach & Auto-Pause */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {(['run', 'walk', 'ride'] as SportType[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={status !== 'idle'}
                  onClick={() => setSport(s)}
                  className={`inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-bold transition disabled:opacity-60 ${
                    sport === s
                      ? 'bg-slate-900 text-white shadow-sm dark:bg-orange-500'
                      : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {SPORT_META[s].icon}
                  <span>{SPORT_META[s].label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setVoiceCoach((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-2 text-[11px] font-bold ${
                  voiceCoach
                    ? 'border-orange-300 bg-orange-50 text-orange-700 dark:border-orange-500/40 dark:bg-orange-950/40 dark:text-orange-300'
                    : 'border-slate-200 bg-white text-slate-500 dark:border-slate-800 dark:bg-slate-900'
                }`}
                title="Voice Coach Bahasa Indonesia tiap KM"
              >
                {voiceCoach ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                <span>Suara</span>
              </button>

              <button
                type="button"
                onClick={() => setAutoPauseEnabled((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-2 text-[11px] font-bold ${
                  autoPauseEnabled
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'border-slate-200 bg-white text-slate-500 dark:border-slate-800 dark:bg-slate-900'
                }`}
                title="Otomatis jeda timer saat berhenti > 10 detik"
              >
                <span>Auto-Pause</span>
              </button>
            </div>
          </div>

          {/* Map Layer Switcher */}
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
            {(
              [
                { id: 'standard', label: 'Standar' },
                { id: 'satellite', label: 'Satelit' },
                { id: 'dark', label: 'Gelap' },
                { id: 'offline', label: 'Offline' }
              ] as const
            ).map((layer) => (
              <button
                key={layer.id}
                type="button"
                onClick={() => setMapLayer(layer.id)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-[11px] font-bold transition ${
                  mapLayer === layer.id
                    ? 'bg-orange-500 text-white shadow-2xs'
                    : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {layer.label}
              </button>
            ))}
          </div>

          {/* Interactive Map / Offline Track Canvas */}
          <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-2 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            {mapLayer !== 'offline' ? (
              <div
                ref={mapContainerRef}
                className={`z-0 w-full overflow-hidden rounded-2xl bg-slate-100 transition-all duration-200 dark:bg-slate-950 ${
                  mapExpanded ? 'h-[62vh]' : 'h-72 sm:h-80'
                }`}
              />
            ) : (
              <OfflineRouteSvg
                points={points}
                className={`w-full transition-all duration-200 ${
                  mapExpanded ? 'h-[62vh]' : 'h-72 sm:h-80'
                }`}
              />
            )}

            {/* Floating GPS status badge */}
            <div className="pointer-events-none absolute left-4 top-4 z-[400] inline-flex max-w-[70%] items-center gap-1.5 rounded-full bg-slate-950/80 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur-sm">
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  isAutoPaused
                    ? 'bg-amber-400'
                    : status === 'recording'
                    ? 'animate-pulse bg-emerald-400'
                    : status === 'paused'
                    ? 'bg-amber-400'
                    : userLoc
                    ? 'bg-sky-400'
                    : 'animate-pulse bg-slate-400'
                }`}
              />
              <span className="truncate">
                {isDemoMode
                  ? 'Simulasi di Lokasimu'
                  : isAutoPaused
                  ? 'Auto-Pause (Berhenti)'
                  : status === 'recording'
                  ? lastAccuracy !== null
                    ? `Merekam • ±${lastAccuracy}m`
                    : 'Merekam GPS...'
                  : locStatus}
              </span>
            </div>

            {/* Floating Map Controls (Bottom Right) */}
            <div className="absolute bottom-4 right-4 z-[400] flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setMapExpanded((v) => !v)}
                className="flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200/80 bg-white/95 text-slate-800 shadow-md backdrop-blur-sm active:scale-95 dark:border-slate-700 dark:bg-slate-900/95 dark:text-white"
                title={mapExpanded ? 'Perkecil Peta' : 'Perbesar Peta'}
              >
                {mapExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  void hapticTap('light');
                  setAutoFollow(true);
                  void locateMyPosition(true);
                }}
                className={`flex h-10 w-10 items-center justify-center rounded-2xl border shadow-md backdrop-blur-sm active:scale-95 ${
                  autoFollow
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : 'border-slate-200/80 bg-white/95 text-slate-800 dark:border-slate-700 dark:bg-slate-900/95 dark:text-white'
                }`}
                title="Pusatkan ke Lokasiku"
              >
                <Crosshair className={`h-4 w-4 ${isLocating ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {gpsError && (
            <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{gpsError}</span>
            </div>
          )}

          {/* Live Metrics Card */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-2xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="col-span-2 rounded-2xl bg-gradient-to-br from-orange-500 to-rose-600 p-4 text-center text-white sm:col-span-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-orange-100">
                  Jarak Tempuh
                </p>
                <p className="mt-1 font-mono text-4xl font-extrabold">
                  {liveStats.distKm.toFixed(2)}
                </p>
                <p className="text-[11px] font-bold text-orange-100">kilometer</p>
              </div>
              <div className="flex flex-col items-center justify-center rounded-2xl bg-slate-50 p-3 dark:bg-slate-950/60">
                <p className="text-[11px] font-bold text-slate-500">Durasi</p>
                <p className="mt-1 font-mono text-2xl font-extrabold text-slate-900 dark:text-white">
                  {formatDuration(elapsedSec)}
                </p>
              </div>
              <div className="flex flex-col items-center justify-center rounded-2xl bg-slate-50 p-3 dark:bg-slate-950/60">
                <p className="text-[11px] font-bold text-slate-500">Pace Rata-rata</p>
                <p className="mt-1 font-mono text-2xl font-extrabold text-slate-900 dark:text-white">
                  {formatPace(liveStats.avgPaceSecPerKm)}
                </p>
                <p className="text-[10px] text-slate-400">
                  Live: {formatPace(liveStats.livePaceSecPerKm)}
                </p>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
              <div className="rounded-xl border border-slate-100 px-1 py-2 dark:border-slate-800">
                <span className="block text-[10px] text-slate-400">Kecepatan</span>
                <strong className="font-mono text-[11px] text-slate-800 sm:text-xs dark:text-slate-100">
                  {liveStats.avgSpeedKmh.toFixed(1)}
                </strong>
              </div>
              <div className="rounded-xl border border-slate-100 px-1 py-2 dark:border-slate-800">
                <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-400">
                  <Gauge className="h-2.5 w-2.5" /> Maks
                </span>
                <strong className="block font-mono text-[11px] text-slate-800 sm:text-xs dark:text-slate-100">
                  {liveStats.maxSpeedKmh.toFixed(1)}
                </strong>
              </div>
              <div className="rounded-xl border border-slate-100 px-1 py-2 dark:border-slate-800">
                <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-400">
                  <Mountain className="h-2.5 w-2.5" /> Elev
                </span>
                <strong className="block font-mono text-[11px] text-slate-800 sm:text-xs dark:text-slate-100">
                  +{liveStats.elevationGainM}m
                </strong>
              </div>
              <div className="rounded-xl border border-slate-100 px-1 py-2 dark:border-slate-800">
                <span className="block text-[10px] text-slate-400">Kalori</span>
                <strong className="font-mono text-[11px] text-slate-800 sm:text-xs dark:text-slate-100">
                  {liveStats.calories}
                </strong>
              </div>
            </div>

            {/* Optional custom title while recording/paused */}
            {status !== 'idle' && (
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Nama aktivitas opsional (misal: Lari Sore Komplek)..."
                className="mt-4 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-orange-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            )}

            {/* Action Buttons */}
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              {status === 'idle' && (
                <>
                  <button
                    type="button"
                    onClick={handleStart}
                    className="inline-flex min-w-[160px] flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 to-rose-600 px-6 py-3.5 text-sm font-extrabold text-white shadow-md shadow-orange-500/25 hover:opacity-95"
                  >
                    <Play className="h-5 w-5 fill-current" />
                    <span>Mulai {SPORT_META[sport].label}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSimulateDemo}
                    className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-xs font-bold text-slate-700 hover:border-orange-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Sparkles className="h-4 w-4 text-orange-500" />
                    <span>Simulasi</span>
                  </button>
                </>
              )}

              {status === 'recording' && (
                <>
                  <button
                    type="button"
                    onClick={handlePause}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 py-3.5 text-sm font-extrabold text-white shadow-sm"
                  >
                    <Pause className="h-5 w-5" />
                    <span>Jeda</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleFinishAndSave}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3.5 text-sm font-extrabold text-white shadow-sm"
                  >
                    <Flag className="h-4 w-4" />
                    <span>Selesai & Simpan</span>
                  </button>
                </>
              )}

              {status === 'paused' && (
                <>
                  <button
                    type="button"
                    onClick={handleResume}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-orange-500 px-5 py-3.5 text-sm font-extrabold text-white"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Lanjut</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleFinishAndSave}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3.5 text-sm font-extrabold text-white"
                  >
                    <Square className="h-4 w-4 fill-current" />
                    <span>Simpan</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="inline-flex items-center justify-center gap-1 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-xs font-bold text-rose-600 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Batal</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: HISTORY & WEEKLY GOAL ==================== */}
      {tab === 'history' && (
        <div className="space-y-5">
          <div className="rounded-3xl bg-gradient-to-br from-orange-500 via-rose-500 to-pink-600 p-6 text-white shadow-md">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-orange-100">
                  Target Mingguan (7 Hari Terakhir)
                </p>
                <p className="mt-1 text-3xl font-extrabold">
                  {weeklyMetrics.weekKm.toFixed(2)}{' '}
                  <span className="text-base font-bold text-orange-100">
                    / {store.weeklyGoalKm} km
                  </span>
                </p>
              </div>
              {!editingGoal ? (
                <button
                  type="button"
                  onClick={() => {
                    setGoalDraft(String(store.weeklyGoalKm));
                    setEditingGoal(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-white/20 px-3 py-1.5 text-xs font-bold backdrop-blur-sm"
                >
                  <Pencil className="h-3.5 w-3.5" /> Ubah Target
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    value={goalDraft}
                    onChange={(e) => setGoalDraft(e.target.value)}
                    className="w-20 rounded-xl bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = Math.max(1, Number(goalDraft) || 15);
                      setStore((p) => ({ ...p, weeklyGoalKm: val }));
                      setEditingGoal(false);
                    }}
                    className="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    OK
                  </button>
                </div>
              )}
            </div>
            <div className="mt-4 h-3 overflow-hidden rounded-full bg-black/20">
              <div
                className="h-full rounded-full bg-white transition-all"
                style={{ width: `${weeklyMetrics.pct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 text-center dark:border-slate-800 dark:bg-slate-900">
              <Trophy className="mx-auto h-4 w-4 text-amber-500" />
              <p className="mt-1 text-[10px] font-bold text-slate-500">Terjauh</p>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                {weeklyMetrics.longestKm.toFixed(2)} km
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 text-center dark:border-slate-800 dark:bg-slate-900">
              <Flame className="mx-auto h-4 w-4 text-orange-500" />
              <p className="mt-1 text-[10px] font-bold text-slate-500">Pace Terbaik</p>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                {weeklyMetrics.bestPace > 0 ? formatPace(weeklyMetrics.bestPace) : '--:--'}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 text-center dark:border-slate-800 dark:bg-slate-900">
              <Footprints className="mx-auto h-4 w-4 text-rose-500" />
              <p className="mt-1 text-[10px] font-bold text-slate-500">Total Sesi</p>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                {store.activities.length}
              </p>
            </div>
          </div>

          {store.activities.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white/70 p-10 text-center dark:border-slate-700 dark:bg-slate-900/40">
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                Belum ada aktivitas tersimpan
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Buka tab Rekam Live lalu tekan Mulai atau Simulasi.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {store.activities.map((act) => {
                const isExpanded = expandedMapId === act.id;
                const isEditingTitle = editingTitleId === act.id;
                return (
                  <div
                    key={act.id}
                    className="min-w-0 space-y-3 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                      <OfflineRouteSvg points={act.points} className="h-32 w-full shrink-0 sm:w-44" />
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-0.5 text-[10px] font-extrabold text-orange-700 dark:bg-orange-950/60 dark:text-orange-300">
                              {SPORT_META[act.sport].icon}
                              {SPORT_META[act.sport].label}
                            </span>

                            {isEditingTitle ? (
                              <div className="mt-1.5 flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={titleDraft}
                                  onChange={(e) => setTitleDraft(e.target.value)}
                                  className="min-w-0 flex-1 rounded-lg border border-orange-400 bg-slate-50 px-2.5 py-1 text-xs font-bold dark:bg-slate-800 dark:text-white"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveEditedTitle(act.id)}
                                  className="rounded-lg bg-orange-500 p-1.5 text-white"
                                >
                                  <Save className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingTitleId(null)}
                                  className="rounded-lg bg-slate-200 p-1.5 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="mt-1 flex items-center gap-1.5">
                                <h3 className="truncate text-base font-extrabold text-slate-900 dark:text-white">
                                  {act.title}
                                </h3>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingTitleId(act.id);
                                    setTitleDraft(act.title);
                                  }}
                                  className="shrink-0 rounded-lg p-1 text-slate-400 hover:text-orange-500"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}

                            <p className="text-[11px] text-slate-500">
                              {new Date(act.startedAt).toLocaleString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteActivity(act.id)}
                            className="shrink-0 rounded-xl p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-4 gap-2 text-xs">
                          <div>
                            <span className="block text-[10px] text-slate-400">Jarak</span>
                            <strong>{(act.distanceMeters / 1000).toFixed(2)} km</strong>
                          </div>
                          <div>
                            <span className="block text-[10px] text-slate-400">Waktu</span>
                            <strong>{formatDuration(act.durationSec)}</strong>
                          </div>
                          <div>
                            <span className="block text-[10px] text-slate-400">Pace</span>
                            <strong>{formatPace(act.avgPaceSecPerKm)}</strong>
                          </div>
                          <div>
                            <span className="block text-[10px] text-slate-400">Elev</span>
                            <strong>+{act.elevationGainM || 0}m</strong>
                          </div>
                        </div>

                        {act.splits.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {act.splits.map((sp) => (
                              <span
                                key={sp.km}
                                className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                              >
                                KM {sp.km}: {formatPace(sp.paceSec)}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setExpandedMapId(isExpanded ? null : act.id)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:border-orange-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            <MapIcon className="h-3.5 w-3.5" />
                            {isExpanded ? 'Tutup Peta' : 'Lihat Peta'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedActivityId(act.id);
                              setTab('story');
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-orange-600"
                          >
                            <Share2 className="h-3.5 w-3.5" /> Kartu Story
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExportGpx(act)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:border-orange-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            <Download className="h-3.5 w-3.5" /> .GPX
                          </button>
                        </div>
                      </div>
                    </div>

                    {isExpanded && (
                      <HistoryMiniMap
                        points={act.points}
                        layer={mapLayer === 'offline' ? 'standard' : mapLayer}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3: STORY CARD ==================== */}
      {tab === 'story' && (
        <div className="space-y-5">
          {!activeStoryActivity ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white/70 p-10 text-center dark:border-slate-700 dark:bg-slate-900/40">
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                Belum ada aktivitas untuk dibuat Kartu Story
              </p>
              <button
                type="button"
                onClick={() => setTab('record')}
                className="mt-4 rounded-xl bg-orange-500 px-4 py-2 text-xs font-bold text-white"
              >
                Rekam atau Simulasi Rute Sekarang
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="flex flex-col items-center lg:col-span-6">
                <div
                  className={`w-full max-w-[300px] overflow-hidden rounded-3xl border border-slate-200 shadow-xl dark:border-slate-700 ${
                    storyTheme === 'transparent' ? 'bg-checkerboard' : ''
                  }`}
                >
                  <canvas ref={storyCanvasRef} className="block h-auto w-full" />
                </div>
              </div>

              <div className="space-y-4 lg:col-span-6">
                <div className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Kartu Story ala Strava (1080×1920 PNG)
                  </h3>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-500">
                      Pilih Aktivitas
                    </label>
                    <select
                      value={activeStoryActivity.id}
                      onChange={(e) => setSelectedActivityId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      {store.activities.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.title} — {(a.distanceMeters / 1000).toFixed(2)} km
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-bold text-slate-500">
                      Tema Kartu
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'transparent', label: 'Transparan' },
                          { id: 'dark', label: 'Dark Neon' },
                          { id: 'sunset', label: 'Sunset' }
                        ] as const
                      ).map((th) => (
                        <button
                          key={th.id}
                          type="button"
                          onClick={() => setStoryTheme(th.id)}
                          className={`rounded-xl py-2.5 text-xs font-bold transition ${
                            storyTheme === th.id
                              ? 'bg-orange-500 text-white shadow-sm'
                              : 'border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {th.label}
                        </button>
                      ))}
                    </div>
                    <p className="mt-2 text-[11px] text-slate-500">
                      Mode <strong>Transparan</strong> menghasilkan PNG tanpa background — cocok ditempel sebagai stiker di atas foto IG/WA Story!
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (storyPreviewUrl && storyFile) {
                        void hapticTap('medium');
                        downloadDataUrl(storyPreviewUrl, storyFile.name);
                        onLogActivity('Bagikan Kartu Story Aura Run', storyFile.name);
                      }
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 to-rose-600 py-3.5 text-xs font-extrabold text-white shadow-md hover:opacity-95"
                  >
                    {isNativeAndroid() ? (
                      <>
                        <Share2 className="h-4 w-4" />
                        <span>Bagikan / Simpan Story PNG</span>
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4" />
                        <span>Unduh PNG Story (1080×1920)</span>
                      </>
                    )}
                  </button>
                </div>

                {storyFile && (
                  <ChainWorkflowBar
                    currentToolId="run-tracker"
                    file={storyFile}
                    kind="image"
                    previewUrl={storyPreviewUrl}
                    onContinueToTool={onContinueToTool}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
