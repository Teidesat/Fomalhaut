import React, { useMemo } from "react";
import "./MessageHistoryTable.css";
import {
  CommandMessage,
  EventMessage,
} from "../../../services/gscs/types";

// Antes esta tabla leía /api/logvault (logs del servidor). Ahora muestra el
// tráfico real de mensajes almacenado por el GSCS: comandos y eventos.

const MAX_ROWS = 100;

interface Row {
  key: string;
  timestamp: string;
  type: "CMD" | "EVT";
  route: string;
  subsystem: string;
  detail: string;
  status: string;
}

const STATUS_CLASS: Record<string, string> = {
  // Comandos
  SENT: "status-info",
  RECEIVED: "status-info",
  ACCEPTED: "status-debug",
  EXECUTED: "status-debug",
  FAILED: "status-error",
  // Eventos
  INFO: "status-info",
  WARNING: "status-warning",
  CRITICAL: "status-critical",
};

const toRows = (commands: CommandMessage[], events: EventMessage[]): Row[] => {
  const rows: Row[] = [
    ...commands.map((c, i) => ({
      key: `cmd-${c.id ?? i}`,
      timestamp: c.timestamp,
      type: "CMD" as const,
      route: `${c.source} → ${c.destination}`,
      subsystem: c.subsystem,
      detail: `${c.command_type} ${JSON.stringify(c.parameters ?? {})}`,
      status: c.status,
    })),
    ...events.map((e, i) => ({
      key: `evt-${e.id ?? i}`,
      timestamp: e.timestamp,
      type: "EVT" as const,
      route: `${e.source} → ${e.destination}`,
      subsystem: e.subsystem,
      detail: `${e.code}: ${e.description}`,
      status: e.severity,
    })),
  ];
  return rows
    .sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    )
    .slice(0, MAX_ROWS);
};

interface Props {
  commands: CommandMessage[];
  events: EventMessage[];
  loading: boolean;
}

const MessageHistoryTable: React.FC<Props> = ({ commands, events, loading }) => {
  const rows = useMemo(() => toRows(commands, events), [commands, events]);

  return (
    <div className="message-history-container">
      <table className="message-history-table">
        <thead>
          <tr>
            <th>Timestamp</th>
            <th>Type</th>
            <th>Route</th>
            <th>Subsystem</th>
            <th>Detail</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={6}>
                {loading ? "Loading…" : "No messages in the last 24 h."}
              </td>
            </tr>
          )}
          {rows.map((row) => (
            <tr key={row.key}>
              <td>{new Date(row.timestamp).toLocaleString()}</td>
              <td>{row.type}</td>
              <td>{row.route}</td>
              <td>{row.subsystem}</td>
              <td>{row.detail}</td>
              <td className={STATUS_CLASS[row.status] ?? ""}>{row.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default MessageHistoryTable;
