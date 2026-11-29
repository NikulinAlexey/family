import "dotenv/config";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import WebSocket from "ws";
import { Family } from "../src/modules/families/family.model.js";
import { listExpenses } from "../src/modules/expenses/expense.service.js";

const realtimeUrl = process.env.VERIFY_REALTIME_URL || "wss://nikulin.store/realtime";

async function verify() {
  await mongoose.connect(process.env.MONGODB_URI);
  try {
    const family = await Family.findOne().sort({ createdAt: 1 });
    if (!family) throw new Error("В production нет семьи для проверки");

    const token = jwt.sign({}, process.env.JWT_SECRET, {
      subject: family.owner_id.toString(),
      expiresIn: "1m",
      algorithm: "HS256",
      issuer: "family-api",
      audience: "family-web",
    });
    const expenses = await listExpenses(family.id, { limit: 1 });
    await verifyRealtime(family.id, token);
    console.log(JSON.stringify({ realtime: "subscribed", family: family.name, expenses: expenses.total, total_amount: expenses.total_amount }));
  } finally {
    await mongoose.disconnect();
  }
}

function verifyRealtime(familyId, token) {
  return new Promise((resolve, reject) => {
    const client = new WebSocket(realtimeUrl, ["family-auth", token]);
    const timer = setTimeout(() => {
      client.terminate();
      reject(new Error("WebSocket-подписка не подтверждена за 10 секунд"));
    }, 10_000);

    client.on("open", () => client.send(JSON.stringify({ type: "subscribe", family_id: familyId })));
    client.on("message", data => {
      const message = JSON.parse(data.toString());
      if (message.type !== "subscribed") return;
      clearTimeout(timer);
      client.close();
      resolve();
    });
    client.on("error", error => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

verify().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
