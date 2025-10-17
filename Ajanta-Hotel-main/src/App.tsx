import { useEffect, useState } from "react";
import "./App.css";
import type { Room, RoomStatus } from "./types";
import { RoomGrid } from "./RoomGrid";
import { saveRoomsToStorage, loadRoomsFromStorage, STORAGE_KEY } from "./utils";

const roomRanges = [
  [1, 12],
  [101, 112],
  [201, 212],
  [301, 312],
  [401, 412],
  [501, 512],
  [601, 612],
];

const getRoomNumbers = () => {
  const roomNumbers: number[] = [];
  for (const [start, end] of roomRanges) {
    for (let i = start; i <= end; i++) {
      roomNumbers.push(i);
    }
  }
  return roomNumbers;
};

function getInitialRooms(): Room[] {
  const loadedRooms = loadRoomsFromStorage();
  const roomNumbers = getRoomNumbers();
  const loadedRoomsMap = new Map(loadedRooms.map(room => [room.id, room]));
  
  return roomNumbers.map((roomNumber) => {
    const loadedRoom = loadedRoomsMap.get(roomNumber);
    if (loadedRoom) {
      return loadedRoom;
    }
    return {
      id: roomNumber,
      status: "available" as RoomStatus,
      history: [],
    };
  });
}

type HistoryEntry = {
  timestamp: number;
  status: RoomStatus;
  action: string;
  occupantData?: {
    name: string;
    aadhar: string;
    occupants: number;
    address: string;
  };
};

function filterHistoryByRange(
  history: HistoryEntry[],
  range: string
): HistoryEntry[] {
  const now = Date.now();
  let cutoff = 0;
  if (range === "today") {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    cutoff = today.getTime();
  } else if (range === "week") {
    cutoff = now - 7 * 24 * 60 * 60 * 1000;
  } else if (range === "month") {
    const d = new Date();
    d.setMonth(d.getMonth() - 1);
    cutoff = d.getTime();
  } else if (range === "year") {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 1);
    cutoff = d.getTime();
  } else if (range === "all") {
    return [];
  }
  return history.filter((h: HistoryEntry) => h.timestamp < cutoff);
}

function App() {
  const [rooms, setRooms] = useState<Room[]>(getInitialRooms());
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [occupantForm, setOccupantForm] = useState<null | {
    name: string;
    aadhar: string;
    occupants: string;
    address: string;
  }>(null);
  const [occupantRoomId, setOccupantRoomId] = useState<number | null>(null);
  const [showDeleteMenu, setShowDeleteMenu] = useState(false);

  useEffect(() => {
    saveRoomsToStorage(rooms);
  }, [rooms]);

  const handleChangeStatus = (
    id: number,
    status: RoomStatus,
    action: string
  ) => {
    setRooms((prev) =>
      prev.map((room) =>
        room.id === id && room.status !== status
          ? {
              ...room,
              status,
              history: [
                {
                  timestamp: Date.now(),
                  status,
                  action,
                },
                ...room.history,
              ],
            }
          : room
      )
    );
  };

  const handleOccupyClick = (room: Room) => {
    setOccupantRoomId(room.id);
    setOccupantForm({ name: "", aadhar: "", occupants: "", address: "" });
  };

  const handleOccupantFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (occupantRoomId === null || !occupantForm) return;
    setRooms((prev) =>
      prev.map((room) =>
        room.id === occupantRoomId && room.status !== "occupied"
          ? {
              ...room,
              status: "occupied",
              history: [
                {
                  timestamp: Date.now(),
                  status: "occupied",
                  action: "Occupied",
                  occupantData: {
                    name: occupantForm.name,
                    aadhar: occupantForm.aadhar,
                    occupants: Number(occupantForm.occupants),
                    address: occupantForm.address,
                  },
                },
                ...room.history,
              ],
            }
          : room
      )
    );
    setOccupantForm(null);
    setOccupantRoomId(null);
    setSelectedRoom(null);
  };

  // Keyboard shortcuts for occupant form modal
  useEffect(() => {
    if (!occupantForm) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only handle shortcuts if NOT typing in an input field
      const tag = (document.activeElement as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "Enter") {
        // Save
        (document.activeElement as HTMLElement)?.blur();
        const form = document.querySelector("form");
        if (form) {
          form.dispatchEvent(
            new Event("submit", { cancelable: true, bubbles: true })
          );
        }
      } else if (e.key === "Escape") {
        // Cancel
        setOccupantForm(null);
        setOccupantRoomId(null);
      } else if (e.key === "s" || e.key === "S") {
        // Skip
        if (occupantRoomId === null) return;
        setRooms((prev) =>
          prev.map((room) =>
            room.id === occupantRoomId && room.status !== "occupied"
              ? {
                  ...room,
                  status: "occupied",
                  history: [
                    {
                      timestamp: Date.now(),
                      status: "occupied",
                      action: "Occupied",
                    },
                    ...room.history,
                  ],
                }
              : room
          )
        );
        setOccupantForm(null);
        setOccupantRoomId(null);
        setSelectedRoom(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    occupantForm,
    occupantRoomId,
    setRooms,
    setOccupantForm,
    setOccupantRoomId,
    setSelectedRoom,
  ]);

  // Keyboard shortcuts for room actions and history modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (occupantForm) return; // Don't handle shortcuts if occupant form is open
      if (selectedRoom) {
        if (e.key === "o" || e.key === "O") {
          if (selectedRoom.status !== "occupied") {
            handleOccupyClick(selectedRoom);
          }
        } else if (e.key === "r" || e.key === "R") {
          if (selectedRoom.status !== "available") {
            handleChangeStatus(selectedRoom.id, "available", "Released");
          }
        } else if (e.key === "m" || e.key === "M") {
          if (selectedRoom.status !== "maintenance") {
            handleChangeStatus(
              selectedRoom.id,
              "maintenance",
              "Set to Maintenance"
            );
          }
        }
      }
      // Show history modal with 'h'
      if (e.key === "h" || e.key === "H") {
        setShowAllHistory(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedRoom, occupantForm]);

  // Keyboard shortcut for closing history modal with Escape
  useEffect(() => {
    if (!showAllHistory) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowAllHistory(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showAllHistory]);

  // Gather all history entries for all rooms
  // Gather all history entries for all rooms (previous working version)
  const allHistory: Array<{
    roomId: number;
    action: string;
    status: RoomStatus;
    timestamp: number;
    occupantData?: {
      name: string;
      aadhar: string;
      occupants: number;
      address: string;
    };
  }> = [];
  rooms.forEach((room) => {
    room.history.forEach((entry) => {
      allHistory.push({
        roomId: room.id,
        action: entry.action,
        status: entry.status,
        timestamp: entry.timestamp,
        occupantData: entry.occupantData,
      });
    });
  });
  allHistory.sort((a, b) => b.timestamp - a.timestamp);

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      {/* Always render the room history table in a hidden div for printing */}
      <div id="room-history-print" style={{ display: "none" }}>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: 14,
            color: "#222",
          }}
        >
          <thead>
            <tr>
              <th style={{ border: "1px solid #ccc", padding: 4 }}>Room</th>
              <th style={{ border: "1px solid #ccc", padding: 4 }}>Action</th>
              <th style={{ border: "1px solid #ccc", padding: 4 }}>Status</th>
              <th style={{ border: "1px solid #ccc", padding: 4 }}>
                Timestamp
              </th>
              <th style={{ border: "1px solid #ccc", padding: 4 }}>
                Occupant Name
              </th>
              <th style={{ border: "1px solid #ccc", padding: 4 }}>Aadhar</th>
              <th style={{ border: "1px solid #ccc", padding: 4 }}>
                # Occupants
              </th>
              <th style={{ border: "1px solid #ccc", padding: 4 }}>Address</th>
            </tr>
          </thead>
          <tbody>
            {allHistory.map((entry, idx) => (
              <tr key={idx}>
                <td style={{ border: "1px solid #ccc", padding: 4 }}>
                  Room {entry.roomId}
                </td>
                <td style={{ border: "1px solid #ccc", padding: 4 }}>
                  {entry.action}
                </td>
                <td style={{ border: "1px solid #ccc", padding: 4 }}>
                  {entry.status}
                </td>
                <td style={{ border: "1px solid #ccc", padding: 4 }}>
                  {new Date(entry.timestamp).toLocaleString()}
                </td>
                <td style={{ border: "1px solid #ccc", padding: 4 }}>
                  {entry.occupantData?.name || ""}
                </td>
                <td style={{ border: "1px solid #ccc", padding: 4 }}>
                  {entry.occupantData?.aadhar || ""}
                </td>
                <td style={{ border: "1px solid #ccc", padding: 4 }}>
                  {entry.occupantData?.occupants || ""}
                </td>
                <td style={{ border: "1px solid #ccc", padding: 4 }}>
                  {entry.occupantData?.address || ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h1>Hotel Ajanta</h1>
      <p>Click a room to change its status. View all rooms' history below.</p>
      <button
        style={{ marginBottom: 16 }}
        onClick={() => setShowAllHistory(true)}
      >
        Show All Rooms' History
      </button>
      <button
        style={{ marginBottom: 16, marginLeft: 8 }}
        onClick={() => {
          const printContents =
            document.getElementById("room-history-print")?.innerHTML;
          if (printContents) {
            const printWindow = window.open("", "_blank");
            printWindow!.document.write(`
              <html>
                <head>
                  <title>Room History</title>
                  <style>
                    body { font-family: system-ui, Arial, sans-serif; padding: 24px; }
                    table { width: 100%; border-collapse: collapse; font-size: 14px; }
                    th, td { border: 1px solid #ccc; padding: 4px; }
                    th { background: #f5f5f5; font-size: 16px; }
                  </style>
                </head>
                <body>
                  <h2>All Rooms' History</h2>
                  ${printContents}
                </body>
              </html>
            `);
            printWindow!.document.close();
            printWindow!.focus();
            printWindow!.print();
          } else {
            alert("No room history to print.");
          }
        }}
      >
        Print History
      </button>
      <RoomGrid rooms={rooms} onRoomClick={setSelectedRoom} />
      {/* Move Delete Previous Data button to bottom after room grid */}
      <div
        style={{
          width: "100%",
          display: "flex",
          justifyContent: "center",
          margin: "32px 0",
        }}
      >
        <button
          style={{ marginBottom: 16, marginLeft: 8 }}
          onClick={() => setShowDeleteMenu(true)}
        >
          Delete Previous Data
        </button>
      </div>
      {showDeleteMenu && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 2000,
          }}
        >
          <div
            style={{
              background: "#fff",
              padding: 24,
              borderRadius: 12,
              minWidth: 320,
              boxShadow: "0 2px 12px rgba(0,0,0,0.2)",
              display: "flex",
              flexDirection: "column",
              gap: 12,
              alignItems: "center",
            }}
          >
            <h3>Delete Room History</h3>
            <select
              id="delete-range"
              style={{ fontSize: 16, marginBottom: 16 }}
            >
              <option value="today">Delete Today's Data</option>
              <option value="week">Delete Last Week's Data</option>
              <option value="month">Delete Last Month's Data</option>
              <option value="year">Delete Last Year's Data</option>
              <option value="all">Delete All Data</option>
            </select>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                style={{ background: "#f44336", color: "#fff" }}
                onClick={() => {
                  const range = (
                    document.getElementById("delete-range") as HTMLSelectElement
                  ).value;
                  if (
                    window.confirm(
                      "Are you sure you want to delete? This cannot be undone."
                    )
                  ) {
                    if (range === "all") {
                      localStorage.removeItem(STORAGE_KEY);
                      setRooms(getInitialRooms());
                    } else {
                      setRooms((prev) =>
                        prev.map((room) => ({
                          ...room,
                          history: filterHistoryByRange(room.history, range),
                        }))
                      );
                    }
                    setShowDeleteMenu(false);
                  }
                }}
              >
                Delete
              </button>
              <button onClick={() => setShowDeleteMenu(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
      {/* Occupant form modal */}
      {occupantForm && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
        >
          <form
            style={{
              background: "#fff",
              padding: 24,
              borderRadius: 12,
              minWidth: 320,
              boxShadow: "0 2px 12px rgba(0,0,0,0.2)",
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
            onSubmit={handleOccupantFormSubmit}
          >
            <h2>Occupant Details</h2>
            <input
              type="text"
              placeholder="Name"
              value={occupantForm.name}
              onChange={(e) =>
                setOccupantForm((f) => f && { ...f, name: e.target.value })
              }
              required
            />
            <input
              type="text"
              placeholder="Aadhar"
              value={occupantForm.aadhar}
              onChange={(e) =>
                setOccupantForm((f) => f && { ...f, aadhar: e.target.value })
              }
              required
            />
            <input
              type="number"
              placeholder="# Occupants"
              value={occupantForm.occupants}
              onChange={(e) =>
                setOccupantForm((f) => f && { ...f, occupants: e.target.value })
              }
              required
            />
            <input
              type="text"
              placeholder="Address"
              value={occupantForm.address}
              onChange={(e) =>
                setOccupantForm((f) => f && { ...f, address: e.target.value })
              }
              required
            />
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button type="submit">Save</button>
              <button
                type="button"
                onClick={() => {
                  setOccupantForm(null);
                  setOccupantRoomId(null);
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  // Skip
                  if (occupantRoomId === null) return;
                  setRooms((prev) =>
                    prev.map((room) =>
                      room.id === occupantRoomId && room.status !== "occupied"
                        ? {
                            ...room,
                            status: "occupied",
                            history: [
                              {
                                timestamp: Date.now(),
                                status: "occupied",
                                action: "Occupied",
                              },
                              ...room.history,
                            ],
                          }
                        : room
                    )
                  );
                  setOccupantForm(null);
                  setOccupantRoomId(null);
                  setSelectedRoom(null);
                }}
              >
                Skip
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Show all history modal */}
      {showAllHistory && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
        >
          <div
            style={{
              background: "#fff",
              padding: 24,
              borderRadius: 12,
              minWidth: 600,
              maxHeight: "80vh",
              overflowY: "auto",
              boxShadow: "0 2px 12px rgba(0,0,0,0.2)",
              position: "relative",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <h2>All Rooms' History</h2>
            <div style={{ marginBottom: 8, color: "#888" }}>
              History entries: <b>{allHistory.length}</b>
            </div>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: 14,
                color: "#222",
              }}
            >
              <thead>
                <tr>
                  <th style={{ border: "1px solid #ccc", padding: 4 }}>Room</th>
                  <th style={{ border: "1px solid #ccc", padding: 4 }}>
                    Action
                  </th>
                  <th style={{ border: "1px solid #ccc", padding: 4 }}>
                    Status
                  </th>
                  <th style={{ border: "1px solid #ccc", padding: 4 }}>
                    Timestamp
                  </th>
                  <th style={{ border: "1px solid #ccc", padding: 4 }}>
                    Occupant Name
                  </th>
                  <th style={{ border: "1px solid #ccc", padding: 4 }}>
                    Aadhar
                  </th>
                  <th style={{ border: "1px solid #ccc", padding: 4 }}>
                    # Occupants
                  </th>
                  <th style={{ border: "1px solid #ccc", padding: 4 }}>
                    Address
                  </th>
                </tr>
              </thead>
              <tbody>
                {allHistory.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      style={{ textAlign: "center", padding: 16 }}
                    >
                      No room history available.
                    </td>
                  </tr>
                ) : (
                  allHistory.map((entry, idx) => (
                    <tr key={idx}>
                      <td style={{ border: "1px solid #ccc", padding: 4 }}>
                        {typeof entry.roomId === "number"
                          ? `Room ${entry.roomId}`
                          : "N/A"}
                      </td>
                      <td style={{ border: "1px solid #ccc", padding: 4 }}>
                        {entry.action || "N/A"}
                      </td>
                      <td style={{ border: "1px solid #ccc", padding: 4 }}>
                        {entry.status || "N/A"}
                      </td>
                      <td style={{ border: "1px solid #ccc", padding: 4 }}>
                        {entry.timestamp
                          ? new Date(entry.timestamp).toLocaleString()
                          : "N/A"}
                      </td>
                      <td style={{ border: "1px solid #ccc", padding: 4 }}>
                        {entry.occupantData?.name || "N/A"}
                      </td>
                      <td style={{ border: "1px solid #ccc", padding: 4 }}>
                        {entry.occupantData?.aadhar || "N/A"}
                      </td>
                      <td style={{ border: "1px solid #ccc", padding: 4 }}>
                        {typeof entry.occupantData?.occupants === "number"
                          ? entry.occupantData.occupants
                          : "N/A"}
                      </td>
                      <td style={{ border: "1px solid #ccc", padding: 4 }}>
                        {entry.occupantData?.address || "N/A"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            {/* Debug button after last record in table */}
            <div
              style={{
                width: "100%",
                display: "flex",
                justifyContent: "flex-end",
                marginTop: 8,
              }}
            >
              <button
                style={{
                  fontSize: 10,
                  padding: "2px 6px",
                  opacity: 0.5,
                  zIndex: 2000,
                }}
                onClick={() => {
                  console.log("rooms:", rooms);
                  console.log("allHistory:", allHistory);
                  const firstRoomWithHistory = rooms.find(
                    (r) => r.history.length > 0
                  );
                  if (firstRoomWithHistory) {
                    console.log(
                      "First room with history:",
                      firstRoomWithHistory
                    );
                    console.log(
                      "First history entry:",
                      firstRoomWithHistory.history[0]
                    );
                  } else {
                    console.log("No rooms with history found.");
                  }
                  alert(
                    "Check the browser console for rooms, allHistory, and first room/history entry debug info."
                  );
                }}
                tabIndex={-1}
              >
                Debug
              </button>
            </div>
            {/* Close button in top right corner */}
            <button
              style={{
                position: "absolute",
                right: 16,
                top: 16,
                fontSize: 14,
                padding: "4px 12px",
                zIndex: 2000,
              }}
              onClick={() => setShowAllHistory(false)}
            >
              Close
            </button>
          </div>
        </div>
      )}
      {/* Room status change modal */}
      {selectedRoom && !occupantForm && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
        >
          <div
            style={{
              background: "#fff",
              padding: 24,
              borderRadius: 12,
              minWidth: 320,
              boxShadow: "0 2px 12px rgba(0,0,0,0.2)",
              display: "flex",
              flexDirection: "column",
              gap: 12,
              alignItems: "center",
            }}
          >
            <h2>Room {selectedRoom.id} Status</h2>
            <div style={{ marginBottom: 8 }}>
              Current: <b>{selectedRoom.status}</b>
            </div>
            <button
              style={{ marginBottom: 8, width: "100%" }}
              disabled={selectedRoom.status === "occupied"}
              onClick={() => {
                handleOccupyClick(selectedRoom);
                setSelectedRoom(null);
              }}
            >
              Set to Occupied
            </button>
            <button
              style={{ marginBottom: 8, width: "100%" }}
              disabled={selectedRoom.status === "available"}
              onClick={() => {
                handleChangeStatus(selectedRoom.id, "available", "Released");
                setSelectedRoom(null);
              }}
            >
              Set to Available
            </button>
            <button
              style={{ marginBottom: 8, width: "100%" }}
              disabled={selectedRoom.status === "maintenance"}
              onClick={() => {
                handleChangeStatus(
                  selectedRoom.id,
                  "maintenance",
                  "Set to Maintenance"
                );
                setSelectedRoom(null);
              }}
            >
              Set to Maintenance
            </button>
            <button
              style={{ marginTop: 8 }}
              onClick={() => setSelectedRoom(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {/* ...existing modals and controls (see previous working version for full JSX) ... */}
    </div>
  );
}

export default App;

/*
Electron Builder configuration for Windows packaging
Add this to your package.json (not in App.tsx, but for your reference):
"build": {
  "appId": "com.ajanta.hotel",
  "productName": "Ajanta Hotel",
  "win": {
    "icon": "public/vite.ico" // Place your .ico file here
  },
  "directories": {
    "buildResources": "public"
  }
}
"scripts": {
  // ...existing scripts...
  "dist": "electron-builder"
}
*/
