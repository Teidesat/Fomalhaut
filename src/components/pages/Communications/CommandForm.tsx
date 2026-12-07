import React, { useEffect, useState } from "react";
import "./CommandForm.css";
import GscsService, { describeError } from "../../../services/gscs/GscsService";
import {
  COMMAND_TYPES,
  CommandType,
  Destination,
  SUBSYSTEMS,
  Subsystem,
} from "../../../services/gscs/types";
import { environment } from "../../../environments/environment.ts";

// Envía comandos reales a través de POST /api/bridge/stream/commands.
// El GSCS reenvía el comando al destino (RGS/OGS) y lo guarda en el histórico
// (con estado FAILED si el destino no responde).

// Fomalhaut es quien envía, así que no tiene sentido ofrecerlo como destino.
const FALLBACK_DESTINATIONS: Destination[] = [
  "satellite",
  "radio_station",
  "optical_station",
];

// Parámetros de ejemplo por tipo de comando, para no partir de un JSON vacío.
const PARAMETER_TEMPLATES: Partial<Record<CommandType, object>> = {
  CHANGE_MODE: { mode: "NOMINAL" },
  PAYLOAD_POWER: { on: true },
  ADCS_CONTROL: { target: "sun_pointing" },
  TAKE_PICTURE: { exposure_ms: 10 },
  THERMAL_CONTROL: { heater: "battery", on: true },
  POWER_LINE: { line: 1, on: true },
};

// Subsistema por defecto según el comando.
const DEFAULT_SUBSYSTEM: Partial<Record<CommandType, Subsystem>> = {
  CHANGE_MODE: "OBC",
  PAYLOAD_POWER: "PAYLOAD",
  ADCS_CONTROL: "ADCS",
  TAKE_PICTURE: "PAYLOAD",
  THERMAL_CONTROL: "THERMAL",
  POWER_LINE: "EPS",
  DEPLOY_ANTENNA: "COMMS",
  RECALIBRATE_SENSOR: "ADCS",
  SOFTWARE_UPDATE: "OBC",
};

interface Props {
  onCommandSent?: () => void;
}

type Result = { kind: "success" | "error"; text: string } | null;

const CommandForm: React.FC<Props> = ({ onCommandSent }) => {
  const [destinations, setDestinations] = useState<Destination[]>(
    FALLBACK_DESTINATIONS,
  );
  const [destination, setDestination] = useState<Destination>("satellite");
  const [commandType, setCommandType] = useState<CommandType>("CHANGE_MODE");
  const [subsystem, setSubsystem] = useState<Subsystem>("OBC");
  const [parameters, setParameters] = useState<string>(
    JSON.stringify(PARAMETER_TEMPLATES.CHANGE_MODE, null, 2),
  );
  const [executionTime, setExecutionTime] = useState<string>("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<Result>(null);

  // Destinos disponibles según el propio servidor central.
  useEffect(() => {
    GscsService.getDestinations()
      .then((list) => {
        const usable = list.filter((d) => d !== environment.SOURCE_ID);
        if (usable.length > 0) setDestinations(usable);
      })
      .catch(() => {
        /* se mantiene la lista por defecto */
      });
  }, []);

  const onCommandTypeChange = (value: CommandType) => {
    setCommandType(value);
    setSubsystem(DEFAULT_SUBSYSTEM[value] ?? "GENERAL");
    setParameters(JSON.stringify(PARAMETER_TEMPLATES[value] ?? {}, null, 2));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResult(null);

    let parsed: Record<string, unknown>;
    try {
      const value = parameters.trim() ? JSON.parse(parameters) : {};
      if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw new Error("must be a JSON object");
      }
      parsed = value;
    } catch (err) {
      setResult({
        kind: "error",
        text: `Parameters are not valid JSON: ${(err as Error).message}`,
      });
      return;
    }

    setSending(true);
    try {
      const response = await GscsService.sendCommand({
        source: environment.SOURCE_ID,
        destination,
        timestamp: new Date().toISOString(),
        subsystem,
        parameters: parsed,
        status: "SENT",
        execution_time: executionTime
          ? new Date(executionTime).toISOString()
          : null,
        command_type: commandType,
      });
      setResult({
        kind: "success",
        text: `Command ${commandType} delivered to ${response.destination}.`,
      });
    } catch (err) {
      setResult({ kind: "error", text: describeError(err) });
    } finally {
      setSending(false);
      // Refrescar el historial tanto si llega como si falla: el servidor
      // guarda también los comandos fallidos (estado FAILED).
      onCommandSent?.();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="command-form">
      <div>
        <label htmlFor="destination">Destination</label>
        <select
          id="destination"
          value={destination}
          onChange={(e) => setDestination(e.target.value as Destination)}
        >
          {destinations.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="commandType">Command Type</label>
        <select
          id="commandType"
          value={commandType}
          onChange={(e) => onCommandTypeChange(e.target.value as CommandType)}
        >
          {COMMAND_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="subsystem">Subsystem</label>
        <select
          id="subsystem"
          value={subsystem}
          onChange={(e) => setSubsystem(e.target.value as Subsystem)}
        >
          {SUBSYSTEMS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="parameters">Parameters (JSON)</label>
        <textarea
          id="parameters"
          rows={4}
          value={parameters}
          onChange={(e) => setParameters(e.target.value)}
          placeholder='{"mode": "NOMINAL"}'
        />
      </div>

      <div>
        <label htmlFor="executionTime">Execution time (optional)</label>
        <input
          type="datetime-local"
          id="executionTime"
          value={executionTime}
          onChange={(e) => setExecutionTime(e.target.value)}
        />
      </div>

      <button type="submit" disabled={sending}>
        {sending ? "Sending…" : "Send Command"}
      </button>

      {result && (
        <p className={`command-result command-result-${result.kind}`}>
          {result.text}
        </p>
      )}
    </form>
  );
};

export default CommandForm;