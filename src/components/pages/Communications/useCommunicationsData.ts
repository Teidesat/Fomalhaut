import { useCallback, useEffect, useState } from "react";
import GscsService, {
  describeError,
  minutesAgoISO,
  sortByTimestampDesc,
} from "../../../services/gscs/GscsService";
import {
  CommandMessage,
  EventMessage,
  HealthResponse,
  StatusMessage,
  TelemetryMessage,
} from "../../../services/gscs/types";
import { environment } from "../../../environments/environment.ts";

/** Ventana del historial de mensajes (comandos y eventos). */
export const HISTORY_WINDOW_MIN = 24 * 60;
/** Ventana de telemetría usada solo para saber si un enlace está vivo. */
export const LINK_WINDOW_MIN = 5;

export interface CommunicationsData {
  health: HealthResponse | null;
  commands: CommandMessage[];
  events: EventMessage[];
  status: StatusMessage[];
  recentTelemetry: TelemetryMessage[];
  error: string | null;
  loading: boolean;
  lastUpdate: Date | null;
  refresh: () => void;
}

/**
 * Carga en paralelo todo lo que necesita la página de comunicaciones, con una
 * sola ronda de peticiones por ciclo de sondeo.
 */
const useCommunicationsData = (
  pollingMs: number = environment.POLLING_MS,
): CommunicationsData => {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [commands, setCommands] = useState<CommandMessage[]>([]);
  const [events, setEvents] = useState<EventMessage[]>([]);
  const [status, setStatus] = useState<StatusMessage[]>([]);
  const [recentTelemetry, setRecentTelemetry] = useState<TelemetryMessage[]>(
    [],
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);

  const refresh = useCallback(async () => {
    const since = minutesAgoISO(HISTORY_WINDOW_MIN);
    const results = await Promise.allSettled([
      GscsService.getHealth(),
      GscsService.getCommands({ timestamp_gte: since }),
      GscsService.getEvents({ timestamp_gte: since }),
      GscsService.getStatus({ timestamp_gte: since }),
      GscsService.getTelemetry({ timestamp_gte: minutesAgoISO(LINK_WINDOW_MIN) }),
    ]);
    const [h, c, e, s, t] = results;

    setHealth(h.status === "fulfilled" ? h.value : null);
    if (c.status === "fulfilled") setCommands(sortByTimestampDesc(c.value));
    if (e.status === "fulfilled") setEvents(sortByTimestampDesc(e.value));
    if (s.status === "fulfilled") setStatus(sortByTimestampDesc(s.value));
    if (t.status === "fulfilled") setRecentTelemetry(sortByTimestampDesc(t.value));

    const firstError = results.find((r) => r.status === "rejected") as
      | PromiseRejectedResult
      | undefined;
    setError(firstError ? describeError(firstError.reason) : null);
    setLastUpdate(new Date());
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, pollingMs);
    return () => clearInterval(interval);
  }, [refresh, pollingMs]);

  return {
    health,
    commands,
    events,
    status,
    recentTelemetry,
    error,
    loading,
    lastUpdate,
    refresh,
  };
};

export default useCommunicationsData;