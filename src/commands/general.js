import { box, fmtDuration, shortId } from '../utils.js'

const ORDER = ['general', 'tools', 'web', 'fun', 'games', 'economy', 'owner']
const ICON = { general: '⚡', tools: '🛠️', web: '🌍', fun: '🎉', games: '🎮', economy: '💰', owner: '👑' }

export default (bot) => [
  {
    name: 'ping',
    description: 'check the bot is alive',
    run: async (c) => {
      const t0 = performance.now()
      await c.reply('🏓 pong')
      await c.reply(`⚡ ${Math.round(performance.now() - t0)} ms`)
    },
  },
  {
    name: 'menu',
    aliases: ['help', 'commands'],
    description: 'show all commands',
    run: (c) => {
      const p = bot.prefix
      const wanted = c.args[0]?.toLowerCase()
      const all = bot.router.commands()
      if (wanted) {
        const cmd = all.find((x) => x.name === wanted || x.aliases?.includes(wanted))
        if (cmd) {
          return c.reply(box(`${p}${cmd.name}`, [
            cmd.description ?? 'No description',
            `Usage: ${p}${cmd.name}${cmd.usage ? ' ' + cmd.usage : ''}`,
            ...(cmd.aliases?.length ? [`Aliases: ${cmd.aliases.map((a) => p + a).join(', ')}`] : []),
          ]))
        }
      }
      const cats = {}
      for (const cmd of all) (cats[cmd.category] ??= []).push(cmd)
      const names = [...ORDER.filter((k) => cats[k]), ...Object.keys(cats).filter((k) => !ORDER.includes(k))]
      const header = box(bot.config.botName, [
        `Prefix  : ${bot.config.prefix.join('  ')}`,
        `Mode    : ${bot.mode}`,
        `Uptime  : ${fmtDuration(Date.now() - bot.startedAt)}`,
        `Commands: ${all.length}`,
      ])
      const body = names.map((k) =>
        `╭─「 ${ICON[k] ?? '📦'} ${k.toUpperCase()} 」\n${cats[k].filter((x) => !x.hidden).map((x) => `│ ${p}${x.name}`).join('\n')}\n╰────────────`)
      return c.reply([header, ...body, `Type ${p}menu <command> for details.`].join('\n\n'))
    },
  },
  {
    name: 'alive',
    description: 'bot status',
    run: (c) => c.reply(box(`${bot.config.botName} is alive`, [
      `Uptime: ${fmtDuration(Date.now() - bot.startedAt)}`,
      `Mode  : ${bot.mode}`,
      `Node  : ${process.version}`,
    ])),
  },
  {
    name: 'uptime',
    aliases: ['runtime'],
    description: 'how long the bot has been running',
    run: (c) => c.reply(`⏱️ ${fmtDuration(Date.now() - bot.startedAt)}`),
  },
  {
    name: 'about',
    aliases: ['info'],
    description: 'about this bot',
    run: (c) => c.reply(box(bot.config.botName, [
      'A Signal bot by NYXCORE-X',
      'Built on @nyxcore/signal-baileys',
      'github.com/NYXCORE-X/NYXCORE-X',
    ])),
  },
  {
    name: 'owner',
    description: 'who owns this bot',
    run: (c) => {
      const n = bot.owners().length
      return c.reply(n ? `👑 ${n} owner${n > 1 ? 's' : ''} configured.` : `👑 No owner yet. Use ${bot.prefix}claim <code> (the code is printed in the bot's console).`)
    },
  },
  {
    name: 'groups',
    description: 'groups this account is in',
    run: (c) => {
      const g = [...bot.store.groups.values()]
      return c.reply(g.length ? `👥 Groups (${g.length})\n` + g.map((x) => `• ${x.name} (${x.membersCount})`).join('\n') : 'No groups yet.')
    },
  },
  {
    name: 'whoami',
    description: 'your id and stats',
    run: (c) => {
      const u = bot.db.user(c.sender)
      return c.reply(box('You', [
        `Id      : ${shortId(c.sender)}`,
        `Owner   : ${bot.isOwner(c.sender) ? 'yes' : 'no'}`,
        `Commands: ${u.commands}`,
        `Chat    : ${c.isGroup ? 'group' : 'private'}`,
      ]))
    },
  },
]
