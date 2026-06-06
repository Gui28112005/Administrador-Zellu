import admin from "firebase-admin";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const serviceAccount = require("../service.json");

const app = admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore(app);
const messaging = admin.messaging(app);

export async function sendNotificationToUser(uid, title, body) {
  const userDoc = await db.collection("admin_users").doc(uid).get();
  const deviceTokenDoc = await db.collection("device_tokens").doc(uid).get();
  const token = userDoc.data()?.fcmToken || userDoc.data()?.token || deviceTokenDoc.data()?.fcmToken || deviceTokenDoc.data()?.token;

  if (!token) {
    throw new Error(`Usuário ${uid} não tem fcmToken. Peça para ele abrir o app e fazer login.`);
  }

  const message = {
    token,
    notification: { title, body },
    android: {
      priority: "high",
      notification: {
        sound: "default",
        channelId: "zellu_push"
      }
    }
  };

  const result = await messaging.send(message);
  return result;
}

// Uso direto via linha de comando: node scripts/send-notification.mjs <uid> <titulo> <mensagem>
const [, , uid, title, body] = process.argv;
if (uid && title && body) {
  sendNotificationToUser(uid, title, body)
    .then((id) => console.log(`✓ Enviado! ID: ${id}`))
    .catch((err) => { console.error("✗ Erro:", err.message); process.exitCode = 1; })
    .finally(() => app.delete());
}
