const { app, BrowserWindow, Menu } = require('electron')
const path = require('node:path')

function createWindow() {
  const window = new BrowserWindow({
    width: 1520,
    height: 940,
    minWidth: 1180,
    minHeight: 720,
    backgroundColor: '#0e2a47',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  })

  Menu.setApplicationMenu(null)
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  // 仅允许在官网 landing 与应用的本地页面之间跳转，其余导航一律阻止
  window.webContents.on('will-navigate', (event, url) => {
    const pageName = url.split('/').at(-1)?.split('?')[0] ?? ''
    const isHashNav = url.startsWith('file:') && (url.split('#')[0] === window.webContents.getURL().split('#')[0])
    if (!isHashNav && !['index.html', 'landing.html'].includes(pageName)) event.preventDefault()
  })
  window.loadFile(path.join(__dirname, '..', 'dist', 'landing.html'))
}

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
