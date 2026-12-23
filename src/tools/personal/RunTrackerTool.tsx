import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Capacitor } from '@capacitor/core';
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
  WifiOff,
  Map as MapIcon,
  Trophy,
  Flame,
  Pencil,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Flag
} from 'lucide-react';
import { SharedFilePayload, ToolId } from '../../types';
import {
  STORAGE_KEYS,
  readStorage,
  writeStorage
} from '../../utils/personalStorage';
import { dataUrlToFile, downloadBlob, downloadDataUrl } from '../../utils/helpers';
import { ChainWorkflowBar } from '../../components/ChainWorkflowBar';

interface RunTrackerToolProps {
  onContinueToTool: (targetToolId: ToolId, payload: SharedFilePayload) => void;
  onLogActivity: (action: string, fileName: string) => void;
}

type SportType = 'run' | 'walk' | 'ride';
type SubTab = 'record' | 'history' | 'story';
type StoryTheme = 'transparent' | 'dark' | 'sunset';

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

// Realistic ~1.25 km loop around GBK Senayan Jakarta for indoor demo simulation
const DEMO_LOOP_BASE: Array<[number, number]> = [
  [-6.2185, 106.8012],
  [-6.2181, 106.8019],
  [-6.2178, 106.8027],
  [-6.2176, 106.8035],
  [-6.2178, 106.8043],
  [-6.2182, 106.8050],
  [-6.2189, 106.8054],
  [-6.2197, 106.8055],
  [-6.2204, 106.8052],
  [-6.2210, 106.8046],
  [-6.2214, 106.8038],
  [-6.2215, 106.8029],
  [-6.2212, 106.8020],
  [-6.2207, 106.8013],
  [-6.2200, 106.8008],
  [-6.2192, 106.8009],
  [-6.2185, 106.8012]
];

function interpolateDemoPoints(): GpsPoint[] {
  const result: Array<[number, number]> = [];
  for (let i = 0; i < DEMO_LOOP_BASE.length - 1; i++) {
    const [aLat, aLng] = DEMO_LOOP_BASE[i];
    const [bLat, bLng] = DEMO_LOOP_BASE[i + 1];
    result.push([aLat, aLng]);
    result.push([(aLat + bLat) / 2 + (Math.random() - 0.5) * 0.00004, (aLng + bLng) / 2 + (Math.random() - 0.5) * 0.00004]);
  }
  result.push(DEMO_LOOP_BASE[DEMO_LOOP_BASE.length - 1]);
  const startMs = Date.now();
  return result.map(([lat, lng], idx) => ({
    lat,
    lng,
    alt: 12 + Math.sin(idx * 0.4) * 3,
    acc: 6,
    ts: startMs + idx * 14000
  }));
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

function computeDistanceAndSplits(points: GpsPoint[]): { distanceMeters: number; splits: KmSplit[] } {
  let total = 0;
  const splits: KmSplit[] = [];
  let nextKmMark = 1000;
  let splitStartTs = points[0]?.ts || Date.now();

  for (let i = 1; i < points.length; i++) {
    const seg = haversineMeters(points[i - 1], points[i]);
    total += seg;
    if (total >= nextKmMark) {
      const elapsedSec = Math.max(1, Math.round((points[i].ts - splitStartTs) / 1000));
      splits.push({ km: nextKmMark / 1000, paceSec: elapsedSec });
      nextKmMark += 1000;
      splitStartTs = points[i].ts;
    }
  }
  return { distanceMeters: total, splits };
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
    <div
      className={`flex items-center justify-center rounded-2xl bg-slate-950 p-3 ${className}`}
    >
      {normalized.length < 2 ? (
        <div className="text-center text-xs text-slate-400">
          <MapPin className="mx-auto mb-1.5 h-6 w-6 text-orange-500 opacity-80" />
          <p>Menunggu pergerakan GPS...</p>
          <p className="mt-0.5 text-[10px] text-slate-500">
            Atau tekan "Simulasi Rute" untuk mencoba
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
  const [mapMode, setMapMode] = useState<'leaflet' | 'offline'>('leaflet');

  // Tracking state
  const [status, setStatus] = useState<'idle' | 'recording' | 'paused'>('idle');
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [points, setPoints] = useState<GpsPoint[]>([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [startedAt, setStartedAt] = useState<string>('');
  const [lastAccuracy, setLastAccuracy] = useState<number | null>(null);
  const [gpsError, setGpsError] = useState<string>('');
  const [savedToast, setSavedToast] = useState<string>('');
  const [resumePrompt, setResumePrompt] = useState<ActiveCheckpoint | null>(() =>
    readStorage<ActiveCheckpoint | null>(STORAGE_KEYS.RUN_ACTIVE, null)
  );

  // Weekly goal edit
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(store.weeklyGoalKm));

  // Story Card state
  const [selectedActivityId, setSelectedActivityId] = useState<string>('');
  const [storyTheme, setStoryTheme] = useState<StoryTheme>('transparent');
  const [storyPreviewUrl, setStoryPreviewUrl] = useState<string>('');
  const [storyFile, setStoryFile] = useState<File | null>(null);

  // Refs
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const polylineRef = useRef<L.Polyline | null>(null);
  const startMarkerRef = useRef<L.CircleMarker | null>(null);
  const currentMarkerRef = useRef<L.CircleMarker | null>(null);
  const watchIdRef = useRef<string | number | null>(null);
  const demoTimerRef = useRef<number | null>(null);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  const pointsRef = useRef<GpsPoint[]>([]);
  const sportRef = useRef<SportType>('run');
  const storyCanvasRef = useRef<HTMLCanvasElement>(null);

  pointsRef.current = points;
  sportRef.current = sport;

  useEffect(() => {
    writeStorage(STORAGE_KEYS.RUNS, store);
  }, [store]);

  // Select latest activity for Story tab
  useEffect(() => {
    if (!selectedActivityId && store.activities.length > 0) {
      setSelectedActivityId(store.activities[0].id);
    }
  }, [store.activities, selectedActivityId]);

  // Live timer
  useEffect(() => {
    if (status !== 'recording') return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [status]);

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

  // Init / Destroy Leaflet map when tab==='record' && mapMode==='leaflet'
  useEffect(() => {
    if (tab !== 'record' || mapMode !== 'leaflet') {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        polylineRef.current = null;
        startMarkerRef.current = null;
        currentMarkerRef.current = null;
      }
      return;
    }
    if (!mapContainerRef.current || mapRef.current) return;

    const initialCenter: [number, number] =
      pointsRef.current.length > 0
        ? [pointsRef.current[pointsRef.current.length - 1].lat, pointsRef.current[pointsRef.current.length - 1].lng]
        : [-6.2185, 106.8012];

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: 16,
      zoomControl: false,
      attributionControl: false
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19
    }).addTo(map);

    polylineRef.current = L.polyline([], {
      color: '#F97316',
      weight: 5,
      opacity: 0.95,
      lineCap: 'round',
      lineJoin: 'round'
    }).addTo(map);

    mapRef.current = map;
    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      mapRef.current = null;
      polylineRef.current = null;
      startMarkerRef.current = null;
      currentMarkerRef.current = null;
    };
  }, [tab, mapMode]);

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

      if (!currentMarkerRef.current) {
        currentMarkerRef.current = L.circleMarker(last, {
          radius: 8,
          color: '#FFFFFF',
          weight: 3,
          fillColor: '#F97316',
          fillOpacity: 1
        }).addTo(map);
      } else {
        currentMarkerRef.current.setLatLng(last);
      }

      map.panTo(last, { animate: true });
    }
  }, [points, tab, mapMode]);

  // Cleanup GPS watch, demo interval & wake lock on unmount
  useEffect(() => {
    return () => {
      stopGpsWatch();
      if (demoTimerRef.current !== null) {
        window.clearInterval(demoTimerRef.current);
      }
      releaseWakeLock();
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
      // Wake Lock optional
    }
  };

  const releaseWakeLock = async () => {
    try {
      await wakeLockRef.current?.release();
      wakeLockRef.current = null;
    } catch {
      // Ignore
    }
  };

  const stopGpsWatch = () => {
    const wid = watchIdRef.current;
    watchIdRef.current = null;
    if (wid === null) return;
    if (Capacitor.isNativePlatform() && typeof wid === 'string') {
      Geolocation.clearWatch({ id: wid }).catch(() => {});
    } else if (typeof wid === 'number' && navigator.geolocation) {
      navigator.geolocation.clearWatch(wid);
    }
  };

  const acceptNewPoint = (pt: GpsPoint) => {
    if (typeof pt.acc === 'number') {
      setLastAccuracy(Math.round(pt.acc));
    }

    setPoints((prev) => {
      if (prev.length === 0) return [pt];
      if (typeof pt.acc === 'number' && pt.acc > 45) return prev;
      const last = prev[prev.length - 1];
      const dist = haversineMeters(last, pt);
      if (dist < 3) return prev;
      const dtSec = Math.max(0.5, (pt.ts - last.ts) / 1000);
      const speedMs = dist / dtSec;
      if (speedMs > SPORT_META[sportRef.current].maxSpeedMs) return prev;
      return [...prev, pt];
    });
  };

  const startGpsWatch = async () => {
    setGpsError('');
    const opts = { enableHighAccuracy: true, timeout: 15000, maximumAge: 1000 };

    if (Capacitor.isNativePlatform()) {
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
        setGpsError('Browser ini tidak mendukung GPS. Gunakan mode Simulasi Rute untuk mencoba.');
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
    setSavedToast('');
    setResumePrompt(null);
    setIsDemoMode(false);
    setPoints([]);
    setElapsedSec(0);
    setStartedAt(new Date().toISOString());
    setStatus('recording');
    await requestWakeLock();
    const ok = await startGpsWatch();
    if (!ok) {
      // Keep status recording only if we want retry, else idle
    }
  };

  const handleResumeCheckpoint = async () => {
    if (!resumePrompt) return;
    setSport(resumePrompt.sport);
    setPoints(resumePrompt.points);
    setElapsedSec(resumePrompt.elapsedSec);
    setStartedAt(resumePrompt.startedAt);
    setResumePrompt(null);
    setIsDemoMode(false);
    setStatus('recording');
    await requestWakeLock();
    await startGpsWatch();
  };

  const handleDiscardCheckpoint = () => {
    setResumePrompt(null);
    localStorage.removeItem(STORAGE_KEYS.RUN_ACTIVE);
  };

  const handlePause = () => {
    stopGpsWatch();
    if (demoTimerRef.current !== null) {
      window.clearInterval(demoTimerRef.current);
      demoTimerRef.current = null;
    }
    releaseWakeLock();
    setStatus('paused');
  };

  const handleResume = async () => {
    setStatus('recording');
    await requestWakeLock();
    if (!isDemoMode) {
      await startGpsWatch();
    }
  };

  const handleSimulateDemo = () => {
    stopGpsWatch();
    if (demoTimerRef.current !== null) window.clearInterval(demoTimerRef.current);
    setGpsError('');
    setSavedToast('');
    setResumePrompt(null);
    setIsDemoMode(true);
    setPoints([]);
    setElapsedSec(0);
    setStartedAt(new Date().toISOString());
    setStatus('recording');

    const demoPoints = interpolateDemoPoints();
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
    stopGpsWatch();
    if (demoTimerRef.current !== null) {
      window.clearInterval(demoTimerRef.current);
      demoTimerRef.current = null;
    }
    releaseWakeLock();
    localStorage.removeItem(STORAGE_KEYS.RUN_ACTIVE);
    setStatus('idle');
    setIsDemoMode(false);
    setPoints([]);
    setElapsedSec(0);
    setGpsError('');
  };

  const liveStats = useMemo(() => {
    const { distanceMeters, splits } = computeDistanceAndSplits(points);
    const distKm = distanceMeters / 1000;
    const avgPaceSecPerKm = distKm > 0.02 ? elapsedSec / distKm : 0;
    const avgSpeedKmh = elapsedSec > 0 ? distKm / (elapsedSec / 3600) : 0;
    const calories = Math.round(distKm * SPORT_META[sport].calPerKm);
    return { distanceMeters, distKm, splits, avgPaceSecPerKm, avgSpeedKmh, calories };
  }, [points, elapsedSec, sport]);

  const handleFinishAndSave = () => {
    stopGpsWatch();
    if (demoTimerRef.current !== null) {
      window.clearInterval(demoTimerRef.current);
      demoTimerRef.current = null;
    }
    releaseWakeLock();
    localStorage.removeItem(STORAGE_KEYS.RUN_ACTIVE);

    if (points.length < 2) {
      setGpsError('Belum ada cukup titik GPS untuk disimpan.');
      setStatus('idle');
      return;
    }

    const now = new Date();
    const hour = now.getHours();
    const timeLabel = hour < 11 ? 'Pagi' : hour < 15 ? 'Siang' : hour < 18 ? 'Sore' : 'Malam';
    const activity: RunActivity = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sport,
      title: `${SPORT_META[sport].label} ${timeLabel}${isDemoMode ? ' (Simulasi)' : ''}`,
      startedAt: startedAt || now.toISOString(),
      durationSec: Math.max(1, elapsedSec),
      distanceMeters: liveStats.distanceMeters,
      avgPaceSecPerKm: liveStats.avgPaceSecPerKm,
      avgSpeedKmh: liveStats.avgSpeedKmh,
      calories: liveStats.calories,
      splits: liveStats.splits,
      points
    };

    setStore((prev) => ({
      ...prev,
      activities: [activity, ...prev.activities]
    }));
    setSelectedActivityId(activity.id);
    setStatus('idle');
    setIsDemoMode(false);
    setPoints([]);
    setElapsedSec(0);
    setSavedToast(`Aktivitas "${activity.title}" (${(activity.distanceMeters / 1000).toFixed(2)} km) tersimpan!`);
    onLogActivity('Simpan Aura Run GPS', activity.title);
    setTab('story');
  };

  const handleDeleteActivity = (id: string) => {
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

  // Summary metrics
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
    const pct = store.weeklyGoalKm > 0 ? Math.min(100, Math.round((weekKm / store.weeklyGoalKm) * 100)) : 0;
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

    // Background theme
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
    const textMuted = storyTheme === 'transparent' ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.68)';

    // Subtle shadow for transparent PNG legibility over photos
    if (storyTheme === 'transparent') {
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 18;
    } else {
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
    }

    // Header brand badge
    ctx.textAlign = 'center';
    ctx.fillStyle = accentColor;
    ctx.font = '800 34px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('AURA RUN  •  BY JUXXX', W / 2, 230);

    ctx.fillStyle = textMain;
    ctx.font = '800 62px "Plus Jakarta Sans", system-ui, sans-serif';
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

    // Draw GPS Route Silhouette
    const routePts = normalizeRouteCoords(activeStoryActivity.points, 820, 620, 50);
    if (routePts.length >= 2) {
      ctx.save();
      ctx.translate((W - 820) / 2, 470);

      // Soft glow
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

      // Inner bright core
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 5;
      ctx.stroke();

      // Start & Finish markers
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

    // Main Distance Metric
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

    // Sub metrics row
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

    // Footer watermark
    ctx.fillStyle = textMuted;
    ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(SPORT_META[activeStoryActivity.sport].label.toUpperCase() + '  •  100% LOCAL GPS TRACKER', W / 2, 1805);

    const url = canvas.toDataURL('image/png');
    setStoryPreviewUrl(url);
    dataUrlToFile(
      url,
      `aura-story-${(activeStoryActivity.distanceMeters / 1000).toFixed(2)}km.png`,
      'image/png'
    ).then(setStoryFile);
  }, [tab, activeStoryActivity, storyTheme]);

  return (
    <div className="space-y-6">
      {/* Top Sub Tabs */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'record', label: 'Rekam Live', icon: <MapPin className="h-4 w-4" /> },
            { id: 'history', label: `Riwayat (${store.activities.length})`, icon: <Trophy className="h-4 w-4" /> },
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
        <div className="space-y-5">
          {/* Resume checkpoint alert */}
          {resumePrompt && status === 'idle' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs dark:border-amber-500/40 dark:bg-amber-950/30">
              <div>
                <p className="font-extrabold text-amber-900 dark:text-amber-200">
                  Ditemukan sesi sebelumnya yang belum selesai
                </p>
                <p className="text-amber-700 dark:text-amber-300">
                  {SPORT_META[resumePrompt.sport].label} • {formatDuration(resumePrompt.elapsedSec)} • {resumePrompt.points.length} titik GPS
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

          {/* Sport Picker + Map Mode Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              {(['run', 'walk', 'ride'] as SportType[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={status !== 'idle'}
                  onClick={() => setSport(s)}
                  className={`inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-bold transition disabled:opacity-60 ${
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

            <button
              type="button"
              onClick={() => setMapMode((m) => (m === 'leaflet' ? 'offline' : 'leaflet'))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
            >
              {mapMode === 'leaflet' ? (
                <>
                  <WifiOff className="h-3.5 w-3.5" /> Mode Offline Track
                </>
              ) : (
                <>
                  <MapIcon className="h-3.5 w-3.5" /> Peta Live (OSM)
                </>
              )}
            </button>
          </div>

          {/* Map / Offline Track Canvas */}
          <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-2 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            {mapMode === 'leaflet' ? (
              <div
                ref={mapContainerRef}
                className="z-0 h-64 w-full overflow-hidden rounded-2xl bg-slate-100 sm:h-80 dark:bg-slate-950"
              />
            ) : (
              <OfflineRouteSvg points={points} className="h-64 w-full sm:h-80" />
            )}

            {/* Floating GPS status badge */}
            <div className="pointer-events-none absolute left-4 top-4 z-[400] inline-flex items-center gap-1.5 rounded-full bg-slate-950/80 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
              <span
                className={`h-2 w-2 rounded-full ${
                  status === 'recording'
                    ? 'animate-pulse bg-emerald-400'
                    : status === 'paused'
                    ? 'bg-amber-400'
                    : 'bg-slate-400'
                }`}
              />
              <span>
                {isDemoMode
                  ? 'Mode Simulasi'
                  : lastAccuracy !== null
                  ? `GPS ±${lastAccuracy}m`
                  : Capacitor.isNativePlatform()
                  ? 'GPS Native Siap'
                  : 'GPS Web Siap'}
              </span>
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
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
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
                <p className="text-[10px] text-slate-400">min / km</p>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-xl border border-slate-100 py-2 dark:border-slate-800">
                <span className="block text-[10px] text-slate-400">Kecepatan</span>
                <strong className="font-mono text-slate-800 dark:text-slate-100">
                  {liveStats.avgSpeedKmh.toFixed(1)} km/j
                </strong>
              </div>
              <div className="rounded-xl border border-slate-100 py-2 dark:border-slate-800">
                <span className="block text-[10px] text-slate-400">Kalori</span>
                <strong className="font-mono text-slate-800 dark:text-slate-100">
                  {liveStats.calories} kcal
                </strong>
              </div>
              <div className="rounded-xl border border-slate-100 py-2 dark:border-slate-800">
                <span className="block text-[10px] text-slate-400">Titik GPS</span>
                <strong className="font-mono text-slate-800 dark:text-slate-100">
                  {points.length}
                </strong>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="mt-5 flex flex-wrap justify-center gap-3">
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
                    <span>Simulasi Rute</span>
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
          {/* Weekly Goal Card */}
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

          {/* Personal Bests */}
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

          {/* Activities List */}
          {store.activities.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white/70 p-10 text-center dark:border-slate-700 dark:bg-slate-900/40">
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                Belum ada aktivitas tersimpan
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Buka tab Rekam Live lalu tekan Mulai atau Simulasi Rute.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {store.activities.map((act) => (
                <div
                  key={act.id}
                  className="min-w-0 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <OfflineRouteSvg points={act.points} className="h-32 w-full shrink-0 sm:w-44" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-0.5 text-[10px] font-extrabold text-orange-700 dark:bg-orange-950/60 dark:text-orange-300">
                            {SPORT_META[act.sport].icon}
                            {SPORT_META[act.sport].label}
                          </span>
                          <h3 className="mt-1 truncate text-base font-extrabold text-slate-900 dark:text-white">
                            {act.title}
                          </h3>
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
                          className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs">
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
                          <strong>{formatPace(act.avgPaceSecPerKm)} /km</strong>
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
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-orange-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <Download className="h-3.5 w-3.5" /> Export .GPX
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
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
                  <canvas
                    ref={storyCanvasRef}
                    className="block h-auto w-full"
                  />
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
                        downloadDataUrl(storyPreviewUrl, storyFile.name);
                        onLogActivity('Unduh Kartu Story Aura Run', storyFile.name);
                      }
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 to-rose-600 py-3.5 text-xs font-extrabold text-white shadow-md hover:opacity-95"
                  >
                    <Download className="h-4 w-4" />
                    <span>Unduh PNG Story (1080×1920)</span>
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

