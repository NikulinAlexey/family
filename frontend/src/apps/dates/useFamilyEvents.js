import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "@/shared/api/client.js";
import { useFamilyRealtime } from "@/shared/api/useFamilyRealtime.js";

const EVENTS_CHANGED = "family:events-changed";

export function notifyEventsChanged(familyId) {
  window.dispatchEvent(new CustomEvent(EVENTS_CHANGED, { detail: { familyId } }));
}

export function useFamilyEvents(familyId) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!familyId) {
      setEvents([]);
      setLoading(false);
      return;
    }
    setError("");
    try {
      const data = await apiRequest(`/families/${familyId}/events`);
      setEvents(data.items);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [familyId]);

  useEffect(() => {
    setLoading(true);
    refresh().catch(() => {});
  }, [refresh]);

  useEffect(() => {
    const handleChange = event => {
      if (event.detail?.familyId === familyId) refresh().catch(() => {});
    };
    window.addEventListener(EVENTS_CHANGED, handleChange);
    return () => window.removeEventListener(EVENTS_CHANGED, handleChange);
  }, [familyId, refresh]);

  useFamilyRealtime(familyId, refresh, "events:changed");

  return { events, loading, error, setError, refresh };
}
