console.log("Electron main process starting...");

const { app, BrowserWindow } = require("electron");
const path = require("path");

function createWindow() {
  console.log("Creating Electron window...");
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false, // Allow local asset loading
    },
  });

  // Load the Vite dev server in development, or the built index.html in production
  if (process.env.NODE_ENV === "development") {
    console.log("Loading Vite dev server at http://localhost:5173");
    win.loadURL("http://localhost:5173").catch((err) => {
      console.error("Failed to load Vite dev server:", err);
    });
  } else if (process.defaultApp) {
    // Running with electron . (local dev/prod)
    const filePath = path.join(__dirname, "dist", "index.html");
    win.loadFile(filePath);
  } else {
    // Packaged build: try both possible locations
    const path1 = path.join(process.resourcesPath, "app", "dist", "index.html");
    const path2 = path.join(process.resourcesPath, "dist", "index.html");
    const fs = require("fs");
    if (fs.existsSync(path1)) {
      win.loadFile(path1);
    } else if (fs.existsSync(path2)) {
      win.loadFile(path2);
    } else {
      console.error("index.html not found in either packaged location.");
    }
  }

  win.webContents.on("did-fail-load", (event, errorCode, errorDescription) => {
    console.error("Window failed to load:", errorCode, errorDescription);
  });
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

console.log("Electron main process loaded.");
