import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { box, safeCalc, convertUnits, parseDuration, fmtDuration, num } from '../utils.js'

export default (bot) => [
  {
    name: 'calc',
    aliases: ['math', 'calculate'],
    usage: '<expression>',
    description: 'calculate, e.g. 2*(3+4)^2, sqrt(81), 15%4',
    run: (c) => {
      if (!c.text) return c.reply(`Usage: ${bot.prefix}calc 2*(3+4)`)
      try { return c.reply(`🧮 ${c.text} = ${num(safeCalc(c.text), 10)}`) }
      catch (e) { return c.reply(`❌ ${e.message}`) }
    },
  },
  {
    name: 'convert',
    usage: '<value> <from> <to>',
    description: 'convert units: km mi m ft in kg lb g oz l gal c f k',
    run: (c) => {
      const [v, from, to] = c.args
      if (!to || Number.isNaN(Number(v))) return c.reply(`Usage: ${bot.prefix}convert 10 km mi`)
      try { return c.reply(`📐 ${v} ${from} = ${num(convertUnits(Number(v), from, to))} ${to}`) }
      catch (e) { return c.reply(`❌ ${e.message}`) }
    },
  },
  {
    name: 'time',
    aliases: ['clock'],
    usage: '[timezone]',
    description: 'current time, e.g. time Europe/London',
    run: (c) => {
      const tz = c.args[0] ?? bot.config.timezone
      try {
        const now = new Date()
        const s = new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeStyle: 'medium', timeZone: tz }).format(now)
        return c.reply(`🕒 ${tz}\n${s}`)
      } catch {
        return c.reply('❌ Unknown timezone. Try Africa/Lagos, Europe/London, America/New_York')
      }
    },
  },
  {
    name: 'remind',
    aliases: ['reminder'],
    usage: '<10m|1h30m|2d> <text>',
    description: 'remind me later (survives restarts)',
    run: (c) => {
      const ms = parseDuration(c.args[0] ?? '')
      const text = c.args.slice(1).join(' ')
      if (!ms || !text) return c.reply(`Usage: ${bot.prefix}remind 10m drink water`)
      if (ms < 5000 || ms > 30 * 86400e3) return c.reply('⏱️ Pick a time between 5 seconds and 30 days.')
      const mine = bot.db.data.reminders.filter((r) => r.sender === c.sender).length
      if (mine >= 10) return c.reply('You already have 10 reminders pending.')
      const r = { id: randomUUID(), jid: c.jid, sender: c.sender, at: Date.now() + ms, text }
      bot.db.data.reminders.push(r)
      bot.db.save()
      bot.scheduleReminder(r)
      return c.reply(`⏰ OK, I'll remind you in ${fmtDuration(ms)}.`)
    },
  },
  {
    name: 'uuid',
    description: 'generate a random UUID',
    run: (c) => c.reply(randomUUID()),
  },
  {
    name: 'password',
    aliases: ['pass'],
    usage: '[length]',
    description: 'generate a strong password (8-64)',
    run: (c) => {
      const len = Math.min(64, Math.max(8, parseInt(c.args[0], 10) || 16))
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*-_'
      const bytes = randomBytes(len)
      return c.reply('🔐 ' + [...bytes].map((b) => chars[b % chars.length]).join(''))
    },
  },
  {
    name: 'base64',
    aliases: ['b64'],
    usage: '<encode|decode> <text>',
    description: 'base64 encode / decode',
    run: (c) => {
      const [mode, ...rest] = c.args
      const text = c.text.slice(mode?.length ?? 0).trim()
      if (!text || !['encode', 'decode'].includes(mode)) return c.reply(`Usage: ${bot.prefix}base64 encode hello`)
      return c.reply(mode === 'encode' ? Buffer.from(text).toString('base64') : Buffer.from(text, 'base64').toString('utf8'))
    },
  },
  {
    name: 'hash',
    usage: '<md5|sha1|sha256|sha512> <text>',
    description: 'hash some text',
    run: (c) => {
      const algo = c.args[0]?.toLowerCase()
      const text = c.text.slice(algo?.length ?? 0).trim()
      if (!['md5', 'sha1', 'sha256', 'sha512'].includes(algo) || !text) return c.reply(`Usage: ${bot.prefix}hash sha256 hello`)
      return c.reply(createHash(algo).update(text).digest('hex'))
    },
  },
  { name: 'reverse', usage: '<text>', description: 'reverse text', run: (c) => c.reply(c.text ? [...c.text].reverse().join('') : 'Give me some text.') },
  { name: 'upper', usage: '<text>', description: 'UPPERCASE', run: (c) => c.reply(c.text.toUpperCase() || 'Give me some text.') },
  { name: 'lower', usage: '<text>', description: 'lowercase', run: (c) => c.reply(c.text.toLowerCase() || 'Give me some text.') },
  {
    name: 'count',
    usage: '<text>',
    description: 'count characters and words',
    run: (c) => c.text
      ? c.reply(box('Count', [`Characters: ${[...c.text].length}`, `Words     : ${c.text.split(/\s+/).filter(Boolean).length}`]))
      : c.reply('Give me some text.'),
  },
  {
    name: 'say',
    usage: '<text>',
    description: 'make the bot say something',
    run: (c) => c.text ? c.reply(c.text) : c.reply('Say what?'),
  },
]
