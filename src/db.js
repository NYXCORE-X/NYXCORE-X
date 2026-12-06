import { readFileSync, writeFileSync, renameSync, mkdirSync, existsSync } from 'node:fs'
import { dirname } from 'node:path'

const DEFAULTS = () => ({
  owners: [],
  banned: [],
  mode: null,
  claimCode: null,
  users: {},
  chats: {},
  reminders: [],
})

/** Small JSON database with debounced, atomic saves (write temp file, then rename). */
export class JsonDB {
  constructor(path) {
    this.path = path
    this.timer = null
    this.data = DEFAULTS()
    if (existsSync(path)) {
      try {
        this.data = { ...DEFAULTS(), ...JSON.parse(readFileSync(path, 'utf8')) }
      } catch {
        // corrupt file: keep a copy and start fresh instead of crashing
        try { renameSync(path, `${path}.corrupt-${Date.now()}`) } catch { /* ignore */ }
      }
    }
  }

  save() {
    if (this.timer) return
    this.timer = setTimeout(() => this.flush(), 300)
    this.timer.unref?.()
  }

  flush() {
    if (this.timer) { clearTimeout(this.timer); this.timer = null }
    mkdirSync(dirname(this.path), { recursive: true })
    const tmp = `${this.path}.tmp`
    writeFileSync(tmp, JSON.stringify(this.data))
    renameSync(tmp, this.path)
  }

  /** Get (or create) a user record. */
  user(uuid) {
    const id = String(uuid).toLowerCase()
    if (!this.data.users[id]) {
      this.data.users[id] = { name: null, coins: 100, xp: 0, streak: 0, lastDaily: 0, lastWork: 0, commands: 0 }
    }
    return this.data.users[id]
  }
}
