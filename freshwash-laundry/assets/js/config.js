/**
 * Konfigurasi Integrasi Google Apps Script untuk FreshWash Laundry.
 *
 * Cara pakai:
 * 1. Deploy file apps-script/Code.gs sebagai Web App di Google Apps Script.
 * 2. Salin URL Web App yang berakhiran "/exec".
 * 3. Tempel URL tersebut pada properti APPS_SCRIPT_URL di bawah ini.
 *
 * Catatan keamanan:
 * URL Web App memang bersifat publik karena dipanggil dari GitHub Pages.
 * Jangan menaruh kata sandi, token pribadi, atau API key rahasia di file ini.
 */
window.FRESHWASH_CONFIG = {
  APPS_SCRIPT_URL: 'https://script.google.com/macros/s/AKfycbxJE-VOLGtz99mfAGbzT3ds8MEj1jwvs6b9mAKJMsolGkySs1F0a1msuu4z3tz3xoof/exec',
  BUSINESS_NAME: 'FreshWash Laundry',
  WHATSAPP_NUMBER: '6281234567890',
  ENABLE_DEMO_FALLBACK: true
};
