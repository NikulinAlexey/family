import { WebSocketServer, WebSocket } from "ws";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { Family } from "../modules/families/family.model.js";

const clients = new Set();

export function publishFamily(familyId, payload = { type: "expenses:changed" }) {
  const message = JSON.stringify(payload);
  for (const client of clients) {
    if (client.familyId === familyId && client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  }
}

function authenticateUpgrade(req) {
  const protocols = String(req.headers["sec-websocket-protocol"] || "").split(",").map(value => value.trim());
  const token = protocols[1];
  if (!protocols.includes("family-auth") || !token) return null;
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: "family-api",
      audience: "family-web",
    });
    return payload.sub;
  } catch {
    return null;
  }
}

export function setupRealtime(server) {
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (req, socket, head) => {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname !== "/realtime") return;
    const userId = authenticateUpgrade(req);
    if (!userId) {
      socket.write("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, client => {
      client.userId = userId;
      wss.emit("connection", client, req);
    });
  });

  wss.on("connection", client => {
    client.isAlive = true;
    clients.add(client);
    client.on("pong", () => { client.isAlive = true; });
    client.on("close", () => clients.delete(client));
    client.on("message", async data => {
      try {
        const message = JSON.parse(data.toString());
        if (message.type !== "subscribe" || typeof message.family_id !== "string") return;
        const isMember = await Family.exists({ _id: message.family_id, "members.user_id": client.userId });
        if (!isMember) {
          client.close(1008, "Forbidden");
          return;
        }
        client.familyId = message.family_id;
        client.send(JSON.stringify({ type: "subscribed", family_id: message.family_id }));
      } catch {
        client.close(1011, "Invalid message");
      }
    });
  });

  const heartbeat = setInterval(() => {
    for (const client of clients) {
      if (!client.isAlive) {
        client.terminate();
        continue;
      }
      client.isAlive = false;
      client.ping();
    }
  }, 30_000);
  heartbeat.unref();

  return () => {
    clearInterval(heartbeat);
    for (const client of clients) client.close(1001, "Server shutdown");
    wss.close();
  };
}
