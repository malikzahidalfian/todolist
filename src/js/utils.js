// Shared Frontend Utilities, Default Data & Local REST API Helpers
(function (root) {
  const DEFAULT_CATEGORIES = [
    { id: 'cat-ricko-shopee', name: "Ricko's Media Player - Shopee", icon: '🏪', color: '#ef8e06', group: 'Toko Bisnis' },
    { id: 'cat-shopee-mp3', name: 'Toko Shopee MP3 Player', icon: '🏪', color: '#f97316', group: 'Toko Bisnis' },
    { id: 'cat-zyra-jewelry', name: 'Toko Zyra Jewelry', icon: '💎', color: '#ec4899', group: 'Toko Bisnis' },
    { id: 'cat-affiliate-sepatu', name: 'Akun Affiliate @reviewsepatucowok', icon: '👟', color: '#3b82f6', group: 'Akun Affiliate & TikTok' },
    { id: 'cat-umum', name: 'Operasional & Markas', icon: '🏢', color: '#6366f1', group: 'Operasional & Markas' }
  ];

  const DEFAULT_GOALS = [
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
  ];

  const DEFAULT_QUOTES = [
    {
      text: "Bismillah! Setiap baris konten, video, dan postingan yang tim buat hari ini adalah langkah nyata menjemput rezeki berkah. Ingat target muliamu: HP Tecno Camon 50 Pro baru, Yamaha NMAX terparkir di rumah, dan melangkah thawaf di Ka'bah bareng istri tercinta. Jangan pernah lelah berikhtiar, Bos Ricko!",
      author: 'Pesan Harian Markas'
    },
    {
      text: 'Kerja keras, konsisten, dan ikhlas. 6 studio AI (Gemi, Afi, Tara, Naila, Vidi, Kael) bekerja tanpa henti di sampingmu. Terus melangkah, target besar itu semakin dekat setiap harinya!',
      author: 'Tim 6 Studio AI'
    },
    {
      text: 'Niat yang tulus untuk membahagiakan istri dan keluarga selalu dibukakan pintu rezeki dari arah yang tak disangka-sangka. Bismillah untuk hari yang produktif, Bos Ricko!',
      author: 'Semangat Pagi Markas'
    },
    {
      text: 'Kantor boleh virtual, tapi hasil kerja dan impiannya sangat nyata. Dari meja kerja ini, HP Tecno Camon 50 Pro, NMAX impian, dan tiket ke Tanah Suci sedang diperjuangkan!',
      author: 'Visi & Ikhtiar Bos Ricko'
    },
    {
      text: 'Fokus satu langkah setiap hari. Hasil besar dibangun dari ketekunan harian. Tetap semangat memimpin markas, Bos Ricko!',
      author: 'Energi Positif Markas'
    },
    {
      text: "Awali hari dengan rasa syukur dan doa. Selangkah demi selangkah, impian punya HP baru, motor baru, dan sujud di depan Ka'bah bersama istri akan segera terwujud!",
      author: 'Doa & Harapan Bos Ricko'
    },
    {
      text: 'Pemimpin hebat bukan yang tak pernah lelah, tapi yang tahu untuk siapa ia berjuang. Tetap kuat dan penuh semangat, Bos!',
      author: 'Motivasi Markas'
    }
  ];

  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getTodayDateStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getYesterdayDateStr() {
    const d = new Date(Date.now() - 86400000);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function formatDateIndo(dateStr) {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const d = new Date(y, m, day);
    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    return `${days[d.getDay()]}, ${day} ${months[m]} ${y}`;
  }

  function formatDisplayDate() {
    const d = new Date();
    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    return `📅 ${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }

  function showToast(message, type = 'toast-success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      toast.style.transition = 'all 0.25s ease';
      setTimeout(() => toast.remove(), 250);
    }, 2800);
  }

  async function apiGet(endpoint) {
    try {
      const res = await fetch(endpoint, { cache: 'no-store' });
      if (res.ok) return await res.json();
    } catch (_) {}
    return null;
  }

  async function apiPost(endpoint, data) {
    try {
      await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
    } catch (_) {}
  }

  root.TodoUtils = {
    DEFAULT_CATEGORIES,
    DEFAULT_GOALS,
    DEFAULT_QUOTES,
    esc,
    getTodayDateStr,
    getYesterdayDateStr,
    formatDateIndo,
    formatDisplayDate,
    showToast,
    apiGet,
    apiPost
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
