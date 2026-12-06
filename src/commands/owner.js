import { fmtDuration } from '../utils.js'

export default (bot) => [
  {
    name: 'claim',
    description: 'become the owner using the one-time code from the console',
    hidden: true,
    run: (c) => {
      const code = c.args[0]
      if (c.isGroup) return c.reply('Send this in a private chat.')
      if (bot.owners().length > 0) return c.reply('This bot already has an owner.')
      if (!code || code !== bot.db.data.claimCode) return c.reply('❌ Wrong code.')
      bot.db.data.owners.push(String(c.sender).toLowerCase())
      bot.db.data.claimCode = null
      bot.db.flush()
      return c.reply('👑 You are now the owner of this bot.')
    },
  },
  {
    name: 'mode',
    owner: true,
    usage: '<public|private>',
    description: 'public = everyone, private = owners only',
    run: (c) => {
      const m = c.args[0]?.toLowerCase()
      if (!['public', 'private'].includes(m)) return c.reply(`Current mode: ${bot.mode}\nUsage: ${bot.prefix}mode public|private`)
      bot.db.data.mode = m
      bot.db.save()
      return c.reply(`✅ Mode set to ${m}.`)
    },
  },
  {
    name: 'ban',
    owner: true,
    usage: '<uuid>',
    description: 'block a user from the bot',
    run: (c) => {
      const id = c.args[0]?.toLowerCase()
      if (!id) return c.reply(`Usage: ${bot.prefix}ban <uuid>`)
      if (bot.isOwner(id)) return c.reply("You can't ban an owner.")
      if (!bot.db.data.banned.includes(id)) bot.db.data.banned.push(id)
      bot.db.save()
      return c.reply('🚫 Banned.')
    },
  },
  {
    name: 'unban',
    owner: true,
    usage: '<uuid>',
    description: 'unblock a user',
    run: (c) => {
      const id = c.args[0]?.toLowerCase()
      bot.db.data.banned = bot.db.data.banned.filter((x) => x !== id)
      bot.db.save()
      return c.reply('✅ Unbanned.')
    },
  },
  {
    name: 'addowner',
    owner: true,
    usage: '<uuid>',
    description: 'add another owner',
    run: (c) => {
      const id = c.args[0]?.toLowerCase()
      if (!id) return c.reply(`Usage: ${bot.prefix}addowner <uuid>`)
      if (!bot.db.data.owners.includes(id)) bot.db.data.owners.push(id)
      bot.db.save()
      return c.reply('👑 Owner added.')
    },
  },
  {
    name: 'broadcast',
    aliases: ['bc'],
    owner: true,
    usage: '<text>',
    description: 'message every chat the bot has talked in (slow and gentle)',
    run: async (c) => {
      if (!c.text) return c.reply(`Usage: ${bot.prefix}broadcast <text>`)
      const jids = Object.keys(bot.db.data.chats)
      await c.reply(`📣 Sending to ${jids.length} chat(s)…`)
      const res = await bot.sock.sendBulk(jids, { text: `📣 ${c.text}` }, { delay: 3000 })
      return c.reply(`✅ Delivered: ${res.filter((r) => r.ok).length}/${res.length}`)
    },
  },
  {
    name: 'status',
    owner: true,
    description: 'bot health report',
    run: (c) => {
      const d = bot.sock.diagnose()
      return c.reply([
        `${d.healthy ? '🟢 Healthy' : '🟠 Problems'}`,
        `Uptime: ${fmtDuration(Date.now() - bot.startedAt)}`,
        `Engine: ${d.engine}`,
        `Users : ${Object.keys(bot.db.data.users).length}`,
        `Chats : ${Object.keys(bot.db.data.chats).length}`,
        `Mem   : ${Math.round(process.memoryUsage().rss / 1048576)} MB`,
        ...d.problems.map((p) => `⚠️ ${p}`),
      ].join('\n'))
    },
  },
  {
    name: 'restart',
    owner: true,
    description: 'stop the bot (your host / Docker will start it again)',
    run: async (c) => {
      await c.reply('♻️ Restarting…')
      await bot.stop()
      process.exit(0)
    },
  },
]
