import { useEffect, useRef } from "react";
import { getAccessToken } from "./client.js";

export function useFamilyRealtime(familyId, onChange, eventType = "expenses:changed") {
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const token = getAccessToken();
    if (!familyId || !token) return;

    let active = true;
    let socket;
    let reconnectTimer;
    let refreshTimer;
    let reconnectDelay = 1000;

    const connect = () => {
      if (!active) return;
      const scheme = window.location.protocol === "https:" ? "wss" : "ws";
      socket = new WebSocket(`${scheme}://${window.location.host}/realtime`, ["family-auth", token]);

      socket.onopen = () => {
        reconnectDelay = 1000;
        socket.send(JSON.stringify({ type: "subscribe", family_id: familyId }));
      };
      socket.onmessage = event => {
        const message = JSON.parse(event.data);
        if (message.type !== eventType) return;
        clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => onChangeRef.current()?.catch(() => {}), 100);
      };
      socket.onerror = () => socket.close();
      socket.onclose = () => {
        if (!active) return;
        reconnectTimer = setTimeout(connect, reconnectDelay);
        reconnectDelay = Math.min(reconnectDelay * 2, 15_000);
      };
    };

    connect();
    return () => {
      active = false;
      clearTimeout(reconnectTimer);
      clearTimeout(refreshTimer);
      socket?.close();
    };
  }, [familyId, eventType]);
}
