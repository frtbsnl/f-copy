// Windows'a özel işler: pano sıra numarası, kopyalanan dosyalar, tuş durumu,
// pencere odağı ve Ctrl+V gönderme. Windows dışında güvenli boş fonksiyonlar döner.
const { execFile } = require('child_process');

let api = null;

if (process.platform === 'win32') {
  try {
    const koffi = require('koffi');
    const user32 = koffi.load('user32.dll');
    const shell32 = koffi.load('shell32.dll');
    const kernel32 = koffi.load('kernel32.dll');
    api = {
      GetClipboardSequenceNumber: user32.func('uint32_t __stdcall GetClipboardSequenceNumber()'),
      GetForegroundWindow: user32.func('intptr_t __stdcall GetForegroundWindow()'),
      SetForegroundWindow: user32.func('bool __stdcall SetForegroundWindow(intptr_t hWnd)'),
      GetWindowTextW: user32.func('int __stdcall GetWindowTextW(intptr_t hWnd, void *lpString, int nMaxCount)'),
      GetWindowThreadProcessId: user32.func('uint32_t __stdcall GetWindowThreadProcessId(intptr_t hWnd, uint32_t *lpdwProcessId)'),
      OpenProcess: kernel32.func('intptr_t __stdcall OpenProcess(uint32_t dwDesiredAccess, bool bInheritHandle, uint32_t dwProcessId)'),
      QueryFullProcessImageNameW: kernel32.func('bool __stdcall QueryFullProcessImageNameW(intptr_t hProcess, uint32_t dwFlags, void *lpExeName, uint32_t *lpdwSize)'),
      CloseHandle: kernel32.func('bool __stdcall CloseHandle(intptr_t hObject)'),
      GetAsyncKeyState: user32.func('int16_t __stdcall GetAsyncKeyState(int vKey)'),
      keybd_event: user32.func('void __stdcall keybd_event(uint8_t bVk, uint8_t bScan, uint32_t dwFlags, uintptr_t dwExtraInfo)'),
      OpenClipboard: user32.func('bool __stdcall OpenClipboard(intptr_t hWndNewOwner)'),
      CloseClipboard: user32.func('bool __stdcall CloseClipboard()'),
      IsClipboardFormatAvailable: user32.func('bool __stdcall IsClipboardFormatAvailable(uint32_t format)'),
      GetClipboardData: user32.func('intptr_t __stdcall GetClipboardData(uint32_t uFormat)'),
      RegisterClipboardFormatW: user32.func('uint32_t __stdcall RegisterClipboardFormatW(str16 lpszFormat)'),
      DragQueryFileW: shell32.func('uint32_t __stdcall DragQueryFileW(intptr_t hDrop, uint32_t iFile, void *lpszFile, uint32_t cch)')
    };
  } catch (err) {
    console.error('[F-COPY] Windows API yüklenemedi:', err);
    api = null;
  }
}

const CF_HDROP = 15;
const VK = { CONTROL: 0x11, SHIFT: 0x10, ALT: 0x12, LWIN: 0x5b, RWIN: 0x5c, V: 0x56 };
const KEYEVENTF_KEYUP = 0x0002;

// Şifre yöneticileri panoya bu biçimlerden birini koyarak "beni kaydetme" der.
const SENSITIVE_FORMATS = ['ExcludeClipboardContentFromMonitorProcessing', 'Clipboard Viewer Ignore'];
const sensitiveIds = [];

function available() {
  return api !== null;
}

function clipboardSeq() {
  return api ? api.GetClipboardSequenceNumber() : -1;
}

function isSensitiveClipboard(electronClipboard) {
  if (!api) return false;
  try {
    if (!sensitiveIds.length) SENSITIVE_FORMATS.forEach((f) => sensitiveIds.push(api.RegisterClipboardFormatW(f)));
    if (sensitiveIds.some((id) => api.IsClipboardFormatAvailable(id))) return true;
    // Windows'un kendi işareti: CanIncludeInClipboardHistory = 0 ise geçmişe alınmamalı.
    const buf = electronClipboard.readBuffer('CanIncludeInClipboardHistory');
    if (buf && buf.length >= 4 && buf.readUInt32LE(0) === 0) return true;
  } catch (_) { /* yok say */ }
  return false;
}

// Gezginden kopyalanan dosyaların tam yollarını okur (CF_HDROP).
function readFiles() {
  if (!api) return [];
  if (!api.IsClipboardFormatAvailable(CF_HDROP)) return [];
  const files = [];
  if (!api.OpenClipboard(0)) return [];
  try {
    const hDrop = api.GetClipboardData(CF_HDROP);
    if (!hDrop) return [];
    const count = api.DragQueryFileW(hDrop, 0xffffffff, null, 0);
    for (let i = 0; i < count; i++) {
      const len = api.DragQueryFileW(hDrop, i, null, 0);
      const buf = Buffer.alloc((len + 1) * 2);
      api.DragQueryFileW(hDrop, i, buf, len + 1);
      files.push(buf.toString('utf16le', 0, len * 2));
    }
  } finally {
    api.CloseClipboard();
  }
  return files;
}

function getForeground() {
  return api ? api.GetForegroundWindow() : 0;
}

function focusWindow(hwnd) {
  if (!api || !hwnd) return false;
  try { return api.SetForegroundWindow(hwnd); } catch (_) { return false; }
}

function isKeyDown(vk) {
  if (!api) return false;
  return api.GetAsyncKeyState(vk) < 0;
}

// Kısayoldaki değiştirici tuşların sanal tuş kodları (bırakılmalarını beklemek için).
function modifierKeys(accelerator) {
  const parts = String(accelerator || '').split('+').map((p) => p.trim().toLowerCase());
  const keys = [];
  if (parts.some((p) => ['ctrl', 'control', 'commandorcontrol', 'cmdorctrl'].includes(p))) keys.push(VK.CONTROL);
  if (parts.includes('shift')) keys.push(VK.SHIFT);
  if (parts.some((p) => ['alt', 'option'].includes(p))) keys.push(VK.ALT);
  if (parts.some((p) => ['super', 'meta', 'win'].includes(p))) keys.push(VK.LWIN, VK.RWIN);
  return keys;
}

function sendCtrlV() {
  if (!api) return;
  api.keybd_event(VK.CONTROL, 0, 0, 0);
  api.keybd_event(VK.V, 0, 0, 0);
  api.keybd_event(VK.V, 0, KEYEVENTF_KEYUP, 0);
  api.keybd_event(VK.CONTROL, 0, KEYEVENTF_KEYUP, 0);
}

// Dosyaları panoya "kopyalanmış dosya" olarak koyar (Gezgin'e yapıştırılabilir).
function setClipboardFiles(paths) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32' || !paths.length) return resolve(false);
    const list = paths.map((p) => "'" + String(p).replace(/'/g, "''") + "'").join(',');
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', `Set-Clipboard -LiteralPath ${list}`],
      { windowsHide: true, timeout: 8000 },
      (err) => resolve(!err)
    );
  });
}

const APP_NAMES = {
  chrome: 'Chrome',
  msedge: 'Edge',
  firefox: 'Firefox',
  brave: 'Brave',
  opera: 'Opera',
  excel: 'Excel',
  winword: 'Word',
  powerpnt: 'PowerPoint',
  outlook: 'Outlook',
  code: 'VS Code',
  explorer: 'Gezgin',
  acad: 'AutoCAD',
  photoshop: 'Photoshop',
  illustrator: 'Illustrator',
  figma: 'Figma',
  whatsapp: 'WhatsApp',
  telegram: 'Telegram',
  discord: 'Discord',
  slack: 'Slack',
  notepad: 'Not Defteri',
  acrord32: 'Acrobat',
  acrobat: 'Acrobat',
  windowsterminal: 'Terminal'
};

// Ön plandaki pencerenin uygulama adını döndürür (ör. "Chrome", "Excel").
function getForegroundAppName() {
  if (!api) return '';
  try {
    const hwnd = api.GetForegroundWindow();
    if (!hwnd) return '';
    const pidOut = [0];
    api.GetWindowThreadProcessId(hwnd, pidOut);
    if (!pidOut[0]) return '';
    const PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;
    const hProc = api.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pidOut[0]);
    if (!hProc) return '';
    try {
      const size = [512];
      const buf = Buffer.alloc(size[0] * 2);
      if (api.QueryFullProcessImageNameW(hProc, 0, buf, size)) {
        const full = buf.toString('utf16le', 0, size[0] * 2);
        const base = full.split(/[\\/]/).pop().replace(/\.exe$/i, '');
        const key = base.toLowerCase();
        if (APP_NAMES[key]) return APP_NAMES[key];
        return base ? base.charAt(0).toUpperCase() + base.slice(1) : '';
      }
    } finally {
      api.CloseHandle(hProc);
    }
  } catch (_) { /* yok say */ }
  return '';
}

module.exports = {
  available,
  clipboardSeq,
  isSensitiveClipboard,
  readFiles,
  getForeground,
  getForegroundAppName,
  focusWindow,
  isKeyDown,
  modifierKeys,
  sendCtrlV,
  setClipboardFiles
};
