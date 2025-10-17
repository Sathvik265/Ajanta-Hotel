import React from "react";
import type { Room, RoomStatus } from "./types";

interface RoomGridProps {
  rooms: Room[];
  onRoomClick: (room: Room) => void;
}

const statusColors: Record<RoomStatus, string> = {
  available: "#4caf50",
  occupied: "#f44336",
  maintenance: "#ff9800",
};

export const RoomGrid: React.FC<RoomGridProps> = ({ rooms, onRoomClick }) => {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(12, 1fr)",
        gap: 8,
        maxWidth: 900,
        margin: "0 auto",
      }}
    >
      {rooms.map((room) => (
        <React.Fragment key={room.id}>
          <div
            onClick={() => onRoomClick(room)}
            style={{
              border: "1px solid #ccc",
              borderRadius: 8,
              padding: 8,
              background: statusColors[room.status],
              color: "#fff",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              cursor: "pointer",
            }}
          >
            <div style={{ fontWeight: "bold", fontSize: 18 }}>
              Room {room.id}
            </div>
            <div style={{ margin: "8px 0" }}>{room.status}</div>
          </div>
          {/* This adds a horizontal line after certain room numbers to create visual floor breaks */}
          {[12, 112, 212, 312, 412, 512, 612].includes(room.id) && (
            <hr
              style={{
                gridColumn: "1 / -1",
                border: 0,
                borderTop: "1px solid #ccc",
                margin: "8px 0",
              }}
            />
          )}
        </React.Fragment>
      ))}
    </div>
  );
};
