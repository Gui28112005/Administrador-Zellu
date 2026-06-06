import admin from "firebase-admin";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const serviceAccount = require("../service.json");

const app = admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const auth = admin.auth(app);
const db = admin.firestore(app);

function normalizeProviderIds(providerData) {
  return (providerData || [])
    .map((p) => p.providerId)
    .filter(Boolean);
}

function getPlanFromCustomClaims(userRecord) {
  const claims = userRecord.customClaims || {};
  if (claims.plan) return String(claims.plan).toLowerCase();
  if (claims.tier) return String(claims.tier).toLowerCase();
  if (claims.premium === true || claims.isPremium === true) return "premium";
  return "free";
}

async function upsertAdminUser(userRecord) {
  const plan = getPlanFromCustomClaims(userRecord);
  const createdAt = userRecord.metadata.creationTime
    ? admin.firestore.Timestamp.fromDate(new Date(userRecord.metadata.creationTime))
    : admin.firestore.FieldValue.serverTimestamp();
  const lastAccess = userRecord.metadata.lastSignInTime
    ? admin.firestore.Timestamp.fromDate(new Date(userRecord.metadata.lastSignInTime))
    : createdAt;

  const photoURL = userRecord.photoURL || "";

  const payload = {
    uid: userRecord.uid,
    name: userRecord.displayName || "",
    displayName: userRecord.displayName || "",
    email: userRecord.email || "",
    photoURL,
    providerIds: normalizeProviderIds(userRecord.providerData),
    plan,
    tier: plan,
    isPremium: plan === "premium",
    createdAt,
    lastAccess,
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  };

  await db.collection("admin_users").doc(userRecord.uid).set(payload, { merge: true });
}

async function backfillAllUsers() {
  let nextPageToken;
  let processed = 0;

  do {
    const page = await auth.listUsers(1000, nextPageToken);
    for (const user of page.users) {
      await upsertAdminUser(user);
      processed += 1;
      if (processed % 100 === 0) {
        console.log(`Processados ${processed} usuários...`);
      }
    }
    nextPageToken = page.pageToken;
  } while (nextPageToken);

  console.log(`Backfill finalizado. Total de usuários processados: ${processed}`);
}

backfillAllUsers()
  .catch((error) => {
    console.error("Falha no backfill:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await app.delete();
  });

