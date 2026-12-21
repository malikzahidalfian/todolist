// Shared Atomic JSON Storage & Payload Validation for Electron (main.js) & Web Server (server.js)
const fs = require('node:fs');
const path = require('node:path');

const DATA_DIR = path.join(__dirname, '..', 'data');

const DEFAULT_DATA = {
  'agendas.json': [
    {
      id: 'agenda-init-1',
      title: 'Buat 10 video konten Shopee MP3 Player',
      date: '2026-11-14',
      category: 'Toko Shopee MP3 Player',
      time: '14:00',
      note: 'Siapkan sample barang dan rekam footage studio',
      completed: false,
      createdAt: Date.now()
    }
  ],
  'categories.json': [
    { id: 'cat-ricko-shopee', name: "Ricko's Media Player - Shopee", icon: '🏪', color: '#ef8e06', group: 'Toko Bisnis' },
    { id: 'cat-shopee-mp3', name: 'Toko Shopee MP3 Player', icon: '🏪', color: '#f97316', group: 'Toko Bisnis' },
    { id: 'cat-zyra-jewelry', name: 'Toko Zyra Jewelry', icon: '💎', color: '#ec4899', group: 'Toko Bisnis' },
    { id: 'cat-affiliate-sepatu', name: 'Akun Affiliate @reviewsepatucowok', icon: '👟', color: '#3b82f6', group: 'Akun Affiliate & TikTok' },
    { id: 'cat-umum', name: 'Operasional & Markas', icon: '🏢', color: '#6366f1', group: 'Operasional & Markas' }
  ],
  'todos.json': [
    {
      id: 'todo-target-1',
      title: 'Buat akun Threads 20 akun',
      type: 'target',
      category: 'Operasional & Markas',
      targetNumber: 20,
      currentProgress: 0,
      unit: 'akun',
      priority: 'high',
      completed: false,
      createdAt: Date.now()
    },
    {
      id: 'todo-daily-1',
      title: 'Posting 3 video konten media sosial harian',
      type: 'daily',
      category: 'Akun Affiliate @reviewsepatucowok',
      priority: 'high',
      completed: false,
      streak: 0,
      lastCompletedDate: null,
      createdAt: Date.now()
    },
    {
      id: 'todo-daily-2',
      title: 'Cek laporan pesanan toko dan transaksi hari ini',
      type: 'daily',
      category: 'Toko Shopee MP3 Player',
      priority: 'medium',
      completed: false,
      streak: 0,
      lastCompletedDate: null,
      createdAt: Date.now()
    },
    {
      id: 'todo-daily-zyra',
      title: 'Update stok katalog cincin & balas chat customer',
      type: 'daily',
      category: 'Toko Zyra Jewelry',
      priority: 'medium',
      completed: false,
      streak: 0,
      lastCompletedDate: null,
      createdAt: Date.now()
    },
    {
      id: 'todo-daily-3',
      title: 'Evaluasi progres kerja harian & briefing tim',
      type: 'daily',
      category: 'Operasional & Markas',
      priority: 'medium',
      completed: false,
      streak: 0,
      lastCompletedDate: null,
      createdAt: Date.now()
    },
    {
      id: 'todo-general-1',
      title: 'Riset variasi produk baru dan siapkan materi promosi',
      type: 'general',
      category: 'Akun Affiliate @reviewsepatucowok',
      priority: 'medium',
      completed: false,
      createdAt: Date.now()
    }
  ],
  'goals.json': {
    customQuote: '',
    currentQuoteIndex: 0,
    goals: [
      {
        id: 'goal-tecno',
        title: 'Beli HP Tecno Camon 50 Pro',
        category: 'Gadget & Kerja AI',
        icon: '📱',
        image: 'assets/targets/target-tecno.jpg',
        targetPrice: 'Rp 4.500.000',
        status: 'on_progress',
        note: 'Senjata tempur baru untuk kendali 6 studio AI, foto & video jernih, dan pantau bisnis di genggaman setiap saat.',
        targetDate: '2026'
      },
      {
        id: 'goal-nmax',
        title: 'Beli Motor Yamaha NMAX',
        category: 'Kendaraan Keluarga',
        icon: '🛵',
        image: 'assets/targets/target-nmax.jpg',
        targetPrice: 'Rp 35.000.000',
        status: 'on_progress',
        note: 'Kendaraan andalan keluarga yang nyaman, gagah, dan siap mengantar rezeki serta mobilitas harian.',
        targetDate: '2026'
      },
      {
        id: 'goal-umroh',
        title: 'Umroh Bareng Istri',
        category: 'Ibadah Suci & Berkah',
        icon: '🕋',
        image: 'assets/targets/target-umroh.jpg',
        targetPrice: 'Paket Berdua Makkah & Madinah',
        status: 'on_progress',
        note: 'Impian suci berdua bersama istri tercinta ke Baitullah Makkah & Madinah. Ibadah khusyuk, doa terkabul, barokah dunia dan akhirat.',
        targetDate: '2026 / 2027'
      }
    ]
  },
  'history.json': {}
};

function getFallbackForFile(fileName) {
  if (fileName === 'goals.json') {
    return { goals: [], customQuote: '', currentQuoteIndex: 0 };
  }
  if (fileName === 'history.json') {
    return {};
  }
  return [];
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function ensureDataFiles() {
  ensureDataDir();
  for (const [fileName, defaultContent] of Object.entries(DEFAULT_DATA)) {
    const filePath = path.join(DATA_DIR, fileName);
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify(defaultContent, null, 2), 'utf8');
    }
  }
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validatePayload(fileName, payload) {
  switch (fileName) {
    case 'todos.json':
    case 'categories.json':
    case 'agendas.json':
      if (!Array.isArray(payload)) {
        return { valid: false, error: `Payload untuk ${fileName} harus berupa array` };
      }
      return { valid: true };
    case 'goals.json':
      if (!isPlainObject(payload) || !Array.isArray(payload.goals)) {
        return { valid: false, error: 'Payload untuk goals.json harus berupa object dengan properti goals (array)' };
      }
      return { valid: true };
    case 'history.json':
      if (!isPlainObject(payload)) {
        return { valid: false, error: 'Payload untuk history.json harus berupa object' };
      }
      return { valid: true };
    default:
      return { valid: false, error: `File data tidak dikenali: ${fileName}` };
  }
}

function readJsonFile(fileName, defaultVal) {
  const fallback = defaultVal !== undefined ? defaultVal : getFallbackForFile(fileName);
  try {
    ensureDataDir();
    const filePath = path.join(DATA_DIR, fileName);
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.error(`Gagal membaca ${fileName}:`, err.message);
    return fallback;
  }
}

function writeJsonFile(fileName, data) {
  const validation = validatePayload(fileName, data);
  if (!validation.valid) {
    return { success: false, error: validation.error };
  }
  try {
    ensureDataDir();
    const filePath = path.join(DATA_DIR, fileName);
    const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tempPath, filePath);
    return { success: true };
  } catch (err) {
    console.error(`Gagal menulis ${fileName}:`, err.message);
    return { success: false, error: err.message };
  }
}

module.exports = {
  DATA_DIR,
  DEFAULT_DATA,
  ensureDataDir,
  ensureDataFiles,
  getFallbackForFile,
  validatePayload,
  readJsonFile,
  writeJsonFile
};
