import { readFileSync, existsSync } from 'node:fs'

/** Tiny .env loader (no dependency). Real environment variables win over the file. */
export function loadEnvFile(path = '.env') {
  if (!existsSync(path)) return
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/)
    if (!m || line.trim().startsWith('#')) continue
    const value = m[2].replace(/^(['"])(.*)\1$/, '$2')
    if (process.env[m[1]] === undefined) process.env[m[1]] = value
  }
}

const list = (v) => String(v ?? '').split(',').map((s) => s.trim()).filter(Boolean)
const bool = (v, d) => (v === undefined || v === '' ? d : !/^(0|false|no|off)$/i.test(String(v)))

export function loadConfig(env = process.env) {
  const prefix = list(env.PREFIX)
  return {
    botName: env.BOT_NAME || 'SIGNAL X',
    prefix: prefix.length ? prefix : ['.'],
    mode: env.MODE === 'private' ? 'private' : 'public',
    ownerUuids: list(env.OWNER_UUIDS).map((s) => s.toLowerCase()),
    deviceName: env.DEVICE_NAME || 'SIGNAL X',
    dataDir: env.DATA_DIR || './data',
    timezone: env.TIMEZONE || 'Africa/Lagos',
    printQR: bool(env.PRINT_QR, true),
    showLinkUrl: bool(env.SHOW_LINK_URL, false),
    autoInstall: bool(env.AUTO_INSTALL, true),
    logLevel: env.LOG_LEVEL || 'info',
  }
}
