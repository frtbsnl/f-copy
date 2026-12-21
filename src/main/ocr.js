// Yerel Windows 10/11 OCR (WinRT Windows.Media.Ocr) — internetsiz çalışır.
const { execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

function buildPsScript(filePath) {
  const safePath = String(filePath).replace(/'/g, "''");
  return `
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging, ContentType = WindowsRuntime]
$null = [Windows.Media.Ocr.OcrEngine, Windows.Media.Ocr, ContentType = WindowsRuntime]
$null = [Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime]
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
function Await($WinRtTask, $ResultType) {
  $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
  $netTask = $asTask.Invoke($null, @($WinRtTask))
  $netTask.Wait(-1) | Out-Null
  return $netTask.Result
}
$file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync('${safePath}')) ([Windows.Storage.StorageFile])
$stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
$decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
$bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
if ($null -eq $engine) {
  $langs = [Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages
  if ($langs.Count -gt 0) {
    $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($langs[0])
  }
}
if ($null -eq $engine) {
  throw 'OCR dil paketi bulunamadi.'
}
$result = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
$stream.Dispose()
($result.Lines | ForEach-Object { $_.Text }) -join [Environment]::NewLine
`.trim();
}

function recognizeFile(filePath) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') {
      return resolve({ ok: false, text: '', error: 'Yerel OCR şu an yalnızca Windows üzerinde çalışır.' });
    }
    if (!filePath || !fs.existsSync(filePath)) {
      return resolve({ ok: false, text: '', error: 'Görsel dosyası bulunamadı.' });
    }
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', buildPsScript(filePath)],
      { windowsHide: true, timeout: 15000, maxBuffer: 4 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) {
          return resolve({ ok: false, text: '', error: String(stderr || err.message || 'OCR başarısız').trim() });
        }
        const text = String(stdout || '').replace(/\r\n/g, '\n').trim();
        resolve({ ok: true, text });
      }
    );
  });
}

async function recognizeDataUrl(dataUrl) {
  const m = /^data:image\/[a-z0-9+.-]+;base64,(.+)$/i.exec(String(dataUrl || ''));
  if (!m) return { ok: false, text: '', error: 'Geçersiz görsel verisi.' };
  const tmpFile = path.join(os.tmpdir(), 'fcopy-ocr-' + crypto.randomBytes(6).toString('hex') + '.png');
  try {
    fs.writeFileSync(tmpFile, Buffer.from(m[1], 'base64'));
    return await recognizeFile(tmpFile);
  } finally {
    fs.promises.unlink(tmpFile).catch(() => {});
  }
}

module.exports = { recognizeFile, recognizeDataUrl };
