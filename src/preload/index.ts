import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)

    contextBridge.exposeInMainWorld('context', {
      exitApp: () => ipcRenderer.send('exitApp'),
      hideApp: () => ipcRenderer.send('hideApp')
    })

    contextBridge.exposeInMainWorld('presence', {
      startPresence: (playerName: string, isEditor: boolean) =>
        ipcRenderer.send('startPresence', [playerName, isEditor ? 'editor' : 'online']),
      resetPresence: () => ipcRenderer.send('resetPresence')
    })
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
}
