import { makeLogger } from '@nyxcore/signal-baileys'
import { loadEnvFile, loadConfig } from './config.js'
import { startBot } from './bot.js'
import { checkEngine } from './preflight.js'

loadEnvFile()
const config = loadConfig()

console.log(`\n  ⚡ ${config.botName} · starting…\n`)

const engine = await checkEngine()
if (!engine.ok) {
  console.error(engine.message)
  process.exit(1)
}

const bot = await startBot({ config, logger: makeLogger(config.logLevel) })
bot.onClosed = () => process.exit(1) // let your host / Docker restart us

const shutdown = async () => {
  await bot.stop().catch(() => {})
  process.exit(0)
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
process.on('unhandledRejection', (e) => console.error('[unhandledRejection]', e))
