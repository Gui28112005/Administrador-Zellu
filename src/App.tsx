import { useEffect, useMemo, useRef, useState } from "react";
import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from "firebase/firestore";

const ALLOWED_ADMINS = ["guilhermedevsistemas@gmail.com", "hiasminlorrane8@gmail.com"];

const firebaseConfig = {
  apiKey: "AIzaSyB244k7_Yh4_K3ZAMHJcz4vjl1k5hKCr4I",
  authDomain: "carlembrete.firebaseapp.com",
  projectId: "carlembrete",
  storageBucket: "carlembrete.firebasestorage.app",
  appId: "1:101479851038:android:eee122f164f5346a153a0f",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const adminAccessRef = doc(db, "admin_settings", "access");

type PlanInfo = {
  isPremium: boolean;
  label: string;
};

type AdminUser = {
  uid?: string;
  name?: string;
  displayName?: string;
  email?: string;
  remindersTotal?: number;
  vehiclesTotal?: number;
  vehicleNames?: string[];
  vehicles?: Partial<FleetVehicle>[];
  recordsCreated?: number;
  registrosCriados?: number;
  recordsTotal?: number;
  adminPremiumOverride?: boolean;
  adminPremiumPlan?: string | null;
  adminPremiumActivatedAt?: unknown;
  adminReminderLimitOverride?: number | null;
  adminReminderLimitUpdatedAt?: unknown;
  adminEbookOverride?: boolean;
  isPremium?: boolean;
  premium?: boolean;
  subscriptionActive?: boolean;
  hasActiveSubscription?: boolean;
  planTierName?: string;
  planName?: string;
  plan?: string;
  tier?: string;
  subscriptionPlan?: string;
  subscription?: { plan?: string };
  billing?: { plan?: string };
  payment?: { plan?: string };
  photoURL?: string;
  fcmToken?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  lastAccess?: unknown;
  premiumSince?: unknown;
  subscriptionStartedAt?: unknown;
  lat?: number | string;
  latitude?: number | string;
  lng?: number | string;
  lon?: number | string;
  long?: number | string;
  longitude?: number | string;
  location?: {
    lat?: number | string;
    latitude?: number | string;
    lng?: number | string;
    longitude?: number | string;
    country?: string;
    countryCode?: string;
  };
  country?: string;
  countryCode?: string;
  pais?: string;
  locale?: string;
};

type Announcement = {
  title?: string;
  description?: string;
  active?: boolean;
  createdAt?: string | number | { toDate?: () => Date };
  expiresAt?: string | number | { toDate?: () => Date } | null;
};

type PushNotif = {
  title?: string;
  body?: string;
  status?: "pending" | "sending" | "sent" | "error";
  sentCount?: number;
  failCount?: number;
  error?: string;
  createdAt?: number;
  sentAt?: { toDate?: () => Date } | null;
};

type Feedback = {
  type: "info" | "success" | "error";
  message: string;
};

type GlobePoint = {
  lat: number;
  lng: number;
  active: boolean;
  phase: number;
};

type DashboardView = "admin" | "viagens" | "frota" | "user-detail" | "comunicados" | "prospeccao";
type PlatformMode = "portal" | "admin";
type UserAgeFilter = "all" | "new" | "veteran" | "unknown";
type UserAgeStatus = Exclude<UserAgeFilter, "all">;

type FleetVehicle = {
  id: string;
  name: string;
  plate: string;
  category: string;
  status: "Disponivel" | "Em viagem" | "Manutencao" | "Reservado";
  driver: string;
  odometer: number;
  health: number;
  nextService: string;
  location: string;
};

type TripReservation = {
  id: string;
  requester: string;
  vehicleId: string;
  destination: string;
  startDate: string;
  endDate: string;
  passengers: number;
  status: "Confirmada" | "Pendente";
  purpose: string;
};

type ClientAccount = {
  uid?: string;
  name?: string;
  displayName?: string;
  email?: string;
  vehicles?: Partial<FleetVehicle>[];
  trips?: Partial<TripReservation>[];
  deletedTripIds?: string[];
  vehiclesTotal?: number;
  updatedAt?: unknown;
};

const fleetVehicles: FleetVehicle[] = [
  {
    id: "corolla-2041",
    name: "Toyota Corolla Hybrid",
    plate: "RTA4D21",
    category: "Sedan executivo",
    status: "Em viagem",
    driver: "Marina Costa",
    odometer: 48210,
    health: 94,
    nextService: "12/05/2026",
    location: "Cliente Alphaville",
  },
  {
    id: "strada-1188",
    name: "Fiat Strada Volcano",
    plate: "BRM8K44",
    category: "Utilitario",
    status: "Disponivel",
    driver: "Garagem matriz",
    odometer: 31280,
    health: 88,
    nextService: "28/05/2026",
    location: "Patio 02",
  },
  {
    id: "compass-7761",
    name: "Jeep Compass Limited",
    plate: "HJA1C09",
    category: "SUV",
    status: "Reservado",
    driver: "Paulo Mendes",
    odometer: 61904,
    health: 76,
    nextService: "06/05/2026",
    location: "Sede comercial",
  },
  {
    id: "hrv-5602",
    name: "Honda HR-V Touring",
    plate: "NEX5B72",
    category: "SUV",
    status: "Manutencao",
    driver: "Oficina credenciada",
    odometer: 70734,
    health: 61,
    nextService: "Hoje",
    location: "Box manutencao",
  },
];

const initialTrips: TripReservation[] = [
  {
    id: "trip-001",
    requester: "Marina Costa",
    vehicleId: "corolla-2041",
    destination: "Cliente Alphaville",
    startDate: "2026-05-01",
    endDate: "2026-05-01",
    passengers: 2,
    status: "Confirmada",
    purpose: "Reuniao comercial",
  },
  {
    id: "trip-002",
    requester: "Paulo Mendes",
    vehicleId: "compass-7761",
    destination: "Aeroporto de Guarulhos",
    startDate: "2026-05-02",
    endDate: "2026-05-02",
    passengers: 1,
    status: "Confirmada",
    purpose: "Transfer executivo",
  },
  {
    id: "trip-003",
    requester: "Equipe Obras",
    vehicleId: "strada-1188",
    destination: "Vistoria Osasco",
    startDate: "2026-05-03",
    endDate: "2026-05-04",
    passengers: 3,
    status: "Pendente",
    purpose: "Visita tecnica",
  },
];

const countryCenters: Record<string, { lat: number; lng: number }> = {
  BR: { lat: -14.2, lng: -51.9 },
  US: { lat: 37.1, lng: -95.7 },
  AR: { lat: -38.4, lng: -63.6 },
  PT: { lat: 39.4, lng: -8.2 },
  ES: { lat: 40.4, lng: -3.7 },
  FR: { lat: 46.2, lng: 2.2 },
  DE: { lat: 51.1, lng: 10.4 },
  IT: { lat: 41.9, lng: 12.6 },
  GB: { lat: 55.3, lng: -3.4 },
  JP: { lat: 36.2, lng: 138.2 },
  CN: { lat: 35.9, lng: 104.2 },
  IN: { lat: 20.6, lng: 78.9 },
  MX: { lat: 23.6, lng: -102.5 },
  CL: { lat: -35.7, lng: -71.5 },
  CO: { lat: 4.6, lng: -74.1 },
  PE: { lat: -9.2, lng: -75.0 },
  UY: { lat: -32.5, lng: -55.8 },
  PY: { lat: -23.4, lng: -58.4 },
  BO: { lat: -16.3, lng: -63.6 },
};

const landPolygons = [
  [
    { lat: 72, lng: -168 }, { lat: 69, lng: -155 }, { lat: 64, lng: -143 },
    { lat: 57, lng: -126 }, { lat: 48, lng: -124 }, { lat: 33, lng: -117 },
    { lat: 19, lng: -100 }, { lat: 16, lng: -92 }, { lat: 25, lng: -81 },
    { lat: 41, lng: -73 }, { lat: 55, lng: -60 }, { lat: 67, lng: -88 },
    { lat: 72, lng: -135 },
  ],
  [
    { lat: 83, lng: -64 }, { lat: 75, lng: -22 }, { lat: 60, lng: -28 },
    { lat: 60, lng: -48 }, { lat: 68, lng: -58 }, { lat: 76, lng: -65 },
  ],
  [
    { lat: 12, lng: -79 }, { lat: 8, lng: -67 }, { lat: 3, lng: -52 },
    { lat: -16, lng: -44 }, { lat: -31, lng: -51 }, { lat: -54, lng: -69 },
    { lat: -40, lng: -74 }, { lat: -19, lng: -72 }, { lat: -2, lng: -79 },
  ],
  [
    { lat: 37, lng: -10 }, { lat: 35, lng: 16 }, { lat: 21, lng: 42 },
    { lat: 10, lng: 50 }, { lat: -20, lng: 34 }, { lat: -35, lng: 18 },
    { lat: -31, lng: 8 }, { lat: -5, lng: -8 }, { lat: 14, lng: -17 },
    { lat: 30, lng: -8 },
  ],
  [
    { lat: 71, lng: -10 }, { lat: 69, lng: 24 }, { lat: 67, lng: 63 },
    { lat: 65, lng: 105 }, { lat: 59, lng: 145 }, { lat: 48, lng: 154 },
    { lat: 35, lng: 126 }, { lat: 18, lng: 108 }, { lat: 8, lng: 95 },
    { lat: 11, lng: 74 }, { lat: 24, lng: 66 }, { lat: 35, lng: 45 },
    { lat: 47, lng: 18 }, { lat: 58, lng: -3 }, { lat: 67, lng: -10 },
  ],
  [
    { lat: 36, lng: -10 }, { lat: 50, lng: -5 }, { lat: 61, lng: 17 },
    { lat: 56, lng: 33 }, { lat: 45, lng: 30 }, { lat: 38, lng: 9 },
    { lat: 36, lng: 2 },
  ],
  [
    { lat: 30, lng: 35 }, { lat: 28, lng: 45 }, { lat: 21, lng: 56 },
    { lat: 13, lng: 50 }, { lat: 14, lng: 42 }, { lat: 21, lng: 38 },
  ],
  [
    { lat: 27, lng: 68 }, { lat: 29, lng: 77 }, { lat: 23, lng: 89 },
    { lat: 8, lng: 78 }, { lat: 10, lng: 72 }, { lat: 18, lng: 70 },
  ],
  [
    { lat: -11, lng: 113 }, { lat: -18, lng: 147 }, { lat: -28, lng: 154 },
    { lat: -39, lng: 146 }, { lat: -43, lng: 133 }, { lat: -33, lng: 115 },
    { lat: -20, lng: 113 },
  ],
  [
    { lat: 45, lng: 141 }, { lat: 39, lng: 142 }, { lat: 33, lng: 137 },
    { lat: 31, lng: 130 }, { lat: 35, lng: 131 }, { lat: 41, lng: 140 },
  ],
];

type LandDot = {
  lat: number;
  lng: number;
  coast?: boolean;
};

function pointInPolygon(lat: number, lng: number, polygon: Array<{ lat: number; lng: number }>) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const yi = polygon[i].lat;
    const xi = polygon[i].lng;
    const yj = polygon[j].lat;
    const xj = polygon[j].lng;
    const intersects = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / ((yj - yi) || 1e-9) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function buildLandDots(): LandDot[] {
  const dots: LandDot[] = [];
  const step = 2.15;

  landPolygons.forEach((polygon) => {
    let minLat = 90;
    let maxLat = -90;
    let minLng = 180;
    let maxLng = -180;
    polygon.forEach((point) => {
      minLat = Math.min(minLat, point.lat);
      maxLat = Math.max(maxLat, point.lat);
      minLng = Math.min(minLng, point.lng);
      maxLng = Math.max(maxLng, point.lng);
    });

    for (let lat = minLat; lat <= maxLat; lat += step) {
      for (let lng = minLng; lng <= maxLng; lng += step) {
        if (pointInPolygon(lat, lng, polygon)) dots.push({ lat, lng });
      }
    }

    polygon.forEach((point, index) => {
      const next = polygon[(index + 1) % polygon.length];
      const parts = Math.max(3, Math.ceil(Math.max(Math.abs(point.lat - next.lat), Math.abs(point.lng - next.lng)) / 1.35));
      for (let part = 0; part <= parts; part += 1) {
        dots.push({
          lat: point.lat + (next.lat - point.lat) * (part / parts),
          lng: point.lng + (next.lng - point.lng) * (part / parts),
          coast: true,
        });
      }
    });
  });

  return dots;
}

const landDots = buildLandDots();

type EarthTexture = {
  data: ImageData;
  lights: Uint8Array;
};

function hash2dInt(x: number, y: number) {
  let n = x * 374761393 + y * 668265263;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function buildCityLightsMask(imageData: ImageData) {
  const tw = imageData.width;
  const th = imageData.height;
  const data = imageData.data;
  const mask = new Uint8Array(tw * th);

  for (let y = 0; y < th; y += 1) {
    const latDeg = 90 - (y / (th - 1)) * 180;
    const latNorm = Math.abs((y / (th - 1)) * 2 - 1);
    const latitudeFactor = clamp(1 - Math.pow(latNorm, 1.7), 0, 1);
    if (latDeg < -58) continue;

    for (let x = 0; x < tw; x += 1) {
      const i = (y * tw + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const isLandLike = (g > b * 0.9 && r > 50) || (r > b * 1.02 && g > 45);
      if (!isLandLike) continue;
      const popBias = 0.18 + latitudeFactor * 0.68;
      if (hash2dInt(x, y) > popBias * 0.09) continue;
      mask[y * tw + x] = Math.floor(90 + 165 * hash2dInt(x + 17, y + 31));
    }
  }

  return mask;
}

function drawEarthTexture(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rotation: number,
  texture: EarthTexture | null
) {
  if (!texture) return false;

  const tex = texture.data;
  const tw = tex.width;
  const th = tex.height;
  const tdata = tex.data;
  const lights = texture.lights;
  const twoPi = Math.PI * 2;
  const cosR = Math.cos(rotation);
  const sinR = Math.sin(rotation);
  const sunRaw = { x: -0.72, y: 0.26, z: 0.64 };
  const sunLen = Math.hypot(sunRaw.x, sunRaw.y, sunRaw.z) || 1;
  const sun = { x: sunRaw.x / sunLen, y: sunRaw.y / sunLen, z: sunRaw.z / sunLen };
  const left = Math.floor(cx - radius);
  const top = Math.floor(cy - radius);
  const size = Math.ceil(radius * 2);
  const out = ctx.createImageData(size, size);
  const outData = out.data;

  for (let py = 0; py < size; py += 1) {
    const sy = (top + py - cy) / radius;
    for (let px = 0; px < size; px += 1) {
      const sx = (left + px - cx) / radius;
      const d2 = sx * sx + sy * sy;
      if (d2 > 1) continue;

      const sz = Math.sqrt(1 - d2);
      const pxs = sx;
      const pys = -sy;
      const pzs = sz;
      const qx = pxs * cosR + pzs * sinR;
      const qy = pys;
      const qz = -pxs * sinR + pzs * cosR;

      let theta = Math.atan2(qz, qx);
      if (theta < 0) theta += twoPi;
      const phi = Math.acos(clamp(qy, -1, 1));
      const tx = Math.min(tw - 1, Math.max(0, Math.floor((theta / twoPi) * (tw - 1))));
      const ty = Math.min(th - 1, Math.max(0, Math.floor((phi / Math.PI) * (th - 1))));
      const ti = (ty * tw + tx) * 4;
      const oi = (py * size + px) * 4;

      const light = pxs * sun.x + pys * sun.y + pzs * sun.z;
      const dayMix = clamp((light + 0.14) / 0.28, 0, 1);
      const brightness = 0.22 + dayMix * 0.78;
      const nightMix = 1 - dayMix;

      let rr = Math.min(255, Math.floor(tdata[ti] * brightness * 0.96));
      let gg = Math.min(255, Math.floor(tdata[ti + 1] * brightness * 0.98));
      let bb = Math.min(255, Math.floor(tdata[ti + 2] * brightness + 34 * nightMix));

      if (nightMix > 0.28) {
        const li = lights[ty * tw + tx];
        if (li > 0) {
          const cityGlow = (li / 255) * Math.pow(nightMix, 1.45) * 1.05;
          rr = Math.min(255, Math.floor(rr + 198 * cityGlow));
          gg = Math.min(255, Math.floor(gg + 150 * cityGlow));
          bb = Math.min(255, Math.floor(bb + 96 * cityGlow));
        }
      }

      outData[oi] = rr;
      outData[oi + 1] = gg;
      outData[oi + 2] = bb;
      outData[oi + 3] = 255;
    }
  }

  ctx.putImageData(out, left, top);
  return true;
}

function normalizeEmail(value?: string | null) {
  return (value || "").trim().toLowerCase();
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function initials(name?: string) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0]?.toUpperCase() || "?";
  return `${parts[0][0] || ""}${parts[parts.length - 1][0] || ""}`.toUpperCase();
}

function resolveUserPlanInfo(user: AdminUser): PlanInfo {
  const overrideEnabled = user.adminPremiumOverride === true;
  const overridePlan = String(user.adminPremiumPlan || "").trim().toUpperCase();
  const rawCandidates = [
    user.planTierName,
    user.planName,
    user.plan,
    user.tier,
    user.subscriptionPlan,
    user.subscription?.plan,
    user.billing?.plan,
    user.payment?.plan,
  ]
    .filter((value): value is string => value !== undefined && value !== null)
    .map((value) => String(value).trim())
    .filter(Boolean);
  const normalized = rawCandidates.map((value) => value.toUpperCase());
  const joined = normalized.join(" ");
  const hasPremiumFlag =
    user.isPremium === true ||
    user.premium === true ||
    user.subscriptionActive === true ||
    user.hasActiveSubscription === true;
  const premiumByTier =
    normalized.includes("PREMIUM") ||
    normalized.includes("LITE") ||
    normalized.includes("FROTA") ||
    normalized.includes("ENTERPRISE") ||
    /PREMIUM|LITE|FROTA|ENTERPRISE/.test(joined);
  const isPremium = overrideEnabled || hasPremiumFlag || premiumByTier;
  const planLabel =
    (overrideEnabled && (overridePlan || "FROTA")) ||
    normalized.find((value) => ["LITE", "FROTA", "ENTERPRISE"].includes(value)) ||
    (normalized.includes("PREMIUM") ? "PREMIUM" : null);

  return {
    isPremium,
    label: isPremium ? planLabel || "PREMIUM" : "FREE",
  };
}

function reminderLimitForPlanLabel(label: string) {
  const normalized = label.trim().toUpperCase();
  if (normalized === "ENTERPRISE") return null;
  if (normalized === "FROTA" || normalized === "PREMIUM") return 300;
  if (normalized === "LITE") return 50;
  return 5;
}

function formatReminderLimit(value: number | null) {
  return value === null ? "Ilimitado" : value.toLocaleString("pt-BR");
}

function toDate(value: Announcement["createdAt"]) {
  if (!value) return null;
  if (typeof value === "object" && "toDate" in value && value.toDate) return value.toDate();
  const date = new Date(value as string | number);
  return Number.isNaN(date.getTime()) ? null : date;
}

function toAnyDate(value: unknown) {
  if (!value) return null;
  if (typeof value === "object" && "toDate" in value && typeof value.toDate === "function") {
    const date = value.toDate();
    return date instanceof Date && !Number.isNaN(date.getTime()) ? date : null;
  }
  const date = new Date(value as string | number | Date);
  return Number.isNaN(date.getTime()) ? null : date;
}

function startOfLocalDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function formatDayMonth(date: Date) {
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

function dateKeyLocal(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getUserCreatedDate(user: AdminUser) {
  return toAnyDate(user.createdAt);
}

function getUserPremiumDate(user: AdminUser) {
  return (
    toAnyDate(user.adminPremiumActivatedAt) ||
    toAnyDate(user.premiumSince) ||
    toAnyDate(user.subscriptionStartedAt) ||
    getUserCreatedDate(user)
  );
}

function getUserAgeInfo(user: AdminUser): { status: UserAgeStatus; label: string; detail: string } {
  const createdAt = getUserCreatedDate(user);
  if (!createdAt) {
    return { status: "unknown", label: "Sem data", detail: "cadastro antigo sem data" };
  }

  const today = startOfLocalDay(new Date());
  const createdDay = startOfLocalDay(createdAt);
  const ageDays = Math.max(0, Math.floor((today.getTime() - createdDay.getTime()) / (1000 * 60 * 60 * 24)));
  const status: UserAgeStatus = ageDays <= 30 ? "new" : "veteran";
  const label = status === "new" ? "Novato" : "Veterano";
  const detail = ageDays === 0 ? "entrou hoje" : `${ageDays} dia${ageDays === 1 ? "" : "s"} de casa`;

  return { status, label, detail };
}

function formatLastAccess(value: unknown): string {
  const date = toAnyDate(value);
  if (!date) return "Nunca visto";
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Agora mesmo";
  if (mins < 60) return `há ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `há ${hours}h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "há 1 dia";
  if (days < 30) return `há ${days} dias`;
  const months = Math.floor(days / 30);
  if (months === 1) return "há 1 mês";
  if (months < 12) return `há ${months} meses`;
  const years = Math.floor(months / 12);
  return years === 1 ? "há 1 ano" : `há ${years} anos`;
}

function formatDateTimePt(date: Date | null) {
  if (!date) return "nao informado";
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatTimeUntil(date: Date | null) {
  if (!date) return "sem expiracao automatica";
  const diff = date.getTime() - Date.now();
  if (diff <= 0) return "expirado";
  const hours = Math.ceil(diff / (60 * 60 * 1000));
  if (hours < 24) return `em ${hours}h`;
  const days = Math.ceil(hours / 24);
  return `em ${days} dia${days > 1 ? "s" : ""}`;
}

function getAnnouncementMetaText(data?: Announcement | null) {
  const createdAt = toDate(data?.createdAt);
  const expiresAt = toDate(data?.expiresAt || undefined);
  const durationLabel = expiresAt ? "Temporario" : "Mostrar apenas uma vez";
  return `Duracao: ${durationLabel} | Criado em: ${formatDateTimePt(createdAt)} | Expira: ${
    expiresAt ? `${formatDateTimePt(expiresAt)} (${formatTimeUntil(expiresAt)})` : "sem expiracao automatica"
  }`;
}

function numberOrNull(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const numberValue = Number(value.replace(",", "."));
    if (Number.isFinite(numberValue)) return numberValue;
  }
  return null;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function normalizeCountry(value?: string | null) {
  if (!value) return null;
  const raw = String(value).trim().toUpperCase();
  if (countryCenters[raw]) return raw;
  const byName: Record<string, string> = {
    BRASIL: "BR",
    BRAZIL: "BR",
    PORTUGAL: "PT",
    ARGENTINA: "AR",
    ESPANHA: "ES",
    SPAIN: "ES",
    FRANCA: "FR",
    FRANCE: "FR",
    ALEMANHA: "DE",
    GERMANY: "DE",
    ESTADOSUNIDOS: "US",
    USA: "US",
    UNITEDSTATES: "US",
    MEXICO: "MX",
    CHILE: "CL",
    COLOMBIA: "CO",
    PERU: "PE",
    URUGUAI: "UY",
    URUGUAY: "UY",
    PARAGUAI: "PY",
    PARAGUAY: "PY",
    BOLIVIA: "BO",
    JAPAO: "JP",
    JAPAN: "JP",
    INDIA: "IN",
    CHINA: "CN",
    ITALIA: "IT",
    ITALY: "IT",
    REINOUNIDO: "GB",
    UNITEDKINGDOM: "GB",
    UK: "GB",
  };
  const key = raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "");
  return byName[key] || null;
}

function getUserGeo(user: AdminUser, index: number): GlobePoint {
  const directLat = numberOrNull(user.lat ?? user.latitude);
  const directLng = numberOrNull(user.lng ?? user.lon ?? user.long ?? user.longitude);
  if (directLat !== null && directLng !== null) {
    return {
      lat: clamp(directLat, -90, 90),
      lng: clamp(directLng, -180, 180),
      active: Number(user.remindersTotal || 0) > 0,
      phase: ((index * 43) % 360) * (Math.PI / 180),
    };
  }

  const nestedLat = numberOrNull(user.location?.lat ?? user.location?.latitude);
  const nestedLng = numberOrNull(user.location?.lng ?? user.location?.longitude);
  if (nestedLat !== null && nestedLng !== null) {
    return {
      lat: clamp(nestedLat, -90, 90),
      lng: clamp(nestedLng, -180, 180),
      active: Number(user.remindersTotal || 0) > 0,
      phase: ((index * 43) % 360) * (Math.PI / 180),
    };
  }

  const localeCountry = user.locale?.includes("-") ? user.locale.split("-").pop() : null;
  const countryCode = normalizeCountry(
    user.countryCode ?? user.country ?? user.pais ?? user.location?.countryCode ?? user.location?.country ?? localeCountry
  );
  const center = countryCode ? countryCenters[countryCode] : countryCenters.BR;
  const jitterA = ((index * 37) % 100) / 100 - 0.5;
  const jitterB = ((index * 53) % 100) / 100 - 0.5;
  return {
    lat: clamp(center.lat + jitterA * 3.2, -85, 85),
    lng: clamp(center.lng + jitterB * 3.2, -180, 180),
    active: Number(user.remindersTotal || 0) > 0,
    phase: ((index * 43) % 360) * (Math.PI / 180),
  };
}

function getPlatformModeFromHash(): PlatformMode {
  return window.location.hash.toLowerCase() === "#admin" ? "admin" : "portal";
}

function normalizeFleetVehicle(vehicle: Partial<FleetVehicle>, index: number): FleetVehicle {
  const rawStatus = String(vehicle.status || "").trim();
  const status = ["Disponivel", "Em viagem", "Manutencao", "Reservado"].includes(rawStatus)
    ? (rawStatus as FleetVehicle["status"])
    : "Disponivel";
  const name = String(vehicle.name || (vehicle as { nome?: string }).nome || `Veiculo ${index + 1}`).trim();
  return {
    id: String(vehicle.id || `vehicle-${index}`),
    name,
    plate: "",
    category: String(vehicle.category || (vehicle as { tipoVeiculo?: string }).tipoVeiculo || "Veiculo"),
    status,
    driver: String(vehicle.driver || (vehicle as { proprietario?: string }).proprietario || "Conta logada"),
    odometer: Number(vehicle.odometer ?? (vehicle as { kmAtual?: number }).kmAtual ?? 0),
    health: clamp(Number(vehicle.health ?? 86), 0, 100),
    nextService: String(vehicle.nextService || (vehicle as { proximaRevisao?: string }).proximaRevisao || "Nao informado"),
    location: String(vehicle.location || "Visao geral da frota"),
  };
}

function normalizeTripReservation(trip: Partial<TripReservation>, index: number, fallbackVehicleId: string): TripReservation {
  const rawStatus = String(trip.status || "").trim();
  const status = rawStatus === "Confirmada" || rawStatus === "Pendente" ? rawStatus : "Confirmada";
  const createdAtMillis = (trip as { createdAtMillis?: number }).createdAtMillis;
  const createdDate = createdAtMillis ? new Date(createdAtMillis).toISOString().slice(0, 10) : "";
  const startDate = String(trip.startDate || createdDate || "").slice(0, 10);
  return {
    id: String(trip.id || `trip-${index}`),
    requester: String(trip.requester || (trip as { responsible?: string }).responsible || (trip as { name?: string }).name || "Solicitante"),
    vehicleId: String(trip.vehicleId || fallbackVehicleId),
    destination: String(trip.destination || (trip as { location?: string }).location || "Destino nao informado"),
    startDate: /^\d{4}-\d{2}-\d{2}$/.test(startDate) ? startDate : new Date().toISOString().slice(0, 10),
    endDate: String(trip.endDate || "").match(/^\d{4}-\d{2}-\d{2}$/) ? String(trip.endDate) : new Date().toISOString().slice(0, 10),
    passengers: Number(trip.passengers || (trip as { participantEmails?: string[] }).participantEmails?.length || 1),
    status,
    purpose: String(trip.purpose || (trip as { name?: string }).name || "Viagem"),
  };
}

function toClientTripPayload(trip: TripReservation) {
  return { ...trip };
}

function resolveClientVehicles(account: ClientAccount | null): FleetVehicle[] {
  const vehicles = account?.vehicles || [];
  return vehicles.length ? vehicles.map(normalizeFleetVehicle) : [];
}

function resolveFallbackVehicles(user: AdminUser | null): FleetVehicle[] {
  const names = user?.vehicleNames || [];
  return names.map((name, index) =>
    normalizeFleetVehicle(
      {
        id: `legacy-${index}`,
        name,
        category: "Sincronizado do app",
        driver: user?.name || user?.displayName || "Conta logada",
        odometer: 0,
        health: 0,
        status: "Disponivel",
        nextService: "Sincronize o app para detalhar",
        location: "Resumo antigo da frota",
      },
      index
    )
  );
}

function getUserVehicleNames(user: AdminUser): string[] {
  const fromNames = (user.vehicleNames || []).map((name) => String(name).trim()).filter(Boolean);
  const fromVehicles = (user.vehicles || [])
    .map((vehicle, index) => {
      const name = String(vehicle.name || (vehicle as { nome?: string }).nome || "").trim();
      const plate = String(vehicle.plate || (vehicle as { placa?: string }).placa || "").trim();
      const fallback = name || plate || `Veiculo ${index + 1}`;
      return plate && name ? `${name} - ${plate}` : fallback;
    })
    .filter(Boolean);
  return Array.from(new Set([...fromVehicles, ...fromNames]));
}

function getUserVehicleTotal(user: AdminUser): number {
  const explicit = Number(user.vehiclesTotal);
  if (Number.isFinite(explicit) && explicit > 0) return explicit;
  return getUserVehicleNames(user).length;
}

function resolveClientTrips(account: ClientAccount | null, vehicles: FleetVehicle[]): TripReservation[] {
  const fallbackVehicleId = vehicles[0]?.id || "";
  const deletedIds = new Set((account?.deletedTripIds || []).filter(Boolean));
  const trips = account?.trips || [];
  return trips.length
    ? trips
        .filter((trip) => !trip.id || !deletedIds.has(trip.id))
        .map((trip, index) => normalizeTripReservation(trip, index, fallbackVehicleId))
    : [];
}

async function fetchAllowedAdminsSet() {
  try {
    const snap = await getDoc(adminAccessRef);
    const fromDb = snap.exists() ? ((snap.data().allowedEmails || []) as string[]) : [];
    return new Set([...ALLOWED_ADMINS, ...fromDb].map(normalizeEmail).filter(Boolean));
  } catch (error) {
    console.error("Erro ao carregar admins:", error);
    return new Set(ALLOWED_ADMINS.map(normalizeEmail));
  }
}

export function App() {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [platformMode, setPlatformMode] = useState<PlatformMode>(() => getPlatformModeFromHash());
  const [authMessage, setAuthMessage] = useState("Faça login para acessar sua plataforma Zellu.");
  const [authorized, setAuthorized] = useState(false);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [deviceTokens, setDeviceTokens] = useState<Record<string, boolean>>({});
  const [clientAccount, setClientAccount] = useState<ClientAccount | null>(null);
  const [clientFallbackUser, setClientFallbackUser] = useState<AdminUser | null>(null);
  const [allowedAdmins, setAllowedAdmins] = useState<Set<string>>(new Set(ALLOWED_ADMINS.map(normalizeEmail)));
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [sideMenuOpen, setSideMenuOpen] = useState(false);
  const [isLargeScreen, setIsLargeScreen] = useState(() => window.innerWidth >= 1100);
  const [permissionsOpen, setPermissionsOpen] = useState(false);
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [pushNotif, setPushNotif] = useState<PushNotif | null>(null);
  const [activeView, setActiveView] = useState<DashboardView>(platformMode === "admin" ? "admin" : "viagens");

  useEffect(() => {
    function handleHashChange() {
      const nextMode = getPlatformModeFromHash();
      setPlatformMode(nextMode);
      setActiveView(nextMode === "admin" ? "admin" : "viagens");
    }
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1100px)");
    const handler = (e: MediaQueryListEvent) => {
      setIsLargeScreen(e.matches);
      if (e.matches) setSideMenuOpen(false);
    };
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  useEffect(() => {
    let usersUnsub: Unsubscribe | null = null;
    let deviceTokensUnsub: Unsubscribe | null = null;
    let adminUnsub: Unsubscribe | null = null;
    let clientUnsub: Unsubscribe | null = null;
    let clientFallbackUnsub: Unsubscribe | null = null;

    const authUnsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        usersUnsub?.();
        deviceTokensUnsub?.();
        adminUnsub?.();
        clientUnsub?.();
        clientFallbackUnsub?.();
        usersUnsub = null;
        deviceTokensUnsub = null;
        adminUnsub = null;
        clientUnsub = null;
        clientFallbackUnsub = null;
        setAuthUser(null);
        setAuthorized(false);
        setUsers([]);
        setDeviceTokens({});
        setClientAccount(null);
        setClientFallbackUser(null);
        setAuthMessage(platformMode === "admin" ? "Faça login com sua conta administrativa." : "Faça login para acessar sua plataforma Zellu.");
        return;
      }

      setAuthUser(user);
      setAuthorized(true);
      setAuthMessage(platformMode === "admin" ? "Faça login com sua conta administrativa." : "Faça login para acessar sua plataforma Zellu.");

      if (platformMode !== "admin") {
        usersUnsub?.();
        deviceTokensUnsub?.();
        adminUnsub?.();
        usersUnsub = null;
        deviceTokensUnsub = null;
        adminUnsub = null;
        setUsers([]);
        setDeviceTokens({});
        clientUnsub?.();
        clientUnsub = onSnapshot(doc(db, "client_accounts", user.uid), (snap) => {
          setClientAccount(
            snap.exists()
              ? ({ uid: user.uid, email: user.email || "", displayName: user.displayName || "", ...snap.data() } as ClientAccount)
            : { uid: user.uid, email: user.email || "", displayName: user.displayName || "", vehicles: [], trips: [] }
          );
        });
        clientFallbackUnsub?.();
        clientFallbackUnsub = onSnapshot(doc(db, "admin_users", user.uid), (snap) => {
          setClientFallbackUser(snap.exists() ? ({ uid: user.uid, ...snap.data() } as AdminUser) : null);
        });
        return;
      }

      clientUnsub?.();
      clientUnsub = null;
      clientFallbackUnsub?.();
      clientFallbackUnsub = null;
      setClientAccount(null);
      setClientFallbackUser(null);

      const admins = await fetchAllowedAdminsSet();
      setAllowedAdmins(admins);
      const email = normalizeEmail(user.email);
      if (!admins.has(email)) {
        await signOut(auth);
        setAuthMessage("Acesso negado. Conta nao autorizada para o admin.");
        return;
      }

      adminUnsub?.();
      adminUnsub = onSnapshot(adminAccessRef, (snap) => {
        const fromDb = snap.exists() ? ((snap.data().allowedEmails || []) as string[]) : [];
        setAllowedAdmins(new Set([...ALLOWED_ADMINS, ...fromDb].map(normalizeEmail).filter(Boolean)));
      });

      usersUnsub?.();
      usersUnsub = onSnapshot(
        query(collection(db, "admin_users"), orderBy("updatedAt", "desc"), limit(100)),
        (snap) => setUsers(snap.docs.map((item) => item.data() as AdminUser)),
        (error) => console.error("Erro ao acompanhar usuarios:", error)
      );

      deviceTokensUnsub?.();
      deviceTokensUnsub = onSnapshot(
        collection(db, "device_tokens"),
        (snap) => {
          const next: Record<string, boolean> = {};
          snap.docs.forEach((item) => {
            const data = item.data() as { fcmToken?: string; token?: string };
            next[item.id] = Boolean(data.fcmToken || data.token);
          });
          setDeviceTokens(next);
        },
        (error) => console.error("Erro ao acompanhar tokens:", error)
      );
    });

    return () => {
      authUnsub();
      usersUnsub?.();
      deviceTokensUnsub?.();
      adminUnsub?.();
      clientUnsub?.();
      clientFallbackUnsub?.();
    };
  }, [platformMode]);

  useEffect(() => {
    if (!authorized || platformMode !== "admin") return;
    return onSnapshot(doc(db, "admin_announcements", "current"), (snap) => {
      setAnnouncement(snap.exists() && snap.data().active ? (snap.data() as Announcement) : null);
    });
  }, [authorized, platformMode]);

  useEffect(() => {
    if (!authorized || platformMode !== "admin") return;
    return onSnapshot(doc(db, "admin_push_notifications", "pending"), (snap) => {
      setPushNotif(snap.exists() ? (snap.data() as PushNotif) : null);
    });
  }, [authorized, platformMode]);

  useEffect(() => {
    if (!selectedUser?.uid) return;
    const liveUser = users.find((user) => user.uid === selectedUser.uid);
    if (liveUser && liveUser !== selectedUser) {
      setSelectedUser(liveUser);
    }
  }, [selectedUser, users]);

  if (!authorized || !authUser) {
    return <AuthGate message={authMessage} platformMode={platformMode} />;
  }

  const clientVehiclesFromAccount = resolveClientVehicles(clientAccount);
  const clientVehicles = clientVehiclesFromAccount.length ? clientVehiclesFromAccount : resolveFallbackVehicles(clientFallbackUser);
  const clientTrips = resolveClientTrips(clientAccount, clientVehicles);
  const isAdminDashboard = platformMode === "admin";

  async function createClientTrip(trip: TripReservation): Promise<void> {
    if (!authUser) return;

    const tripPayload = toClientTripPayload(trip);

    const clientRef = doc(db, "client_accounts", authUser.uid);
    const liveClientSnap = await getDoc(clientRef);
    const currentRaw = liveClientSnap.exists()
      ? (((liveClientSnap.data().trips || []) as Partial<TripReservation>[]))
      : clientAccount?.trips ?? [];
    const withoutDuplicate = currentRaw.filter((item) => item.id !== tripPayload.id);
    const mergedTrips = [tripPayload, ...withoutDuplicate];
    await setDoc(
      clientRef,
      {
        uid: authUser.uid,
        name: authUser.displayName || "",
        displayName: authUser.displayName || "",
        email: authUser.email || "",
        trips: mergedTrips,
        tripsTotal: mergedTrips.length,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

  }

  async function deleteClientTrip(tripId: string): Promise<void> {
    if (!authUser) return;
    const normalizedTripId = tripId.trim();
    if (!normalizedTripId) return;
    const clientRef = doc(db, "client_accounts", authUser.uid);
    const liveClientSnap = await getDoc(clientRef);
    const data = liveClientSnap.exists() ? (liveClientSnap.data() as ClientAccount) : null;
    const currentTrips = data?.trips || clientAccount?.trips || [];
    const currentDeleted = data?.deletedTripIds || clientAccount?.deletedTripIds || [];
    const remainingTrips = currentTrips.filter((item) => item.id !== normalizedTripId);
    const deletedTripIds = Array.from(new Set([...currentDeleted, normalizedTripId].filter(Boolean)));
    await setDoc(
      clientRef,
      {
        trips: remainingTrips,
        tripsTotal: remainingTrips.length,
        deletedTripIds,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }

  return (
    <div className={`shell${isLargeScreen ? " shell-pinned" : ""}`}>
      <SideMenu
        open={isLargeScreen || sideMenuOpen}
        isPinned={isLargeScreen}
        activeView={activeView}
        platformMode={platformMode}
        authUser={authUser}
        onClose={() => setSideMenuOpen(false)}
        onNavigate={(view) => {
          setActiveView(view);
          setSideMenuOpen(false);
        }}
        onLogout={() => {
          setSideMenuOpen(false);
          void signOut(auth);
        }}
        onPermissions={() => {
          setSideMenuOpen(false);
          setPermissionsOpen(true);
        }}
        onComunicados={() => {
          setSideMenuOpen(false);
          setActiveView("comunicados");
        }}
        onProspeccao={() => {
          setSideMenuOpen(false);
          setActiveView("prospeccao");
        }}
      />
      <div className="shell-content">

      <header className="topbar">
        <div className="topbar-start">
          {activeView === "user-detail" ? (
            <button className="topbar-back-btn" type="button" onClick={() => { setSelectedUser(null); setActiveView("admin"); }}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M10 3L5 8L10 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              Usuários
            </button>
          ) : (
            <>
              {!isLargeScreen && (
                <button className="btn menu-icon-btn" type="button" aria-label="Abrir menu" onClick={() => setSideMenuOpen(true)}>
                  ☰
                </button>
              )}
              <div className="topbar-brand-block">
                <div className="topbar-brand-mark">Z</div>
                <div className="topbar-title">
                  <span className="topbar-kicker">{platformMode === "admin" ? "Zellu Admin" : "Zellu Empresas"}</span>
                  <strong>{activeView === "prospeccao" ? "Prospeccao de clientes" : activeView === "comunicados" ? "Avisos e notificacoes" : isAdminDashboard ? "Central de administracao" : activeView === "viagens" ? "Portal de viagens" : "Gestao de frota"}</strong>
                </div>
              </div>
            </>
          )}
        </div>
        <div className="topbar-actions">
          {!isAdminDashboard && (
            <div className="view-switch" aria-label="Alternar area">
              {[
                ["viagens", "Viagens"],
                ["frota", "Frota"],
              ].map(([view, label]) => (
                <button
                  className={activeView === view ? "active" : ""}
                  type="button"
                  key={view}
                  onClick={() => setActiveView(view as DashboardView)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {!isLargeScreen && (
            <span className="chip user-chip">
              {authUser.photoURL ? (
                <img className="user-chip-photo" src={authUser.photoURL} alt="" referrerPolicy="no-referrer" />
              ) : (
                <span className="user-chip-initials">{initials(authUser.displayName || authUser.email || "A")}</span>
              )}
              <span>{authUser.displayName || authUser.email || "Admin"}</span>
            </span>
          )}
        </div>
      </header>

      {activeView !== "user-detail" && <section className="logo-bar">
        <div className="hero-copy">
          <p className="eyebrow">{activeView === "prospeccao" ? "Crescimento" : activeView === "comunicados" ? "Comunicacao" : isAdminDashboard ? "Dashboard administrativa" : "Portal da empresa"}</p>
          <h1>{activeView === "prospeccao" ? "Cacar novos clientes com IA" : activeView === "comunicados" ? "Avisos e notificacoes push" : isAdminDashboard ? "Usuarios e veiculos cadastrados" : activeView === "viagens" ? "Viagens e reservas" : "Gestao de frota"}</h1>
          <p>
            {activeView === "prospeccao"
              ? "A IA monta seu plano de prospeccao: perfil ideal, onde encontrar, buscas prontas e mensagem de abordagem."
              : activeView === "comunicados"
              ? "Envie avisos dentro do app ou notificacoes push via FCM para toda a base de usuarios."
              : isAdminDashboard
                ? "Acompanhe a base de usuarios, planos e todos os veiculos cadastrados em cada conta, tudo no painel admin."
                : activeView === "viagens"
                  ? "Login separado do admin: a empresa ve somente as viagens e reservas da propria conta logada."
                  : "Veiculos sincronizados da visao geral da frota do app, isolados por conta para empresa e garagem."}
          </p>
        </div>
        <img src="/assets/Logo.png" alt="Zellu" className="logo-bar-img" />
      </section>}

      <main className="main">
        {isAdminDashboard && activeView === "user-detail" && selectedUser ? (
          <UserDetailPage
            user={selectedUser}
            hasDeviceToken={Boolean(selectedUser.uid && deviceTokens[selectedUser.uid])}
            onBack={() => { setSelectedUser(null); setActiveView("admin"); }}
            onUserChange={setSelectedUser}
          />
        ) : isAdminDashboard && activeView === "comunicados" ? (
          <ComunicadosScreen announcement={announcement} pushNotif={pushNotif} users={users} />
        ) : isAdminDashboard && activeView === "prospeccao" ? (
          <ProspeccaoScreen />
        ) : isAdminDashboard ? (
          <>
            <section className="overview-row">
              <GlobePanel users={users} />
            </section>
            <AdminGrowthPanel users={users} />
            <UsersSection
              users={users}
              onSelect={(user) => { setSelectedUser(user); setActiveView("user-detail"); }}
            />
          </>
        ) : activeView === "viagens" ? (
          <TripsDashboard vehicles={clientVehicles} trips={clientTrips} onCreateTrip={createClientTrip} onDeleteTrip={deleteClientTrip} />
        ) : (
          <FleetDashboard vehicles={clientVehicles} trips={clientTrips} account={clientAccount} />
        )}
      </main>

      {permissionsOpen && (
        <PermissionsModal
          allowedAdmins={allowedAdmins}
          onClose={() => setPermissionsOpen(false)}
          currentUserEmail={authUser.email || null}
        />
      )}

      </div>{/* shell-content */}
    </div>
  );
}

function AuthGate({ message, platformMode }: { message: string; platformMode: PlatformMode }) {
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    setLoading(true);
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (error) {
      console.error("Falha no login:", error);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="auth-gate">
      <div className="auth-card">
        <div className="auth-mark">Z</div>
        <h2>{platformMode === "admin" ? "Zellu Admin" : "Zellu Empresas"}</h2>
        <p>{message}</p>
        <button className="btn primary" type="button" onClick={handleLogin} disabled={loading}>
          {loading ? "Abrindo Google..." : "Entrar com Google"}
        </button>
      </div>
    </section>
  );
}

function SideMenu({
  open,
  activeView,
  platformMode,
  authUser,
  onClose,
  onNavigate,
  onLogout,
  onPermissions,
  onComunicados,
  onProspeccao,
  isPinned,
}: {
  open: boolean;
  isPinned?: boolean;
  activeView: DashboardView;
  platformMode: PlatformMode;
  authUser: import("firebase/auth").User | null;
  onClose: () => void;
  onNavigate: (view: DashboardView) => void;
  onLogout: () => void;
  onPermissions: () => void;
  onComunicados: () => void;
  onProspeccao: () => void;
}) {
  if (!open) return null;

  return (
    <>
      {!isPinned && <div className="side-menu-backdrop" onClick={onClose} />}
      <aside className={`side-menu${isPinned ? " side-menu-pinned" : ""}`}>
        <div className="side-menu-head">
          <div className="brand">
            <div className="brand-mark">Z</div>
            <span>Zellu Admin</span>
          </div>
          {!isPinned && (
            <button className="modal-close" type="button" onClick={onClose}>
              x
            </button>
          )}
        </div>
        <nav className="side-menu-nav">
          {platformMode === "admin" && (
            <>
              <p className="side-menu-section-label">Principal</p>
              <button className={`side-menu-item ${activeView === "admin" ? "active" : ""}`} type="button" onClick={() => onNavigate("admin")}>
                <span className="side-menu-item-icon">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="1" y="1" width="6" height="6" rx="1.5" fill="currentColor" opacity=".8"/><rect x="9" y="1" width="6" height="6" rx="1.5" fill="currentColor" opacity=".5"/><rect x="1" y="9" width="6" height="6" rx="1.5" fill="currentColor" opacity=".5"/><rect x="9" y="9" width="6" height="6" rx="1.5" fill="currentColor" opacity=".3"/></svg>
                </span>
                Dashboard
              </button>
              <p className="side-menu-section-label" style={{ marginTop: 16 }}>Crescimento</p>
              <button className={`side-menu-item ${activeView === "comunicados" ? "active" : ""}`} type="button" onClick={onComunicados}>
                <span className="side-menu-item-icon">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H9l-3 2v-2H4a2 2 0 0 1-2-2V5Z" fill="currentColor" opacity=".8"/></svg>
                </span>
                Avisos e notificações
              </button>
              <button className={`side-menu-item ${activeView === "prospeccao" ? "active" : ""}`} type="button" onClick={onProspeccao}>
                <span className="side-menu-item-icon">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5" opacity=".8"/><path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity=".8"/></svg>
                </span>
                Prospecção
              </button>
              <p className="side-menu-section-label" style={{ marginTop: 16 }}>Configurações</p>
              <button className="side-menu-item" type="button" onClick={onPermissions}>
                <span className="side-menu-item-icon">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M8 1a3 3 0 1 0 0 6A3 3 0 0 0 8 1ZM3 13c0-2.21 2.239-4 5-4s5 1.79 5 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity=".8"/></svg>
                </span>
                Permissões de acesso
              </button>
            </>
          )}
          {platformMode !== "admin" && (
            <>
              <p className="side-menu-section-label">Navegação</p>
              <button className={`side-menu-item ${activeView === "viagens" ? "active" : ""}`} type="button" onClick={() => onNavigate("viagens")}>
                <span className="side-menu-item-icon">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 8h12M8 2l6 6-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity=".8"/></svg>
                </span>
                Portal viagens
              </button>
              <button className={`side-menu-item ${activeView === "frota" ? "active" : ""}`} type="button" onClick={() => onNavigate("frota")}>
                <span className="side-menu-item-icon">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="1" y="5" width="14" height="8" rx="2" fill="currentColor" opacity=".6"/><path d="M4 5V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v1" stroke="currentColor" strokeWidth="1.5" opacity=".8"/></svg>
                </span>
                Gestão de frota
              </button>
            </>
          )}
        </nav>
        <div className="side-menu-footer">
          {authUser && (
            <div className="side-menu-profile">
              {authUser.photoURL ? (
                <img className="side-menu-profile-photo" src={authUser.photoURL} alt="" referrerPolicy="no-referrer" />
              ) : (
                <span className="side-menu-profile-initials">{initials(authUser.displayName || authUser.email || "A")}</span>
              )}
              <div className="side-menu-profile-info">
                <span className="side-menu-profile-name">{authUser.displayName || "Admin"}</span>
                <span className="side-menu-profile-email">{authUser.email}</span>
              </div>
            </div>
          )}
          <button className="side-menu-logout" type="button" onClick={onLogout}>
            <svg width="15" height="15" viewBox="0 0 15 15" fill="none"><path d="M6 2H3a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3M10 10l3-3-3-3M13 7.5H6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
            Sair
          </button>
        </div>
      </aside>
    </>
  );
}

function vehicleById(vehicles: FleetVehicle[], id: string) {
  return (
    vehicles.find((vehicle) => vehicle.id === id) ||
    vehicles[0] || {
      id: "",
      name: "Veiculo nao sincronizado",
      plate: "-",
      category: "Veiculo",
      status: "Disponivel",
      driver: "-",
      odometer: 0,
      health: 0,
      nextService: "-",
      location: "-",
    }
  );
}

function formatShortDate(value: string) {
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return `${day}/${month}`;
}

const MONTHS_PT = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];

function tripDay(value: string) {
  return value.split("-")[2] || value;
}

function tripMonth(value: string) {
  const m = parseInt(value.split("-")[1] || "0", 10);
  return MONTHS_PT[m - 1] || "";
}

function TripsDashboard({
  vehicles,
  trips,
  onCreateTrip,
  onDeleteTrip,
}: {
  vehicles: FleetVehicle[];
  trips: TripReservation[];
  onCreateTrip: (trip: TripReservation) => Promise<void>;
  onDeleteTrip: (tripId: string) => Promise<void>;
}) {
  const availableVehicles = vehicles.filter((vehicle) => vehicle.status === "Disponivel" || vehicle.status === "Reservado");
  const activeTrips = trips.filter((trip) => trip.status === "Confirmada").length;
  const pendingTrips = trips.filter((trip) => trip.status === "Pendente").length;
  const today = new Date().toISOString().slice(0, 10);
  const [requester, setRequester] = useState("");
  const [vehicleId, setVehicleId] = useState(availableVehicles[0]?.id || vehicles[0]?.id || "");
  const [destination, setDestination] = useState("");
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [passengers, setPassengers] = useState(1);
  const [purpose, setPurpose] = useState("");
  const [creating, setCreating] = useState(false);
  const [deletingTripId, setDeletingTripId] = useState("");
  const [createError, setCreateError] = useState("");

  useEffect(() => {
    if (!vehicleId && vehicles[0]?.id) setVehicleId(vehicles[0].id);
  }, [vehicleId, vehicles]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!requester.trim() || !vehicleId || !destination.trim() || !purpose.trim()) return;
    setCreating(true);
    setCreateError("");
    try {
      await onCreateTrip({
        id: `trip-${Date.now()}`,
        requester: requester.trim(),
        vehicleId,
        destination: destination.trim(),
        startDate,
        endDate,
        passengers,
        status: "Pendente",
        purpose: purpose.trim(),
      });
      setRequester("");
      setDestination("");
      setPurpose("");
      setPassengers(1);
      setStartDate(today);
      setEndDate(today);
    } catch {
      setCreateError("Erro ao salvar a viagem. Verifique sua conexão e tente novamente.");
    } finally {
      setCreating(false);
    }
  }

  async function handleDeleteTrip(tripId: string) {
    if (!window.confirm("Excluir esta viagem? Ela tambem some do app.")) return;
    setDeletingTripId(tripId);
    try {
      await onDeleteTrip(tripId);
    } finally {
      setDeletingTripId("");
    }
  }

  return (
    <div className="premium-dashboard">
      <section className="premium-summary">
        <div className="summary-card strong">
          <p className="eyebrow">Agenda</p>
          <strong>{trips.length}</strong>
          <span>viagens no painel</span>
        </div>
        <div className="summary-card">
          <p className="eyebrow">Confirmadas</p>
          <strong>{activeTrips}</strong>
          <span>em operacao</span>
        </div>
        <div className="summary-card">
          <p className="eyebrow">Pendentes</p>
          <strong>{pendingTrips}</strong>
          <span>aguardando aprovacao</span>
        </div>
        <div className="summary-card">
          <p className="eyebrow">Disponiveis</p>
          <strong>{availableVehicles.length}</strong>
          <span>veiculos para reserva</span>
        </div>
      </section>

      <section className="trip-layout">
        <form className="reservation-panel" onSubmit={handleSubmit}>
          <div className="panel-title-row">
            <div>
              <p className="eyebrow">Nova reserva</p>
              <h2>Criar viagem</h2>
            </div>
            <span className="status-chip status-pendente">Pendente</span>
          </div>
          <div className="form-grid">
            <label>
              Solicitante
              <input value={requester} onChange={(event) => setRequester(event.target.value)} placeholder="Nome de quem vai usar" />
            </label>
            <label>
              Veiculo
              <select value={vehicleId} onChange={(event) => setVehicleId(event.target.value)} disabled={vehicles.length === 0}>
                {vehicles.length === 0 ? (
                  <option value="">Nenhum veiculo sincronizado</option>
                ) : (
                  vehicles.map((vehicle) => (
                    <option value={vehicle.id} key={vehicle.id}>
                      {vehicle.name}
                    </option>
                  ))
                )}
              </select>
            </label>
            <label className="wide-field">
              Destino
              <input value={destination} onChange={(event) => setDestination(event.target.value)} placeholder="Cliente, filial, aeroporto..." />
            </label>
            <label>
              Saida
              <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
            </label>
            <label>
              Retorno
              <input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
            </label>
            <label>
              Passageiros
              <input min={1} max={12} type="number" value={passengers} onChange={(event) => setPassengers(Number(event.target.value))} />
            </label>
            <label className="wide-field">
              Motivo
              <input value={purpose} onChange={(event) => setPurpose(event.target.value)} placeholder="Reuniao, vistoria, entrega..." />
            </label>
          </div>
          <button className="btn primary full-button" type="submit" disabled={vehicles.length === 0 || creating}>
            {creating ? "Salvando…" : "Reservar veiculo"}
          </button>
          {createError && <p className="form-helper form-error">{createError}</p>}
          {vehicles.length === 0 && (
            <p className="form-helper">Cadastre ou sincronize veiculos no app para liberar reservas por aqui.</p>
          )}
        </form>

        <div className="timeline-panel">
          <div className="panel-title-row">
            <div>
              <p className="eyebrow">Operacao ao vivo</p>
              <h2>Quem esta usando qual carro</h2>
            </div>
          </div>
          <div className="trip-list">
            {trips.length === 0 ? (
              <div className="premium-empty">
                <strong>Nenhuma viagem registrada ainda</strong>
                <span>Quando uma viagem for criada no app ou aqui na dash, ela aparece nesta agenda.</span>
              </div>
            ) : (
              trips.map((trip) => {
                const vehicle = vehicleById(vehicles, trip.vehicleId);
                const sameDay = trip.startDate === trip.endDate;
                return (
                  <article className="trip-card" key={trip.id}>
                    <div className="trip-date">
                      <strong>{tripDay(trip.startDate)}</strong>
                      <span className="trip-month">{tripMonth(trip.startDate)}</span>
                      {!sameDay && (
                        <span className="trip-end">ate {tripDay(trip.endDate)}/{tripMonth(trip.endDate)}</span>
                      )}
                    </div>
                    <div className="trip-main">
                      <div className="trip-row">
                        <strong>{trip.requester}</strong>
                        <div className="trip-actions">
                          <span className={`status-chip status-${trip.status.toLowerCase()}`}>{trip.status}</span>
                          <button
                            className="trip-delete-btn"
                            type="button"
                            disabled={deletingTripId === trip.id}
                            onClick={() => void handleDeleteTrip(trip.id)}
                            title="Excluir viagem"
                          >
                            {deletingTripId === trip.id ? "..." : "Excluir"}
                          </button>
                        </div>
                      </div>
                      <div className="trip-destination">{trip.destination}</div>
                      <div className="trip-meta">
                        <span>{vehicle.name}</span>
                        <span>{trip.passengers} passageiro{trip.passengers > 1 ? "s" : ""}</span>
                        {!sameDay && <span>{Math.round((new Date(trip.endDate).getTime() - new Date(trip.startDate).getTime()) / 86400000) + 1} dias</span>}
                        {trip.purpose && <span>{trip.purpose}</span>}
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function FleetDashboard({ vehicles, trips, account }: { vehicles: FleetVehicle[]; trips: TripReservation[]; account: ClientAccount | null }) {
  const inUse = vehicles.filter((vehicle) => vehicle.status === "Em viagem").length;
  const maintenance = vehicles.filter((vehicle) => vehicle.status === "Manutencao").length;
  const averageHealth = vehicles.length ? Math.round(vehicles.reduce((sum, vehicle) => sum + vehicle.health, 0) / vehicles.length) : 0;
  const totalKm = vehicles.reduce((sum, vehicle) => sum + vehicle.odometer, 0);

  return (
    <div className="premium-dashboard">
      <section className="premium-summary">
        <div className="summary-card strong">
          <p className="eyebrow">Frota</p>
          <strong>{vehicles.length}</strong>
          <span>veiculos monitorados</span>
        </div>
        <div className="summary-card">
          <p className="eyebrow">Em uso</p>
          <strong>{inUse}</strong>
          <span>rodando agora</span>
        </div>
        <div className="summary-card">
          <p className="eyebrow">Saude media</p>
          <strong>{averageHealth}%</strong>
          <span>condicao geral</span>
        </div>
        <div className="summary-card">
          <p className="eyebrow">Km total</p>
          <strong>{totalKm.toLocaleString("pt-BR")}</strong>
          <span>quilometragem acumulada</span>
        </div>
      </section>

      <section className="fleet-layout">
        <div className="fleet-board">
          <div className="panel-title-row">
            <div>
              <p className="eyebrow">Garagem inteligente</p>
              <h2>Estado da frota</h2>
            </div>
            {maintenance > 0 && (
              <span className="status-chip status-manutencao">{maintenance} em manutencao</span>
            )}
          </div>
          {vehicles.length === 0 ? (
            <div className="premium-empty">
              <strong>Nenhum veiculo sincronizado</strong>
              <span>
                A conta {account?.email || "logada"} ainda nao enviou dados da frota. Abra o app atualizado para sincronizar.
              </span>
            </div>
          ) : (
            <div className="vehicle-grid">
              {vehicles.map((vehicle) => {
                const statusKey = vehicle.status.toLowerCase().replace(/\s+/g, "-");
                const healthColor =
                  vehicle.health >= 70
                    ? "linear-gradient(90deg, #10a37f, #22c55e)"
                    : vehicle.health >= 40
                      ? "linear-gradient(90deg, #f59e0b, #d97706)"
                      : "linear-gradient(90deg, #ef4444, #c2413d)";
                return (
                  <article className="fleet-card" key={vehicle.id} data-status={vehicle.status}>
                    <div className="fleet-card-head">
                      <div className="fleet-card-name">
                        <strong>{vehicle.name}</strong>
                        <span>{vehicle.category}</span>
                        {vehicle.plate && <span className="fleet-plate">{vehicle.plate}</span>}
                      </div>
                      <span className={`status-chip status-${statusKey}`}>{vehicle.status}</span>
                    </div>
                    <div className="health-row">
                      <div>
                        <span>Saude</span>
                        <strong style={{ color: vehicle.health >= 70 ? "var(--accent-dark)" : vehicle.health >= 40 ? "#92580b" : "var(--danger)" }}>
                          {vehicle.health}%
                        </strong>
                      </div>
                      <div className="health-track">
                        <span style={{ width: `${vehicle.health}%`, background: healthColor }} />
                      </div>
                    </div>
                    <div className="fleet-meta-grid">
                      <div>
                        <span>Responsavel</span>
                        <strong>{vehicle.driver}</strong>
                      </div>
                      <div>
                        <span>Local</span>
                        <strong>{vehicle.location}</strong>
                      </div>
                      <div>
                        <span>Km</span>
                        <strong>{vehicle.odometer.toLocaleString("pt-BR")}</strong>
                      </div>
                      <div>
                        <span>Proxima revisao</span>
                        <strong>{vehicle.nextService}</strong>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <aside className="fleet-insight">
          <p className="eyebrow">Leitura rapida</p>
          <h2>Para empresa e garagista</h2>
          <div className="insight-list">
            <div>
              <strong>Separado da administracao</strong>
              <span>Clientes veem frota e viagens; voce continua com acesso admin total.</span>
            </div>
            <div>
              <strong>Reserva vira operacao</strong>
              <span>{trips.length} reserva{trips.length !== 1 ? "s" : ""} na agenda para cruzar carro, pessoa e destino.</span>
            </div>
            <div>
              <strong>Venda e manutencao</strong>
              <span>Garagistas mostram estado, km e disponibilidade sem comprometer o app.</span>
            </div>
          </div>
        </aside>
      </section>
    </div>
  );
}

function GlobePanel({ users }: { users: AdminUser[] }) {
  const points = useMemo(() => users.map(getUserGeo), [users]);
  const activeCount = points.filter((point) => point.active).length;

  return (
    <section className="globe-panel">
      <div className="globe-panel-head">
        <div>
          <p className="eyebrow">Mapa vivo</p>
          <h3>Usuários ativos e cadastrados</h3>
        </div>
        <div className="globe-head-actions">
          <span className="globe-pill globe-pill-registered">Cadastrados: {users.length}</span>
          <span className="globe-pill globe-pill-active">Ativos: {activeCount}</span>
          <span className="globe-pill globe-pill-soft">Pontos: {points.length}</span>
        </div>
      </div>
      <div className="globe-content-row">
        <div className="globe-visual-col">
          <GlobeCanvas points={points} />
          <div className="globe-legend">
            <span className="legend-item">
              <span className="legend-dot legend-dot-active" />
              Ativos com lembretes
            </span>
            <span className="legend-item">
              <span className="legend-dot legend-dot-registered" />
              Cadastrados
            </span>
          </div>
        </div>
        <StatsGrid users={users} activeCount={activeCount} />
      </div>
    </section>
  );
}

function GlobeCanvas({ points }: { points: GlobePoint[] }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [earthTexture, setEarthTexture] = useState<EarthTexture | null>(null);

  useEffect(() => {
    let cancelled = false;
    const image = new Image();
    image.onload = () => {
      if (cancelled) return;
      const textureCanvas = document.createElement("canvas");
      textureCanvas.width = image.naturalWidth || image.width;
      textureCanvas.height = image.naturalHeight || image.height;
      const textureCtx = textureCanvas.getContext("2d");
      if (!textureCtx) return;
      textureCtx.drawImage(image, 0, 0);
      const data = textureCtx.getImageData(0, 0, textureCanvas.width, textureCanvas.height);
      setEarthTexture({ data, lights: buildCityLightsMask(data) });
    };
    image.onerror = () => {
      if (!cancelled) setEarthTexture(null);
    };
    image.src = "/assets/earth-texture.jpg";
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let frame = 0;

    function draw(ts: number) {
      if (!canvas || !ctx) return;
      const dpr = 1;
      const rect = canvas.getBoundingClientRect();
      const size = Math.min(460, Math.max(320, Math.floor(rect.width)));
      const pixelSize = Math.floor(size * dpr);
      if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
        canvas.width = pixelSize;
        canvas.height = pixelSize;
      }

      const rotation = ts * 0.00048;
      const width = canvas.width;
      const height = canvas.height;
      const cx = width / 2;
      const cy = height / 2;
      const radius = Math.min(width, height) * 0.34 * zoom;
      ctx.clearRect(0, 0, width, height);

      const ocean = ctx.createRadialGradient(cx - radius * 0.3, cy - radius * 0.35, radius * 0.1, cx, cy, radius);
      ocean.addColorStop(0, "#5cb7ff");
      ocean.addColorStop(0.62, "#1470d1");
      ocean.addColorStop(1, "#07316f");
      ctx.fillStyle = ocean;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      const drewTexture = drawEarthTexture(ctx, cx, cy, radius, rotation, earthTexture);

      const projectGeo = (lat: number, lng: number) => {
        const phi = (90 - lat) * (Math.PI / 180);
        const theta = (lng + 180) * (Math.PI / 180);
        const x = Math.sin(phi) * Math.cos(theta);
        const y = Math.cos(phi);
        const z = Math.sin(phi) * Math.sin(theta);
        const cos = Math.cos(rotation);
        const sin = Math.sin(rotation);
        return {
          x: x * cos - z * sin,
          y,
          z: x * sin + z * cos,
        };
      };

      if (!drewTexture) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.clip();

        landDots.forEach((dot) => {
          const point = projectGeo(dot.lat, dot.lng);
          if (point.z < -0.03) return;
          const px = cx + point.x * radius;
          const py = cy - point.y * radius;
          const alpha = clamp(0.42 + point.z * 0.55, 0.32, 0.95);
          const dotRadius = (dot.coast ? 1.7 : 2.45) * dpr;
          ctx.fillStyle = dot.coast ? `rgba(196, 255, 216, ${alpha})` : `rgba(72, 211, 126, ${alpha})`;
          ctx.beginPath();
          ctx.arc(px, py, dotRadius, 0, Math.PI * 2);
          ctx.fill();
        });

        ctx.restore();
      }

      const plotted = points
        .map((point) => {
          const projected = projectGeo(point.lat, point.lng);
          return {
            x: projected.x,
            y: projected.y,
            z: projected.z,
            active: point.active,
            phase: point.phase,
          };
        })
        .sort((a, b) => a.z - b.z);

      plotted.forEach((point) => {
        if (point.z < -0.05) return;
        const alpha = clamp((point.z + 1) / 2, 0.24, 1);
        const pulse = 0.9 + 0.18 * Math.sin(ts * 0.00115 + point.phase);
        const dotRadius = (2.8 + alpha * 1.45) * pulse * dpr;
        const color = point.active ? "255,214,90" : "126,211,255";
        const px = cx + point.x * radius;
        const py = cy - point.y * radius;

        ctx.fillStyle = `rgba(${color}, ${alpha})`;
        ctx.beginPath();
        ctx.arc(px, py, dotRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(${color}, ${0.32 * alpha})`;
        ctx.lineWidth = 1.45 * dpr;
        ctx.beginPath();
        ctx.arc(px, py, dotRadius + 4.4 * dpr, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255,255,255,${0.78 * alpha})`;
        ctx.lineWidth = 0.95 * dpr;
        ctx.beginPath();
        ctx.arc(px, py, dotRadius + 1.25 * dpr, 0, Math.PI * 2);
        ctx.stroke();
      });

      const atmosphere = ctx.createRadialGradient(cx, cy, radius * 0.82, cx, cy, radius * 1.1);
      atmosphere.addColorStop(0, "rgba(255,255,255,0)");
      atmosphere.addColorStop(1, "rgba(177,219,255,.2)");
      ctx.fillStyle = atmosphere;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.08, 0, Math.PI * 2);
      ctx.fill();

      frame = requestAnimationFrame(draw);
    }

    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [points, zoom, earthTexture]);

  return (
    <div className="globe-wrap">
      <canvas ref={canvasRef} aria-label="Globo de usuários" />
      <div className="globe-zoom-controls globe-zoom-controls-overlay">
        <button className="globe-zoom-btn" type="button" aria-label="Diminuir zoom" onClick={() => setZoom((value) => clamp(value - 0.08, 0.8, 1.45))}>
          -
        </button>
        <span className="globe-zoom-value">{Math.round(zoom * 100)}%</span>
        <button className="globe-zoom-btn" type="button" aria-label="Aumentar zoom" onClick={() => setZoom((value) => clamp(value + 0.08, 0.8, 1.45))}>
          +
        </button>
      </div>
    </div>
  );
}

function StatsGrid({ users, activeCount }: { users: AdminUser[]; activeCount: number }) {
  const stats = useMemo(() => {
    const total = users.length;
    const premium = users.filter((user) => resolveUserPlanInfo(user).isPremium).length;
    const free = total - premium;
    const convRate = total ? ((premium / total) * 100).toFixed(1) : "0.0";
    const totalReminders = users.reduce((sum, user) => sum + Number(user.remindersTotal || 0), 0);
    const totalVehicles = users.reduce((sum, user) => sum + getUserVehicleTotal(user), 0);
    const totalRecords = users.reduce((sum, user) => {
      const explicit = user.recordsCreated ?? user.registrosCriados ?? user.recordsTotal;
      if (typeof explicit === "number" && Number.isFinite(explicit)) return sum + explicit;
      return sum + Number(user.remindersTotal || 0) + Number(user.vehiclesTotal || 0);
    }, 0);
    return [
      { label: "Total de usuarios", value: total, sub: `${premium} premium | ${free} free`, tone: "teal" },
      { label: "Ativos no mapa", value: activeCount, sub: "com lembretes criados", tone: "blue" },
      { label: "Conversao premium", value: `${convRate}%`, sub: `${premium} de ${total} usuarios`, tone: "violet" },
      { label: "Avisos criados", value: totalReminders, sub: "total acumulado", tone: "amber" },
      { label: "Veiculos cadastrados", value: totalVehicles, sub: `${totalRecords} registros totais`, tone: "teal" },
    ];
  }, [users, activeCount]);

  return (
    <div className="stats-grid">
      {stats.map((stat) => (
        <div className={`stat-card stat-${stat.tone}`} key={stat.label}>
          <p className="eyebrow">{stat.label}</p>
          <strong>{stat.value}</strong>
          <p>{stat.sub}</p>
        </div>
      ))}
    </div>
  );
}

function AdminGrowthPanel({ users }: { users: AdminUser[] }) {
  const metrics = useMemo(() => {
    const today = startOfLocalDay(new Date());
    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setDate(today.getDate() - 6);
    const thirtyDaysAgo = new Date(today);
    thirtyDaysAgo.setDate(today.getDate() - 29);

    const buckets = Array.from({ length: 14 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (13 - index));
      return {
        key: dateKeyLocal(date),
        label: formatDayMonth(date),
        newUsers: 0,
        newPremiumUsers: 0,
      };
    });
    const bucketMap = new Map(buckets.map((bucket) => [bucket.key, bucket]));

    let newUsers7d = 0;
    let newUsers30d = 0;
    let newPremium30d = 0;
    let usersWithDate = 0;
    let premiumWithDate = 0;

    users.forEach((user) => {
      const createdAt = getUserCreatedDate(user);
      const plan = resolveUserPlanInfo(user);
      const premiumAt = plan.isPremium ? getUserPremiumDate(user) : null;

      if (createdAt) {
        usersWithDate += 1;
        const createdDay = startOfLocalDay(createdAt);
        if (createdDay >= sevenDaysAgo) newUsers7d += 1;
        if (createdDay >= thirtyDaysAgo) newUsers30d += 1;
        const bucket = bucketMap.get(dateKeyLocal(createdDay));
        if (bucket) bucket.newUsers += 1;
      }

      if (premiumAt) {
        premiumWithDate += 1;
        const premiumDay = startOfLocalDay(premiumAt);
        if (premiumDay >= thirtyDaysAgo) newPremium30d += 1;
        const bucket = bucketMap.get(dateKeyLocal(premiumDay));
        if (bucket) bucket.newPremiumUsers += 1;
      }
    });

    const premiumTotal = users.filter((user) => resolveUserPlanInfo(user).isPremium).length;
    const premiumRate = users.length ? Math.round((premiumTotal / users.length) * 100) : 0;
    const maxChartValue = Math.max(1, ...buckets.map((bucket) => Math.max(bucket.newUsers, bucket.newPremiumUsers)));

    return {
      buckets,
      maxChartValue,
      newUsers7d,
      newUsers30d,
      newPremium30d,
      premiumRate,
      usersWithDate,
      premiumWithDate,
    };
  }, [users]);

  return (
    <section className="admin-growth-panel">
      <div className="admin-growth-head">
        <div>
          <p className="eyebrow">Crescimento</p>
          <h3>Aquisição de usuários</h3>
        </div>
        <span className="growth-date-note">
          Últimos 14 dias
        </span>
      </div>

      <div className="growth-summary">
        <div className="growth-metric-card growth-metric-teal">
          <span className="growth-metric-label">Novos — 7 dias</span>
          <strong className="growth-metric-value">{metrics.newUsers7d}</strong>
          <span className="growth-metric-sub">usuários cadastrados</span>
        </div>
        <div className="growth-metric-card growth-metric-blue">
          <span className="growth-metric-label">Novos — 30 dias</span>
          <strong className="growth-metric-value">{metrics.newUsers30d}</strong>
          <span className="growth-metric-sub">usuários cadastrados</span>
        </div>
        <div className="growth-metric-card growth-metric-violet">
          <span className="growth-metric-label">Premium — 30 dias</span>
          <strong className="growth-metric-value">{metrics.newPremium30d}</strong>
          <span className="growth-metric-sub">conversões no período</span>
        </div>
        <div className="growth-metric-card growth-metric-amber">
          <span className="growth-metric-label">Taxa de conversão</span>
          <strong className="growth-metric-value">{metrics.premiumRate}%</strong>
          <span className="growth-metric-sub">{users.filter(u => resolveUserPlanInfo(u).isPremium).length} de {users.length} usuários</span>
        </div>
      </div>

      <div className="growth-chart-wrap">
        <div className="growth-chart" aria-label="Grafico de novos usuarios e novos premium nos ultimos 14 dias">
          {metrics.buckets.map((bucket) => (
            <div className="growth-chart-day" key={bucket.key}>
              <div className="growth-bars">
                <span
                  className="growth-bar growth-bar-users"
                  title={`${bucket.label}: ${bucket.newUsers} novos usuários`}
                  style={{ height: `${Math.max(6, (bucket.newUsers / metrics.maxChartValue) * 100)}%` }}
                />
                <span
                  className="growth-bar growth-bar-premium"
                  title={`${bucket.label}: ${bucket.newPremiumUsers} novos premium`}
                  style={{ height: `${Math.max(6, (bucket.newPremiumUsers / metrics.maxChartValue) * 100)}%` }}
                />
              </div>
              <span className="growth-chart-label">{bucket.label}</span>
            </div>
          ))}
        </div>
        <div className="growth-legend">
          <span><i className="legend-box users" />Novos usuários</span>
          <span><i className="legend-box premium" />Novos premium</span>
          <span className="growth-legend-note">{metrics.premiumWithDate} premium com data rastreável</span>
        </div>
      </div>
    </section>
  );
}

type PdfDoc = InstanceType<typeof import("jspdf").jsPDF>;

function addPdfWrappedText(doc: PdfDoc, text: string, x: number, y: number, width: number, lineHeight = 6) {
  const lines = doc.splitTextToSize(text, width);
  doc.text(lines, x, y);
  return y + lines.length * lineHeight;
}

function addPdfSectionTitle(doc: PdfDoc, title: string, y: number) {
  doc.setTextColor(16, 32, 29);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(title, 16, y);
  return y + 10;
}

function addPdfCard(doc: PdfDoc, x: number, y: number, width: number, title: string, body: string, color: [number, number, number]) {
  doc.setDrawColor(221, 231, 228);
  doc.setFillColor(249, 251, 253);
  doc.roundedRect(x, y, width, 35, 2, 2, "FD");
  doc.setTextColor(...color);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(title, x + 5, y + 9);
  doc.setTextColor(39, 65, 60);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(doc.splitTextToSize(body, width - 10), x + 5, y + 17);
}

function addPdfFooter(doc: PdfDoc) {
  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setTextColor(100, 118, 114);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(`Zellu | Relatorio comercial para empresas | Pagina ${page}`, 105, 287, { align: "center" });
  }
}

function AnnouncementPanel({ announcement, bare }: { announcement: Announcement | null; bare?: boolean }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState("0");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [saving, setSaving] = useState(false);

  async function sendAnnouncement() {
    if (!title.trim() || !description.trim()) {
      setFeedback({ type: "error", message: "Preencha titulo e descricao antes de enviar." });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const days = Number(duration);
      const expiresAt = days > 0 ? Date.now() + days * 24 * 60 * 60 * 1000 : null;
      await setDoc(doc(db, "admin_announcements", "current"), {
        title: title.trim(),
        description: description.trim(),
        active: true,
        id: Date.now().toString(),
        expiresAt,
        createdAt: new Date().toISOString(),
      });
      setTitle("");
      setDescription("");
      setFeedback({ type: "success", message: "Aviso enviado para todos." });
    } catch (error) {
      console.error("Erro ao enviar aviso:", error);
      setFeedback({ type: "error", message: "Nao deu pra enviar o aviso. Veja o console." });
    } finally {
      setSaving(false);
    }
  }

  async function deactivateAnnouncement() {
    await setDoc(doc(db, "admin_announcements", "current"), { active: false }, { merge: true });
  }

  const inner = (
    <>
      <div className="form-stack">
        <input className="ann-input" value={title} onChange={(event) => setTitle(event.target.value)} type="text" placeholder="Título do aviso" maxLength={80} />
        <textarea className="ann-input" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Descrição..." rows={4} maxLength={500} />
        <select className="ann-input" value={duration} onChange={(event) => setDuration(event.target.value)}>
          <option value="0">Mostrar apenas uma vez</option>
          <option value="1">Repetir por 1 dia</option>
          <option value="3">Repetir por 3 dias</option>
          <option value="7">Repetir por 7 dias</option>
          <option value="30">Repetir por 30 dias</option>
        </select>
      </div>
      {feedback && <div className={`permissions-feedback ${feedback.type}`} style={{ marginTop: 10 }}>{feedback.message}</div>}
      {announcement ? (
        <div className="ann-current">
          <p className="modal-section-title">Aviso ativo agora</p>
          <div className="ann-active-box">
            <div>
              <strong>{announcement.title}</strong>
              <p>{announcement.description}</p>
              <p className="ann-active-meta">{getAnnouncementMetaText(announcement)}</p>
            </div>
            <button className="override-btn remove" type="button" onClick={deactivateAnnouncement}>
              Desativar
            </button>
          </div>
        </div>
      ) : (
        <div className="ann-empty-state">
          <strong>Nenhum aviso ativo no momento</strong>
          <p>Envie um aviso acima para aparecer na abertura do app dos usuários.</p>
          <p className="ann-empty-tip">Dica: use duração de 1 a 3 dias para avisos importantes.</p>
        </div>
      )}
      <button className="btn primary full-button" type="button" onClick={sendAnnouncement} disabled={saving} style={{ marginTop: 12 }}>
        {saving ? "Enviando..." : "Enviar para todos"}
      </button>
    </>
  );

  if (bare) return <div id="announcementPanel">{inner}</div>;

  return (
    <section className="metrics-panel" id="announcementPanel">
      <div className="metrics-panel-head">
        <p className="eyebrow">Broadcast</p>
        <h3>Enviar aviso para o Zellu</h3>
      </div>
      {inner}
    </section>
  );
}

type AISuggestion = {
  title: string;
  body: string;
  tag: "reengajamento" | "premium" | "novidade" | "lembrete" | "conquista";
  reason: string;
};

async function callAI(prompt: string): Promise<string> {
  const key = import.meta.env.VITE_GROQ_KEY as string | undefined;
  if (!key) throw new Error("VITE_GROQ_KEY não configurada no .env. Pegue grátis em console.groq.com/keys");

  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      temperature: 0.85,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "Você responde sempre e apenas com JSON válido, sem texto adicional, sem markdown." },
        { role: "user", content: prompt },
      ],
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Groq API error: ${res.status} ${detail.slice(0, 120)}`);
  }
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? "";
}

async function fetchAISuggestions(users: AdminUser[]): Promise<AISuggestion[]> {
  const totalUsers = users.length;
  const premiumUsers = users.filter((u) => resolveUserPlanInfo(u).isPremium).length;
  const premiumRate = totalUsers ? Math.round((premiumUsers / totalUsers) * 100) : 0;
  const totalVehicles = users.reduce((sum, u) => sum + getUserVehicleTotal(u), 0);
  const today = startOfLocalDay(new Date());
  const sevenDaysAgo = new Date(today); sevenDaysAgo.setDate(today.getDate() - 6);
  const thirtyDaysAgo = new Date(today); thirtyDaysAgo.setDate(today.getDate() - 29);
  let newUsers7d = 0, newUsers30d = 0;
  users.forEach((u) => {
    const d = getUserCreatedDate(u);
    if (d) {
      if (startOfLocalDay(d) >= sevenDaysAgo) newUsers7d++;
      if (startOfLocalDay(d) >= thirtyDaysAgo) newUsers30d++;
    }
  });

  const prompt = `Você é um especialista em marketing de aplicativos móveis para o app Zellu — gerenciamento de veículos e lembretes de manutenção.

Contexto atual da base de usuários:
- Total de usuários: ${totalUsers}
- Usuários premium: ${premiumUsers} (${premiumRate}% de conversão)
- Veículos cadastrados: ${totalVehicles}
- Novos usuários nos últimos 7 dias: ${newUsers7d}
- Novos usuários nos últimos 30 dias: ${newUsers30d}

Gere exatamente 3 sugestões estratégicas de notificação push em português brasileiro. Cada sugestão deve ser personalizada para os dados acima e visando aumentar engajamento ou conversão premium.

Responda APENAS com JSON válido neste formato exato (um objeto com a chave "suggestions"):
{
  "suggestions": [
    {
      "title": "título curto e impactante (máx 55 caracteres)",
      "body": "mensagem direta e convincente (máx 120 caracteres)",
      "tag": "reengajamento|premium|novidade|lembrete|conquista",
      "reason": "por que essa notificação é estratégica agora (1 frase)"
    }
  ]
}`;

  const text = await callAI(prompt);
  const parsed = JSON.parse(text || "{}");
  const list = Array.isArray(parsed) ? parsed : parsed.suggestions;
  return (Array.isArray(list) ? list : []) as AISuggestion[];
}

async function fetchUserWinback(user: AdminUser): Promise<{ title: string; body: string }> {
  const name = user.name || user.displayName || "Usuário";
  const firstName = name.trim().split(/\s+/)[0];
  const plan = resolveUserPlanInfo(user);
  const vehicles = getUserVehicleNames(user);
  const vehiclesTotal = getUserVehicleTotal(user);
  const age = getUserAgeInfo(user);
  const lastAccess = formatLastAccess(user.lastAccess);
  const reminders = Number(user.remindersTotal) || 0;

  const prompt = `Você é um especialista em retenção e reengajamento do app Zellu — gestão de veículos e lembretes de manutenção.

Crie UMA notificação push personalizada para trazer este usuário específico de volta ao app:
- Primeiro nome: ${firstName}
- Plano: ${plan.isPremium ? `Premium (${plan.label})` : "Gratuito (FREE)"}
- Veículos cadastrados: ${vehiclesTotal}${vehicles.length ? ` (${vehicles.slice(0, 4).join(", ")})` : ""}
- Lembretes criados: ${reminders}
- Tempo de cadastro: ${age.detail}
- Último acesso: ${lastAccess}

Regras:
- Use o PRIMEIRO NOME (${firstName}) na mensagem para criar conexão pessoal.
- Se ele tem veículos, cite ou faça referência a cuidar deles.
- Se está há muito tempo sem acessar, foque em reengajamento caloroso (sem culpa).
- Se é FREE com vários veículos, pode sugerir sutilmente o Premium.
- Tom amigável, brasileiro, direto. Sem emojis exagerados (no máximo 1).

Responda APENAS com JSON válido:
{ "title": "título curto (máx 55 caracteres)", "body": "mensagem personalizada (máx 130 caracteres)" }`;

  const text = await callAI(prompt);
  return JSON.parse(text || "{}") as { title: string; body: string };
}

type ProspectSegment = "free" | "premium" | "frota";

type ProspectingPlan = {
  perfil: string;
  ondeEncontrar: string[];
  termosBusca: string[];
  abordagem: string;
  dica: string;
};

const SEGMENT_INFO: Record<ProspectSegment, { label: string; desc: string; icon: string; focus: string }> = {
  free: {
    label: "Usuários Free",
    desc: "Pessoas físicas com 1 veículo que querem organizar manutenção",
    icon: "🚗",
    focus: "donos de carro/moto individuais que querem controlar manutenção, gastos e lembretes do próprio veículo. Volume alto, conversão por valor gratuito.",
  },
  premium: {
    label: "Usuários Premium",
    desc: "Entusiastas e donos de múltiplos veículos dispostos a pagar",
    icon: "⭐",
    focus: "entusiastas automotivos, donos de 2+ veículos, pessoas organizadas dispostas a pagar por recursos avançados (OCR de notas, backup, relatórios). Maior ticket.",
  },
  frota: {
    label: "Clientes Frota (B2B)",
    desc: "Empresas com frota: transportadoras, locadoras, garagens",
    icon: "🚚",
    focus: "empresas que gerenciam vários veículos: transportadoras, locadoras, garagens, empresas com carros de atendimento, equipes externas. Contrato B2B recorrente.",
  },
};

async function fetchProspectingPlan(segment: ProspectSegment, region: string, niche: string): Promise<ProspectingPlan> {
  const seg = SEGMENT_INFO[segment];
  const prompt = `Você é um especialista em growth e prospecção de clientes para o app Zellu — gestão de veículos, lembretes de manutenção e controle de frota.

Monte um plano de prospecção para captar este segmento:
- Segmento: ${seg.label}
- Foco: ${seg.focus}
${region.trim() ? `- Região/cidade alvo: ${region.trim()}` : "- Região: Brasil (geral)"}
${niche.trim() ? `- Nicho específico: ${niche.trim()}` : ""}

IMPORTANTE — priorize alvos com ALTA chance de conversão:
- Foque em pequenas e médias empresas, negócios locais e autônomos que provavelmente ainda controlam tudo no papel, caderno ou planilha (ou seja, NÃO têm sistema de gestão ainda).
- Evite grandes corporações que já usam ERP/sistemas próprios.
- Prefira nichos que respondem bem a contato direto via WhatsApp.

REGRA CRÍTICA SOBRE OS TERMOS DE BUSCA:
Os termos serão usados no Google Maps para encontrar EMPRESAS-CLIENTE reais (os POSSÍVEIS COMPRADORES do Zellu). Por isso cada termo deve ser o TIPO DE NEGÓCIO que o cliente TEM/OPERA (a atividade dele), combinado com a localização. NUNCA use termos do nosso produto (gestão, sistema, software, app, controle, frota) — esses trariam CONCORRENTES, não clientes.
- ✅ CERTO (busca o CLIENTE): "transportadora em [cidade]", "locadora de veículos [cidade]", "empresa de mudanças [bairro]", "oficina mecânica [cidade]", "distribuidora de bebidas [cidade]", "auto socorro [cidade]"
- ❌ ERRADO (busca CONCORRENTE/produto): "sistema de gestão de frota", "software para transportadora", "app de controle de veículos", "como gerenciar frota"
Cada termo deve trazer um estabelecimento físico real que aparece no Google Maps com nome, telefone e endereço.

Gere um plano prático e acionável em português brasileiro. Responda APENAS com JSON válido neste formato:
{
  "perfil": "descrição em 1-2 frases do cliente ideal desse segmento, destacando por que ele ainda NÃO tem sistema e por isso vai topar",
  "ondeEncontrar": ["5 a 6 lugares/canais concretos onde encontrar essas pessoas (ex: grupos de Facebook de X, feiras de Y, associações de classe)"],
  "termosBusca": ["5 a 6 termos que são TIPOS DE NEGÓCIO do cliente + localização, prontos pro Google Maps (ex: 'transportadora em [cidade]', 'locadora de veículos [cidade]'). NUNCA termos de software/gestão."],
  "abordagem": "mensagem curta e persuasiva de primeira abordagem para WhatsApp. DEVE começar com 'Olá, [EMPRESA]!' (mantenha exatamente o marcador [EMPRESA], ele será substituído pelo nome real da empresa). Destaque como o Zellu resolve a falta de organização de quem ainda usa papel/planilha. Tom amigável e direto.",
  "dica": "uma dica estratégica de ouro para identificar e converter quem ainda não tem sistema"
}`;

  const text = await callAI(prompt);
  return JSON.parse(text || "{}") as ProspectingPlan;
}

// Links de busca manuais clicáveis — sem custo, uso ilimitado.
function buildSearchLinks(term: string) {
  const q = encodeURIComponent(term);
  return {
    google: `https://www.google.com/search?q=${q}`,
    maps: `https://www.google.com/maps/search/${q}`,
    instagram: `https://www.instagram.com/explore/search/keyword/?q=${q}`,
    linkedin: `https://www.linkedin.com/search/results/all/?keywords=${q}`,
  };
}

type Lead = {
  title: string;
  phoneNumber?: string;
  address?: string;
  website?: string;
  rating?: number;
  category?: string;
};

type LeadScore = { tier: 0 | 1 | 2 | 3; label: string; color: string; reason: string };

// Qualifica o lead pela chance de fechar (lógica local, sem custo).
function scoreLead(lead: Lead): LeadScore {
  const hasPhone = Boolean(lead.phoneNumber);
  const hasSite = Boolean(lead.website);
  const ratingActive = typeof lead.rating === "number" && lead.rating >= 3.5;

  if (!hasPhone) {
    return { tier: 0, label: "Sem contato", color: "#94a3b8", reason: "Sem telefone — difícil abordar." };
  }
  if (!hasSite) {
    return { tier: 3, label: "🔥 Alta chance", color: "#db2777", reason: "Sem site: provavelmente não usa sistema de gestão. Alvo ideal." };
  }
  if (ratingActive) {
    return { tier: 2, label: "👍 Responde bem", color: "#059669", reason: "Empresa ativa e bem avaliada: tende a responder o contato." };
  }
  return { tier: 1, label: "Contactável", color: "#2563eb", reason: "Tem telefone — vale tentar abordar." };
}

// Busca real de empresas via Serper (Google Maps). Consome 1 crédito por chamada.
async function searchLeads(term: string): Promise<Lead[]> {
  const key = import.meta.env.VITE_SERPER_KEY as string | undefined;
  if (!key) throw new Error("VITE_SERPER_KEY não configurada no .env");

  const res = await fetch("https://google.serper.dev/places", {
    method: "POST",
    headers: { "X-API-KEY": key, "Content-Type": "application/json" },
    body: JSON.stringify({ q: term, gl: "br", hl: "pt-br" }),
  });

  if (!res.ok) throw new Error(`Serper error: ${res.status}`);
  const data = await res.json();
  return (data.places || []).slice(0, 10).map((p: Record<string, unknown>) => ({
    title: String(p.title || ""),
    phoneNumber: p.phoneNumber ? String(p.phoneNumber) : undefined,
    address: p.address ? String(p.address) : undefined,
    website: p.website ? String(p.website) : undefined,
    rating: typeof p.rating === "number" ? p.rating : undefined,
    category: p.category ? String(p.category) : undefined,
  })) as Lead[];
}

const TAG_LABELS: Record<AISuggestion["tag"], { label: string; color: string }> = {
  reengajamento: { label: "Reengajamento", color: "#2563eb" },
  premium:       { label: "Premium",        color: "#7c3aed" },
  novidade:      { label: "Novidade",       color: "#059669" },
  lembrete:      { label: "Lembrete",       color: "#d97706" },
  conquista:     { label: "Conquista",      color: "#db2777" },
};

function resolveTag(raw: string): { label: string; color: string } {
  const t = (raw || "").toLowerCase();
  if (TAG_LABELS[t as AISuggestion["tag"]]) return TAG_LABELS[t as AISuggestion["tag"]];
  if (t.includes("premium") || t.includes("convers") || t.includes("upgrade")) return TAG_LABELS.premium;
  if (t.includes("reengaj") || t.includes("engag") || t.includes("retenc") || t.includes("volt")) return TAG_LABELS.reengajamento;
  if (t.includes("novid") || t.includes("feature") || t.includes("lanc") || t.includes("update")) return TAG_LABELS.novidade;
  if (t.includes("lembr") || t.includes("manuten") || t.includes("tip") || t.includes("dica") || t.includes("util")) return TAG_LABELS.lembrete;
  if (t.includes("conquist") || t.includes("achievement") || t.includes("marco")) return TAG_LABELS.conquista;
  return { label: raw || "Sugestão", color: "#64748b" };
}

function ProspeccaoScreen() {
  const [segment, setSegment] = useState<ProspectSegment>("frota");
  const [region, setRegion] = useState("");
  const [niche, setNiche] = useState("");
  const [plan, setPlan] = useState<ProspectingPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [leads, setLeads] = useState<Record<number, Lead[]>>({});
  const [searchingIdx, setSearchingIdx] = useState<number | null>(null);
  const [leadError, setLeadError] = useState<Record<number, string>>({});

  async function runLeadSearch(idx: number, term: string) {
    setSearchingIdx(idx);
    setLeadError((prev) => ({ ...prev, [idx]: "" }));
    try {
      const result = await searchLeads(term);
      setLeads((prev) => ({ ...prev, [idx]: result }));
    } catch (err) {
      setLeadError((prev) => ({ ...prev, [idx]: err instanceof Error ? err.message : "Erro na busca." }));
    } finally {
      setSearchingIdx(null);
    }
  }

  async function generate() {
    setLoading(true);
    setError(null);
    setCopied(false);
    setLeads({});
    setLeadError({});
    try {
      const result = await fetchProspectingPlan(segment, region, niche);
      setPlan(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao gerar plano.");
    } finally {
      setLoading(false);
    }
  }

  function copyAbordagem() {
    if (!plan?.abordagem) return;
    navigator.clipboard.writeText(plan.abordagem).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div className="prospect-screen">
      <div className="prospect-config">
        <div className="ai-panel-title" style={{ marginBottom: 16 }}>
          <span className="ai-panel-icon">✦</span>
          <div>
            <p className="eyebrow">Prospecção com IA</p>
            <h3>Quem você quer captar?</h3>
          </div>
        </div>

        <div className="prospect-segments">
          {(Object.keys(SEGMENT_INFO) as ProspectSegment[]).map((seg) => {
            const info = SEGMENT_INFO[seg];
            return (
              <button
                key={seg}
                type="button"
                className={`prospect-segment ${segment === seg ? "active" : ""}`}
                onClick={() => setSegment(seg)}
              >
                <span className="prospect-segment-icon">{info.icon}</span>
                <strong>{info.label}</strong>
                <span className="prospect-segment-desc">{info.desc}</span>
              </button>
            );
          })}
        </div>

        <div className="prospect-inputs">
          <input
            className="ann-input"
            type="text"
            placeholder="Região ou cidade (opcional) — ex: São Paulo, interior de MG..."
            value={region}
            onChange={(e) => setRegion(e.target.value)}
          />
          <input
            className="ann-input"
            type="text"
            placeholder="Nicho específico (opcional) — ex: caminhões, motoboys, locadoras..."
            value={niche}
            onChange={(e) => setNiche(e.target.value)}
          />
        </div>

        <button className="ai-generate-btn" type="button" onClick={generate} disabled={loading} style={{ marginTop: 14 }}>
          {loading ? <><span className="ai-spinner" />Montando plano...</> : <>{plan ? "↺ Gerar novo plano" : "Gerar plano de prospecção"}</>}
        </button>

        {error && <p className="ai-error" style={{ marginTop: 12 }}>{error}</p>}
      </div>

      {plan && (
        <div className="prospect-result">
          {/* Perfil ideal */}
          <div className="prospect-card prospect-card-perfil">
            <p className="eyebrow">Cliente ideal</p>
            <p className="prospect-perfil-text">{plan.perfil}</p>
          </div>

          <div className="prospect-result-grid">
            {/* Onde encontrar */}
            <div className="prospect-card">
              <div className="prospect-card-head">
                <span className="prospect-card-emoji">📍</span>
                <h4>Onde encontrar</h4>
              </div>
              <ul className="prospect-list">
                {(plan.ondeEncontrar || []).map((item, i) => <li key={i}>{item}</li>)}
              </ul>
            </div>

            {/* Abordagem */}
            <div className="prospect-card">
              <div className="prospect-card-head">
                <span className="prospect-card-emoji">💬</span>
                <h4>Mensagem de abordagem</h4>
              </div>
              <p className="prospect-abordagem">{plan.abordagem}</p>
              <button className="ai-use-btn" type="button" onClick={copyAbordagem}>
                {copied ? "✓ Copiado!" : "Copiar mensagem"}
              </button>
            </div>
          </div>

          {/* Termos de busca com links */}
          <div className="prospect-card">
            <div className="prospect-card-head">
              <span className="prospect-card-emoji">🔎</span>
              <h4>Buscas prontas — clique para procurar clientes reais</h4>
            </div>
            <div className="prospect-searches">
              {(plan.termosBusca || []).map((term, i) => {
                const links = buildSearchLinks(term);
                const found = leads[i];
                const isSearching = searchingIdx === i;
                return (
                  <div className="prospect-search-block" key={i}>
                    <div className="prospect-search-row">
                      <span className="prospect-search-term">{term}</span>
                      <div className="prospect-search-links">
                        <button
                          className="prospect-link serper"
                          type="button"
                          onClick={() => runLeadSearch(i, term)}
                          disabled={isSearching}
                        >
                          {isSearching ? "Buscando..." : "🔎 Buscar empresas"}
                        </button>
                        <a href={links.google} target="_blank" rel="noreferrer" className="prospect-link google">Google</a>
                        <a href={links.maps} target="_blank" rel="noreferrer" className="prospect-link maps">Maps</a>
                        <a href={links.instagram} target="_blank" rel="noreferrer" className="prospect-link instagram">Instagram</a>
                        <a href={links.linkedin} target="_blank" rel="noreferrer" className="prospect-link linkedin">LinkedIn</a>
                      </div>
                    </div>
                    {leadError[i] && <p className="prospect-lead-error">{leadError[i]}</p>}
                    {found && found.length === 0 && <p className="prospect-lead-empty">Nenhuma empresa encontrada para esse termo.</p>}
                    {found && found.length > 0 && (
                      <div className="prospect-leads">
                        {[...found]
                          .map((lead) => ({ lead, score: scoreLead(lead) }))
                          .sort((a, b) => b.score.tier - a.score.tier)
                          .map(({ lead, score }, li) => (
                          <div className="prospect-lead" key={li}>
                            <div className="prospect-lead-main">
                              <div className="prospect-lead-name-row">
                                <strong>{lead.title}</strong>
                                <span className="prospect-lead-badge" style={{ background: score.color + "1a", color: score.color, borderColor: score.color + "44" }} title={score.reason}>
                                  {score.label}
                                </span>
                              </div>
                              {lead.category && <span className="prospect-lead-cat">{lead.category}</span>}
                              {lead.address && <span className="prospect-lead-addr">{lead.address}</span>}
                              <span className="prospect-lead-reason">{score.reason}</span>
                            </div>
                            <div className="prospect-lead-actions">
                              {lead.rating && <span className="prospect-lead-rating">★ {lead.rating}</span>}
                              {lead.phoneNumber && (
                                <a
                                  className="prospect-lead-whats"
                                  href={`https://wa.me/55${lead.phoneNumber.replace(/\D/g, "")}${plan.abordagem ? `?text=${encodeURIComponent(plan.abordagem.replace(/\[EMPRESA\]/gi, lead.title))}` : ""}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  title={`Abrir WhatsApp de ${lead.title} (${lead.phoneNumber})`}
                                >
                                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2c-5.46 0-9.9 4.44-9.9 9.9 0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.86 9.86 0 0 0 4.79 1.22h.01c5.46 0 9.9-4.44 9.9-9.9 0-2.64-1.03-5.13-2.9-7A9.82 9.82 0 0 0 12.04 2Zm0 18.13h-.01a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.11.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.37c0-4.54 3.7-8.23 8.24-8.23 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.82c0 4.54-3.69 8.4-8.24 8.4Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.16.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.01-.38.11-.51.11-.11.25-.29.37-.43.13-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.43-.14 0-.31-.01-.48-.01s-.43.06-.66.31c-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.28Z"/></svg>
                                  WhatsApp
                                </a>
                              )}
                              {lead.website && (
                                <a className="prospect-lead-site" href={lead.website} target="_blank" rel="noreferrer">Site</a>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="prospect-serper-note">As buscas de empresas usam créditos da Serper (2.500 grátis). Os links Google/Maps/Instagram/LinkedIn são ilimitados.</p>
          </div>

          {/* Dica de ouro */}
          {plan.dica && (
            <div className="prospect-card prospect-card-dica">
              <span className="prospect-card-emoji">💡</span>
              <div>
                <strong>Dica de ouro</strong>
                <p>{plan.dica}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {!plan && !loading && (
        <p className="prospect-empty">Escolha um segmento acima e clique em "Gerar plano de prospecção". A IA vai montar onde encontrar esses clientes, buscas prontas e a mensagem de abordagem.</p>
      )}
    </div>
  );
}

function UserWinbackPanel({ users }: { users: AdminUser[] }) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<AdminUser | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return users
      .filter((u) => {
        const name = (u.name || u.displayName || "").toLowerCase();
        const email = (u.email || "").toLowerCase();
        return name.includes(q) || email.includes(q);
      })
      .slice(0, 6);
  }, [users, search]);

  function selectUser(user: AdminUser) {
    setSelected(user);
    setSearch("");
    setTitle("");
    setBody("");
    setFeedback(null);
  }

  async function generate() {
    if (!selected) return;
    setAiLoading(true);
    setFeedback(null);
    try {
      const result = await fetchUserWinback(selected);
      setTitle(result.title || "");
      setBody(result.body || "");
    } catch (err) {
      setFeedback({ type: "error", message: err instanceof Error ? err.message : "Erro ao gerar mensagem." });
    } finally {
      setAiLoading(false);
    }
  }

  async function send() {
    if (!selected?.uid || !title.trim() || !body.trim()) return;
    setSending(true);
    setFeedback(null);
    try {
      const queueRef = doc(db, "push_queue", `${selected.uid}_${Date.now()}`);
      await setDoc(queueRef, {
        uid: selected.uid,
        title: title.trim(),
        body: body.trim(),
        status: "pending",
        createdAt: serverTimestamp(),
      });
      setFeedback({ type: "info", message: "Notificação na fila. Aguardando envio..." });
      const unsubscribe = onSnapshot(queueRef, (snap) => {
        const data = snap.data() as { status?: string; error?: string } | undefined;
        if (data?.status === "sent") { setFeedback({ type: "success", message: `Enviado para ${selected.name || "o usuário"}.` }); unsubscribe(); }
        if (data?.status === "no_token") { setFeedback({ type: "error", message: "Esse usuário está sem token FCM." }); unsubscribe(); }
        if (data?.status === "error") { setFeedback({ type: "error", message: data.error || "Erro ao enviar." }); unsubscribe(); }
      });
      window.setTimeout(() => unsubscribe(), 30000);
      setTitle("");
      setBody("");
    } catch {
      setFeedback({ type: "error", message: "Erro ao enfileirar notificação." });
    } finally {
      setSending(false);
    }
  }

  const hasToken = selected ? Boolean(selected.fcmToken) : false;

  return (
    <div className="comunicados-card">
      <div className="comunicados-card-header">
        <div className="comunicados-card-icon comunicados-icon-winback">🎯</div>
        <div className="comunicados-card-info">
          <h2 className="comunicados-card-title">Trazer um usuário de volta</h2>
          <p className="comunicados-card-desc">Busque um usuário, veja o perfil dele e gere com IA uma notificação personalizada usando o nome.</p>
        </div>
      </div>
      <div className="comunicados-card-divider" />

      {!selected ? (
        <div className="winback-search">
          <div className="users-search-wrap" style={{ width: "100%" }}>
            <svg className="users-search-icon" width="15" height="15" viewBox="0 0 15 15" fill="none">
              <circle cx="6.5" cy="6.5" r="4.5" stroke="currentColor" strokeWidth="1.4"/>
              <path d="M10 10l3 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
            </svg>
            <input
              className="users-search-input"
              style={{ width: "100%" }}
              type="search"
              placeholder="Buscar usuário por nome ou e-mail..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
            />
          </div>
          {matches.length > 0 && (
            <div className="winback-results">
              {matches.map((u, i) => {
                const plan = resolveUserPlanInfo(u);
                const name = u.name || u.displayName || "Usuário";
                return (
                  <button className="winback-result-item" type="button" key={u.uid || i} onClick={() => selectUser(u)}>
                    {u.photoURL ? (
                      <img className="winback-result-avatar" src={u.photoURL} alt="" referrerPolicy="no-referrer" />
                    ) : (
                      <span className={`winback-result-initials ${plan.isPremium ? "premium" : ""}`}>{initials(name)}</span>
                    )}
                    <div className="winback-result-info">
                      <span className="winback-result-name">{name}</span>
                      <span className="winback-result-email">{u.email}</span>
                    </div>
                    <span className={`badge ${plan.isPremium ? "premium" : "free"}`}>{plan.label}</span>
                  </button>
                );
              })}
            </div>
          )}
          {search.trim() && matches.length === 0 && (
            <p className="winback-empty">Nenhum usuário encontrado.</p>
          )}
        </div>
      ) : (
        <div className="winback-selected">
          <div className="winback-profile">
            {selected.photoURL ? (
              <img className="winback-profile-avatar" src={selected.photoURL} alt="" referrerPolicy="no-referrer" />
            ) : (
              <span className={`winback-profile-initials ${resolveUserPlanInfo(selected).isPremium ? "premium" : ""}`}>{initials(selected.name || selected.displayName)}</span>
            )}
            <div className="winback-profile-info">
              <strong>{selected.name || selected.displayName || "Usuário"}</strong>
              <span>{selected.email}</span>
            </div>
            <button className="winback-change" type="button" onClick={() => setSelected(null)}>Trocar</button>
          </div>

          <div className="winback-stats">
            <div><span>Plano</span><strong>{resolveUserPlanInfo(selected).label}</strong></div>
            <div><span>Veículos</span><strong>{getUserVehicleTotal(selected)}</strong></div>
            <div><span>Último login</span><strong>{formatLastAccess(selected.lastAccess)}</strong></div>
            <div><span>Cadastro</span><strong>{getUserAgeInfo(selected).detail}</strong></div>
          </div>

          {getUserVehicleNames(selected).length > 0 && (
            <div className="winback-vehicles">
              {getUserVehicleNames(selected).slice(0, 5).map((v, i) => <span key={i}>{v}</span>)}
            </div>
          )}

          <button className="ai-generate-btn winback-ai-btn" type="button" onClick={generate} disabled={aiLoading}>
            {aiLoading ? <><span className="ai-spinner" />Gerando...</> : <>✦ Gerar mensagem com IA</>}
          </button>

          <div className="form-stack" style={{ marginTop: 12 }}>
            <input className="ann-input" type="text" placeholder="Título da notificação" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
            <textarea className="ann-input" placeholder="Mensagem personalizada..." value={body} onChange={(e) => setBody(e.target.value)} rows={3} maxLength={300} />
          </div>

          {!hasToken && <p className="winback-no-token">⚠ Este usuário não tem token FCM registrado — pode não receber.</p>}
          {feedback && <div className={`permissions-feedback ${feedback.type}`} style={{ marginTop: 10 }}>{feedback.message}</div>}

          <button className="btn primary full-button" type="button" onClick={send} disabled={sending || !title.trim() || !body.trim()} style={{ marginTop: 12 }}>
            {sending ? "Enviando..." : `Enviar para ${(selected.name || "usuário").split(/\s+/)[0]}`}
          </button>
        </div>
      )}
    </div>
  );
}

function ComunicadosScreen({ announcement, pushNotif, users }: { announcement: Announcement | null; pushNotif: PushNotif | null; users: AdminUser[] }) {
  const [prefill, setPrefill] = useState<{ title: string; body: string } | null>(null);
  const [suggestions, setSuggestions] = useState<AISuggestion[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  async function generateSuggestions() {
    setAiLoading(true);
    setAiError(null);
    try {
      const result = await fetchAISuggestions(users);
      setSuggestions(result);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Erro ao gerar sugestões.");
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <div className="comunicados-screen">

      {/* ── Painel de IA ── */}
      <div className="ai-panel">
        <div className="ai-panel-header">
          <div className="ai-panel-title">
            <span className="ai-panel-icon">✦</span>
            <div>
              <p className="eyebrow">Inteligência artificial</p>
              <h3>Sugestões estratégicas de notificação</h3>
            </div>
          </div>
          <button className="ai-generate-btn" type="button" onClick={generateSuggestions} disabled={aiLoading}>
            {aiLoading ? (
              <><span className="ai-spinner" />Gerando...</>
            ) : (
              <>{suggestions.length > 0 ? "↺ Gerar novas" : "Gerar sugestões"}</>
            )}
          </button>
        </div>

        {aiError && <p className="ai-error">{aiError}</p>}

        {suggestions.length === 0 && !aiLoading && !aiError && (
          <p className="ai-empty">Clique em "Gerar sugestões" para receber ideias estratégicas baseadas na sua base de {users.length} usuários.</p>
        )}

        {suggestions.length > 0 && (
          <div className="ai-suggestions">
            {suggestions.map((s, i) => {
              const tag = resolveTag(s.tag);
              return (
                <div className="ai-suggestion-card" key={i}>
                  <div className="ai-suggestion-top">
                    <span className="ai-tag" style={{ background: tag.color + "18", color: tag.color, borderColor: tag.color + "40" }}>{tag.label}</span>
                    <span className="ai-suggestion-reason">{s.reason}</span>
                  </div>
                  <p className="ai-suggestion-title">{s.title}</p>
                  <p className="ai-suggestion-body">{s.body}</p>
                  <button className="ai-use-btn" type="button" onClick={() => setPrefill({ title: s.title, body: s.body })}>
                    Usar esta sugestão →
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Cards de envio ── */}
      <div className="comunicados-grid">
        <div className="comunicados-card">
          <div className="comunicados-card-header">
            <div className="comunicados-card-icon comunicados-icon-aviso">📢</div>
            <div className="comunicados-card-info">
              <h2 className="comunicados-card-title">Aviso in-app</h2>
              <p className="comunicados-card-desc">Aparece na abertura do app para todos os usuários. Pode ter prazo de expiração.</p>
            </div>
          </div>
          <div className="comunicados-card-divider" />
          <AnnouncementPanel announcement={announcement} bare />
        </div>

        <div className="comunicados-card">
          <div className="comunicados-card-header">
            <div className="comunicados-card-icon comunicados-icon-push">🔔</div>
            <div className="comunicados-card-info">
              <h2 className="comunicados-card-title">Notificação push</h2>
              <p className="comunicados-card-desc">Dispara uma notificação FCM para todos os dispositivos cadastrados em tempo real.</p>
            </div>
          </div>
          <div className="comunicados-card-divider" />
          <PushNotificationPanel pushNotif={pushNotif} bare prefill={prefill} onPrefillUsed={() => setPrefill(null)} />
        </div>
      </div>

      {/* ── Notificação individual (win-back) ── */}
      <UserWinbackPanel users={users} />
    </div>
  );
}

function PushNotificationPanel({ pushNotif, bare, prefill, onPrefillUsed }: { pushNotif: PushNotif | null; bare?: boolean; prefill?: { title: string; body: string } | null; onPrefillUsed?: () => void }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  useEffect(() => {
    if (prefill) {
      setTitle(prefill.title);
      setBody(prefill.body);
      onPrefillUsed?.();
      document.getElementById("pushNotifPanel")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [prefill]);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [saving, setSaving] = useState(false);

  const isSending = pushNotif?.status === "pending" || pushNotif?.status === "sending";

  async function queuePush() {
    if (!title.trim() || !body.trim()) {
      setFeedback({ type: "error", message: "Preencha título e mensagem antes de enviar." });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await setDoc(doc(db, "admin_push_notifications", "pending"), {
        title: title.trim(),
        body: body.trim(),
        status: "pending",
        createdAt: Date.now(),
        sentAt: null,
        sentCount: null,
        failCount: null,
        error: null,
      });
      setTitle("");
      setBody("");
      setFeedback({ type: "success", message: "Enfileirado. Execute npm run push:all:watch no terminal para disparar." });
    } catch (err) {
      console.error("Erro ao enfileirar push:", err);
      setFeedback({ type: "error", message: "Não foi possível enfileirar. Veja o console." });
    } finally {
      setSaving(false);
    }
  }

  function pushStatusLabel() {
    if (!pushNotif) return null;
    if (pushNotif.status === "pending") return "Aguardando processamento pelo script...";
    if (pushNotif.status === "sending") return "Enviando agora...";
    if (pushNotif.status === "sent") return `Enviado — ${pushNotif.sentCount ?? 0} dispositivos alcançados, ${pushNotif.failCount ?? 0} falhas`;
    if (pushNotif.status === "error") return `Erro: ${pushNotif.error}`;
    return null;
  }

  const inner = (
    <>
      <div className="form-stack">
        <input
          className="ann-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          type="text"
          placeholder="Título da notificação"
          maxLength={80}
        />
        <textarea
          className="ann-input"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Corpo da mensagem..."
          rows={3}
          maxLength={300}
        />
      </div>
      {feedback && <div className={`permissions-feedback ${feedback.type}`} style={{ marginTop: 10 }}>{feedback.message}</div>}
      {pushNotif && (
        <div className="ann-current">
          <p className="modal-section-title">Último disparo</p>
          <div className="ann-active-box">
            <div>
              <strong>{pushNotif.title}</strong>
              <p>{pushNotif.body}</p>
              <p className="ann-active-meta">{pushStatusLabel()}</p>
            </div>
          </div>
        </div>
      )}
      <p className="push-broadcast-hint">
        Após enviar, execute <code>npm run push:all:watch</code> no terminal para disparar via FCM.
      </p>
      <button className="btn primary full-button" type="button" onClick={queuePush} disabled={saving || isSending} style={{ marginTop: 8 }}>
        {saving ? "Enfileirando..." : isSending ? "Enviando..." : "Enviar para todos"}
      </button>
    </>
  );

  if (bare) return <div id="pushNotifPanel">{inner}</div>;

  return (
    <section className="metrics-panel" id="pushNotifPanel">
      <div className="metrics-panel-head">
        <p className="eyebrow">Push Notification</p>
        <h3>Notificação para todos</h3>
        {pushNotif?.status === "sent" && (
          <span className="growth-date-note" style={{ display: "inline-block", marginTop: 6 }}>{pushNotif.sentCount ?? 0} enviados</span>
        )}
      </div>
      {inner}
    </section>
  );
}

function UsersSection({ users, onSelect }: { users: AdminUser[]; onSelect: (user: AdminUser) => void }) {
  const [ageFilter, setAgeFilter] = useState<UserAgeFilter>("all");
  const [search, setSearch] = useState("");
  const totalPremium = users.filter((user) => resolveUserPlanInfo(user).isPremium).length;
  const totalVehicles = users.reduce((sum, user) => sum + getUserVehicleTotal(user), 0);
  const ageCounts = useMemo(
    () =>
      users.reduce(
        (acc, user) => {
          const age = getUserAgeInfo(user);
          acc[age.status] += 1;
          return acc;
        },
        { new: 0, veteran: 0, unknown: 0 } as Record<UserAgeStatus, number>
      ),
    [users]
  );
  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((user) => {
      if (ageFilter !== "all" && getUserAgeInfo(user).status !== ageFilter) return false;
      if (!q) return true;
      const name = (user.name || user.displayName || "").toLowerCase();
      const email = (user.email || "").toLowerCase();
      return name.includes(q) || email.includes(q);
    });
  }, [users, ageFilter, search]);
  const ageFilters: Array<{ value: UserAgeFilter; label: string; count: number }> = [
    { value: "all", label: "Todos", count: users.length },
    { value: "new", label: "Novatos", count: ageCounts.new },
    { value: "veteran", label: "Veteranos", count: ageCounts.veteran },
    { value: "unknown", label: "Sem data", count: ageCounts.unknown },
  ];

  return (
    <>
      <div className="users-section-head">
        <div className="users-section-title">
          <p className="eyebrow">Base de clientes</p>
          <h2>Usuários do Zellu</h2>
        </div>
        <div className="users-section-controls">
          <div className="users-controls-row">
            <div className="users-search-wrap">
              <svg className="users-search-icon" width="15" height="15" viewBox="0 0 15 15" fill="none">
                <circle cx="6.5" cy="6.5" r="4.5" stroke="currentColor" strokeWidth="1.4"/>
                <path d="M10 10l3 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
              </svg>
              <input
                className="users-search-input"
                type="search"
                placeholder="Buscar por nome ou e-mail..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button className="users-search-clear" type="button" onClick={() => setSearch("")}>×</button>
              )}
            </div>
            <div className="user-filter-row" aria-label="Filtrar usuarios por tempo de cadastro">
              {ageFilters.map((filter) => (
                <button
                  className={`user-filter-chip ${ageFilter === filter.value ? "active" : ""}`}
                  type="button"
                  key={filter.value}
                  onClick={() => setAgeFilter(filter.value)}
                >
                  <span>{filter.label}</span>
                  <strong>{filter.count}</strong>
                </button>
              ))}
            </div>
            <div className="counters">
              <div className="counter-pill premium">{totalPremium} premium</div>
              <div className="counter-pill vehicle">{totalVehicles} veículos</div>
            </div>
          </div>
        </div>
      </div>
      <div className="user-list">
        {users.length === 0 ? (
          <p className="empty">Aguardando dados...</p>
        ) : filteredUsers.length === 0 ? (
          <p className="empty">Nenhum usuario nesse filtro ainda.</p>
        ) : (
          filteredUsers.map((user, index) => {
            const plan = resolveUserPlanInfo(user);
            const age = getUserAgeInfo(user);
            const vehicles = getUserVehicleNames(user);
            const vehiclesTotal = getUserVehicleTotal(user);
            const previewVehicles = vehicles.slice(0, 3);
            const name = user.name || user.displayName || "Usuário";
            return (
              <button className="user-card" type="button" key={user.uid || `${user.email}-${index}`} onClick={() => onSelect(user)}>
                {user.photoURL ? (
                  <img className="user-avatar user-avatar-photo" src={user.photoURL} alt={name} referrerPolicy="no-referrer" />
                ) : (
                  <div className={`user-avatar ${plan.isPremium ? "premium-avatar" : ""}`}>{initials(name)}</div>
                )}
                <div className="user-name">{name}</div>
                <div className="user-email">{user.email || "-"}</div>
                <span className={`badge ${plan.isPremium ? "premium" : "free"}`}>{plan.label}</span>
                <span className={`user-age-pill ${age.status}`}>
                  {age.label}
                  <small>{age.detail}</small>
                </span>
                <div className="user-last-access">Último login: {formatLastAccess(user.lastAccess)}</div>
                <div className="user-vehicles">
                  <strong>{vehiclesTotal} veiculo{vehiclesTotal === 1 ? "" : "s"}</strong>
                  <div className="user-vehicle-chips">
                    {previewVehicles.length ? (
                      previewVehicles.map((vehicle) => <span key={vehicle}>{vehicle}</span>)
                    ) : (
                      <span>Nenhum veiculo</span>
                    )}
                    {vehicles.length > previewVehicles.length && <span>+{vehicles.length - previewVehicles.length}</span>}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </>
  );
}

function PermissionsModal({
  allowedAdmins,
  onClose,
  currentUserEmail,
}: {
  allowedAdmins: Set<string>;
  onClose: () => void;
  currentUserEmail: string | null;
}) {
  const [email, setEmail] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [saving, setSaving] = useState(false);
  const emails = Array.from(allowedAdmins).sort();

  async function addAdmin() {
    const normalized = normalizeEmail(email);
    if (!normalized || !isValidEmail(normalized)) {
      setFeedback({ type: "error", message: "Digite um e-mail valido para adicionar admin." });
      return;
    }
    if (allowedAdmins.has(normalized)) {
      setFeedback({ type: "error", message: "Esse e-mail ja esta na lista de admins." });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await setDoc(
        adminAccessRef,
        {
          allowedEmails: arrayUnion(normalized),
          updatedAt: new Date().toISOString(),
          updatedBy: currentUserEmail,
        },
        { merge: true }
      );
      setEmail("");
      setFeedback({ type: "success", message: `Admin adicionado: ${normalized}` });
    } catch (error) {
      console.error("Erro ao adicionar admin:", error);
      setFeedback({ type: "error", message: "Erro ao adicionar admin. Veja o console." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal onClose={onClose} className="permissions-modal">
      <div className="modal-avatar admin-avatar">ADM</div>
      <div className="modal-name">Gerenciar permissões</div>
      <div className="form-stack wide">
        <input
          className="ann-input"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") void addAdmin();
          }}
          type="email"
          placeholder="novo-admin@email.com"
          autoComplete="off"
        />
        <button className="btn accent" type="button" onClick={addAdmin} disabled={saving}>
          {saving ? "Adicionando..." : "Adicionar admin"}
        </button>
      </div>
      {feedback && <div className={`permissions-feedback ${feedback.type}`}>{feedback.message}</div>}
      <div className="admin-list">
        {emails.length ? emails.map((item) => <span className="admin-email-chip" key={item}>{item}</span>) : <span className="admin-email-chip">Nenhum admin configurado</span>}
      </div>
    </Modal>
  );
}

function PushNotificationForm({ uid, hasFcmToken }: { uid?: string; hasFcmToken: boolean }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  async function sendPush() {
    if (!uid || !title.trim() || !body.trim()) return;
    setSending(true);
    setFeedback(null);
    try {
      const queueRef = doc(db, "push_queue", `${uid}_${Date.now()}`);
      await setDoc(queueRef, {
        uid,
        title: title.trim(),
        body: body.trim(),
        status: "pending",
        createdAt: serverTimestamp(),
      });
      setTitle("");
      setBody("");
      setFeedback({ type: "info", message: "Notificação na fila. Aguardando o processador enviar..." });
      const unsubscribe = onSnapshot(queueRef, (snapshot) => {
        const data = snapshot.data() as { status?: string; error?: string } | undefined;
        if (data?.status === "sent") {
          setFeedback({ type: "success", message: "Notificação enviada pelo Firebase." });
          unsubscribe();
        }
        if (data?.status === "no_token") {
          setFeedback({ type: "error", message: "Esse usuário ficou sem token FCM na hora do envio." });
          unsubscribe();
        }
        if (data?.status === "error") {
          setFeedback({ type: "error", message: data.error || "Erro ao enviar notificação." });
          unsubscribe();
        }
      });
      window.setTimeout(() => {
        unsubscribe();
        setFeedback((current) => current?.type === "info"
          ? { type: "info", message: "Notificação ainda pendente. Inicie o processador com npm run push." }
          : current
        );
      }, 30000);
    } catch (err) {
      setFeedback({ type: "error", message: "Erro ao enfileirar notificação." });
    } finally {
      setSending(false);
    }
  }

  if (!hasFcmToken) {
    return (
      <p className="push-no-token">
        Sem token FCM. O app precisa ser recompilado com a nova versão e o usuário precisa fazer login novamente.
      </p>
    );
  }

  return (
    <div className="push-form">
      <input
        className="push-input"
        type="text"
        placeholder="Título"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={100}
      />
      <textarea
        className="push-textarea"
        placeholder="Mensagem"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={300}
        rows={3}
      />
      {feedback && <p className={`push-feedback ${feedback.type}`}>{feedback.message}</p>}
      <button
        className="btn accent push-send-btn"
        type="button"
        onClick={sendPush}
        disabled={sending || !title.trim() || !body.trim()}
      >
        {sending ? "Enviando..." : "Enviar notificação"}
      </button>
    </div>
  );
}

function UserDetailPage({
  user,
  hasDeviceToken,
  onBack,
  onUserChange,
}: {
  user: AdminUser;
  hasDeviceToken: boolean;
  onBack: () => void;
  onUserChange: (user: AdminUser) => void;
}) {
  const planInfo = resolveUserPlanInfo(user);
  const name = user.name || user.displayName || "Usuário";
  const reminders = Number(user.remindersTotal || 0);
  const vehicles = getUserVehicleNames(user);
  const vehiclesTotal = getUserVehicleTotal(user);
  const age = getUserAgeInfo(user);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);

  async function updateUser(data: Partial<AdminUser>) {
    if (!user.uid) return;
    const userRef = doc(db, "admin_users", user.uid);
    const controlsRef = doc(db, "admin_users", user.uid, "controls", "admin");
    await setDoc(userRef, data, { merge: true });
    const controlsData: Partial<AdminUser> = {};
    if ("adminPremiumOverride" in data) controlsData.adminPremiumOverride = data.adminPremiumOverride;
    if ("adminPremiumPlan" in data) controlsData.adminPremiumPlan = data.adminPremiumPlan;
    if ("adminPremiumActivatedAt" in data) controlsData.adminPremiumActivatedAt = data.adminPremiumActivatedAt;
    if ("adminReminderLimitOverride" in data) controlsData.adminReminderLimitOverride = data.adminReminderLimitOverride;
    if ("adminReminderLimitUpdatedAt" in data) controlsData.adminReminderLimitUpdatedAt = data.adminReminderLimitUpdatedAt;
    if ("adminEbookOverride" in data) controlsData.adminEbookOverride = data.adminEbookOverride;
    if (Object.keys(controlsData).length > 0) {
      try { await setDoc(controlsRef, controlsData, { merge: true }); } catch {}
    }
    onUserChange({ ...user, ...data });
  }

  async function handleDelete() {
    if (!user.uid) return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db, "admin_users", user.uid));
      onBack();
    } catch (error) {
      console.error("Erro ao apagar usuário:", error);
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  return (
    <div className="user-detail-page">
      <div className="user-detail-body">
        <div className="user-detail-profile">
          {user.photoURL ? (
            <>
              <img
                className="user-detail-avatar user-avatar-photo user-avatar-clickable"
                src={user.photoURL}
                alt={name}
                referrerPolicy="no-referrer"
                onClick={() => setPhotoOpen(true)}
              />
              {photoOpen && (
                <div className="photo-lightbox" onClick={() => setPhotoOpen(false)}>
                  <img src={user.photoURL} alt={name} referrerPolicy="no-referrer" />
                </div>
              )}
            </>
          ) : (
            <div className={`user-detail-avatar ${planInfo.isPremium ? "premium-avatar" : ""}`}>{initials(name)}</div>
          )}
          <div className="user-detail-info">
            <h2 className="user-detail-name">{name}</h2>
            <p className="user-detail-email">{user.email || "-"}</p>
            <div className="user-detail-meta">
              <span className={`badge ${planInfo.isPremium ? "premium" : "free"}`}>{planInfo.label}</span>
              <span className={`user-age-pill ${age.status}`}>{age.label}<small>{age.detail}</small></span>
            </div>
            <p className="user-detail-last-access">Último login: {formatLastAccess(user.lastAccess)}</p>
          </div>
        </div>

        <div className="user-detail-stats">
          <div className="user-detail-stat">
            <strong>{reminders}</strong>
            <span>Avisos criados</span>
          </div>
          <div className="user-detail-stat">
            <strong>{vehiclesTotal}</strong>
            <span>Veículos</span>
          </div>
        </div>

        <div className="user-detail-section">
          <p className="user-detail-section-title">Veículos cadastrados</p>
          {vehicles.length > 0 ? (
            <div className="vehicle-list">
              {vehicles.map((v) => <div className="vehicle-item" key={v}>{v}</div>)}
            </div>
          ) : (
            <p className="user-detail-empty">Nenhum veículo sincronizado ainda</p>
          )}
        </div>

        <div className="user-detail-section">
          <p className="user-detail-section-title">Enviar notificação</p>
          <PushNotificationForm uid={user.uid} hasFcmToken={!!user.fcmToken || hasDeviceToken} />
        </div>

        <div className="user-detail-section">
          <p className="user-detail-section-title">Controles administrativos</p>
          <div className="user-detail-controls">
            <PremiumOverride user={user} onUpdate={updateUser} />
            <ReminderLimitOverride user={user} onUpdate={updateUser} />
            <EbookOverride user={user} onUpdate={updateUser} />
          </div>
        </div>

        <div className="modal-danger-zone">
          {!confirmDelete ? (
            <button className="btn-danger-outline" type="button" onClick={() => setConfirmDelete(true)}>
              Apagar usuário
            </button>
          ) : (
            <div className="delete-confirm">
              <p>Tem certeza? Esta ação remove o usuário do painel permanentemente.</p>
              <div className="delete-confirm-actions">
                <button className="btn-danger" type="button" onClick={handleDelete} disabled={deleting}>
                  {deleting ? "Apagando..." : "Sim, apagar"}
                </button>
                <button className="btn-secondary" type="button" onClick={() => setConfirmDelete(false)} disabled={deleting}>
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function UserModal({
  user,
  onClose,
  onUserChange,
}: {
  user: AdminUser;
  onClose: () => void;
  onUserChange: (user: AdminUser) => void;
}) {
  const planInfo = resolveUserPlanInfo(user);
  const name = user.name || user.displayName || "Usuário";
  const reminders = Number(user.remindersTotal || 0);
  const vehicles = getUserVehicleNames(user);
  const vehiclesTotal = getUserVehicleTotal(user);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    if (!user.uid) return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db, "admin_users", user.uid));
      onClose();
    } catch (error) {
      console.error("Erro ao apagar usuário:", error);
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  async function updateUser(data: Partial<AdminUser>) {
    if (!user.uid) return;
    const userRef = doc(db, "admin_users", user.uid);
    const controlsRef = doc(db, "admin_users", user.uid, "controls", "admin");
    await setDoc(userRef, data, { merge: true });

    const controlsData: Partial<AdminUser> = {};
    if ("adminPremiumOverride" in data) controlsData.adminPremiumOverride = data.adminPremiumOverride;
    if ("adminPremiumPlan" in data) controlsData.adminPremiumPlan = data.adminPremiumPlan;
    if ("adminPremiumActivatedAt" in data) controlsData.adminPremiumActivatedAt = data.adminPremiumActivatedAt;
    if ("adminReminderLimitOverride" in data) controlsData.adminReminderLimitOverride = data.adminReminderLimitOverride;
    if ("adminReminderLimitUpdatedAt" in data) controlsData.adminReminderLimitUpdatedAt = data.adminReminderLimitUpdatedAt;
    if ("adminEbookOverride" in data) controlsData.adminEbookOverride = data.adminEbookOverride;

    if (Object.keys(controlsData).length > 0) {
      try {
        await setDoc(controlsRef, controlsData, { merge: true });
      } catch (error) {
        console.warn("Controle admin salvo no documento principal, mas falhou no documento economico:", error);
      }
    }
    onUserChange({ ...user, ...data });
  }

  return (
    <Modal onClose={onClose}>
      <div className={`modal-avatar ${planInfo.isPremium ? "premium-avatar" : ""}`}>{initials(name)}</div>
      <div className="modal-name">{name}</div>
      <div className="modal-email">{user.email || "-"}</div>
      <div className="modal-badge-row">
        <span className={`badge ${planInfo.isPremium ? "premium" : "free"}`}>{planInfo.label}</span>
      </div>
      <p className="modal-last-access">Último login: {formatLastAccess(user.lastAccess)}</p>
      <div className="modal-stats">
        <div className="modal-stat">
          <strong>{reminders}</strong>
          <span>Avisos criados</span>
        </div>
        <div className="modal-stat">
          <strong>{vehiclesTotal}</strong>
          <span>Veiculos</span>
        </div>
      </div>
      <div className="modal-section">
        {vehicles.length > 0 ? (
          <>
            <p className="modal-section-title">Veículos cadastrados</p>
            <div className="vehicle-list">
              {vehicles.map((vehicle) => (
                <div className="vehicle-item" key={vehicle}>
                  {vehicle}
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="modal-section-title center">Nenhum veículo sincronizado ainda</p>
        )}
      </div>
      <div className="modal-override">
        <PremiumOverride user={user} onUpdate={updateUser} />
        <ReminderLimitOverride user={user} onUpdate={updateUser} />
        <EbookOverride user={user} onUpdate={updateUser} />
      </div>
      <div className="modal-danger-zone">
        {!confirmDelete ? (
          <button className="btn-danger-outline" type="button" onClick={() => setConfirmDelete(true)}>
            Apagar usuário
          </button>
        ) : (
          <div className="delete-confirm">
            <p>Tem certeza? Esta ação remove o usuário do painel permanentemente.</p>
            <div className="delete-confirm-actions">
              <button className="btn-danger" type="button" onClick={handleDelete} disabled={deleting}>
                {deleting ? "Apagando..." : "Sim, apagar"}
              </button>
              <button className="btn-secondary" type="button" onClick={() => setConfirmDelete(false)} disabled={deleting}>
                Cancelar
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

function ReminderLimitOverride({ user, onUpdate }: { user: AdminUser; onUpdate: (data: Partial<AdminUser>) => Promise<void> }) {
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const planInfo = resolveUserPlanInfo(user);
  const baseLimit = reminderLimitForPlanLabel(planInfo.label);
  const override =
    typeof user.adminReminderLimitOverride === "number" && user.adminReminderLimitOverride > 0
      ? Math.floor(user.adminReminderLimitOverride)
      : null;
  const effectiveLimit = baseLimit === null ? null : Math.max(baseLimit, override || 0);
  const used = Number(user.remindersTotal || 0);
  const [value, setValue] = useState(() => String(override ?? effectiveLimit ?? ""));

  useEffect(() => {
    setValue(String(override ?? effectiveLimit ?? ""));
  }, [override, effectiveLimit, user.uid]);

  async function saveLimit(nextValue = value) {
    if (baseLimit === null) return;
    const parsed = Number(nextValue);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setFeedback({ type: "error", message: "Digite um limite total valido, tipo 10, 20 ou 50." });
      return;
    }
    const normalized = Math.floor(parsed);
    if (normalized < baseLimit) {
      setFeedback({ type: "error", message: `Esse plano ja libera ${baseLimit} avisos. Use um numero igual ou maior.` });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await onUpdate({
        adminReminderLimitOverride: normalized,
        adminReminderLimitUpdatedAt: new Date().toISOString(),
      });
      setFeedback({ type: "success", message: `Limite liberado: ${normalized.toLocaleString("pt-BR")} avisos/registros.` });
    } catch (error) {
      console.error("Erro ao salvar limite de avisos:", error);
      setFeedback({ type: "error", message: "Nao deu pra salvar a cota agora. Veja o console." });
    } finally {
      setSaving(false);
    }
  }

  async function clearLimit() {
    setSaving(true);
    setFeedback(null);
    try {
      await onUpdate({
        adminReminderLimitOverride: null,
        adminReminderLimitUpdatedAt: new Date().toISOString(),
      });
      setFeedback({ type: "success", message: "Cota admin removida. Vale o limite normal do plano." });
    } finally {
      setSaving(false);
    }
  }

  const progress = effectiveLimit && effectiveLimit > 0 ? Math.min(100, Math.round((used / effectiveLimit) * 100)) : 100;

  if (baseLimit === null) {
    return (
      <div className="limit-override-box spaced">
        <div className="override-info">
          <strong>Cota de avisos do plano</strong>
          <span>Enterprise ja fica sem limite de avisos/registros no app.</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`limit-override-box spaced ${override ? "active" : ""}`}>
      <div className="limit-override-head">
        <div className="override-info">
          <strong>Cota de avisos do plano</strong>
          <span>
            Plano {planInfo.label}: {formatReminderLimit(baseLimit)}. Liberado agora: {formatReminderLimit(effectiveLimit)}.
          </span>
        </div>
        {override && (
          <button className="override-btn remove" type="button" disabled={saving} onClick={clearLimit}>
            Remover
          </button>
        )}
      </div>
      <div className="limit-meter" aria-label="Uso de avisos">
        <div style={{ width: `${progress}%` }} />
      </div>
      <div className="limit-meta">
        <span>{used.toLocaleString("pt-BR")} usados</span>
        <span>{formatReminderLimit(effectiveLimit)} liberados</span>
      </div>
      <div className="limit-controls">
        <input
          className="limit-input"
          type="number"
          min={baseLimit}
          step={1}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          aria-label="Limite total de avisos e registros"
        />
        <button className="override-btn grant" type="button" disabled={saving} onClick={() => saveLimit()}>
          {saving ? "Salvando..." : "Salvar"}
        </button>
      </div>
      <div className="limit-quick-actions">
        {[5, 10, 25, 50].map((amount) => (
          <button
            className="plan-pick-btn"
            type="button"
            key={amount}
            disabled={saving}
            onClick={() => setValue(String((effectiveLimit || baseLimit) + amount))}
          >
            +{amount}
          </button>
        ))}
      </div>
      {feedback && <div className={`permissions-feedback ${feedback.type}`}>{feedback.message}</div>}
    </div>
  );
}

function PremiumOverride({ user, onUpdate }: { user: AdminUser; onUpdate: (data: Partial<AdminUser>) => Promise<void> }) {
  const [planPickerOpen, setPlanPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const isOverride = user.adminPremiumOverride === true;
  const currentPlan = user.adminPremiumPlan || "FROTA";

  async function save(data: Partial<AdminUser>) {
    setSaving(true);
    try {
      await onUpdate(data);
      if (data.adminPremiumOverride === true) setPlanPickerOpen(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className={`override-box ${isOverride ? "active" : ""}`}>
        <div className="override-info">
          <strong>
            {isOverride ? "Premium via admin ativo" : "Acesso premium"}
            {isOverride && <span className={`plan-badge plan-${currentPlan.toLowerCase()}`}>{currentPlan}</span>}
          </strong>
          <span>{isOverride ? "Override ativo. Não interfere em assinatura real." : "Conceder acesso premium sem cobrança."}</span>
        </div>
        {isOverride ? (
          <button className="override-btn remove" type="button" disabled={saving} onClick={() => save({ adminPremiumOverride: false, adminPremiumPlan: null })}>
            Remover
          </button>
        ) : (
          <button className="override-btn grant" type="button" disabled={saving} onClick={() => setPlanPickerOpen((value) => !value)}>
            Ativar
          </button>
        )}
      </div>
      {planPickerOpen && !isOverride && (
        <div className="plan-picker">
          <p className="plan-picker-label">Escolha o plano a liberar:</p>
          <div className="plan-picker-btns">
            {["LITE", "FROTA", "ENTERPRISE"].map((plan) => (
              <button
                className="plan-pick-btn"
                type="button"
                key={plan}
                disabled={saving || isOverride}
                onClick={() =>
                  save({
                    adminPremiumOverride: true,
                    adminPremiumPlan: plan,
                    adminPremiumActivatedAt: new Date().toISOString(),
                  })
                }
              >
                {plan}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function EbookOverride({ user, onUpdate }: { user: AdminUser; onUpdate: (data: Partial<AdminUser>) => Promise<void> }) {
  const [saving, setSaving] = useState(false);
  const isOverride = user.adminEbookOverride === true;

  async function toggle() {
    setSaving(true);
    try {
      await onUpdate({ adminEbookOverride: !isOverride });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={`override-box ${isOverride ? "active" : ""} spaced`}>
      <div className="override-info">
        <strong>{isOverride ? "Ebooks via admin ativo" : "Acesso ebooks"}</strong>
        <span>{isOverride ? "Acesso à biblioteca de ebooks por override." : "Liberar biblioteca de ebooks sem cobrança."}</span>
      </div>
      <button className={`override-btn ${isOverride ? "remove" : "grant"}`} type="button" disabled={saving} onClick={toggle}>
        {isOverride ? "Remover" : "Ativar"}
      </button>
    </div>
  );
}

function Modal({ children, onClose, className = "" }: { children: React.ReactNode; onClose: () => void; className?: string }) {
  useEffect(() => {
    function handleKeydown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeydown);
    return () => document.removeEventListener("keydown", handleKeydown);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className={`modal ${className}`} onClick={(event) => event.stopPropagation()}>
        <button className="modal-close" type="button" onClick={onClose}>
          x
        </button>
        {children}
      </div>
    </div>
  );
}
