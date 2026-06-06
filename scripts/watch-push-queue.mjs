import admin from "firebase-admin";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const serviceAccount = require("../service.json");

const app = admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const db = admin.firestore(app);
const messaging = admin.messaging(app);

async function processQueueItem(docSnap) {
  const ref = docSnap.ref;
  const data = docSnap.data();

  try {
    const claimed = await db.runTransaction(async (transaction) => {
      const fresh = await transaction.get(ref);
      if (!fresh.exists || fresh.data()?.status !== "pending") return false;
      transaction.update(ref, {
        status: "processing",
        processingAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      return true;
    });

    if (!claimed) return;

    const userDoc = await db.collection("admin_users").doc(data.uid).get();
    const deviceTokenDoc = await db.collection("device_tokens").doc(data.uid).get();
    const token =
      userDoc.data()?.fcmToken ||
      userDoc.data()?.token ||
      deviceTokenDoc.data()?.fcmToken ||
      deviceTokenDoc.data()?.token;

    if (!token) {
      await ref.update({
        status: "no_token",
        processedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      console.log(`sem token: ${data.uid}`);
      return;
    }

    const messageId = await messaging.send({
      token,
      notification: { title: data.title, body: data.body },
      android: {
        priority: "high",
        notification: { sound: "default", channelId: "zellu_push" },
      },
    });

    await ref.update({
      status: "sent",
      messageId,
      sentAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    console.log(`enviado: ${data.uid} "${data.title}"`);
  } catch (error) {
    await ref.update({
      status: "error",
      error: error.message,
      processedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    console.error(`erro: ${data.uid}`, error.message);
  }
}

console.log("Processador de push ligado. Deixe esta janela aberta.");

db.collection("push_queue")
  .where("status", "==", "pending")
  .onSnapshot(
    (snapshot) => {
      for (const change of snapshot.docChanges()) {
        if (change.type === "added" || change.type === "modified") {
          void processQueueItem(change.doc);
        }
      }
    },
    (error) => {
      console.error("Falha ao ouvir push_queue:", error);
      process.exitCode = 1;
    },
  );
