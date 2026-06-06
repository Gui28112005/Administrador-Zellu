import admin from "firebase-admin";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const serviceAccount = require("../service.json");

const app = admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore(app);
const messaging = admin.messaging(app);

async function processQueue() {
  const snapshot = await db.collection("push_queue")
    .where("status", "==", "pending")
    .limit(50)
    .get();

  if (snapshot.empty) {
    console.log("Nenhuma notificação pendente.");
    return;
  }

  for (const docSnap of snapshot.docs) {
    const data = docSnap.data();
    const ref = docSnap.ref;

    try {
      const userDoc = await db.collection("admin_users").doc(data.uid).get();
      const deviceTokenDoc = await db.collection("device_tokens").doc(data.uid).get();
      const token = userDoc.data()?.fcmToken || userDoc.data()?.token || deviceTokenDoc.data()?.fcmToken || deviceTokenDoc.data()?.token;

      if (!token) {
        await ref.update({ status: "no_token", processedAt: admin.firestore.FieldValue.serverTimestamp() });
        console.log(`✗ ${data.uid}: sem fcmToken`);
        continue;
      }

      await messaging.send({
        token,
        notification: { title: data.title, body: data.body },
        android: {
          priority: "high",
          notification: { sound: "default", channelId: "zellu_push" }
        }
      });

      await ref.update({ status: "sent", sentAt: admin.firestore.FieldValue.serverTimestamp() });
      console.log(`✓ Enviado para ${data.uid}: "${data.title}"`);
    } catch (err) {
      await ref.update({ status: "error", error: err.message, processedAt: admin.firestore.FieldValue.serverTimestamp() });
      console.error(`✗ Erro para ${data.uid}:`, err.message);
    }
  }
}

processQueue()
  .catch((err) => { console.error("Falha geral:", err); process.exitCode = 1; })
  .finally(() => app.delete());
