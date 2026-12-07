import React from "react";
import "./CommStatusCard.css";
import { CommunicationsData, LINK_WINDOW_MIN } from "./useCommunicationsData";

// Identificadores con los que cada enlace puede aparecer como source/destination.
// Se comparan en minúsculas. Los comandos al satélite salen por la estación de
// radio (RGS_URL), por eso "satellite" cuenta como tráfico del enlace de radio.
const LINKS = [
  {
    key: "radio",
    title: "Radio Link 📡",
    ids: ["radio_station", "radio", "satellite"],
  },
  {
    key: "optical",
    title: "Optical Link 💡",
    ids: ["optical_station", "optical"],
  },
] as const;

const lastMessageFor = (
  ids: readonly string[],
  data: CommunicationsData,
): Date | null => {
  const matches = (v: string) => ids.includes(v.toLowerCase());
  const all = [
    ...data.recentTelemetry,
    ...data.events,
    ...data.status,
    // Un comando que no llegó a su destino no demuestra que el enlace funcione
    ...data.commands.filter((c) => c.status !== "FAILED"),
  ];
  let latest: number | null = null;
  for (const m of all) {
    if (matches(m.source) || matches(m.destination)) {
      const t = new Date(m.timestamp).getTime();
      if (latest === null || t > latest) latest = t;
    }
  }
  return latest === null ? null : new Date(latest);
};

interface Props {
  data: CommunicationsData;
}

const CommStatusCard: React.FC<Props> = ({ data }) => {
  const serverUp = data.health?.status === "healthy";
  const activeThreshold = Date.now() - LINK_WINDOW_MIN * 60_000;

  return (
    <div>
      <p>
        <span className="comm-label">Central server:</span>
        <span className={serverUp ? "comm-status-active" : "comm-status-inactive"}>
          {data.loading ? "Checking…" : serverUp ? "Online" : "Offline"}
        </span>
        {data.lastUpdate && (
          <span> · updated {data.lastUpdate.toLocaleTimeString()}</span>
        )}
      </p>
      {data.error && <p className="comm-status-inactive">{data.error}</p>}

      <div className="comm-status-container">
        {LINKS.map((link) => {
          const last = lastMessageFor(link.ids, data);
          const isActive = last !== null && last.getTime() >= activeThreshold;
          return (
            <div className="comm-channel" key={link.key}>
              <h2>{link.title}</h2>
              <p>
                <span className="comm-label">Status:</span>
                <span
                  className={
                    isActive ? "comm-status-active" : "comm-status-inactive"
                  }
                >
                  {isActive ? "Active" : "Inactive"}
                </span>
              </p>
              <p>
                <span className="comm-label">Last Message:</span>
                {last ? last.toLocaleString() : "No messages in the last 24 h"}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default CommStatusCard;