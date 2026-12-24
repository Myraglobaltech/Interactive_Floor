'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mosenDesktop', Object.freeze({
  getAutoLaunch: () => ipcRenderer.invoke('mosen:get-auto-launch'),
  setAutoLaunch: enabled => ipcRenderer.invoke('mosen:set-auto-launch', Boolean(enabled)),
  setSerialPort: portName => ipcRenderer.invoke('mosen:set-serial-port', String(portName || '')),
  getAppVersion: () => ipcRenderer.invoke('mosen:get-app-version'),
  getUpdateStatus: () => ipcRenderer.invoke('mosen:get-update-status'),
  checkForUpdates: () => ipcRenderer.invoke('mosen:check-updates'),
  onUpdateStatus: callback => {
    if (typeof callback !== 'function') return () => {};
    const listener = (_event, status) => callback(status);
    ipcRenderer.on('mosen:update-status', listener);
    return () => ipcRenderer.removeListener('mosen:update-status', listener);
  }
}));
