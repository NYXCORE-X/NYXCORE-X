import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { loadConfig } from '../src/config.js'
import { startBot } from '../src/bot.js'

export const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const logger = { info() {}, warn() {}, error() {}, debug() {}, trace() {}, child() { return this } }

export function fakeEngine() {
  const h = { sent: [], push: null }
  const engine = {
    name: 'fake',
    async link() { return 'sgnl://x' },
    async finishLink() {},
    async receiveMessages(_p, cb) { h.push = cb; await new Promise(() => {}) },
    async stopReceiving() {},
    async sendMessage(_p, to, text) { h.sent.push({ to, text }); return { timestamp: h.sent.length } },
    async sendGroupMessage(_p, g, text) { h.sent.push({ to: g, text }); return { timestamp: h.sent.length } },
    async sendReaction() {},
    async getProfile() { return { uuid: 'bot-uuid', phoneNumber: '+10000000000' } },
    async listContacts() { return [] },
    async listGroups() { return [{ id: 'g1', name: 'Team', membersCount: 3 }] },
  }
  return { engine, h }
}

let n = 0
export async function boot(env = {}) {
  const { engine, h } = fakeEngine()
  const dataDir = mkdtempSync(join(tmpdir(), 'signal-x-'))
  const config = loadConfig({ DATA_DIR: dataDir, PRINT_QR: 'false', ...env })
  const logs = []
  const bot = await startBot({ config, engine, logger, log: (...a) => logs.push(a.join(' ')) })
  await wait(20)
  const say = async (text, from = 'user-aaaa', { group = false, ms = 25 } = {}) => {
    h.push({ text, senderUuid: from, groupId: group ? 'deadbeef' : null, timestamp: Date.now() * 1000 + ++n })
    await wait(ms)
  }
  const replies = () => h.sent.map((s) => s.text)
  return { bot, h, say, replies, logs, dataDir }
}
