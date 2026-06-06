import admin from "firebase-admin";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const serviceAccount = require("../service.json");

const app = admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore(app);

function toDate(value) {
  if (!value) return null;
  if (value.toDate) return value.toDate();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function dateKeyFromDate(date) {
  return date.toISOString().slice(0, 10);
}

function monthKeyFromDate(date) {
  return date.toISOString().slice(0, 7);
}

function daysAgo(date, now) {
  return Math.floor((now - date) / (1000 * 60 * 60 * 24));
}

function safeInc(map, key, field, by = 1) {
  if (!map.has(key)) map.set(key, {});
  const bucket = map.get(key);
  bucket[field] = (bucket[field] || 0) + by;
}

async function readAllAdminUsers() {
  const snapshot = await db.collection("admin_users").get();
  return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
}

async function writeAggregates(users) {
  const now = new Date();
  const todayKey = dateKeyFromDate(now);
  const dailyMap = new Map();
  const monthlyMap = new Map();

  let premiumUsers = 0;
  let active30 = 0;
  let active7 = 0;
  let inactive30 = 0;
  let new7 = 0;
  let new30 = 0;

  for (const user of users) {
    const plan = String(user.plan || user.tier || "free").toLowerCase() === "premium" ? "premium" : "free";
    const isPremium = plan === "premium" || user.isPremium === true;
    const createdAt = toDate(user.createdAt) || now;
    const lastAccess = toDate(user.lastAccess) || createdAt;
    const createdDay = daysAgo(createdAt, now);
    const accessDay = daysAgo(lastAccess, now);

    if (isPremium) premiumUsers += 1;
    if (createdDay <= 7) new7 += 1;
    if (createdDay <= 30) new30 += 1;
    if (accessDay <= 7) active7 += 1;
    if (accessDay <= 30) active30 += 1;
    if (accessDay > 30) inactive30 += 1;

    const createdDateKey = dateKeyFromDate(createdAt);
    safeInc(dailyMap, createdDateKey, "newUsers", 1);
    if (isPremium) safeInc(dailyMap, createdDateKey, "newPremiumUsers", 1);

    const accessDateKey = dateKeyFromDate(lastAccess);
    safeInc(dailyMap, accessDateKey, "activeUsers", 1);
    if (isPremium) safeInc(dailyMap, accessDateKey, "activePremiumUsers", 1);

    const createdMonthKey = monthKeyFromDate(createdAt);
    safeInc(monthlyMap, createdMonthKey, "newUsers", 1);
    if (isPremium) safeInc(monthlyMap, createdMonthKey, "newPremiumUsers", 1);

    const accessMonthKey = monthKeyFromDate(lastAccess);
    safeInc(monthlyMap, accessMonthKey, "activeUsers", 1);
  }

  const totalUsers = users.length;
  const premiumRate = totalUsers ? (premiumUsers / totalUsers) * 100 : 0;
  const overview = {
    totalUsers,
    premiumUsers,
    freeUsers: Math.max(totalUsers - premiumUsers, 0),
    premiumRate,
    activeUsers30d: active30,
    activeUsers7d: active7,
    inactiveUsers30d: inactive30,
    newUsers7d: new7,
    newUsers30d: new30,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedDateKey: todayKey,
    statusMessage: `Dados reais atualizados em ${todayKey}.`
  };

  const batch = db.batch();
  batch.set(db.collection("admin_overview").doc("current"), overview, { merge: true });
  batch.set(db.collection("admin_metrics").doc("overview"), overview, { merge: true });

  for (const [key, bucket] of dailyMap) {
    batch.set(
      db.collection("admin_daily_metrics").doc(key),
      {
        dateKey: key,
        newUsers: bucket.newUsers || 0,
        newPremiumUsers: bucket.newPremiumUsers || 0,
        activeUsers: bucket.activeUsers || 0,
        activePremiumUsers: bucket.activePremiumUsers || 0,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      },
      { merge: true }
    );
  }

  for (const [key, bucket] of monthlyMap) {
    batch.set(
      db.collection("admin_monthly_metrics").doc(key),
      {
        monthKey: key,
        newUsers: bucket.newUsers || 0,
        newPremiumUsers: bucket.newPremiumUsers || 0,
        activeUsers: bucket.activeUsers || 0,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      },
      { merge: true }
    );
  }

  await batch.commit();
  console.log("Métricas agregadas atualizadas.");
  console.log(`Usuários: ${totalUsers} | Premium: ${premiumUsers} | Ativos(30d): ${active30}`);
}

async function main() {
  const users = await readAllAdminUsers();
  await writeAggregates(users);
}

main()
  .catch((error) => {
    console.error("Falha ao gerar métricas agregadas:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await app.delete();
  });

