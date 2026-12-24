
const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron');
const { autoUpdater } = require('electron-updater');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');

const APP_NAME = "Mo-SEN Studio";
const packaged = app.isPackaged;
let backend = null;
let mainWindow = null;
let backendPort = 0;
let stopping = false;
let selectedSerialPortName = '';
let updaterReady = false;
let updateStatus = { state: 'scheduled', message: 'Update check scheduled.' };

function publishUpdateStatus(state, message, details = {}) {
  updateStatus = { state, message, ...details, checkedAt: new Date().toISOString() };
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('mosen:update-status', updateStatus);
}

function setupStartupPreference() {
  const appOrigin = `http://127.0.0.1:${backendPort}`;
  const startupShortcutPath = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup', 'Mo-SEN Studio.lnk');
  const isAutoLaunchEnabled = () => process.platform === 'win32' && app.isPackaged && fs.existsSync(startupShortcutPath);
  if (process.platform === 'win32' && app.isPackaged && !isAutoLaunchEnabled() && app.getLoginItemSettings().openAtLogin) {
    try {
      fs.mkdirSync(path.dirname(startupShortcutPath), { recursive: true });
      shell.writeShortcutLink(startupShortcutPath, 'create', {
        target: process.execPath, args: [], description: APP_NAME,
        icon: path.join(process.resourcesPath, 'app-icon.ico'), iconIndex: 0
      });
      app.setLoginItemSettings({ openAtLogin: false });
    } catch (error) { console.warn('Could not migrate the existing Windows startup setting:', error.message); }
  }
  const isAppSender = event => {
    try { return new URL(event.senderFrame.url).origin === appOrigin; }
    catch { return false; }
  };
  ipcMain.handle('mosen:get-auto-launch', event => {
    if (!isAppSender(event)) throw new Error('Untrusted app page.');
    return isAutoLaunchEnabled();
  });
  ipcMain.handle('mosen:set-auto-launch', (event, enabled) => {
    if (!isAppSender(event)) throw new Error('Untrusted app page.');
    if (process.platform !== 'win32' || !app.isPackaged) return false;
    try {
      if (enabled) {
        fs.mkdirSync(path.dirname(startupShortcutPath), { recursive: true });
        const shortcut = {
          target: process.execPath,
          args: [],
          description: APP_NAME,
          icon: path.join(process.resourcesPath, 'app-icon.ico'),
          iconIndex: 0
        };
        if (!shell.writeShortcutLink(startupShortcutPath, 'create', shortcut)) throw new Error('Windows did not create the startup shortcut.');
      } else if (fs.existsSync(startupShortcutPath)) {
        fs.unlinkSync(startupShortcutPath);
      }
      // Remove any older Electron login entry so Windows starts one copy.
      app.setLoginItemSettings({ openAtLogin: false });
      return isAutoLaunchEnabled() === Boolean(enabled);
    } catch (error) {
      console.error('Could not update Windows startup shortcut:', error);
      throw error;
    }
  });
  ipcMain.handle('mosen:set-serial-port', (event, portName) => {
    if (!isAppSender(event)) throw new Error('Untrusted app page.');
    selectedSerialPortName = typeof portName === 'string' && /^COM\d+$/i.test(portName) ? portName.toUpperCase() : '';
    return selectedSerialPortName;
  });
  ipcMain.handle('mosen:get-app-version', event => {
    if (!isAppSender(event)) throw new Error('Untrusted app page.');
    return app.getVersion();
  });
  ipcMain.handle('mosen:get-update-status', event => {
    if (!isAppSender(event)) throw new Error('Untrusted app page.');
    return updateStatus;
  });
  ipcMain.handle('mosen:check-updates', async event => {
    if (!isAppSender(event)) throw new Error('Untrusted app page.');
    if (!updaterReady) {
      publishUpdateStatus('unavailable', 'Automatic updates are not configured for this installation.');
      return updateStatus;
    }
    publishUpdateStatus('checking', 'Checking for updates…');
    try { await autoUpdater.checkForUpdates(); }
    catch (error) { publishUpdateStatus('error', `Update check failed: ${error.message}`); }
    return updateStatus;
  });
}

async function findFreePort() {
  const portFile = path.join(app.getPath('userData'), 'backend-port.txt');
  const canUsePort = port => new Promise(resolve => {
    const server = net.createServer();
    server.once('error', () => resolve(false));
    server.listen(port, '127.0.0.1', () => server.close(error => resolve(!error)));
  });
  try {
    const savedPort = Number(fs.readFileSync(portFile, 'utf8').trim());
    if (savedPort > 0 && savedPort <= 65535 && await canUsePort(savedPort)) return savedPort;
  } catch {}
  const port = await new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const selectedPort = server.address().port;
      server.close(error => error ? reject(error) : resolve(selectedPort));
    });
  });
  fs.mkdirSync(path.dirname(portFile), { recursive: true });
  fs.writeFileSync(portFile, String(port), 'utf8');
  return port;
}

function waitForHealth(port, child) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const poll = () => {
      if (child.exitCode !== null) return reject(new Error('The local LiDAR service exited before startup.'));
      const request = http.get(`http://127.0.0.1:${port}/health`, response => {
        response.resume();
        if (response.statusCode === 200) return resolve();
        retry();
      });
      request.setTimeout(800, () => request.destroy());
      request.on('error', retry);
      function retry() {
        if (Date.now() - started > 30000) return reject(new Error('The local LiDAR service did not start within 30 seconds.'));
        setTimeout(poll, 250);
      }
    };
    poll();
  });
}

async function startBackend() {
  backendPort = await findFreePort();
  const env = { ...process.env, PORT: String(backendPort), HOST: '127.0.0.1' };
  let command;
  let args;
  let cwd;
  if (packaged) {
    command = path.join(process.resourcesPath, 'backend', 'MoSENBackend.exe');
    cwd = path.dirname(command);
    if (!fs.existsSync(command)) throw new Error('The bundled LiDAR service is missing. Reinstall Mo-SEN Studio.');
    args = [];
  } else {
    command = process.env.PYTHON || 'python';
    cwd = path.resolve(__dirname, '../Backend');
    args = ['-m', 'uvicorn', 'main:app', '--host', '127.0.0.1', '--port', String(backendPort)];
  }
  backend = spawn(command, args, { cwd, env, windowsHide: true, stdio: 'ignore' });
  backend.once('error', error => console.error(`${APP_NAME} backend error:`, error));
  backend.once('exit', code => {
    if (!stopping && app.isReady() && code !== 0) {
      dialog.showErrorBox(APP_NAME, 'The local LiDAR service stopped. Restart Mo-SEN Studio to reconnect.');
    }
  });
  await waitForHealth(backendPort, backend);
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440, height: 900, minWidth: 960, minHeight: 640,
    show: false, autoHideMenuBar: true, backgroundColor: '#080b12',
    ...(process.platform === 'win32' ? {
      icon: packaged ? path.join(process.resourcesPath, 'app-icon.ico') : path.join(__dirname, 'build', 'icon.ico')
    } : {}),
    webPreferences: {
      contextIsolation: true, sandbox: true, nodeIntegration: false, devTools: !packaged,
      preload: path.join(__dirname, 'preload.cjs')
    }
  });
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, navigationUrl) => {
    const allowed = `http://127.0.0.1:${backendPort}/`;
    if (!navigationUrl.startsWith(allowed)) event.preventDefault();
  });
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    if (packaged && process.env.MOSEN_WINDOWED !== '1') mainWindow.setKiosk(true);
  });
  mainWindow.on('closed', () => { mainWindow = null; });
  await mainWindow.loadURL(`http://127.0.0.1:${backendPort}/`);
}

function setupUpdater() {
  if (!packaged) { publishUpdateStatus('unavailable', 'Update checks are available in the installed app.'); return; }
  // electron-builder embeds the generic feed in resources/app-update.yml.
  // Calling setFeedURL here bypasses that build-time config and can make
  // electron-updater fail while loading its packaged update configuration.
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  updaterReady = true;
  autoUpdater.on('checking-for-update', () => publishUpdateStatus('checking', 'Checking for updates…'));
  autoUpdater.on('update-available', info => publishUpdateStatus('available', `Version ${info.version} found. Downloading…`, { version: info.version }));
  autoUpdater.on('update-not-available', info => publishUpdateStatus('current', `You’re up to date · version ${info.version || app.getVersion()}`, { version: info.version || app.getVersion() }));
  autoUpdater.on('download-progress', progress => publishUpdateStatus('downloading', `Downloading update · ${Math.floor(progress.percent)}%`, { percent: progress.percent }));
  autoUpdater.on('update-downloaded', info => publishUpdateStatus('ready', `Version ${info.version} is ready. Close Mo-SEN Studio to install it.`, { version: info.version }));
  autoUpdater.on('error', error => {
    console.warn('Update check skipped:', error.message);
    publishUpdateStatus('error', `Update check failed: ${error.message}`);
  });
  const check = () => {
    publishUpdateStatus('checking', 'Checking for updates…');
    autoUpdater.checkForUpdates().catch(error => {
      console.warn('Update check skipped:', error.message);
      publishUpdateStatus('error', `Update check failed: ${error.message}`);
    });
  };
  setTimeout(check, 15000);
  setInterval(check, 6 * 60 * 60 * 1000);
}

app.setName(APP_NAME);
const lock = app.requestSingleInstanceLock();
if (!lock) app.quit();
else {
  app.on('second-instance', () => { if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.focus(); } });
  app.whenReady().then(async () => {
    try {
      await startBackend();
      setupStartupPreference();
      await createWindow();
      setupUpdater();
    } catch (error) {
      dialog.showErrorBox(APP_NAME, `${error.message}\n\nCheck the installation and restart the computer if a previous session is still running.`);
      app.quit();
    }
  });
}

function stopBackend() {
  stopping = true;
  if (backend && backend.exitCode === null) backend.kill();
}
app.on('before-quit', stopBackend);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
