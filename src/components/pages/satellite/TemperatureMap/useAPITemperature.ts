import { useEffect, useState } from "react";
import * as THREE from "three";
import {
  updateTemperatureEffect,
  adjustMaterialProperties,
  applyHeatOverlay,
} from "./TemperatureFunctions";
import { satelliteParts, nameToPart } from "./SatelliteModelParts";
import GscsService, {
  minutesAgoISO,
  sortByTimestampDesc,
} from "../../../../services/gscs/GscsService";
import { TelemetryMessage } from "../../../../services/gscs/types";
import { environment } from "../../../../environments/environment.ts";

export interface TemperatureReading {
  id?: number;
  part_name: string;
  temperature: number;
  timestamp?: string;
}

/** Ventana de histórico de temperaturas que se pide al GSCS. */
const TEMPERATURE_WINDOW_MIN = 60;

/** "Obc + Transceptor" -> "obc_transceptor", para comparar con el campo module. */
const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

/** Pasa a °C si la telemetría viene en Kelvin. */
const toCelsius = (value: number, unit: string | null) =>
  unit && unit.trim().toUpperCase() === "K" ? value - 273.15 : value;

/**
 * Antes: GET /api/temperature/ (interfaz antigua, ya no existe en el GSCS).
 * Ahora: telemetría del subsistema THERMAL (TimescaleDB) vía
 * GET /api/bridge/historical/telemetry?subsystem=THERMAL.
 * El campo `module` de cada lectura se asocia a una pieza del modelo 3D
 * comparándolo, normalizado, con los nombres de nameToPart
 * (p. ej. module "eps_storage" -> pieza "Eps Storage").
 */
export const telemetryToReadings = (
  telemetry: TelemetryMessage[],
): TemperatureReading[] => {
  const partByModule = new Map(nameToPart.map((p) => [normalize(p.name), p.name]));
  return telemetry
    .filter((t) => t.valid && t.value !== null && t.value !== undefined)
    .map((t) => ({
      id: t.id,
      part_name: partByModule.get(normalize(t.module)) ?? t.module,
      temperature: toCelsius(t.value as number, t.unit),
      timestamp: t.timestamp,
    }));
};

const useAPITemperature = (pollingInterval = environment.POLLING_MS) => {
  const [temperatureData, setTemperatureData] = useState<TemperatureReading[]>(
    [],
  );

  useEffect(() => {
    const fetchTemperatureData = async () => {
      try {
        const telemetry = await GscsService.getTelemetry({
          subsystem: "THERMAL",
          timestamp_gte: minutesAgoISO(TEMPERATURE_WINDOW_MIN),
        });
        // Más antiguo primero, para que las gráficas pinten en orden temporal.
        const readings = telemetryToReadings(
          sortByTimestampDesc(telemetry).reverse(),
        );
        setTemperatureData(readings);

        // Efectos visuales con la última lectura de cada pieza.
        const latest = new Map<string, number>();
        readings.forEach((r) => latest.set(r.part_name, r.temperature));
        latest.forEach((temperature, partName) => {
          const parent = nameToPart.find((p) => p.name === partName)?.part;
          if (parent && satelliteParts[parent]) {
            satelliteParts[parent].forEach((child) => {
              if (child.object instanceof THREE.Mesh) {
                updateTemperatureEffect(child.object, temperature);
                adjustMaterialProperties(child.object, temperature);
                applyHeatOverlay(child.object, temperature);
              }
            });
          }
        });
      } catch (err) {
        console.error("Failed to GET temperature telemetry from GSCS:", err);
      }
    };

    // Fetch immediately once, then start interval
    fetchTemperatureData();
    const interval = setInterval(fetchTemperatureData, pollingInterval);

    return () => clearInterval(interval);
  }, [pollingInterval]);

  return temperatureData;
};

export default useAPITemperature;