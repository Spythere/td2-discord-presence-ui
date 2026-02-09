import { app, shell, BrowserWindow, ipcMain, dialog } from 'electron'
import { optimizer, is } from '@electron-toolkit/utils'
import { autoUpdater } from 'electron-updater'
import icon from '../../resources/icon.png?asset'
import { Menu, Tray } from 'electron/main'
import settings from 'electron-settings'
import { PresenceManager } from './presenceManager'
import { fetchPresenceData } from './http'
import { join } from 'path'

let mainWindow: BrowserWindow
let interval: undefined | NodeJS.Timeout = undefined
let firstRun = false

async function initPresence() {
  console.log('presence: init')

  if (!(await settings.get('reminder2.set'))) {
    await dialog.showMessageBox({
      message:
        'Upewnij się, że twoje ustawienia statusów aktywności Discorda (Ustawienia -> Prywatność aktywności) oraz osobiste ustawienia prywatności serwera, na którym chcesz pokazać aktywność są włączone! W innym wypadku aktywność nie będzie pokazana dla innych osób (nawet jeśli u ciebie jest ona wyświetlana)! Miłego korzystania o7',
      title: 'Przypomnienie o ustawieniach prywatności!',
      icon
    })

    await settings.set('reminder2', { set: true })
  }

  await PresenceManager.connectToDiscord()
  mainWindow.webContents.send('discord-username', [PresenceManager.client.user?.username ?? ''])
}

async function startPresence(value: string, isEditor: boolean) {
  console.log('presence: start')

  updatePresence(value, isEditor)

  if (isEditor) await settings.set('editorValue', value)
  else await settings.set('playerName', value)

  if (interval != null) clearInterval(interval)
  interval = setInterval(() => updatePresence(value, isEditor), 10000)
}

async function stopPresence() {
  console.log('presence: stop')
  clearInterval(interval)

  if (!PresenceManager.client) return

  if (!PresenceManager.client.user) {
    mainWindow.webContents.send('connection', ['error', 'No Discord connection!'])
    return
  }

  try {
    PresenceManager.resetActivity()
    mainWindow.webContents.send('activity', ['idle', ''])
    mainWindow.webContents.send('connection', ['connected'])
  } catch (error) {
    mainWindow.webContents.send('activity', ['error', '', error])
  }
}

async function updatePresence(value: string, isEditor: boolean) {
  console.log('presence: update ' + value)

  if (isEditor) {
    console.log('presence: editor mode')
    await PresenceManager.setEditorActivity(value)
    mainWindow.webContents.send('connection', ['connected'])
    mainWindow.webContents.send('activity', ['editor'])
  } else {
    try {
      if (firstRun) {
        mainWindow.webContents.send('activity', ['searching', ''])
        firstRun = false
      }

      const data = (await fetchPresenceData(value)).data

      const activityMode = await PresenceManager.setPlayerActivity(data)

      mainWindow.webContents.send('connection', ['connected'])
      mainWindow.webContents.send('activity', [activityMode[0], activityMode[1]])
    } catch (error) {
      mainWindow.webContents.send('connection', ['error', error])
      console.error('Presence: error occured!', error)
    }
  }
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 500,
    height: 400,
    icon,
    show: false,
    title: 'TD2 Discord Presence',
    center: true,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true
    }
  })

  /* Single instance lock */
  const isSingleInstance = app.requestSingleInstanceLock()
  if (!isSingleInstance) app.quit()

  app.on('second-instance', () => {
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  })

  /* Auto Updater events */
  autoUpdater.on('update-available', (info) => {
    mainWindow.webContents.send('updateStatus', ['New version'])

    dialog.showMessageBox({
      message: `Nowa wersja aplikacji dostępna (v${info.version})! Aktualizacja zostanie zainstalowana automatycznie po wyjściu z aplikacji (daj jej chwilę na zainstalowanie)!`,
      title: 'Nowa wersja TD2 Discord Presence',
      icon
    })
  })

  mainWindow.on('ready-to-show', async () => {
    mainWindow.show()

    const savedPlayerName = await settings.get('playerName')
    const savedEditorValue = await settings.get('editorValue')

    if (savedPlayerName) {
      console.log('Saved player name', savedPlayerName)
      mainWindow.webContents.send('saved-playername', [savedPlayerName])
    }

    if (savedEditorValue) {
      console.log('Saved editor value', savedEditorValue)
      mainWindow.webContents.send('saved-editor-value', [savedEditorValue])
    }
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  autoUpdater.checkForUpdatesAndNotify()

  const tray = new Tray(icon)

  const contextMenu = Menu.buildFromTemplate([
    { label: 'TD2 Discord Presence', type: 'normal', click: () => mainWindow.show() },
    { label: 'Minimalizuj do zasobnika', type: 'normal', click: () => mainWindow.hide() },
    { label: 'Wyjdź z Presence', type: 'normal', click: () => app.quit() }
  ])

  tray.on('click', () => mainWindow.show())

  tray.setToolTip('TD2 Discord Presence')
  tray.setContextMenu(contextMenu)

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  /* IPC listeners */
  ipcMain.on('startPresence', async (_event, args) => {
    try {
      if (!PresenceManager.client.user) {
        await initPresence()
      }

      const isEditorMode = args[1] === 'editor'

      const currentPlayerName = args[0]
      startPresence(currentPlayerName, isEditorMode)
    } catch (error) {
      mainWindow.webContents.send('connection', ['error', error])
      console.log(error)
    }
  })

  ipcMain.on('resetPresence', () => {
    stopPresence()
  })

  ipcMain.on('exitApp', () => {
    app.quit()
  })

  ipcMain.on('hideApp', () => {
    mainWindow.hide()
  })

  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
