import { useEffect, useState } from "react";
import { getStats, ServerStats } from "../api/server";

// Polls the game server's stats every 15 seconds.
export function useServerStats() {
  const [stats, setStats] = useState<ServerStats | null>(null);
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    let alive = true;
    const load = () =>
      getStats().then((s) => {
        if (!alive) return;
        setStats(s);
        setChecked(true);
      });
    load();
    const id = setInterval(load, 15000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);
  return { stats, checked };
}
