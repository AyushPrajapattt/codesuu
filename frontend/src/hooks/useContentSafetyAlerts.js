import { useState, useCallback } from "react";

export function useContentSafetyAlerts() {
  const [alerts, setAlerts] = useState([]);

  const addAlert = useCallback((alert) => {
    const id = `alert_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    setAlerts((prev) => [...prev.slice(-4), { ...alert, id }]);
  }, []);

  const dismissAlert = useCallback((id) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  return { alerts, addAlert, dismissAlert };
}

export default useContentSafetyAlerts;
