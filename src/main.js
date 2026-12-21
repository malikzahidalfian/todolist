const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('node:path');
const server = require('../server.js');
const jsonStore = require('../lib/json-store.js');

const TODOS_FILE = path.join(jsonStore.DATA_DIR, 'todos.json');

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 840,
    minWidth: 800,
    minHeight: 600,
    title: 'To Do List & Target Kerja',
    backgroundColor: '#0f172a',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'assets', 'app-icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// IPC Handlers (menggunakan shared atomic jsonStore)
ipcMain.handle('todos:load', async () => {
  jsonStore.ensureDataFiles();
  return jsonStore.readJsonFile('todos.json');
});

ipcMain.handle('todos:save', async (_event, todos) => {
  return jsonStore.writeJsonFile('todos.json', todos);
});

ipcMain.handle('categories:load', async () => {
  jsonStore.ensureDataFiles();
  return jsonStore.readJsonFile('categories.json');
});

ipcMain.handle('categories:save', async (_event, categories) => {
  return jsonStore.writeJsonFile('categories.json', categories);
});

ipcMain.handle('goals:load', async () => {
  jsonStore.ensureDataFiles();
  return jsonStore.readJsonFile('goals.json');
});

ipcMain.handle('goals:save', async (_event, goalsData) => {
  return jsonStore.writeJsonFile('goals.json', goalsData);
});

ipcMain.handle('history:load', async () => {
  jsonStore.ensureDataFiles();
  return jsonStore.readJsonFile('history.json');
});

ipcMain.handle('history:save', async (_event, historyData) => {
  return jsonStore.writeJsonFile('history.json', historyData);
});

ipcMain.handle('agendas:load', async () => {
  jsonStore.ensureDataFiles();
  return jsonStore.readJsonFile('agendas.json');
});

ipcMain.handle('agendas:save', async (_event, agendasData) => {
  return jsonStore.writeJsonFile('agendas.json', agendasData);
});

ipcMain.handle('todos:open-data-folder', async () => {
  jsonStore.ensureDataFiles();
  shell.showItemInFolder(TODOS_FILE);
  return true;
});

ipcMain.handle('app:get-version', () => {
  return app.getVersion();
});

ipcMain.handle('server:get-info', () => {
  return server.getServerInfo();
});

app.whenReady().then(async () => {
  jsonStore.ensureDataFiles();
  try {
    await server.startServer(3000);
  } catch (err) {
    console.warn('Gagal menjalankan server HP lokal:', err.message);
  }
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  server.stopServer();
});
