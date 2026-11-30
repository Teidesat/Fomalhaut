import { Log } from "./Log.model";
import GscsService from "../../../services/gscs/GscsService";
import { LogFilter } from "../../../services/gscs/types";

// Antes: /api/logvault (interfaz antigua, ya no existe en el GSCS).
// Ahora: /api/audit/ con los filtros de LogFilterSchema.
class LogsService {
  /** Logs de un día concreto (fecha local YYYY-MM-DD) o de las últimas `hours` horas. */
  getLogs(level = "", date = "", hours = 24): Promise<Log[]> {
    const filter: LogFilter = { level: level || undefined };

    if (date) {
      const start = new Date(`${date}T00:00:00`);
      const end = new Date(`${date}T23:59:59.999`);
      filter.timestamp_gte = start.toISOString();
      filter.timestamp_lte = end.toISOString();
    } else {
      filter.timestamp_gte = new Date(
        Date.now() - hours * 3_600_000,
      ).toISOString();
    }

    return GscsService.getLogs(filter).then((logs) =>
      [...logs].sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
      ),
    );
  }

  getLogById(id: number): Promise<Log> {
    return GscsService.getLogById(id);
  }
}

export default new LogsService();