import { join } from 'node:path'
import { installSignalCli, signalCliVersion } from '@nyxcore/signal-baileys'

/**
 * Find a working signal-cli, or download one. Returns { ok: true, path, version }
 * or { ok: false, message }. Looks in order at:
 *   1. SIGNAL_CLI_PATH
 *   2. <DATA_DIR>/bin/signal-cli (where the auto-install puts it)
 *   3. "signal-cli" on the PATH
 * `deps` is injectable for tests.
 */
export async function prepareSignalCli(config, deps = {}) {
  const check = deps.signalCliVersion ?? signalCliVersion
  const install = deps.installSignalCli ?? installSignalCli
  const say = deps.log ?? console.log
  const binDir = join(config.dataDir, 'bin')

  const candidates = [process.env.SIGNAL_CLI_PATH, join(binDir, 'signal-cli'), 'signal-cli'].filter(Boolean)
  const failures = []
  for (const path of candidates) {
    try {
      return { ok: true, path, version: await check(path) }
    } catch (err) {
      failures.push(`${path}: ${err.message}`)
    }
  }

  if (config.autoInstall) {
    try {
      say('  signal-cli was not found. Downloading it (first start only)…')
      const r = await install({ dir: binDir, onProgress: (m) => say(`  ${m}`) })
      return { ok: true, path: r.path, version: r.version }
    } catch (err) {
      failures.push(`auto-install: ${err.message}`)
    }
  }

  return { ok: false, message: HELP(failures) }
}

export const HELP = (failures = []) => `
  ❌ signal-cli is not available, so the bot cannot connect to Signal.

  What I tried:
${failures.map((f) => `    - ${f.split('\n')[0]}`).join('\n') || '    - nothing (AUTO_INSTALL is off)'}

  Fixes:
    1. Linux x86_64 with internet: set AUTO_INSTALL=true (default) and restart. The bot downloads it.
    2. Otherwise install signal-cli yourself and set SIGNAL_CLI_PATH=/path/to/signal-cli
       (see docs/SIGNAL-CLI.md in @nyxcore/signal-baileys).
`
