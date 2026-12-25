/* ==========================================================================
   FreshWash Laundry — Shared JavaScript Logic
   - Katalog layanan & perhitungan harga terpusat
   - Efek navbar transparan-ke-solid (pola Start Bootstrap Creative)
   - Animasi scroll reveal
   - Pemesanan online -> POST ke Google Apps Script (Google Sheets)
   - Cek status pesanan -> GET ke Google Apps Script (verifikasi kode + WA)
   - Mode demo lokal otomatis bila URL Apps Script belum diisi
   ========================================================================== */

(function () {
  'use strict';

  const CONFIG = window.FRESHWASH_CONFIG || {
    APPS_SCRIPT_URL: '',
    BUSINESS_NAME: 'FreshWash Laundry',
    WHATSAPP_NUMBER: '6281234567890',
    ENABLE_DEMO_FALLBACK: true
  };

  const DEMO_STORAGE_KEY = 'freshwash_demo_orders_v1';

  const SERVICES = {
    'Cuci Kering': {
      price: 6000,
      unit: 'kg',
      minQty: 2,
      estimate: '2 hari',
      etaDays: 2,
      description: 'Dicuci bersih, dikeringkan mesin, dan dilipat rapi siap pakai.'
    },
    'Cuci Setrika': {
      price: 7000,
      unit: 'kg',
      minQty: 2,
      estimate: '2–3 hari',
      etaDays: 3,
      description: 'Paket favorit: cuci higienis, pewangi tahan lama, setrika uap, dan lipat rapi.'
    },
    'Setrika Saja': {
      price: 5000,
      unit: 'kg',
      minQty: 2,
      estimate: '1–2 hari',
      etaDays: 2,
      description: 'Untuk pakaian yang sudah bersih dan tinggal disetrika rapi dengan uap.'
    },
    'Express (Cuci Setrika)': {
      price: 10000,
      unit: 'kg',
      minQty: 2,
      estimate: '1 hari (24 jam)',
      etaDays: 1,
      description: 'Layanan prioritas cuci setrika selesai dalam 24 jam tanpa antre.'
    },
    'Bed Cover / Selimut': {
      price: 25000,
      unit: 'pcs',
      minQty: 1,
      estimate: '3 hari',
      etaDays: 3,
      description: 'Pencucian mendalam khusus bed cover, selimut, dan sprei berukuran besar.'
    }
  };

  const STATUS_STEPS = [
    { key: 'Pesanan Diterima', icon: 'bi-inbox-fill' },
    { key: 'Dicuci', icon: 'bi-droplet-half' },
    { key: 'Dikeringkan', icon: 'bi-wind' },
    { key: 'Disetrika', icon: 'bi-stars' },
    { key: 'Siap Diambil/Diantar', icon: 'bi-bag-check-fill' }
  ];

  // ---------- Helper Format ----------
  function formatRupiah(value) {
    const number = Math.round(Number(value) || 0);
    return 'Rp' + number.toLocaleString('id-ID');
  }

  function normalizePhone(phone) {
    let digits = String(phone || '').replace(/\D/g, '');
    if (digits.startsWith('62')) {
      digits = '0' + digits.slice(2);
    }
    return digits;
  }

  function isValidWhatsApp(phone) {
    const normalized = normalizePhone(phone);
    return /^08\d{8,12}$/.test(normalized);
  }

  function formatDateID(dateStr) {
    if (!dateStr) return '-';
    const d = new Date(dateStr + (dateStr.length === 10 ? 'T00:00:00' : ''));
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    });
  }

  function addDaysToDate(dateStr, days) {
    const d = new Date(dateStr + 'T00:00:00');
    if (Number.isNaN(d.getTime())) return '-';
    d.setDate(d.getDate() + (days || 2));
    return d.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    });
  }

  function generateOrderCode() {
    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let suffix = '';
    for (let i = 0; i < 4; i++) {
      suffix += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return `FW-${yy}${mm}${dd}-${suffix}`;
  }

  function getScriptUrl() {
    return (CONFIG.APPS_SCRIPT_URL || '').trim();
  }

  function isRemoteConfigured() {
    const url = getScriptUrl();
    return url.startsWith('https://script.google.com/') && url.endsWith('/exec');
  }

  // ---------- Demo Storage (fallback saat belum terhubung Apps Script) ----------
  function getDemoOrders() {
    try {
      const raw = localStorage.getItem(DEMO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (_) {
      // Abaikan error storage
    }
    const seed = [
      {
        kode_pesanan: 'FW-261225-DEMO',
        nama: 'Andi Pratama',
        whatsapp: '081234567890',
        alamat: 'Jl. Melati No. 12, Yogyakarta',
        layanan: 'Cuci Setrika',
        berat_kg: 3,
        total: 21000,
        tanggal_pesan: '2026-12-25',
        catatan: 'Pewangi aroma ocean',
        status: 'Dicuci'
      }
    ];
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(seed));
    } catch (_) {
      // Abaikan error storage
    }
    return seed;
  }

  function saveDemoOrder(order) {
    const orders = getDemoOrders();
    orders.unshift(order);
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(orders));
  }

  // ---------- Navbar Scroll Effect ----------
  function initNavbar() {
    const nav = document.getElementById('mainNav');
    if (!nav) return;

    const onScroll = () => {
      if (window.scrollY > 40) {
        nav.classList.add('navbar-shrink');
      } else {
        nav.classList.remove('navbar-shrink');
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // ---------- Reveal on Scroll ----------
  function initReveal() {
    const elements = document.querySelectorAll('.fw-reveal');
    if (!elements.length) return;

    if (!('IntersectionObserver' in window)) {
      elements.forEach((el) => el.classList.add('visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    elements.forEach((el) => observer.observe(el));
  }

  // ---------- Halaman Pemesanan (pesanan.html) ----------
  function initOrderPage() {
    const form = document.getElementById('orderForm');
    if (!form) return;

    const namaInput = document.getElementById('nama');
    const waInput = document.getElementById('whatsapp');
    const alamatInput = document.getElementById('alamat');
    const layananSelect = document.getElementById('layanan');
    const jumlahInput = document.getElementById('berat');
    const jumlahLabel = document.getElementById('beratLabel');
    const jumlahHelp = document.getElementById('beratHelp');
    const tanggalInput = document.getElementById('tanggal');
    const catatanInput = document.getElementById('catatan');
    const submitBtn = document.getElementById('submitOrderBtn');
    const alertBox = document.getElementById('orderAlert');
    const modeBanner = document.getElementById('connectionModeBanner');
    const resultCard = document.getElementById('orderResultCard');

    // Ringkasan harga
    const sumLayanan = document.getElementById('sumLayanan');
    const sumTarif = document.getElementById('sumTarif');
    const sumJumlah = document.getElementById('sumJumlah');
    const sumEstimasi = document.getElementById('sumEstimasi');
    const sumTotal = document.getElementById('sumTotal');

    // Set default tanggal hari ini
    const today = new Date().toISOString().split('T')[0];
    if (tanggalInput) {
      tanggalInput.value = today;
      tanggalInput.min = today;
    }

    // Pre-select layanan dari query string (?layanan=...)
    const params = new URLSearchParams(window.location.search);
    const preselected = params.get('layanan');
    if (preselected && SERVICES[preselected]) {
      layananSelect.value = preselected;
    }

    // Tampilkan indikator koneksi Apps Script
    if (modeBanner) {
      if (isRemoteConfigured()) {
        modeBanner.className = 'alert alert-success d-flex align-items-center gap-2 small mb-4';
        modeBanner.innerHTML =
          '<i class="bi bi-cloud-check-fill fs-5"></i>' +
          '<div><strong>Terhubung ke Google Sheets.</strong> Pesanan yang Anda kirim akan langsung tersimpan otomatis.</div>';
      } else {
        modeBanner.className = 'alert alert-warning d-flex align-items-center gap-2 small mb-4';
        modeBanner.innerHTML =
          '<i class="bi bi-info-circle-fill fs-5"></i>' +
          '<div><strong>Mode Demo Lokal aktif</strong> (URL Google Apps Script belum diisi di <code>assets/js/config.js</code>). Pesanan tetap bisa dicoba dan dicek di halaman Cek Status.</div>';
      }
    }

    function updateSummary() {
      const selectedKey = layananSelect.value;
      const service = SERVICES[selectedKey];
      const qty = parseFloat(jumlahInput.value) || 0;

      if (!service) {
        sumLayanan.textContent = '-';
        sumTarif.textContent = '-';
        sumJumlah.textContent = '-';
        sumEstimasi.textContent = '-';
        sumTotal.textContent = 'Rp0';
        return;
      }

      if (service.unit === 'pcs') {
        jumlahLabel.textContent = 'Jumlah (pcs)';
        jumlahInput.step = '1';
        jumlahInput.min = String(service.minQty);
        jumlahHelp.textContent = 'Minimal 1 pcs untuk Bed Cover / Selimut.';
      } else {
        jumlahLabel.textContent = 'Perkiraan Berat (kg)';
        jumlahInput.step = '0.5';
        jumlahInput.min = String(service.minQty);
        jumlahHelp.textContent = `Minimal ${service.minQty} kg (boleh desimal, mis. 2.5 kg).`;
      }

      const billedQty = qty > 0 ? qty : 0;
      const total = billedQty * service.price;

      sumLayanan.textContent = selectedKey;
      sumTarif.textContent = `${formatRupiah(service.price)} / ${service.unit}`;
      sumJumlah.textContent = `${billedQty} ${service.unit}`;
      sumEstimasi.textContent = service.estimate;
      sumTotal.textContent = formatRupiah(total);
    }

    layananSelect.addEventListener('change', () => {
      const service = SERVICES[layananSelect.value];
      if (service && Number(jumlahInput.value) < service.minQty) {
        jumlahInput.value = String(service.minQty);
      }
      updateSummary();
    });
    jumlahInput.addEventListener('input', updateSummary);
    updateSummary();

    function showAlert(type, message) {
      alertBox.className = `alert alert-${type} mt-3`;
      alertBox.innerHTML = message;
      alertBox.classList.remove('d-none');
    }

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      alertBox.classList.add('d-none');

      const nama = namaInput.value.trim();
      const whatsapp = normalizePhone(waInput.value);
      const alamat = alamatInput.value.trim();
      const layanan = layananSelect.value;
      const service = SERVICES[layanan];
      const berat = parseFloat(jumlahInput.value);
      const tanggal = tanggalInput.value || today;
      const catatan = catatanInput.value.trim();

      // Validasi client-side
      if (nama.length < 3) {
        showAlert('danger', 'Nama lengkap minimal 3 karakter.');
        namaInput.focus();
        return;
      }
      if (!isValidWhatsApp(whatsapp)) {
        showAlert('danger', 'Nomor WhatsApp tidak valid. Gunakan format seperti <strong>081234567890</strong>.');
        waInput.focus();
        return;
      }
      if (alamat.length < 8) {
        showAlert('danger', 'Mohon lengkapi alamat penjemputan / pelanggan.');
        alamatInput.focus();
        return;
      }
      if (!service) {
        showAlert('danger', 'Silakan pilih jenis layanan terlebih dahulu.');
        layananSelect.focus();
        return;
      }
      if (Number.isNaN(berat) || berat < service.minQty) {
        showAlert('danger', `Jumlah minimal untuk ${layanan} adalah <strong>${service.minQty} ${service.unit}</strong>.`);
        jumlahInput.focus();
        return;
      }
      if (service.unit === 'pcs' && !Number.isInteger(berat)) {
        showAlert('danger', 'Jumlah Bed Cover / Selimut harus berupa bilangan bulat.');
        jumlahInput.focus();
        return;
      }

      const payload = {
        action: 'create_order',
        nama,
        whatsapp,
        alamat,
        layanan,
        berat_kg: berat,
        tanggal_pesan: tanggal,
        catatan
      };

      const originalBtnHtml = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML =
        '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Mengirim Pesanan...';

      try {
        let savedOrder;
        let isDemo = false;

        if (isRemoteConfigured()) {
          const response = await fetch(getScriptUrl(), {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payload)
          });

          const text = await response.text();
          let data;
          try {
            data = JSON.parse(text);
          } catch (_) {
            throw new Error('Respons server tidak valid. Pastikan Web App Google Apps Script sudah di-deploy dengan akses "Anyone".');
          }

          if (!data || !data.success) {
            throw new Error((data && data.message) || 'Gagal menyimpan pesanan ke Google Sheets.');
          }
          savedOrder = data.order;
        } else if (CONFIG.ENABLE_DEMO_FALLBACK) {
          isDemo = true;
          savedOrder = {
            kode_pesanan: generateOrderCode(),
            nama,
            whatsapp,
            alamat,
            layanan,
            berat_kg: berat,
            total: Math.round(berat * service.price),
            tanggal_pesan: tanggal,
            catatan: catatan || '-',
            status: 'Pesanan Diterima'
          };
          saveDemoOrder(savedOrder);
        } else {
          throw new Error('URL Google Apps Script belum dikonfigurasi.');
        }

        // Tampilkan kartu konfirmasi pesanan
        document.getElementById('resKode').textContent = savedOrder.kode_pesanan;
        document.getElementById('resNama').textContent = savedOrder.nama;
        document.getElementById('resLayanan').textContent = `${savedOrder.layanan} (${savedOrder.berat_kg} ${service.unit})`;
        document.getElementById('resTotal').textContent = formatRupiah(savedOrder.total);
        document.getElementById('resStatus').textContent = savedOrder.status;
        document.getElementById('resCheckLink').href =
          `status.html?kode=${encodeURIComponent(savedOrder.kode_pesanan)}&wa=${encodeURIComponent(whatsapp)}`;
        document.getElementById('resDemoNote').classList.toggle('d-none', !isDemo);

        const copyBtn = document.getElementById('copyCodeBtn');
        if (copyBtn) {
          copyBtn.onclick = () => {
            navigator.clipboard?.writeText(savedOrder.kode_pesanan).then(() => {
              copyBtn.innerHTML = '<i class="bi bi-check2 me-1"></i>Disalin';
              setTimeout(() => {
                copyBtn.innerHTML = '<i class="bi bi-clipboard me-1"></i>Salin Kode';
              }, 2000);
            });
          };
        }

        form.classList.add('d-none');
        resultCard.classList.remove('d-none');
        resultCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (err) {
        showAlert('danger', `<i class="bi bi-exclamation-triangle-fill me-2"></i>${err.message}`);
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnHtml;
      }
    });

    const newOrderBtn = document.getElementById('createAnotherOrderBtn');
    if (newOrderBtn) {
      newOrderBtn.addEventListener('click', () => {
        form.reset();
        if (tanggalInput) tanggalInput.value = today;
        updateSummary();
        resultCard.classList.add('d-none');
        form.classList.remove('d-none');
        alertBox.classList.add('d-none');
      });
    }
  }

  // ---------- Halaman Cek Status (status.html) ----------
  function initStatusPage() {
    const form = document.getElementById('statusForm');
    if (!form) return;

    const kodeInput = document.getElementById('kodePesanan');
    const waInput = document.getElementById('waVerifikasi');
    const submitBtn = document.getElementById('checkStatusBtn');
    const alertBox = document.getElementById('statusAlert');
    const resultCard = document.getElementById('statusResultCard');
    const modeNote = document.getElementById('statusModeNote');

    if (modeNote) {
      if (isRemoteConfigured()) {
        modeNote.innerHTML =
          '<span class="badge rounded-pill bg-success-subtle text-success-emphasis border border-success-subtle">' +
          '<i class="bi bi-cloud-check me-1"></i>Live Google Sheets</span>';
      } else {
        modeNote.innerHTML =
          '<span class="badge rounded-pill bg-warning-subtle text-warning-emphasis border border-warning-subtle">' +
          '<i class="bi bi-info-circle me-1"></i>Mode Demo Lokal (contoh: <code>FW-261225-DEMO</code> / <code>081234567890</code>)</span>';
      }
    }

    function showAlert(type, message) {
      alertBox.className = `alert alert-${type} mt-3`;
      alertBox.innerHTML = message;
      alertBox.classList.remove('d-none');
    }

    function renderOrder(order) {
      const service = SERVICES[order.layanan] || { unit: 'kg', etaDays: 2 };
      const statusIndex = Math.max(
        0,
        STATUS_STEPS.findIndex((s) => s.key.toLowerCase() === String(order.status || '').toLowerCase())
      );

      document.getElementById('stKode').textContent = order.kode_pesanan;
      document.getElementById('stBadge').textContent = order.status || 'Pesanan Diterima';
      document.getElementById('stNama').textContent = order.nama || '-';
      document.getElementById('stLayanan').textContent = order.layanan || '-';
      document.getElementById('stBerat').textContent = `${order.berat_kg || 0} ${service.unit}`;
      document.getElementById('stTotal').textContent = formatRupiah(order.total);
      document.getElementById('stTanggal').textContent = formatDateID(order.tanggal_pesan);
      document.getElementById('stEstimasi').textContent = addDaysToDate(order.tanggal_pesan, service.etaDays);
      document.getElementById('stCatatan').textContent = order.catatan || '-';

      const stepperEl = document.getElementById('statusStepper');
      stepperEl.innerHTML = STATUS_STEPS.map((step, idx) => {
        let stateClass = '';
        if (idx < statusIndex) stateClass = 'completed';
        if (idx === statusIndex) stateClass = 'current';
        return (
          `<div class="fw-step ${stateClass}">` +
          `<div class="fw-step-dot"><i class="bi ${step.icon}"></i></div>` +
          `<div class="fw-step-label">${step.key}</div>` +
          `</div>`
        );
      }).join('');

      resultCard.classList.remove('d-none');
      resultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    async function performLookup(kode, wa) {
      alertBox.classList.add('d-none');
      resultCard.classList.add('d-none');

      const cleanKode = String(kode || '').trim().toUpperCase();
      const cleanWa = normalizePhone(wa);

      if (!cleanKode) {
        showAlert('danger', 'Masukkan kode pesanan terlebih dahulu.');
        kodeInput.focus();
        return;
      }
      if (!isValidWhatsApp(cleanWa)) {
        showAlert('danger', 'Masukkan nomor WhatsApp yang digunakan saat memesan.');
        waInput.focus();
        return;
      }

      const originalBtnHtml = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML =
        '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Mencari Pesanan...';

      try {
        let foundOrder = null;

        if (isRemoteConfigured()) {
          const url = new URL(getScriptUrl());
          url.searchParams.set('action', 'check_status');
          url.searchParams.set('kode', cleanKode);
          url.searchParams.set('wa', cleanWa);

          const response = await fetch(url.toString(), { method: 'GET' });
          const text = await response.text();
          let data;
          try {
            data = JSON.parse(text);
          } catch (_) {
            throw new Error('Respons server tidak valid. Pastikan Web App sudah di-deploy dengan akses "Anyone".');
          }

          if (!data || !data.success) {
            throw new Error((data && data.message) || 'Pesanan tidak ditemukan atau nomor WhatsApp tidak cocok.');
          }
          foundOrder = data.order;
        } else if (CONFIG.ENABLE_DEMO_FALLBACK) {
          const orders = getDemoOrders();
          foundOrder = orders.find(
            (o) =>
              String(o.kode_pesanan).toUpperCase() === cleanKode &&
              normalizePhone(o.whatsapp) === cleanWa
          );
          if (!foundOrder) {
            throw new Error('Pesanan tidak ditemukan. Pastikan kode pesanan dan nomor WhatsApp sesuai.');
          }
        } else {
          throw new Error('URL Google Apps Script belum dikonfigurasi.');
        }

        renderOrder(foundOrder);
      } catch (err) {
        showAlert('warning', `<i class="bi bi-search me-2"></i>${err.message}`);
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnHtml;
      }
    }

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      performLookup(kodeInput.value, waInput.value);
    });

    // Auto-fill jika datang dari halaman konfirmasi pesanan
    const params = new URLSearchParams(window.location.search);
    const paramKode = params.get('kode');
    const paramWa = params.get('wa');
    if (paramKode) kodeInput.value = paramKode;
    if (paramWa) waInput.value = paramWa;
    if (paramKode && paramWa) {
      performLookup(paramKode, paramWa);
    }
  }

  // ---------- Init ----------
  document.addEventListener('DOMContentLoaded', () => {
    initNavbar();
    initReveal();
    initOrderPage();
    initStatusPage();

    const yearEl = document.getElementById('currentYear');
    if (yearEl) yearEl.textContent = new Date().getFullYear();
  });
})();
