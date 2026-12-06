import { box, fmtDuration, pick, randInt, shortId } from '../utils.js'

const DAY = 86400e3

export default (bot) => {
  const levelOf = (xp) => 1 + Math.floor(Math.sqrt(xp / 20))
  const nextLevelXp = (lvl) => 20 * lvl * lvl

  return [
    {
      name: 'balance',
      aliases: ['bal', 'wallet', 'profile'],
      description: 'your coins, level and stats',
      run: (c) => {
        const u = bot.db.user(c.sender)
        const lvl = levelOf(u.xp)
        return c.reply(box('Your wallet', [
          `Coins : 🪙 ${u.coins.toLocaleString('en-US')}`,
          `Level : ${lvl}  (${u.xp}/${nextLevelXp(lvl)} xp)`,
          `Streak: 🔥 ${u.streak} day${u.streak === 1 ? '' : 's'}`,
          `Used  : ${u.commands} commands`,
        ]))
      },
    },
    {
      name: 'daily',
      description: 'claim your daily coins (streak bonus!)',
      run: (c) => {
        const u = bot.db.user(c.sender)
        const now = Date.now()
        const since = now - u.lastDaily
        if (since < DAY) return c.reply(`⏳ Come back in ${fmtDuration(DAY - since)}.`)
        u.streak = since < 2 * DAY ? u.streak + 1 : 1
        const reward = 100 + Math.min(u.streak, 30) * 10
        u.lastDaily = now
        bot.addCoins(c.sender, reward, 5)
        return c.reply(`🎁 You claimed 🪙 ${reward}!\n🔥 Streak: ${u.streak} day${u.streak === 1 ? '' : 's'}`)
      },
    },
    {
      name: 'work',
      description: 'do a job for coins (every 30 min)',
      run: (c) => {
        const u = bot.db.user(c.sender)
        const wait = 30 * 60e3
        const since = Date.now() - u.lastWork
        if (since < wait) return c.reply(`⏳ You are tired. Rest for ${fmtDuration(wait - since)}.`)
        u.lastWork = Date.now()
        const pay = randInt(30, 90)
        const job = pick(['fixed a router', 'delivered packages', 'debugged some code', 'designed a logo', 'drove a taxi', 'sold phone credit', 'tutored a student'])
        bot.addCoins(c.sender, pay, 3)
        return c.reply(`💼 You ${job} and earned 🪙 ${pay}.`)
      },
    },
    {
      name: 'gamble',
      aliases: ['bet'],
      usage: '<amount|all>',
      description: 'bet coins: 45% to double',
      run: (c) => {
        const u = bot.db.user(c.sender)
        const amount = c.args[0] === 'all' ? u.coins : parseInt(c.args[0], 10)
        if (!amount || amount < 10) return c.reply(`Usage: ${bot.prefix}gamble 50  (minimum 10)`)
        if (amount > u.coins) return c.reply(`❌ You only have 🪙 ${u.coins}.`)
        if (Math.random() < 0.45) { bot.addCoins(c.sender, amount, 2); return c.reply(`🎰 You won 🪙 ${amount}! Balance: ${u.coins}`) }
        bot.addCoins(c.sender, -amount)
        return c.reply(`🎰 You lost 🪙 ${amount}. Balance: ${u.coins}`)
      },
    },
    {
      name: 'give',
      aliases: ['pay', 'transfer'],
      usage: '<uuid> <amount>',
      description: 'send coins to someone (use their full id)',
      run: (c) => {
        const [to, amt] = c.args
        const amount = parseInt(amt, 10)
        if (!to || !amount || amount < 1) return c.reply(`Usage: ${bot.prefix}give <their-uuid> 50`)
        const me = bot.db.user(c.sender)
        if (to.toLowerCase() === String(c.sender).toLowerCase()) return c.reply("You can't pay yourself.")
        if (!bot.db.data.users[to.toLowerCase()]) return c.reply("❌ I don't know that user yet. They must use the bot first.")
        if (amount > me.coins) return c.reply(`❌ You only have 🪙 ${me.coins}.`)
        bot.addCoins(c.sender, -amount)
        bot.addCoins(to, amount)
        return c.reply(`✅ Sent 🪙 ${amount} to ${shortId(to)}.`)
      },
    },
    {
      name: 'leaderboard',
      aliases: ['top', 'lb'],
      description: 'richest users',
      run: (c) => {
        const rows = Object.entries(bot.db.data.users).sort((a, b) => b[1].coins - a[1].coins).slice(0, 10)
        if (!rows.length) return c.reply('No players yet.')
        const medal = ['🥇', '🥈', '🥉']
        return c.reply(box('Leaderboard', rows.map(([id, u], i) => `${medal[i] ?? `${i + 1}.`} ${shortId(id)}  🪙 ${u.coins}  (lvl ${levelOf(u.xp)})`)))
      },
    },
  ]
}
