import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, appendFileSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createSignalCliEngine } from '@nyxcore/signal-baileys'
import { loadConfig } from '../src/config.js'
import { startBot } from '../src/bot.js'

// The real bot on the real signal-cli engine, talking to a pretend signal-cli program.
const FAKE = fileURLToPath(new URL('./fixtures/fake-signal-cli.mjs', import.meta.url))
const logger = { info() {}, warn() {}, error() {}, debug() {}, trace() {}, child() { return this } }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const until = async (fn, ms = 5000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = fn(); if (v) return v; await wait(25) } throw new Error('timed out waiting') }

const bots = []
after(async () => { for (const b of bots) await b.stop().catch(() => {}) })

test('end to end: link, receive a command through signal-cli, reply through signal-cli', async () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'e2e-'))
  const config = loadConfig({ DATA_DIR: dataDir, PRINT_QR: 'false', SHOW_LINK_URL: 'true' })
  const logs = []
  const bot = await startBot({ config, engine: createSignalCliEngine({ binary: FAKE }), logger, log: (...a) => logs.push(a.join(' ')) })
  bots.push(bot)

  // linking happened and the console told the user what to do
  await until(() => bot.sock.user?.phoneNumber === '+15550001111')
  assert.ok(logs.some((l) => /Scan the QR/.test(l)))
  assert.ok(logs.some((l) => /sgnl:\/\/linkdevice/.test(l)), 'link text shown when SHOW_LINK_URL=true')
  assert.ok(logs.some((l) => /is online/.test(l)))

  const cfg = join(dataDir, 'signal', 'signal-cli')
  const calls = () => (existsSync(join(cfg, 'calls.jsonl')) ? readFileSync(join(cfg, 'calls.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : [])
  const incoming = (text, from = 'uuid-user-1', ts = Date.now()) =>
    appendFileSync(join(cfg, 'inbox.jsonl'), JSON.stringify({ sourceUuid: from, timestamp: ts, dataMessage: { timestamp: ts, message: text } }) + '\n')

  incoming('.ping')
  const pong = await until(() => calls().find((c) => c.method === 'send' && /pong/.test(c.params.message)))
  assert.deepEqual(pong.params.recipient, ['uuid-user-1'])

  // owner claim goes through the same path
  const code = bot.db.data.claimCode
  incoming(`.claim ${code}`, 'uuid-boss', Date.now() + 1)
  await until(() => calls().some((c) => c.method === 'send' && /now the owner/.test(c.params.message)))
  assert.equal(bot.isOwner('uuid-boss'), true)

  // a group message gets a group reply
  appendFileSync(join(cfg, 'inbox.jsonl'), JSON.stringify({ sourceUuid: 'uuid-user-2', timestamp: Date.now() + 2, dataMessage: { timestamp: Date.now() + 2, message: '.coin', groupInfo: { groupId: 'R3JvdXBJZEJhc2U2NEdyb3VwSWRCYXNlNjQ9' } } }) + '\n')
  const g = await until(() => calls().find((c) => c.method === 'send' && c.params.groupId && /Heads|Tails/.test(c.params.message)))
  assert.equal(g.params.groupId, 'R3JvdXBJZEJhc2U2NEdyb3VwSWRCYXNlNjQ9')
})
