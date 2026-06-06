import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  setDoc,
  arrayUnion,
  onSnapshot,
  orderBy,
  query,
  limit
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

const ALLOWED_ADMINS = ["guilhermedevsistemas@gmail.com", "hiasminlorrane8@gmail.com"];

const firebaseConfig = {
  apiKey: "AIzaSyB244k7_Yh4_K3ZAMHJcz4vjl1k5hKCr4I",
  authDomain: "carlembrete.firebaseapp.com",
  projectId: "carlembrete",
  storageBucket: "carlembrete.firebasestorage.app",
  appId: "1:101479851038:android:eee122f164f5346a153a0f"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const authGate    = document.getElementById("authGate");
const appShell    = document.getElementById("appShell");
const authMessage = document.getElementById("authMessage");
const loginBtn    = document.getElementById("loginButton");
const logoutBtn   = document.getElementById("logoutButton");
const userLabel   = document.getElementById("authUserLabel");
const userList      = document.getElementById("userList");
const counters      = document.getElementById("counters");
const topbar        = document.getElementById("topbar");
const sideMenu      = document.getElementById("sideMenu");
const sideMenuBackdrop = document.getElementById("sideMenuBackdrop");
const sideMenuToggle = document.getElementById("sideMenuToggle");
const sideMenuClose = document.getElementById("sideMenuClose");
const modalBackdrop        = document.getElementById("modalBackdrop");
const modalClose           = document.getElementById("modalClose");
const announcementButton   = document.getElementById("announcementButton");
const announcementPanel    = document.getElementById("announcementPanel");
const permissionsBackdrop  = document.getElementById("permissionsBackdrop");
const permissionsClose     = document.getElementById("permissionsClose");
const permissionsButton    = document.getElementById("permissionsButton");
const permissionsFeedback  = document.getElementById("permissionsFeedback");
const addAdminButton       = document.getElementById("addAdminButton");
const adminEmailInput      = document.getElementById("adminEmailInput");
const adminList            = document.getElementById("adminList");
const globeCanvas          = document.getElementById("globeCanvas");
const globeUsersCount      = document.getElementById("globeUsersCount");
const globeWrap            = document.getElementById("globeWrap");
const globeZoomInBtn       = document.getElementById("globeZoomIn");
const globeZoomOutBtn      = document.getElementById("globeZoomOut");
const globeZoomValue       = document.getElementById("globeZoomValue");
const globeActiveCount     = document.getElementById("globeActiveCount");
const globeRegisteredCount = document.getElementById("globeRegisteredCount");

let allUsers = [];

let unsubscribeUsers = null;
let unsubscribeAdminAccess = null;
let allowedAdminsSet = new Set(ALLOWED_ADMINS);
const adminAccessRef = doc(db, "admin_settings", "access");
let globePoints = [];
let globeAnimFrame = null;
let globeRotation = 0;
let globeLastTs = 0;
let globeZoom = 1;
const GLOBE_ZOOM_MIN = 0.8;
const GLOBE_ZOOM_MAX = 1.45;
const GLOBE_ZOOM_STEP = 0.08;
let earthTexture = null;
let earthTextureReady = false;
let earthTextureFailed = false;
let earthTextureData = null;
let earthLightsMask = null;
const GLOBE_ROTATION_SPEED = 0.18;
const EARTH_TEXTURE_URLS = [
  // Primeiro tenta asset local (sem CORS), depois fontes públicas.
  "./assets/earth-texture.jpg",
  "https://upload.wikimedia.org/wikipedia/commons/2/23/Blue_Marble_2002.png",
  "https://upload.wikimedia.org/wikipedia/commons/8/80/Equirectangular_projection_SW.jpg"
];
const GLOBE_STYLE = "real"; // "classic" | "real"

function showGate(msg) {
  authMessage.textContent = msg;
  authGate.classList.remove("hidden");
  appShell.classList.add("hidden");
  topbar?.classList.remove("topbar-hidden");
  closeSideMenu();
}

function showShell() {
  authGate.classList.add("hidden");
  appShell.classList.remove("hidden");
  syncTopbarVisibility();
}

function normalizeEmail(value) {
  return (value || "").trim().toLowerCase();
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function renderAdminList() {
  if (!adminList) return;
  const emails = Array.from(allowedAdminsSet).sort();
  adminList.innerHTML = emails.length
    ? emails.map((email) => `<span class="admin-email-chip">${email}</span>`).join("")
    : '<span class="admin-email-chip">Nenhum admin configurado</span>';
}

function setPermissionsFeedback(msg, type = "info") {
  if (!permissionsFeedback) return;
  permissionsFeedback.textContent = msg;
  permissionsFeedback.className = `permissions-feedback ${type}`.trim();
}

function clearPermissionsFeedback() {
  if (!permissionsFeedback) return;
  permissionsFeedback.textContent = "";
  permissionsFeedback.className = "permissions-feedback hidden";
}

function openSideMenu() {
  sideMenu?.classList.remove("hidden");
  sideMenuBackdrop?.classList.remove("hidden");
}

function closeSideMenu() {
  sideMenu?.classList.add("hidden");
  sideMenuBackdrop?.classList.add("hidden");
}

function openPermissions() {
  closeSideMenu();
  renderAdminList();
  clearPermissionsFeedback();
  permissionsBackdrop?.classList.remove("hidden");
}

function closePermissions() {
  clearPermissionsFeedback();
  permissionsBackdrop?.classList.add("hidden");
}

function syncTopbarVisibility() {
  if (!topbar) return;
  topbar.classList.remove("topbar-hidden");
}

async function fetchAllowedAdminsSet() {
  try {
    const snap = await getDoc(adminAccessRef);
    const fromDb = snap.exists() ? (snap.data().allowedEmails || []) : [];
    const normalized = [
      ...ALLOWED_ADMINS.map(normalizeEmail),
      ...fromDb.map(normalizeEmail)
    ].filter(Boolean);
    return new Set(normalized);
  } catch (err) {
    console.error("Erro ao carregar admins:", err);
  }
  return new Set(ALLOWED_ADMINS.map(normalizeEmail));
}

function stopAdminAccessLive() {
  if (unsubscribeAdminAccess) {
    unsubscribeAdminAccess();
    unsubscribeAdminAccess = null;
  }
}

function startAdminAccessLive() {
  stopAdminAccessLive();
  unsubscribeAdminAccess = onSnapshot(adminAccessRef, (snap) => {
    const fromDb = snap.exists() ? (snap.data().allowedEmails || []) : [];
    const normalized = [
      ...ALLOWED_ADMINS.map(normalizeEmail),
      ...fromDb.map(normalizeEmail)
    ].filter(Boolean);
    allowedAdminsSet = new Set(normalized);
    renderAdminList();
  }, (err) => {
    console.error("Erro ao acompanhar admins:", err);
    allowedAdminsSet = new Set(ALLOWED_ADMINS.map(normalizeEmail));
    renderAdminList();
  });
}

const COUNTRY_CENTERS = {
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
  BO: { lat: -16.3, lng: -63.6 }
};

let LAND_POINTS = [];
let LAND_COAST_POINTS = [];

// Polígonos simplificados para uma leitura de mapa no globo (lat/lng).
const LAND_POLYGONS = [
  // América do Norte
  [
    { lat: 72, lng: -168 }, { lat: 69, lng: -155 }, { lat: 64, lng: -143 },
    { lat: 60, lng: -133 }, { lat: 57, lng: -126 }, { lat: 52, lng: -124 },
    { lat: 48, lng: -124 }, { lat: 42, lng: -124 }, { lat: 33, lng: -117 },
    { lat: 27, lng: -112 }, { lat: 23, lng: -107 }, { lat: 19, lng: -100 },
    { lat: 16, lng: -92 }, { lat: 18, lng: -84 }, { lat: 25, lng: -81 },
    { lat: 30, lng: -81 }, { lat: 35, lng: -77 }, { lat: 41, lng: -73 },
    { lat: 46, lng: -66 }, { lat: 50, lng: -62 }, { lat: 55, lng: -60 },
    { lat: 60, lng: -65 }, { lat: 64, lng: -74 }, { lat: 67, lng: -88 },
    { lat: 70, lng: -110 }, { lat: 72, lng: -135 }
  ],
  // Groenlândia
  [
    { lat: 83, lng: -64 }, { lat: 75, lng: -22 }, { lat: 60, lng: -28 },
    { lat: 60, lng: -48 }, { lat: 68, lng: -58 }, { lat: 76, lng: -65 }
  ],
  // América do Sul
  [
    { lat: 12, lng: -79 }, { lat: 9, lng: -75 }, { lat: 8, lng: -67 },
    { lat: 6, lng: -60 }, { lat: 3, lng: -52 }, { lat: -1, lng: -49 },
    { lat: -8, lng: -46 }, { lat: -16, lng: -44 }, { lat: -23, lng: -46 },
    { lat: -31, lng: -51 }, { lat: -38, lng: -57 }, { lat: -45, lng: -64 },
    { lat: -54, lng: -69 }, { lat: -50, lng: -73 }, { lat: -40, lng: -74 },
    { lat: -30, lng: -72 }, { lat: -19, lng: -72 }, { lat: -9, lng: -76 },
    { lat: -2, lng: -79 }
  ],
  // África
  [
    { lat: 37, lng: -10 }, { lat: 35, lng: 16 }, { lat: 31, lng: 32 },
    { lat: 21, lng: 42 }, { lat: 10, lng: 50 }, { lat: -6, lng: 45 },
    { lat: -20, lng: 34 }, { lat: -35, lng: 18 }, { lat: -31, lng: 8 },
    { lat: -5, lng: -8 }, { lat: 14, lng: -17 }, { lat: 30, lng: -8 }
  ],
  // Eurásia
  [
    { lat: 71, lng: -10 }, { lat: 70, lng: 5 }, { lat: 69, lng: 24 },
    { lat: 67, lng: 42 }, { lat: 67, lng: 63 }, { lat: 66, lng: 84 },
    { lat: 65, lng: 105 }, { lat: 63, lng: 126 }, { lat: 59, lng: 145 },
    { lat: 53, lng: 160 }, { lat: 48, lng: 154 }, { lat: 44, lng: 145 },
    { lat: 40, lng: 136 }, { lat: 35, lng: 126 }, { lat: 30, lng: 121 },
    { lat: 24, lng: 114 }, { lat: 18, lng: 108 }, { lat: 12, lng: 102 },
    { lat: 8, lng: 95 }, { lat: 8, lng: 83 }, { lat: 11, lng: 74 },
    { lat: 18, lng: 70 }, { lat: 24, lng: 66 }, { lat: 30, lng: 59 },
    { lat: 35, lng: 45 }, { lat: 40, lng: 35 }, { lat: 45, lng: 28 },
    { lat: 47, lng: 18 }, { lat: 50, lng: 10 }, { lat: 54, lng: 2 },
    { lat: 58, lng: -3 }, { lat: 62, lng: -8 }, { lat: 67, lng: -10 }
  ],
  // Europa (refino para ficar com cara de mapa na região)
  [
    { lat: 36, lng: -10 }, { lat: 43, lng: -8 }, { lat: 50, lng: -5 },
    { lat: 55, lng: 0 }, { lat: 60, lng: 8 }, { lat: 61, lng: 17 },
    { lat: 59, lng: 26 }, { lat: 56, lng: 33 }, { lat: 50, lng: 36 },
    { lat: 45, lng: 30 }, { lat: 42, lng: 22 }, { lat: 40, lng: 16 },
    { lat: 38, lng: 9 }, { lat: 36, lng: 2 }
  ],
  // Península Arábica + Índia (refino)
  [
    { lat: 30, lng: 35 }, { lat: 28, lng: 45 }, { lat: 21, lng: 56 },
    { lat: 13, lng: 50 }, { lat: 14, lng: 42 }, { lat: 21, lng: 38 }
  ],
  [
    { lat: 27, lng: 68 }, { lat: 29, lng: 77 }, { lat: 23, lng: 89 },
    { lat: 8, lng: 78 }, { lat: 10, lng: 72 }, { lat: 18, lng: 70 }
  ],
  // Austrália
  [
    { lat: -11, lng: 113 }, { lat: -18, lng: 147 }, { lat: -28, lng: 154 },
    { lat: -39, lng: 146 }, { lat: -43, lng: 133 }, { lat: -33, lng: 115 },
    { lat: -20, lng: 113 }
  ],
  // Japão
  [
    { lat: 45, lng: 141 }, { lat: 39, lng: 142 }, { lat: 33, lng: 137 },
    { lat: 31, lng: 130 }, { lat: 35, lng: 131 }, { lat: 41, lng: 140 }
  ],
  // Nova Zelândia
  [
    { lat: -35, lng: 173 }, { lat: -39, lng: 176 }, { lat: -45, lng: 169 },
    { lat: -42, lng: 166 }, { lat: -37, lng: 170 }
  ]
];

function pointInPolygon(lat, lng, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const yi = polygon[i].lat;
    const xi = polygon[i].lng;
    const yj = polygon[j].lat;
    const xj = polygon[j].lng;
    const intersect = ((yi > lat) !== (yj > lat)) &&
      (lng < ((xj - xi) * (lat - yi)) / ((yj - yi) || 1e-9) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function interpolateGeo(a, b, t) {
  return {
    lat: a.lat + (b.lat - a.lat) * t,
    lng: a.lng + (b.lng - a.lng) * t
  };
}

function buildLandPoints() {
  const fillPts = [];
  const coastPts = [];
  const step = 1.05;

  LAND_POLYGONS.forEach((poly) => {
    let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
    poly.forEach((p) => {
      minLat = Math.min(minLat, p.lat);
      maxLat = Math.max(maxLat, p.lat);
      minLng = Math.min(minLng, p.lng);
      maxLng = Math.max(maxLng, p.lng);
    });

    for (let lat = minLat; lat <= maxLat; lat += step) {
      for (let lng = minLng; lng <= maxLng; lng += step) {
        if (pointInPolygon(lat, lng, poly)) fillPts.push({ lat, lng });
      }
    }

    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const dist = Math.max(Math.abs(a.lat - b.lat), Math.abs(a.lng - b.lng));
      const parts = Math.max(2, Math.ceil(dist / 0.85));
      for (let k = 0; k <= parts; k++) {
        coastPts.push(interpolateGeo(a, b, k / parts));
      }
    }
  });

  LAND_POINTS = fillPts;
  LAND_COAST_POINTS = coastPts;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function numberOrNull(v) {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = Number(v.replace(",", "."));
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function normalizeCountry(value) {
  if (!value) return null;
  const s = String(value).trim().toUpperCase();
  if (COUNTRY_CENTERS[s]) return s;
  const byName = {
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
    UK: "GB"
  };
  const key = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "");
  return byName[key] || null;
}

function wrapLng(lng) {
  let v = lng;
  while (v > 180) v -= 360;
  while (v < -180) v += 360;
  return v;
}

function geoDistanceDeg(a, b) {
  const avgLat = ((a.lat + b.lat) * 0.5) * (Math.PI / 180);
  const dx = (a.lng - b.lng) * Math.cos(avgLat);
  const dy = a.lat - b.lat;
  return Math.sqrt(dx * dx + dy * dy);
}

function spreadGeoPoints(items, minDistDeg = 4.2) {
  const placed = [];
  return items.map((item, idx) => {
    let candidate = { ...item };
    for (let attempt = 0; attempt < 12; attempt++) {
      const collides = placed.some((p) => geoDistanceDeg(candidate, p) < minDistDeg);
      if (!collides) break;
      const angle = ((idx * 47 + attempt * 71) % 360) * (Math.PI / 180);
      const radius = 0.8 + attempt * 0.9;
      candidate = {
        ...item,
        lat: clamp(item.lat + Math.sin(angle) * radius, -85, 85),
        lng: wrapLng(item.lng + Math.cos(angle) * radius)
      };
    }
    placed.push(candidate);
    return candidate;
  });
}

function extractUserPoint(u, index) {
  const directLat = numberOrNull(u.lat ?? u.latitude ?? u.userLat ?? u.geoLat ?? u.locationLat);
  const directLng = numberOrNull(u.lng ?? u.lon ?? u.long ?? u.longitude ?? u.userLng ?? u.geoLng ?? u.locationLng);
  if (directLat !== null && directLng !== null) {
    return { lat: clamp(directLat, -90, 90), lng: clamp(directLng, -180, 180) };
  }

  const nestedLat = numberOrNull(u.location?.lat ?? u.location?.latitude ?? u.geo?.lat ?? u.geo?.latitude);
  const nestedLng = numberOrNull(u.location?.lng ?? u.location?.longitude ?? u.geo?.lng ?? u.geo?.longitude);
  if (nestedLat !== null && nestedLng !== null) {
    return { lat: clamp(nestedLat, -90, 90), lng: clamp(nestedLng, -180, 180) };
  }

  const localeCountry = (u.locale || "").includes("-") ? u.locale.split("-").pop() : null;
  const countryCode = normalizeCountry(
    u.countryCode ??
    u.country ??
    u.pais ??
    u.país ??
    u.location?.countryCode ??
    u.location?.country ??
    localeCountry
  );
  const center = countryCode ? COUNTRY_CENTERS[countryCode] : COUNTRY_CENTERS.BR;

  // Jitter leve para não empilhar tudo no mesmo pixel.
  const jitterA = ((index * 37) % 100) / 100 - 0.5;
  const jitterB = ((index * 53) % 100) / 100 - 0.5;
  return {
    lat: clamp(center.lat + jitterA * 3.2, -85, 85),
    lng: clamp(center.lng + jitterB * 3.2, -180, 180)
  };
}

function latLngToSphere(lat, lng) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  return {
    x: Math.sin(phi) * Math.cos(theta),
    y: Math.cos(phi),
    z: Math.sin(phi) * Math.sin(theta)
  };
}

function rotatePointXz(p, rotation) {
  const cosR = Math.cos(rotation);
  const sinR = Math.sin(rotation);
  return {
    x: p.x * cosR - p.z * sinR,
    y: p.y,
    z: p.x * sinR + p.z * cosR
  };
}

function hash2dInt(x, y) {
  let n = x * 374761393 + y * 668265263;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function buildCityLightsMask(imageData) {
  const tw = imageData.width;
  const th = imageData.height;
  const data = imageData.data;
  const mask = new Uint8Array(tw * th);

  for (let y = 0; y < th; y++) {
    const latDeg = 90 - (y / (th - 1)) * 180;
    const latNorm = Math.abs((y / (th - 1)) * 2 - 1); // 0 no equador, 1 nos polos
    const latitudeFactor = clamp(1 - Math.pow(latNorm, 1.7), 0, 1);

    // Remove luzes na Antártica.
    if (latDeg < -58) continue;

    for (let x = 0; x < tw; x++) {
      const i = (y * tw + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      // Heuristica simples para terra: menos azul e mais verde/vermelho.
      const isLandLike = (g > b * 0.9 && r > 50) || (r > b * 1.02 && g > 45);
      if (!isLandLike) continue;

      // Densidade de luz maior em latitudes medias/baixas.
      const popBias = 0.18 + latitudeFactor * 0.68;
      const n = hash2dInt(x, y);
      if (n > popBias * 0.09) continue;

      // Intensidade base da luz (0..255)
      const intensity = Math.floor(90 + 165 * hash2dInt(x + 17, y + 31));
      mask[y * tw + x] = intensity;
    }
  }

  return mask;
}

function loadEarthTexture() {
  if (earthTextureReady || earthTextureFailed || earthTexture) return;
  const tryLoad = (index) => {
    if (index >= EARTH_TEXTURE_URLS.length) {
      earthTextureFailed = true;
      earthTexture = null;
      console.warn("Falha ao carregar textura real do globo, usando fallback clássico.");
      return;
    }
    const img = new Image();
    const url = EARTH_TEXTURE_URLS[index];
    if (/^https?:\/\//i.test(url)) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => {
      earthTexture = img;
      const textureCanvas = document.createElement("canvas");
      textureCanvas.width = img.naturalWidth || img.width;
      textureCanvas.height = img.naturalHeight || img.height;
      const tctx = textureCanvas.getContext("2d");
      if (tctx) {
        tctx.drawImage(img, 0, 0);
        earthTextureData = tctx.getImageData(0, 0, textureCanvas.width, textureCanvas.height);
        earthLightsMask = buildCityLightsMask(earthTextureData);
      }
      earthTextureReady = true;
      earthTextureFailed = false;
    };
    img.onerror = () => {
      tryLoad(index + 1);
    };
    img.src = url;
  };
  tryLoad(0);
}

function drawEarthTexture(ctx, cx, cy, radius, rotation) {
  if (!earthTextureReady || !earthTextureData) return false;
  const tex = earthTextureData;
  const tw = tex.width;
  const th = tex.height;
  const tdata = tex.data;
  const lights = earthLightsMask;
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

  for (let py = 0; py < size; py++) {
    const sy = (top + py - cy) / radius;
    for (let px = 0; px < size; px++) {
      const sx = (left + px - cx) / radius;
      const d2 = sx * sx + sy * sy;
      if (d2 > 1) continue;

      const sz = Math.sqrt(1 - d2);

      // Coordenada na esfera visível (p) e inversão de rotação para amostrar textura (q).
      const pxs = sx;
      const pys = -sy;
      const pzs = sz;
      const qx = pxs * cosR + pzs * sinR;
      const qy = pys;
      const qz = -pxs * sinR + pzs * cosR;

      let theta = Math.atan2(qz, qx);
      if (theta < 0) theta += twoPi;
      const phi = Math.acos(clamp(qy, -1, 1));
      const u = theta / twoPi;
      const v = phi / Math.PI;

      const tx = Math.min(tw - 1, Math.max(0, Math.floor(u * (tw - 1))));
      const ty = Math.min(th - 1, Math.max(0, Math.floor(v * (th - 1))));
      const ti = (ty * tw + tx) * 4;
      const oi = (py * size + px) * 4;

      const baseR = tdata[ti];
      const baseG = tdata[ti + 1];
      const baseB = tdata[ti + 2];

      // Termindor dia/noite: luz solar fixa enquanto a Terra gira.
      const light = pxs * sun.x + pys * sun.y + pzs * sun.z;
      const dayMix = clamp((light + 0.14) / 0.28, 0, 1); // faixa de transição (crepúsculo)
      const brightness = 0.22 + dayMix * 0.78;
      const nightMix = 1 - dayMix;

      let rr = Math.min(255, Math.floor(baseR * brightness * 0.96));
      let gg = Math.min(255, Math.floor(baseG * brightness * 0.98));
      let bb = Math.min(255, Math.floor(baseB * brightness + 34 * nightMix));

      // Luzes urbanas na noite (apenas em terra).
      if (lights && nightMix > 0.28) {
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

function drawGlobeFrame(ts) {
  if (!globeCanvas) return;
  const ctx = globeCanvas.getContext("2d");
  if (!ctx) return;

  const dt = globeLastTs ? (ts - globeLastTs) / 1000 : 0.016;
  globeLastTs = ts;
  globeRotation += dt * GLOBE_ROTATION_SPEED;

  const w = globeCanvas.width;
  const h = globeCanvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const radius = Math.min(w, h) * 0.35 * globeZoom;

  ctx.clearRect(0, 0, w, h);

  const ocean = ctx.createRadialGradient(cx - radius * 0.34, cy - radius * 0.36, radius * 0.1, cx, cy, radius);
  ocean.addColorStop(0, "#3da0ff");
  ocean.addColorStop(0.62, "#1173cd");
  ocean.addColorStop(1, "#0a3f9f");
  ctx.fillStyle = ocean;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  const drewTexture = GLOBE_STYLE === "real" ? drawEarthTexture(ctx, cx, cy, radius, globeRotation) : false;
  if (!drewTexture) {
    // Continentes clássicos (estilo mapa).
    if (LAND_POINTS.length === 0) buildLandPoints();
    LAND_POINTS.forEach((lp) => {
      const p = rotatePointXz(latLngToSphere(lp.lat, lp.lng), globeRotation);
      if (p.z < 0) return;
      const px = cx + p.x * radius;
      const py = cy - p.y * radius;
      const alpha = clamp(0.84 + p.z * 0.15, 0.84, 1);
      const r = 1.45 + p.z * 0.45;
      ctx.fillStyle = `rgba(103, 219, 79, ${alpha})`;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    });

    LAND_COAST_POINTS.forEach((lp) => {
      const p = rotatePointXz(latLngToSphere(lp.lat, lp.lng), globeRotation);
      if (p.z < 0) return;
      const px = cx + p.x * radius;
      const py = cy - p.y * radius;
      const alpha = clamp(0.5 + p.z * 0.35, 0.5, 0.9);
      const r = 0.9 + p.z * 0.28;
      ctx.fillStyle = `rgba(43, 143, 47, ${alpha})`;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  const pulseTime = ts * 0.001;
  const plotted = globePoints
    .map((p) => {
      const rotated = rotatePointXz(p, globeRotation);
      return { ...rotated, phase: p.phase, active: p.active };
    })
    .sort((a, b) => a.z - b.z);

  plotted.forEach((p) => {
    if (p.z < -0.06) return;
    const px = cx + p.x * radius;
    const py = cy - p.y * radius;
    const alpha = clamp((p.z + 1) / 2, 0.25, 1);
    const pulse = 0.80 + 0.44 * Math.sin(pulseTime * 2.6 + p.phase);
    const dotR = (2.25 + alpha * 1.7) * pulse;
    const dotColor = p.active ? "255,214,90" : "141,214,255";

    ctx.fillStyle = `rgba(${dotColor}, ${alpha})`;
    ctx.beginPath();
    ctx.arc(px, py, dotR, 0, Math.PI * 2);
    ctx.fill();

    // Halo do pulso para ficar mais visível.
    const haloAlpha = (p.active ? 0.38 : 0.29) * alpha * pulse;
    ctx.strokeStyle = `rgba(${dotColor}, ${haloAlpha})`;
    ctx.lineWidth = p.active ? 2.05 : 1.65;
    ctx.beginPath();
    ctx.arc(px, py, dotR + (p.active ? 3.35 : 2.55), 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.86})`;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.arc(px, py, dotR + (p.active ? 1.95 : 1.45), 0, Math.PI * 2);
    ctx.stroke();
  });

  const atmosphere = ctx.createRadialGradient(cx, cy, radius * 0.82, cx, cy, radius * 1.1);
  atmosphere.addColorStop(0, "rgba(200,230,255,0)");
  atmosphere.addColorStop(1, "rgba(181,219,255,0.18)");
  ctx.fillStyle = atmosphere;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.08, 0, Math.PI * 2);
  ctx.fill();

  globeAnimFrame = requestAnimationFrame(drawGlobeFrame);
}

function setGlobeZoom(nextZoom) {
  globeZoom = clamp(nextZoom, GLOBE_ZOOM_MIN, GLOBE_ZOOM_MAX);
  if (globeZoomValue) {
    globeZoomValue.textContent = `${Math.round(globeZoom * 100)}%`;
  }
}

function renderGlobe(users) {
  if (!globeCanvas) return;
  if (GLOBE_STYLE === "real") loadEarthTexture();
  syncGlobeCanvasSize();
  const rawPoints = users.map((u, i) => {
    const point = extractUserPoint(u, i);
    const reminders = Number(u.remindersTotal || 0);
    return {
      lat: point.lat,
      lng: point.lng,
      active: reminders > 0,
      phase: ((i * 43) % 360) * (Math.PI / 180)
    };
  });
  const spaced = spreadGeoPoints(rawPoints, 4.2);
  globePoints = spaced.map((p) => {
    const xyz = latLngToSphere(p.lat, p.lng);
    return { ...xyz, active: p.active, phase: p.phase };
  });

  const activeUsers = rawPoints.filter((p) => p.active).length;

  if (globeUsersCount) {
    globeUsersCount.textContent = `${globePoints.length} ${globePoints.length === 1 ? "ponto" : "pontos"}`;
  }
  if (globeActiveCount) {
    globeActiveCount.textContent = `Ativos: ${activeUsers}`;
  }
  if (globeRegisteredCount) {
    globeRegisteredCount.textContent = `Cadastrados: ${users.length}`;
  }

  if (!globeAnimFrame) {
    globeLastTs = 0;
    globeAnimFrame = requestAnimationFrame(drawGlobeFrame);
  }
}

function syncGlobeCanvasSize() {
  if (!globeCanvas) return;
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  const targetW = Math.max(320, Math.floor(globeCanvas.clientWidth || 720));
  const targetH = targetW;
  const pixelW = Math.floor(targetW * dpr);
  const pixelH = Math.floor(targetH * dpr);
  if (globeCanvas.width !== pixelW || globeCanvas.height !== pixelH) {
    globeCanvas.width = pixelW;
    globeCanvas.height = pixelH;
  }
}

function toDate(v) {
  if (!v) return null;
  if (v.toDate) return v.toDate();
  return new Date(v);
}

function relativeTime(date) {
  if (!date) return "—";
  const diff = Date.now() - date.getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h}h`;
  const d = Math.floor(h / 24);
  return `há ${d}d`;
}

function formatDateTimePt(date) {
  if (!date || Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function formatTimeUntil(date) {
  if (!date || Number.isNaN(date.getTime())) return "—";
  const diff = date.getTime() - Date.now();
  if (diff <= 0) return "expirado";
  const hours = Math.ceil(diff / (60 * 60 * 1000));
  if (hours < 24) return `em ${hours}h`;
  const days = Math.ceil(hours / 24);
  return `em ${days} dia${days > 1 ? "s" : ""}`;
}

function getAnnouncementMetaText(data) {
  const createdAt = toDate(data?.createdAt);
  const expiresAt = toDate(data?.expiresAt);
  const durationLabel = expiresAt ? "Temporário" : "Mostrar apenas uma vez";
  const createdLabel = createdAt ? formatDateTimePt(createdAt) : "não informado";
  const expiresLabel = expiresAt
    ? `${formatDateTimePt(expiresAt)} (${formatTimeUntil(expiresAt)})`
    : "sem expiração automática";
  return `Duração: ${durationLabel} • Criado em: ${createdLabel} • Expira: ${expiresLabel}`;
}

function initials(name) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function resolveUserPlanInfo(u) {
  const overrideEnabled = u.adminPremiumOverride === true;
  const overridePlan = String(u.adminPremiumPlan || "").trim().toUpperCase();

  const rawCandidates = [
    u.planTierName,
    u.planName,
    u.plan,
    u.tier,
    u.subscriptionPlan,
    u.subscription?.plan,
    u.billing?.plan,
    u.payment?.plan
  ]
    .filter((v) => v !== undefined && v !== null)
    .map((v) => String(v).trim())
    .filter(Boolean);

  const normalized = rawCandidates.map((v) => v.toUpperCase());
  const joined = normalized.join(" ");
  const hasPremiumFlag =
    u.isPremium === true ||
    u.premium === true ||
    u.subscriptionActive === true ||
    u.hasActiveSubscription === true;

  const premiumByTier =
    normalized.includes("PREMIUM") ||
    normalized.includes("LITE") ||
    normalized.includes("FROTA") ||
    normalized.includes("ENTERPRISE") ||
    /PREMIUM|LITE|FROTA|ENTERPRISE/.test(joined);

  const isPremium = overrideEnabled || hasPremiumFlag || premiumByTier;

  const planLabel =
    (overrideEnabled && (overridePlan || "FROTA")) ||
    normalized.find((v) => ["LITE", "FROTA", "ENTERPRISE"].includes(v)) ||
    (normalized.includes("PREMIUM") ? "PREMIUM" : null);

  return {
    isPremium,
    label: isPremium ? (planLabel || "PREMIUM") : "FREE"
  };
}

function openModal(u) {
  const planInfo = resolveUserPlanInfo(u);
  const isPremium = planInfo.isPremium;
  const name = u.name || u.displayName || "Usuário";
  const reminders = u.remindersTotal || 0;
  const vehicles = u.vehicleNames || [];
  const vehiclesTotal = u.vehiclesTotal ?? vehicles.length;
  document.getElementById("modalAvatar").className = `modal-avatar ${isPremium ? "premium-avatar" : ""}`;
  document.getElementById("modalAvatar").textContent = initials(name);
  document.getElementById("modalName").textContent = name;
  document.getElementById("modalEmail").textContent = u.email || "—";
  document.getElementById("modalBadgeRow").innerHTML =
    `<span class="badge ${isPremium ? "premium" : "free"}">${planInfo.label}</span>`;

  document.getElementById("modalStats").innerHTML = `
    <div class="modal-stat">
      <strong>${reminders}</strong>
      <span>Avisos criados</span>
    </div>
    <div class="modal-stat">
      <strong>${vehiclesTotal}</strong>
      <span>Registros</span>
    </div>
  `;

  document.getElementById("modalLastAccess").textContent = "";
  renderOverrideButton(u);

  const vehicleSection = document.getElementById("modalVehicles");
  if (vehicles.length > 0) {
    vehicleSection.innerHTML = `
      <p class="modal-section-title">Veículos cadastrados</p>
      <div class="vehicle-list">
        ${vehicles.map((v) => `<div class="vehicle-item">${v}</div>`).join("")}
      </div>
    `;
  } else {
    vehicleSection.innerHTML = `<p class="modal-section-title" style="text-align:center;width:100%">Nenhum veículo sincronizado ainda</p>`;
  }

  modalBackdrop.classList.remove("hidden");
}

function renderOverrideButton(u) {
  const isOverride = u.adminPremiumOverride === true;
  const isEbookOverride = u.adminEbookOverride === true;
  const currentPlan = u.adminPremiumPlan || "FROTA";
  const el = document.getElementById("modalOverride");

  const planBadge = isOverride
    ? `<span class="plan-badge plan-${currentPlan.toLowerCase()}">${currentPlan}</span>`
    : "";

  el.innerHTML = `
    <div class="override-box ${isOverride ? "active" : ""}">
      <div class="override-info">
        <strong>${isOverride ? `Premium via admin ativo ${planBadge}` : "Acesso premium"}</strong>
        <span>${isOverride ? "Override ativo. Não interfere em assinatura real." : "Conceder acesso premium sem cobrança."}</span>
      </div>
      ${isOverride
        ? `<button class="override-btn remove" data-uid="${u.uid}" data-action="remove-premium">Remover</button>`
        : `<button class="override-btn grant" data-uid="${u.uid}" data-action="show-plan-picker">Ativar</button>`
      }
    </div>
    <div id="planPicker" class="plan-picker hidden">
      <p class="plan-picker-label">Escolha o plano a liberar:</p>
      <div class="plan-picker-btns">
        <button class="plan-pick-btn" data-uid="${u.uid}" data-plan="LITE">LITE</button>
        <button class="plan-pick-btn" data-uid="${u.uid}" data-plan="FROTA">FROTA</button>
        <button class="plan-pick-btn" data-uid="${u.uid}" data-plan="ENTERPRISE">ENTERPRISE</button>
      </div>
    </div>
    <div class="override-box ${isEbookOverride ? "active" : ""}" style="margin-top:10px">
      <div class="override-info">
        <strong>${isEbookOverride ? "Ebooks via admin ativo" : "Acesso ebooks"}</strong>
        <span>${isEbookOverride ? "Acesso à biblioteca de ebooks por override." : "Liberar biblioteca de ebooks sem cobrança."}</span>
      </div>
      <button class="override-btn ${isEbookOverride ? "remove" : "grant"}" data-uid="${u.uid}" data-action="${isEbookOverride ? "remove-ebook" : "grant-ebook"}">
        ${isEbookOverride ? "Remover" : "Ativar"}
      </button>
    </div>
  `;

  el.querySelector("[data-action='show-plan-picker']")?.addEventListener("click", () => {
    document.getElementById("planPicker").classList.toggle("hidden");
  });

  el.querySelector("[data-action='remove-premium']")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true; btn.textContent = "...";
    try {
      await setDoc(doc(db, "admin_users", u.uid), { adminPremiumOverride: false, adminPremiumPlan: null }, { merge: true });
      u.adminPremiumOverride = false;
      u.adminPremiumPlan = null;
      renderOverrideButton(u);
    } catch (err) {
      console.error(err);
      btn.disabled = false; btn.textContent = "Remover";
    }
  });

  el.querySelectorAll(".plan-pick-btn").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const plan = e.currentTarget.dataset.plan;
      e.currentTarget.disabled = true; e.currentTarget.textContent = "...";
      try {
        await setDoc(doc(db, "admin_users", u.uid), { adminPremiumOverride: true, adminPremiumPlan: plan }, { merge: true });
        u.adminPremiumOverride = true;
        u.adminPremiumPlan = plan;
        renderOverrideButton(u);
      } catch (err) {
        console.error(err);
        e.currentTarget.disabled = false; e.currentTarget.textContent = plan;
      }
    });
  });

  el.querySelector("[data-action='remove-ebook']")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true; btn.textContent = "...";
    try {
      await setDoc(doc(db, "admin_users", u.uid), { adminEbookOverride: false }, { merge: true });
      u.adminEbookOverride = false;
      renderOverrideButton(u);
    } catch (err) {
      console.error(err);
      btn.disabled = false; btn.textContent = "Remover";
    }
  });

  el.querySelector("[data-action='grant-ebook']")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true; btn.textContent = "...";
    try {
      await setDoc(doc(db, "admin_users", u.uid), { adminEbookOverride: true }, { merge: true });
      u.adminEbookOverride = true;
      renderOverrideButton(u);
    } catch (err) {
      console.error(err);
      btn.disabled = false; btn.textContent = "Ativar";
    }
  });
}

function closeModal() {
  modalBackdrop.classList.add("hidden");
  const lastAccess = document.getElementById("modalLastAccess");
  if (lastAccess) lastAccess.textContent = "";
}

function renderStats(users) {
  const total = users.length;
  const premium = users.filter((u) => resolveUserPlanInfo(u).isPremium).length;
  const free = total - premium;
  const convRate = total ? ((premium / total) * 100).toFixed(1) : "0.0";
  const totalReminders = users.reduce((s, u) => s + (u.remindersTotal || 0), 0);
  const totalVehicles = users.reduce((s, u) => s + (u.vehiclesTotal || 0), 0);
  const totalRecords = users.reduce((s, u) => {
    const explicit = u.recordsCreated ?? u.registrosCriados ?? u.recordsTotal;
    if (typeof explicit === "number" && Number.isFinite(explicit)) return s + explicit;
    return s + (u.remindersTotal || 0) + (u.vehiclesTotal || 0);
  }, 0);

  document.getElementById("statsGrid").innerHTML = [
    { label: "Total de usuários", value: total, sub: `${premium} premium · ${free} free`, tone: "neutral" },
    { label: "Conversão premium", value: `${convRate}%`, sub: `${premium} de ${total} usuários`, tone: "teal" },
    { label: "Avisos criados", value: totalReminders, sub: "total acumulado", tone: "blue" },
    { label: "Registros criados", value: totalRecords, sub: "avisos + registros gerais", tone: "violet" },
    { label: "Veículos cadastrados", value: totalVehicles, sub: "total acumulado", tone: "amber", wide: true },
  ].map(({ label, value, sub, tone, wide }) => `
    <div class="stat-card stat-${tone}${wide ? " stat-card-wide" : ""}">
      <p class="eyebrow">${label}</p>
      <strong>${value}</strong>
      <p>${sub}</p>
    </div>
  `).join("");
}
function renderUsers(users) {
  allUsers = users;
  const now = Date.now();
  let totalPremium = 0;
  let totalOnline = 0;

  const rows = users.map((u) => {
    const planInfo = resolveUserPlanInfo(u);
    const isPremium = planInfo.isPremium;
    const reminders = u.remindersTotal || 0;

    if (isPremium) totalPremium++;

    const name = u.name || u.displayName || "Usuário";
    const badgeLabel = planInfo.label;
    return `
      <div class="user-card" data-uid="${u.uid || ""}">
        <div class="user-avatar ${isPremium ? "premium-avatar" : ""}">${initials(name)}</div>
        <div class="user-name">${name}</div>
        <div class="user-email">${u.email || "—"}</div>
        <span class="badge ${isPremium ? "premium" : "free"}">${badgeLabel}</span>
      </div>
    `;
  });

  userList.innerHTML = rows.length ? rows.join("") : '<p class="empty">Nenhum usuário encontrado.</p>';

  counters.innerHTML = `
    <div class="counter-pill">${users.length} total</div>
    <div class="counter-pill premium">${totalPremium} premium</div>
  `;
}

// Event delegation — never loses click handlers even when DOM is rebuilt
userList.addEventListener("click", async (e) => {
  const card = e.target.closest(".user-card");
  if (!card) return;
  const uid = card.dataset.uid;
  if (!uid) return;
  let user = allUsers.find((u) => u.uid === uid);
  if (!user) {
    // Fallback: fetch directly from Firestore (handles stale allUsers after long idle)
    try {
      const snap = await getDoc(doc(db, "admin_users", uid));
      if (snap.exists()) user = snap.data();
    } catch (err) {
      console.error("Erro ao buscar usuário:", err);
    }
  }
  if (user) openModal(user);
});

let reconnectTimer = null;

function startLiveUsers() {
  if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
  stopLiveUsers();

  const q = query(
    collection(db, "admin_users"),
    orderBy("updatedAt", "desc"),
    limit(100)
  );

  unsubscribeUsers = onSnapshot(
    q,
    (snap) => {
      const users = snap.docs.map((d) => d.data());
      renderStats(users);
      renderUsers(users);
      renderGlobe(users);
    },
    (err) => {
      console.error(err);
      unsubscribeUsers = null;
      reconnectTimer = setTimeout(() => {
        const currentUser = auth.currentUser;
        if (currentUser && ALLOWED_ADMINS.includes((currentUser.email || "").toLowerCase())) {
          startLiveUsers();
        }
      }, 10000);
    }
  );
}

function stopLiveUsers() {
  if (unsubscribeUsers) {
    unsubscribeUsers();
    unsubscribeUsers = null;
  }
}

modalClose.addEventListener("click", closeModal);
modalBackdrop.addEventListener("click", (e) => { if (e.target === modalBackdrop) closeModal(); });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeModal();
    closeAnnouncement();
    closePermissions();
    closeSideMenu();
  }
});

async function loadAnnouncementFormState() {
  const currentWrap = document.getElementById("annCurrentWrap");
  const activeMeta = document.getElementById("annActiveMeta");
  const emptyState = document.getElementById("annEmptyState");
  const snap = await getDoc(doc(db, "admin_announcements", "current")).catch(() => null);
  if (snap?.exists() && snap.data().active) {
    document.getElementById("annActiveTitle").textContent = snap.data().title || "";
    document.getElementById("annActiveBody").textContent  = snap.data().description || "";
    if (activeMeta) activeMeta.textContent = getAnnouncementMetaText(snap.data());
    currentWrap?.classList.remove("hidden");
    emptyState?.classList.add("hidden");
  } else {
    if (activeMeta) activeMeta.textContent = "";
    currentWrap?.classList.add("hidden");
    emptyState?.classList.remove("hidden");
  }
}

async function openAnnouncement() {
  closeSideMenu();
  announcementPanel?.scrollIntoView({ behavior: "smooth", block: "start" });
  await loadAnnouncementFormState();
  document.getElementById("annTitle")?.focus();
}

function closeAnnouncement() {
  // Formulário de aviso agora fica fixo no card lateral.
}

announcementButton?.addEventListener("click", openAnnouncement);
permissionsButton?.addEventListener("click", openPermissions);
permissionsClose?.addEventListener("click", closePermissions);
permissionsBackdrop?.addEventListener("click", (e) => {
  if (e.target === permissionsBackdrop) closePermissions();
});
sideMenuToggle?.addEventListener("click", openSideMenu);
sideMenuClose?.addEventListener("click", closeSideMenu);
sideMenuBackdrop?.addEventListener("click", closeSideMenu);

document.getElementById("annSend").addEventListener("click", async () => {
  const title = document.getElementById("annTitle").value.trim();
  const description = document.getElementById("annBody").value.trim();
  if (!title || !description) {
    setBanner("Preencha título e descrição antes de enviar.", "error");
    return;
  }
  const btn = document.getElementById("annSend");
  btn.disabled = true;
  btn.textContent = "Enviando...";
  try {
    const days = Number(document.getElementById("annDuration").value);
    const expiresAt = days > 0 ? Date.now() + days * 24 * 60 * 60 * 1000 : null;
    await setDoc(doc(db, "admin_announcements", "current"), {
      title,
      description,
      active: true,
      id: Date.now().toString(),
      expiresAt,
      createdAt: new Date().toISOString()
    });
    document.getElementById("annTitle").value = "";
    document.getElementById("annBody").value = "";
    await loadAnnouncementFormState();
  } catch (err) {
    console.error(err);
  } finally {
    btn.disabled = false;
    btn.textContent = "Enviar para todos";
  }
});

document.getElementById("annDeactivate").addEventListener("click", async () => {
  await setDoc(doc(db, "admin_announcements", "current"), { active: false }, { merge: true });
  await loadAnnouncementFormState();
});

addAdminButton?.addEventListener("click", async () => {
  const email = normalizeEmail(adminEmailInput?.value);
  if (!email || !isValidEmail(email)) {
    setPermissionsFeedback("Digite um e-mail válido para adicionar admin.", "error");
    return;
  }
  if (allowedAdminsSet.has(email)) {
    setPermissionsFeedback("Esse e-mail já está na lista de admins.", "error");
    return;
  }

  clearPermissionsFeedback();
  addAdminButton.disabled = true;
  addAdminButton.textContent = "Adicionando...";
  try {
    await setDoc(adminAccessRef, {
      allowedEmails: arrayUnion(email),
      updatedAt: new Date().toISOString(),
      updatedBy: auth.currentUser?.email || null
    }, { merge: true });
    if (adminEmailInput) adminEmailInput.value = "";
    setPermissionsFeedback(`Admin adicionado: ${email}`, "success");
  } catch (err) {
    const code = err?.code || "erro-desconhecido";
    const message = err?.message || "Falha sem detalhes retornados pelo Firebase.";
    console.error("Erro ao adicionar admin:", {
      code,
      message,
      currentUser: auth.currentUser?.email || null,
      targetEmail: email,
      ref: "admin_settings/access"
    });
    if (code === "permission-denied") {
      setPermissionsFeedback("Sem permissão no Firestore para editar admins (permission-denied).", "error");
    } else {
      setPermissionsFeedback(`Erro ao adicionar admin (${code}). Veja o console para detalhes.`, "error");
    }
  } finally {
    addAdminButton.disabled = false;
    addAdminButton.textContent = "+ Adicionar admin";
  }
});

adminEmailInput?.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    addAdminButton?.click();
  }
});

window.addEventListener("resize", () => {
  syncGlobeCanvasSize();
});
window.addEventListener("scroll", syncTopbarVisibility, { passive: true });

globeZoomInBtn?.addEventListener("click", () => {
  setGlobeZoom(globeZoom + GLOBE_ZOOM_STEP);
});

globeZoomOutBtn?.addEventListener("click", () => {
  setGlobeZoom(globeZoom - GLOBE_ZOOM_STEP);
});

// Zoom somente pelos botões (+/-).

loginBtn.addEventListener("click", () =>
  signInWithPopup(auth, new GoogleAuthProvider()).catch(() =>
    showGate("Falha no login. Tente novamente.")
  )
);

logoutBtn.addEventListener("click", () => {
  closeSideMenu();
  signOut(auth);
});

renderGlobe([]);
buildLandPoints();
if (GLOBE_STYLE === "real") loadEarthTexture();
setGlobeZoom(1);

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    stopLiveUsers();
    stopAdminAccessLive();
    closePermissions();
    showGate("Faça login com sua conta administrativa.");
    return;
  }

  allowedAdminsSet = await fetchAllowedAdminsSet();
  renderAdminList();
  const userEmail = normalizeEmail(user.email);
  if (!allowedAdminsSet.has(userEmail)) {
    await signOut(auth);
    stopAdminAccessLive();
    closePermissions();
    showGate("Acesso negado. Conta não autorizada.");
    return;
  }

  userLabel.textContent = user.displayName || user.email || "Admin";
  showShell();
  loadAnnouncementFormState();
  startAdminAccessLive();
  startLiveUsers();
});
