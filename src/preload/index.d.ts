import { ElectronAPI } from '@electron-toolkit/preload'

declare global {
  interface Window {
    electron: ElectronAPI
    presence: {
      startPresence: (playerName: string, isEditor: boolean) => void
      resetPresence: () => void
    }
    context: {
      exitApp: () => void,
      hideApp: () => void
    }
  }
}
