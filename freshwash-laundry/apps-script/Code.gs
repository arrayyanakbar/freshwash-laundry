/**
 * ============================================================================
 * FreshWash Laundry — Google Apps Script Backend
 * ============================================================================
 * Fungsi:
 * 1. doPost(e) -> Menerima pesanan baru dari website, memvalidasi input,
 *                 menghitung total harga di sisi server, membuat kode pesanan
 *                 unik (menggunakan LockService), dan menyimpan ke Sheets.
 * 2. doGet(e)  -> Mencari status pesanan berdasarkan kombinasi:
 *                 kode_pesanan + nomor WhatsApp (untuk privasi pelanggan).
 *
 * Cara Setup:
 * 1. Buka Google Sheets baru, beri nama sheet pertama "Pesanan".
 * 2. Jalankan fungsi setupSheetHeaders() sekali dari editor Apps Script
 *    agar header kolom otomatis terbuat rapi.
 * 3. Klik Deploy -> New deployment -> Web app:
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 4. Salin URL Web App (.../exec) lalu tempel ke assets/js/config.js
 */

const SHEET_NAME = 'Pesanan';

const HEADERS = [
  'KODE_PESANAN',
  'NAMA',
  'WHATSAPP',
  'ALAMAT',
  'LAYANAN',
  'BERAT_KG',
  'TOTAL',
  'TANGGAL_PESAN',
  'CATATAN',
  'STATUS'
];

const SERVICES = {
  'Cuci Kering': { price: 6000, unit: 'kg', minQty: 2 },
  'Cuci Setrika': { price: 7000, unit: 'kg', minQty: 2 },
  'Setrika Saja': { price: 5000, unit: 'kg', minQty: 2 },
  'Express (Cuci Setrika)': { price: 10000, unit: 'kg', minQty: 2 },
  'Bed Cover / Selimut': { price: 25000, unit: 'pcs', minQty: 1 }
};

function getOrCreateSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length)
      .setFontWeight('bold')
      .setBackground('#0b2545')
      .setFontColor('#ffffff');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/**
 * Jalankan fungsi ini sekali secara manual untuk membuat header kolom.
 */
function setupSheetHeaders() {
  const sheet = getOrCreateSheet();
  sheet.autoResizeColumns(1, HEADERS.length);
  Logger.log('Header sheet "' + SHEET_NAME + '" siap digunakan.');
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function normalizePhone(phone) {
  let digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('62')) {
    digits = '0' + digits.slice(2);
  }
  return digits;
}

function generateUniqueOrderCode(sheet) {
  const now = new Date();
  const tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
  const datePart = Utilities.formatDate(now, tz, 'yyMMdd');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  const existingCodes = new Set();
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    const colValues = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    colValues.forEach(row => existingCodes.add(String(row[0]).trim().toUpperCase()));
  }

  for (let attempt = 0; attempt < 20; attempt++) {
    let suffix = '';
    for (let i = 0; i < 4; i++) {
      suffix += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const candidate = 'FW-' + datePart + '-' + suffix;
    if (!existingCodes.has(candidate)) {
      return candidate;
    }
  }
  return 'FW-' + datePart + '-' + String(Date.now()).slice(-4);
}

function formatDateCell(value) {
  if (value instanceof Date) {
    const tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
    return Utilities.formatDate(value, tz, 'yyyy-MM-dd');
  }
  return String(value || '');
}

/**
 * Menangani permintaan POST dari halaman pesanan.html
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);

    const rawBody = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const data = JSON.parse(rawBody);

    const nama = String(data.nama || '').trim();
    const whatsapp = normalizePhone(data.whatsapp);
    const alamat = String(data.alamat || '').trim();
    const layanan = String(data.layanan || '').trim();
    const berat = Number(data.berat_kg);
    const tanggal = String(data.tanggal_pesan || '').trim() ||
      Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Jakarta', 'yyyy-MM-dd');
    const catatan = String(data.catatan || '').trim() || '-';

    if (nama.length < 3) {
      return jsonResponse({ success: false, message: 'Nama lengkap minimal 3 karakter.' });
    }
    if (!/^08\d{8,12}$/.test(whatsapp)) {
      return jsonResponse({ success: false, message: 'Nomor WhatsApp tidak valid.' });
    }
    if (alamat.length < 8) {
      return jsonResponse({ success: false, message: 'Alamat lengkap wajib diisi.' });
    }
    if (!SERVICES[layanan]) {
      return jsonResponse({ success: false, message: 'Jenis layanan tidak dikenali.' });
    }

    const serviceInfo = SERVICES[layanan];
    if (Number.isNaN(berat) || berat < serviceInfo.minQty) {
      return jsonResponse({
        success: false,
        message: 'Jumlah minimal untuk ' + layanan + ' adalah ' + serviceInfo.minQty + ' ' + serviceInfo.unit + '.'
      });
    }
    if (serviceInfo.unit === 'pcs' && !Number.isInteger(berat)) {
      return jsonResponse({ success: false, message: 'Jumlah Bed Cover / Selimut harus bilangan bulat.' });
    }

    // Hitung total harga di sisi server agar tidak bisa dimanipulasi dari browser
    const total = Math.round(berat * serviceInfo.price);
    const status = 'Pesanan Diterima';

    const sheet = getOrCreateSheet();
    const kodePesanan = generateUniqueOrderCode(sheet);

    sheet.appendRow([
      kodePesanan,
      nama,
      "'" + whatsapp, // Tanda kutip menjaga angka 0 di depan nomor WA
      alamat,
      layanan,
      berat,
      total,
      tanggal,
      catatan,
      status
    ]);

    return jsonResponse({
      success: true,
      order: {
        kode_pesanan: kodePesanan,
        nama: nama,
        whatsapp: whatsapp,
        alamat: alamat,
        layanan: layanan,
        berat_kg: berat,
        total: total,
        tanggal_pesan: tanggal,
        catatan: catatan,
        status: status
      }
    });
  } catch (err) {
    return jsonResponse({
      success: false,
      message: 'Terjadi kesalahan server: ' + err.message
    });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

/**
 * Menangani permintaan GET dari halaman status.html
 */
function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    const action = String(params.action || 'check_status').trim();

    if (action !== 'check_status') {
      return jsonResponse({ success: true, message: 'FreshWash Laundry API aktif.' });
    }

    const kode = String(params.kode || '').trim().toUpperCase();
    const wa = normalizePhone(params.wa);

    if (!kode || !/^08\d{8,12}$/.test(wa)) {
      return jsonResponse({
        success: false,
        message: 'Masukkan kode pesanan dan nomor WhatsApp yang valid.'
      });
    }

    const sheet = getOrCreateSheet();
    const values = sheet.getDataRange().getValues();

    for (let i = 1; i < values.length; i++) {
      const row = values[i];
      const rowKode = String(row[0] || '').trim().toUpperCase();
      const rowWa = normalizePhone(row[2]);

      if (rowKode === kode && rowWa === wa) {
        return jsonResponse({
          success: true,
          order: {
            kode_pesanan: rowKode,
            nama: String(row[1] || ''),
            layanan: String(row[4] || ''),
            berat_kg: Number(row[5] || 0),
            total: Number(row[6] || 0),
            tanggal_pesan: formatDateCell(row[7]),
            catatan: String(row[8] || '-'),
            status: String(row[9] || 'Pesanan Diterima')
          }
        });
      }
    }

    return jsonResponse({
      success: false,
      message: 'Pesanan tidak ditemukan atau nomor WhatsApp tidak cocok.'
    });
  } catch (err) {
    return jsonResponse({
      success: false,
      message: 'Gagal membaca data pesanan: ' + err.message
    });
  }
}
