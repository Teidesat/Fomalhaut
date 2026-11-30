import { FC, useCallback, useEffect, useState } from "react";
import "./Logs.css";
import LogsService from "./LogsService";
import { Log } from "./Log.model";
import { IoSync } from "react-icons/io5";
import { describeError } from "../../../services/gscs/GscsService";
import { environment } from "../../../environments/environment.ts";

const Logs: FC = () => {
  const [logs, setLogs] = useState<Log[]>([]);
  const [selectedLog, setSelectedLog] = useState<Log | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [levelFilter, setLevelFilter] = useState<string>("");
  const [dateFilter, setDateFilter] = useState<string>("");

  // Pide al GSCS (/api/audit/) los logs con los filtros actuales. Sin fecha,
  // se muestran las últimas 24 h para no descargar todo el histórico.
  const fetchLogs = useCallback(() => {
    LogsService.getLogs(levelFilter, dateFilter)
      .then((data) => {
        setLogs(data);
        setError(null);
      })
      .catch((err) => {
        setError(
          "Error fetching logs from the central server: " + describeError(err),
        );
        setLogs([]);
      });
  }, [levelFilter, dateFilter]);

  useEffect(() => {
    fetchLogs();
    const interval = setInterval(fetchLogs, environment.POLLING_MS);
    return () => clearInterval(interval);
  }, [fetchLogs]);

  const getStatusClass = (level: string) => {
    switch (level) {
      case "DEBUG":
        return "status-debug";
      case "INFO":
        return "status-info";
      case "WARNING":
        return "status-warning";
      case "ERROR":
        return "status-error";
      case "CRITICAL":
        return "status-critical";
      default:
        return "";
    }
  };

  return (
    <div className="logs-container">
      <h1 className="logs-title">📄 System Logs</h1>
      <div className="logs-header">
        <select
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
          className="logs-select"
        >
          <option value="">Todos los niveles</option>
          <option value="DEBUG">Debug</option>
          <option value="INFO">Info</option>
          <option value="WARNING">Warning</option>
          <option value="ERROR">Error</option>
          <option value="CRITICAL">Critical</option>
        </select>

        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="logs-date"
        />

        <button className="logs-button" onClick={fetchLogs}>
          <IoSync />
        </button>

        {error && <p className="logs-error">{error}</p>}
      </div>

      <div className="logs-scroll-area">
        {logs.length > 0 ? (
          logs.map((log) => (
            <div
              key={log.id}
              className="logs-row"
              onClick={() => setSelectedLog(log)}
              style={{ cursor: "pointer" }}
            >
              <span className="logs-id">#{log.id}</span>
              <span className={`logs-level ${getStatusClass(log.level)}`}>
                {log.level}
              </span>
              <span className="logs-message">{log.message}</span>
              <span className="logs-timestamp">
                {new Date(log.timestamp).toLocaleString()}
              </span>
            </div>
          ))
        ) : (
          <div className="logs-empty">No hay logs disponibles.</div>
        )}
      </div>

      {selectedLog && (
        <div className="log-modal-overlay" onClick={() => setSelectedLog(null)}>
          <div className="log-modal" onClick={(e) => e.stopPropagation()}>
            <button
              className="log-modal-close"
              onClick={() => setSelectedLog(null)}
            >
              &times;
            </button>
            <h2>Log #{selectedLog.id}</h2>
            <p>
              <strong>Level:</strong> {selectedLog.level}
            </p>
            <p>
              <strong>Message:</strong> {selectedLog.message}
            </p>
            <p>
              <strong>Timestamp:</strong>{" "}
              {new Date(selectedLog.timestamp).toLocaleString()}
            </p>
            <p>
              <strong>Logger:</strong> {selectedLog.logger}
            </p>
            <p>
              <strong>Module:</strong> {selectedLog.module}
            </p>
            <p>
              <strong>Function:</strong> {selectedLog.function}
            </p>
            <p>
              <strong>Client IP:</strong> {selectedLog.request_client_ip}
            </p>
            <p>
              <strong>Status code:</strong> {selectedLog.request_status_code}
            </p>
            <p>
              <strong>Request path:</strong> {selectedLog.request_path}
            </p>
            <p>
              <strong>User:</strong> {selectedLog.request_user}
            </p>
            <p>
              <strong>Exception:</strong> {selectedLog.exception_type}
            </p>
            <p>
              <strong>Stack trace:</strong>
            </p>
            <pre style={{ whiteSpace: "pre-wrap" }}>
              {selectedLog.exception_stack_trace}
            </pre>
            <p>
              <strong>Extra:</strong>
            </p>
            <pre style={{ whiteSpace: "pre-wrap" }}>
              {JSON.stringify(selectedLog.extra_data, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};

export default Logs;
