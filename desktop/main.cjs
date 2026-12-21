"use strict";

const { app, BrowserWindow, dialog, shell, Menu } = require("electron");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");

let mainWindow = null;
let serverChild = null;
let serverOrigin = null;
let serverLog = "";

const isDev = !app.isPackaged;

function bundledAppDir() {
  return isDev
    ? path.resolve(__dirname, "..")
    : path.join(process.resourcesPath, "allbot-app");
}

function resolveServerRoot() {
  if (process.env.ALLBOT_ROOT) return path.resolve(process.env.ALLBOT_ROOT);
  if (isDev) return bundledAppDir();

  const target = path.join(app.getPath("userData"), "allbot-app");
  const source = bundledAppDir();
  fs.mkdirSync(target, { recursive: true });
  fs.cpSync(source, target, {
    recursive: true,
    force: true,
    filter: (src) => {
      const rel = path.relative(source, src).split(path.sep).join("/");
      if (rel === "data" || rel.startsWith("data/")) return false;
      if (rel === "config/allbot.config.json") return false;
      if (rel === ".env" || rel.startsWith(".env.")) return false;
      return true;
    },
  });
  fs.mkdirSync(path.join(target, "data"), { recursive: true });
  return target;
}

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

function waitForHealth(origin, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const req = http.get(`${origin}/api/health`, (res) => {
        res.resume();
        if (res.statusCode === 200) return resolve();
        retry(new Error(`health check HTTP ${res.statusCode}`));
      });
      req.once("error", retry);
      req.setTimeout(2000, () => req.destroy(new Error("health check timeout")));
    };
    const retry = (err) => {
      if (Date.now() > deadline) return reject(err);
      setTimeout(attempt, 250);
    };
    attempt();
  });
}

async function startServer() {
  const root = resolveServerRoot();
  const entry = path.join(root, "src", "server.mjs");
  if (!fs.existsSync(entry)) {
    throw new Error(`AllBot server not found at ${entry}`);
  }
  const port = Number(process.env.ALLBOT_PORT || (await freePort()));
  serverOrigin = `http://127.0.0.1:${port}`;

  serverChild = spawn(process.execPath, [entry], {
    cwd: root,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      HOST: "127.0.0.1",
      PORT: String(port),
    },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  const capture = (chunk) => {
    serverLog = (serverLog + chunk.toString()).slice(-4000);
  };
  serverChild.stdout.on("data", capture);
  serverChild.stderr.on("data", capture);
  serverChild.once("exit", (code) => {
    if (!app.isQuitting) {
      dialog.showErrorBox(
        "AllBot server stopped",
        `The local AllBot server exited (code ${code}).\n\n${serverLog || "(no output)"}`,
      );
    }
  });

  await waitForHealth(serverOrigin);
  return serverOrigin;
}

function isLocalUrl(url) {
  return serverOrigin !== null && url.startsWith(serverOrigin);
}

function createWindow(origin) {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 900,
    minHeight: 600,
    title: "AllBot",
    backgroundColor: "#0b0b12",
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isLocalUrl(url)) {
      return {
        action: "allow",
        overrideBrowserWindowOptions: {
          autoHideMenuBar: true,
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }
    if (url.startsWith("https://")) shell.openExternal(url);
    return { action: "deny" };
  });

  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!isLocalUrl(url)) {
      event.preventDefault();
      if (url.startsWith("https://")) shell.openExternal(url);
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  return mainWindow.loadURL(origin);
}

function stopServer() {
  if (serverChild && !serverChild.killed) {
    serverChild.kill();
    serverChild = null;
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    try {
      const origin = await startServer();
      await createWindow(origin);
    } catch (err) {
      dialog.showErrorBox(
        "AllBot failed to start",
        `${err.message}\n\n${serverLog || ""}`.trim(),
      );
      app.quit();
    }

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0 && serverOrigin) {
        createWindow(serverOrigin).catch(() => app.quit());
      }
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });

  app.on("before-quit", () => {
    app.isQuitting = true;
    stopServer();
  });
}
