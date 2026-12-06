import { makeLogger, createSignalCliEngine } from '@nyxcore/signal-baileys'
import { loadEnvFile, loadConfig } from './config.js'
import { startBot } from './bot.js'
import { prepareSignalCli } from './preflight.js'

loadEnvFile()
const config = loadConfig()

console.log(`\n  ⚡ ${config.botName} · starting…\n`)

const cli = await prepareSignalCli(config)
if (!cli.ok) {
  console.error(cli.message)
  process.exit(1)
}
console.log(`  signal-cli: ${cli.version}\n`)

const bot = await startBot({
  config,
  engine: createSignalCliEngine({ binary: cli.path }),
  logger: makeLogger(config.logLevel),
})
bot.onClosed = () => process.exit(1) // let your host / Docker restart us

const shutdown = async () => {
  await bot.stop().catch(() => {})
  process.exit(0)
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
process.on('unhandledRejection', (e) => console.error('[unhandledRejection]', e))
