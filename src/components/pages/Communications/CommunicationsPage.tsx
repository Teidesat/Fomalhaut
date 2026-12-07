// src/pages/communications/CommunicationsPage.tsx
import React from "react";
import CommStatusCard from "./CommStatusCard";
import MessageHistoryTable from "./MessageHistoryTable";
import CommandForm from "./CommandForm";
import useCommunicationsData from "./useCommunicationsData";
import "./CommunicationsPage.css";

const CommunicationsPage: React.FC = () => {
  // Una única fuente de datos para toda la página (ver useCommunicationsData).
  const data = useCommunicationsData();

  return (
    <div className="communications-page">
      <div className="commStatus">
        <h2 className="section-title">Communication Status</h2>
        <CommStatusCard data={data} />
      </div>

      <div className="messHistory">
        <h2 className="section-title">Message History</h2>
        <MessageHistoryTable
          commands={data.commands}
          events={data.events}
          loading={data.loading}
        />
      </div>

      <div className="sendCommand">
        <h2 className="section-title">Send Command</h2>
        <CommandForm onCommandSent={data.refresh} />
      </div>
    </div>
  );
};

export default CommunicationsPage;