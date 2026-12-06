import { readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { randomBytes } from 'node:crypto'
import {
  makeSignalSocket,
  useMultiFileAuthState,
  makeInMemoryStore,
  createCommandRouter,
  jidToId,
} from '@nyxcore/signal-baileys'
import { JsonDB } from './db.js'

const COMMANDS_DIR = join(dirname(fileURLToPath(import.meta.url)), 'commands')

/**
 * Start the bot.
 *   engine / logger / db are injectable so the bot can be tested without Signal.
 */
export async function startBot({ config, engine, logger, db: injectedDb, log = console.log }) {
  const db = injectedDb ?? new JsonDB(join(config.dataDir, 'bot-db.json'))
  const { state, saveCreds } = await useMultiFileAuthState(join(config.dataDir, 'signal'))

  const sock = makeSignalSocket({
    auth: state,
    deviceName: config.deviceName,
    printQRInTerminal: config.printQR,
    engine,
    logger,
  })
  sock.ev.on('creds.update', saveCreds)

  const store = makeInMemoryStore({ maxMessagesPerChat: 200 })
  store.bind(sock.ev)
  const storeFile = join(config.dataDir, 'store.json')
  await store.readFromFile(storeFile)
  const storeTimer = setInterval(() => store.writeToFile(storeFile).catch(() => {}), 60_000)
  storeTimer.unref?.()

  const router = createCommandRouter(sock, {
    prefix: config.prefix,
    onError: async (err, ctx) => {
      log(`[error] command "${ctx.command}":`, err?.message ?? err)
      await ctx.reply('⚠️ Something went wrong with that command.').catch(() => {})
    },
  })

  const bot = {
    sock, store, db, router, config, log,
    startedAt: Date.now(),
    games: new Set(), // chats with a running game
    get mode() { return db.data.mode ?? config.mode },
    owners() { return [...new Set([...config.ownerUuids, ...db.data.owners].map((s) => jidToId(s).toLowerCase()))] },
    isOwner(uuid) { return bot.owners().includes(jidToId(String(uuid)).toLowerCase()) },
    prefix: config.prefix[0],
    addCoins(uuid, amount, xp = 0) {
      const u = db.user(uuid)
      u.coins = Math.max(0, u.coins + amount)
      u.xp += xp
      db.save()
      return u
    },
  }

  // --- commands: every file in src/commands exports default (bot) => Command[] ---
  const files = readdirSync(COMMANDS_DIR).filter((f) => f.endsWith('.js')).sort()
  for (const file of files) {
    const mod = await import(pathToFileURL(join(COMMANDS_DIR, file)).href)
    for (const cmd of mod.default(bot)) {
      const run = cmd.run
      router.command({
        ...cmd,
        category: cmd.category ?? file.replace(/\.js$/, ''),
        run: async (ctx) => {
          if (cmd.owner && !bot.isOwner(ctx.sender)) return ctx.reply('⛔ This command is for the bot owner only.')
          const u = db.user(ctx.sender)
          u.commands++
          db.save()
          return run(ctx)
        },
      })
    }
  }

  // --- first-run owner claim code ---
  if (bot.owners().length === 0) {
    db.data.claimCode ??= randomBytes(4).toString('hex')
    db.flush()
    log(`\n  No owner yet. Send this to the bot in a private chat to become the owner:\n\n      ${bot.prefix}claim ${db.data.claimCode}\n`)
  }

  // --- guards: banned users, private mode, flood control ---
  const flood = new Map()
  function allowed(msg) {
    const sender = msg.senderUuid
    if (db.data.banned.includes(String(sender).toLowerCase())) return false
    if (bot.mode === 'private' && !bot.isOwner(sender)) return false
    const now = Date.now()
    const rec = flood.get(sender) ?? { hits: [], until: 0 }
    if (now < rec.until) return false
    rec.hits = rec.hits.filter((t) => now - t < 10_000).concat(now)
    if (rec.hits.length > 8) { rec.until = now + 30_000; flood.set(sender, rec); return false }
    flood.set(sender, rec)
    return true
  }

  sock.ev.on('messages.upsert', (msgs) => {
    for (const m of msgs) {
      if (m.key.fromMe || m.isReaction) continue
      db.data.chats[m.key.remoteJid] = Date.now()
      db.save()
      const text = m.message?.conversation ?? ''
      if (!config.prefix.some((p) => text.startsWith(p))) continue
      if (!allowed(m)) continue
      router.handle(m).catch((e) => log('[error] handler:', e?.message ?? e))
    }
  })

  sock.ev.on('connection.update', (u) => {
    if (u.qr) {
      log('  Scan the QR above in Signal: Settings → Linked devices → Link new device.')
      if (config.showLinkUrl) log(`  Link text (turn the QR off with SHOW_LINK_URL=false):\n  ${u.qr}`)
    }
    if (u.connection === 'open') log(`✅ ${config.botName} is online${sock.user?.phoneNumber ? ` as ${sock.user.phoneNumber}` : ''}`)
    else if (u.connection === 'connecting' && u.lastDisconnect) log('🔄 Connection dropped, reconnecting…')
    else if (u.connection === 'close') {
      log('❌ Disconnected for good:', u.lastDisconnect?.error?.message ?? 'unknown reason')
      bot.onClosed?.(u)
    }
  })

  // reminders survive restarts
  bot.scheduleReminder = (r) => {
    const t = setTimeout(async () => {
      db.data.reminders = db.data.reminders.filter((x) => x.id !== r.id)
      db.save()
      await sock.sendMessage(r.jid, { text: `⏰ Reminder: ${r.text}` }).catch(() => {})
    }, Math.max(0, r.at - Date.now()))
    t.unref?.()
  }
  for (const r of db.data.reminders) bot.scheduleReminder(r)

  await sock.connect()

  bot.stop = async () => {
    clearInterval(storeTimer)
    await sock.end()
    await store.writeToFile(storeFile).catch(() => {})
    db.flush()
  }
  return bot
}
