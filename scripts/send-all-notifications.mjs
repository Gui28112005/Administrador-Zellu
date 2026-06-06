import admin from "firebase-admin";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const serviceAccount = require("../service.json");

const app = admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const db = admin.firestore(app);
const messaging = admin.messaging(app);

async function getAllTokens() {
  const snapshot = await db.collection("device_tokens").get();
  const tokens = [];
  for (const docSnap of snapshot.docs) {
    const data = docSnap.data();
    const token = data.fcmToken || data.token;
    if (token) tokens.push(token);
  }
  return tokens;
}

async function sendToAll(title, body) {
  const tokens = await getAllTokens();
  if (tokens.length === 0) {
    console.log("Nenhum token FCM encontrado na coleção device_tokens.");
    return { sentCount: 0, failCount: 0 };
  }

  console.log(`Enviando para ${tokens.length} dispositivos...`);

  let sentCount = 0;
  let failCount = 0;

  // FCM multicast aceita até 500 tokens por lote
  for (let i = 0; i < tokens.length; i += 500) {
    const batch = tokens.slice(i, i + 500);
    const batchNum = Math.floor(i / 500) + 1;

    try {
      const response = await messaging.sendEachForMulticast({
        tokens: batch,
        notification: { title, body },
        android: {
          priority: "high",
          notification: { sound: "default", channelId: "zellu_push" },
        },
      });
      sentCount += response.successCount;
      failCount += response.failureCount;
      console.log(`Lote ${batchNum}: ${response.successCount} ✓  ${response.failureCount} ✗`);
    } catch (err) {
      failCount += batch.length;
      console.error(`Lote ${batchNum} erro:`, err.message);
    }
  }

  console.log(`\nTotal: ${sentCount} enviados, ${failCount} falhas`);
  return { sentCount, failCount };
}

// Modo watch: fica ouvindo admin_push_notifications/pending no Firestore
async function watchMode() {
  const pendingRef = db.collection("admin_push_notifications").doc("pending");
  console.log("Modo watch ativo — aguardando notificações em admin_push_notifications/pending...\n");

  pendingRef.onSnapshot(async (snap) => {
    if (!snap.exists) return;
    const data = snap.data();
    if (data.status !== "pending") return;

    // Tenta marcar como "sending" via transação para evitar duplo processamento
    const claimed = await db.runTransaction(async (t) => {
      const fresh = await t.get(pendingRef);
      if (fresh.data()?.status !== "pending") return false;
      t.update(pendingRef, {
        status: "sending",
        startedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      return true;
    });

    if (!claimed) return;

    console.log(`Processando: "${data.title}" — ${new Date().toLocaleTimeString()}`);
    try {
      const { sentCount, failCount } = await sendToAll(data.title, data.body);
      await pendingRef.update({
        status: "sent",
        sentCount,
        failCount,
        sentAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    } catch (err) {
      await pendingRef.update({
        status: "error",
        error: err.message,
        processedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      console.error("Erro ao enviar:", err.message);
    }
  });
}

// Leitura dos argumentos
const args = process.argv.slice(2);

if (args[0] === "--watch") {
  // node scripts/send-all-notifications.mjs --watch
  watchMode();
} else if (args.length >= 2) {
  // node scripts/send-all-notifications.mjs "Título" "Mensagem"
  const [title, body] = args;
  sendToAll(title, body)
    .then(({ sentCount, failCount }) => {
      console.log(`\nFinalizado: ${sentCount} enviados, ${failCount} falhas`);
    })
    .catch((err) => {
      console.error("Erro:", err);
      process.exitCode = 1;
    })
    .finally(() => app.delete());
} else {
  console.log("Uso:");
  console.log('  node scripts/send-all-notifications.mjs "Título" "Mensagem"  — envia agora');
  console.log('  node scripts/send-all-notifications.mjs --watch              — aguarda via Firestore');
  process.exitCode = 1;
  app.delete();
}
