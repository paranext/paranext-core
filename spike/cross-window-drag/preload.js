const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('spike', {
  log: (role, event, data) => ipcRenderer.send('spike-log', role, event, data),
  dragBegin: (data) => ipcRenderer.send('drag-begin', data),
  dragEnd: (data) => ipcRenderer.send('drag-end', data),
});
