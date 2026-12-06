import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { boot, wait } from './helpers.js'
import { safeCalc, convertUnits, parseDuration, fmtDuration } from '../src/utils.js'

test('utils: safeCalc, convert, durations', () => {
  assert.equal(safeCalc('2*(3+4)^2'), 98)
  assert.equal(safeCalc('sqrt(81)+15%4'), 12)
  assert.equal(safeCalc('-2^2'), -4)
  assert.equal(safeCalc('2^-2'), 0.25)
  assert.equal(safeCalc('2^3^2'), 512)
  assert.throws(() => safeCalc('process.exit()'))
  assert.throws(() => safeCalc('1/0'))
  assert.throws(() => safeCalc('2+'))
  assert.equal(Math.round(convertUnits(10, 'km', 'mi') * 1000) / 1000, 6.214)
  assert.equal(convertUnits(100, 'c', 'f'), 212)
  assert.throws(() => convertUnits(1, 'kg', 'km'))
  assert.equal(parseDuration('1h30m'), 5400e3)
  assert.equal(parseDuration('banana'), null)
  assert.equal(fmtDuration(3661e3), '1h 1m 1s')
})

test('every command has a unique name/alias, a description and a run function', async () => {
  const { bot } = await boot()
  const seen = new Map(), dups = []
  for (const cmd of bot.router.commands()) {
    assert.equal(typeof cmd.run, 'function', cmd.name)
    assert.ok(cmd.description, `${cmd.name} needs a description`)
  }
  // router.commands() de-duplicates by object, so check names against the module definitions directly
  for (const f of readdirSync(new URL('../src/commands', import.meta.url)).filter((x) => x.endsWith('.js'))) {
    const mod = await import(`../src/commands/${f}`)
    for (const cmd of mod.default(bot)) {
      for (const n of [cmd.name, ...(cmd.aliases ?? [])]) {
        if (seen.has(n)) dups.push(`${n} (${seen.get(n)} / ${f})`)
        seen.set(n, f)
      }
    }
  }
  assert.deepEqual(dups, [], `duplicate command names: ${dups.join(', ')}`)
  assert.ok(bot.router.commands().length >= 50, 'expected 50+ commands')
  const files = readdirSync(new URL('../src/commands', import.meta.url)).filter((f) => f.endsWith('.js'))
  assert.equal(new Set(bot.router.commands().map((c) => c.category)).size, files.length)
  await bot.stop()
})

test('ping, menu, help for one command', async () => {
  const { bot, say, replies } = await boot()
  await say('.ping')
  await say('.menu')
  await say('.menu calc')
  const r = replies()
  assert.match(r[0], /pong/)
  assert.match(r[2], /GENERAL/)
  assert.match(r[2], /\.calc/)
  assert.match(r[3], /Usage: \.calc <expression>/)
  await bot.stop()
})

test('prefix handling: ignores no-prefix, supports several prefixes', async () => {
  const { bot, say, replies } = await boot({ PREFIX: '.,!' })
  await say('ping')
  await say('!uuid')
  await say('.coin')
  assert.equal(replies().length, 2)
  await bot.stop()
})

test('tools: calc, convert, base64, hash, remind validation', async () => {
  const { bot, say, replies } = await boot()
  await say('.calc 2*(3+4)')
  await say('.calc nope(')
  await say('.convert 10 km mi')
  await say('.base64 encode hello')
  await say('.base64 decode aGVsbG8=')
  await say('.hash sha256 abc')
  await say('.remind banana')
  const r = replies()
  assert.match(r[0], /= 14/)
  assert.match(r[1], /❌/)
  assert.match(r[2], /6\.2137/)
  assert.equal(r[3], 'aGVsbG8=')
  assert.equal(r[4], 'hello')
  assert.equal(r[5], 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  assert.match(r[6], /Usage/)
  await bot.stop()
})

test('reminders fire and are stored for restarts', async () => {
  const { bot, say, replies } = await boot()
  await say('.remind 5s stretch')
  assert.equal(bot.db.data.reminders.length, 1)
  bot.db.data.reminders[0].at = Date.now() + 60 // fire quickly
  bot.scheduleReminder(bot.db.data.reminders[0])
  await wait(200)
  assert.ok(replies().some((t) => /Reminder: stretch/.test(t)))
  await bot.stop()
})

test('economy: daily once per day, gamble limits, leaderboard', async () => {
  const { bot, say, replies } = await boot()
  await say('.daily')
  await say('.daily')
  await say('.gamble 5')
  await say('.gamble 999999')
  await say('.bal')
  await say('.top')
  const r = replies()
  assert.match(r[0], /claimed 🪙 110/)
  assert.match(r[1], /Come back in/)
  assert.match(r[2], /Usage/)
  assert.match(r[3], /only have/)
  assert.match(r[4], /🪙 210/)
  assert.match(r[5], /Leaderboard/)
  await bot.stop()
})

test('owner flow: claim code, owner-only commands, mode, ban', async () => {
  const { bot, say, replies, logs } = await boot()
  assert.match(logs.join('\n'), /\.claim [0-9a-f]{8}/)
  const code = bot.db.data.claimCode
  await say('.mode private', 'stranger')          // not owner
  assert.match(replies().at(-1), /owner only/)
  await say('.claim wrong', 'boss')
  await say(`.claim ${code}`, 'boss')
  assert.match(replies().at(-1), /now the owner/)
  assert.equal(bot.isOwner('boss'), true)
  await say(`.claim ${code}`, 'other')
  assert.match(replies().at(-1), /already has an owner/)

  await say('.mode private', 'boss')
  const before = replies().length
  await say('.ping', 'stranger')                  // silently ignored in private mode
  assert.equal(replies().length, before)
  await say('.ping', 'boss')
  assert.equal(replies().length, before + 2)

  await say('.mode public', 'boss')
  await say('.ban troll', 'boss')
  const n = replies().length
  await say('.ping', 'troll')
  assert.equal(replies().length, n)
  await say('.ban boss', 'boss')
  assert.match(replies().at(-1), /can't ban an owner/)
  await bot.stop()
})

test('claim refuses groups and survives restart of the db file', async () => {
  const { bot, say, replies } = await boot()
  await say(`.claim ${bot.db.data.claimCode}`, 'boss', { group: true })
  assert.match(replies().at(-1), /private chat/)
  await bot.stop()
})

test('games: scramble can be won, only one game per chat, coins awarded', async () => {
  const { bot, say, replies } = await boot()
  await say('.scramble', 'p1', { ms: 40, group: true })
  assert.match(replies().at(-1), /Unscramble this word: \*([A-Z]+)\*/)
  await say('.scramble', 'p2', { group: true })
  assert.match(replies().at(-1), /already running/)
  const scrambled = replies().find((t) => /Unscramble/.test(t)).match(/\*([A-Z]+)\*/)[1].toLowerCase()
  const word = ['signal','bluetooth','keyboard','network','android','password','database','internet','terminal','function','variable','compiler','wireless','security','discord','program']
    .find((w) => [...w].sort().join('') === [...scrambled].sort().join(''))
  await say(word, 'winner', { group: true })
  assert.match(replies().at(-1), /got it/)
  assert.equal(bot.db.user('winner').coins, 125)
  await bot.stop()
})

test('games: tic-tac-toe plays to the end', async () => {
  const { bot, say, replies } = await boot()
  await say('.ttt', 'p1', { ms: 40 })
  for (let i = 1; i <= 9; i++) await say(String(i), 'p1', { ms: 30 })
  assert.match(replies().join('\n'), /(You win|I win|draw)/)
  assert.equal(bot.games.size, 0, 'game slot freed')
  await bot.stop()
})

test('games: guess number finishes and frees the slot', async () => {
  const { bot, say, replies } = await boot()
  await say('.guess 10', 'p1', { ms: 40 })
  for (let i = 1; i <= 10 && bot.games.size; i++) await say(String(i), 'p1', { ms: 30 })
  await wait(50)
  assert.match(replies().join('\n'), /(Correct|Game over)/)
  assert.equal(bot.games.size, 0)
  await bot.stop()
})

test('a crashing command is reported, not fatal', async () => {
  const { bot, say, replies } = await boot()
  bot.router.command({ name: 'boom', description: 'x', run: () => { throw new Error('kaboom') } })
  await say('.boom')
  assert.match(replies().at(-1), /went wrong/)
  await say('.ping')
  assert.match(replies().at(-1), /⚡/)
  await bot.stop()
})

test('flood control temporarily blocks a spammer', async () => {
  const { bot, say, replies } = await boot()
  for (let i = 0; i < 14; i++) await say('.coin', 'spammer', { ms: 2 })
  await wait(50)
  assert.ok(replies().length <= 9, `expected <= 9 replies, got ${replies().length}`)
  await say('.coin', 'normal')
  assert.match(replies().at(-1), /Heads|Tails/)
  await bot.stop()
})

test('database survives restart and recovers from a corrupt file', async () => {
  const { bot, say, dataDir } = await boot()
  await say('.daily', 'u9')
  await bot.stop()
  const { JsonDB } = await import('../src/db.js')
  const path = `${dataDir}/bot-db.json`
  assert.equal(new JsonDB(path).user('u9').coins, 210)
  const { writeFileSync, readdirSync } = await import('node:fs')
  writeFileSync(path, '{not json')
  assert.equal(new JsonDB(path).user('u9').coins, 100)
  assert.ok(readdirSync(dataDir).some((f) => f.includes('corrupt')))
})

test('preflight: uses a working signal-cli, then falls back, then auto-installs, then explains', async () => {
  const { prepareSignalCli } = await import('../src/preflight.js')
  const config = { dataDir: '/tmp/x-data', autoInstall: true }
  const log = () => {}

  // 1. found on PATH
  const ok = await prepareSignalCli(config, { signalCliVersion: async (p) => { if (p === 'signal-cli') return 'signal-cli 1.0'; throw new Error('nope') }, log })
  assert.deepEqual(ok, { ok: true, path: 'signal-cli', version: 'signal-cli 1.0' })

  // 2. missing -> auto install into DATA_DIR/bin
  let installedInto
  const installed = await prepareSignalCli(config, {
    signalCliVersion: async () => { throw new Error('not found') },
    installSignalCli: async ({ dir }) => { installedInto = dir; return { path: dir + '/signal-cli', version: 'signal-cli 2.0' } },
    log,
  })
  assert.equal(installedInto, '/tmp/x-data/bin')
  assert.equal(installed.ok, true)

  // 3. install fails -> clear message
  const failed = await prepareSignalCli(config, {
    signalCliVersion: async () => { throw new Error('not found') },
    installSignalCli: async () => { throw new Error('HTTP 404') },
    log,
  })
  assert.equal(failed.ok, false)
  assert.match(failed.message, /HTTP 404/)
  assert.match(failed.message, /SIGNAL_CLI_PATH/)

  // 4. auto install off -> never tries to download
  let tried = false
  const off = await prepareSignalCli({ ...config, autoInstall: false }, {
    signalCliVersion: async () => { throw new Error('not found') },
    installSignalCli: async () => { tried = true },
    log,
  })
  assert.equal(off.ok, false)
  assert.equal(tried, false)
})

test('config: AUTO_INSTALL and SHOW_LINK_URL parsing', async () => {
  const { loadConfig } = await import('../src/config.js')
  assert.equal(loadConfig({}).autoInstall, true)
  assert.equal(loadConfig({ AUTO_INSTALL: 'false' }).autoInstall, false)
  assert.equal(loadConfig({}).showLinkUrl, false)
  assert.equal(loadConfig({ SHOW_LINK_URL: 'true' }).showLinkUrl, true)
})
