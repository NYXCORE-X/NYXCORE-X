import { pick, randInt } from '../utils.js'

const WORDS = ['signal', 'bluetooth', 'keyboard', 'network', 'android', 'password', 'database', 'internet', 'terminal', 'function', 'variable', 'compiler', 'wireless', 'security', 'discord', 'program']
const TRIVIA = [
  ['What is the capital of Nigeria?', ['Abuja'], ['Lagos', 'Kano', 'Abuja', 'Ibadan']],
  ['How many continents are there?', ['7', 'seven'], ['5', '6', '7', '8']],
  ['Which planet is known as the Red Planet?', ['Mars'], ['Venus', 'Mars', 'Jupiter', 'Saturn']],
  ['What is 12 x 12?', ['144'], ['124', '144', '154', '164']],
  ['Who wrote Romeo and Juliet?', ['Shakespeare', 'William Shakespeare'], ['Dickens', 'Shakespeare', 'Twain', 'Austen']],
  ['What is the largest ocean?', ['Pacific', 'Pacific Ocean'], ['Atlantic', 'Indian', 'Pacific', 'Arctic']],
  ['What gas do plants absorb from the air?', ['Carbon dioxide', 'CO2'], ['Oxygen', 'Carbon dioxide', 'Nitrogen', 'Helium']],
  ['How many players are on a football (soccer) team on the pitch?', ['11', 'eleven'], ['9', '10', '11', '12']],
  ['What does CPU stand for?', ['Central Processing Unit'], ['Central Processing Unit', 'Computer Personal Unit', 'Core Power Unit', 'Central Program Utility']],
  ['Which element has the symbol Au?', ['Gold'], ['Silver', 'Gold', 'Aluminium', 'Argon']],
]

const scramble = (w) => { let s; do { s = [...w].sort(() => Math.random() - 0.5).join('') } while (s === w); return s }

export default (bot) => {
  /**
   * Run a one-answer game: ask, wait for the first correct answer from anyone in the chat.
   * One game per chat at a time.
   */
  async function race(c, { intro, check, win, lose, timeout = 25_000, reward = 25 }) {
    if (bot.games.has(c.jid)) return c.reply('⏳ A game is already running in this chat.')
    bot.games.add(c.jid)
    try {
      await c.reply(intro)
      const m = await bot.sock.waitForMessage(c.jid, { timeout, filter: (x) => !!x.message?.conversation && check(x.message.conversation.trim()) })
      if (!m) return c.reply(lose)
      bot.addCoins(m.senderUuid, reward, 5)
      return c.reply(win(m) + ` (+${reward} coins)`)
    } finally {
      bot.games.delete(c.jid)
    }
  }

  return [
    {
      name: 'guess',
      usage: '[max]',
      description: 'guess my number (anyone in the chat can play)',
      run: async (c) => {
        const max = Math.min(1000, Math.max(10, parseInt(c.args[0], 10) || 50))
        const target = randInt(1, max)
        if (bot.games.has(c.jid)) return c.reply('⏳ A game is already running in this chat.')
        bot.games.add(c.jid)
        try {
          await c.reply(`🔢 I'm thinking of a number from 1 to ${max}. You have 8 tries, 45 seconds. Just send numbers!`)
          let tries = 0
          const deadline = Date.now() + 45_000
          while (tries < 8 && Date.now() < deadline) {
            const m = await bot.sock.waitForMessage(c.jid, { timeout: deadline - Date.now(), filter: (x) => /^\d{1,4}$/.test(x.message?.conversation?.trim() ?? '') })
            if (!m) break
            tries++
            const g = Number(m.message.conversation.trim())
            if (g === target) { bot.addCoins(m.senderUuid, 40, 8); return c.reply(`🎉 Correct! It was ${target}. (+40 coins, ${tries} tries)`) }
            await c.reply(g < target ? `📈 ${g} is too low (${8 - tries} left)` : `📉 ${g} is too high (${8 - tries} left)`)
          }
          return c.reply(`⌛ Game over. The number was ${target}.`)
        } finally { bot.games.delete(c.jid) }
      },
    },
    {
      name: 'scramble',
      description: 'unscramble the word (first correct answer wins)',
      run: (c) => {
        const word = pick(WORDS)
        return race(c, {
          intro: `🔤 Unscramble this word: *${scramble(word).toUpperCase()}*\nFirst correct answer wins! (25s)`,
          check: (t) => t.toLowerCase() === word,
          win: (m) => `✅ ${m.senderUuid.slice(-4) ? '…' + m.senderUuid.slice(-4) : 'Someone'} got it: ${word}`,
          lose: `⌛ Time's up! The word was: ${word}`,
        })
      },
    },
    {
      name: 'trivia',
      description: 'trivia question (first correct answer wins)',
      run: (c) => {
        const [q, answers, options] = pick(TRIVIA)
        const letters = ['A', 'B', 'C', 'D']
        const opts = [...options].sort(() => Math.random() - 0.5)
        const correctLetter = letters[opts.findIndex((o) => answers.some((a) => a.toLowerCase() === o.toLowerCase()))]
        return race(c, {
          intro: `❓ ${q}\n\n${opts.map((o, i) => `${letters[i]}. ${o}`).join('\n')}\n\nReply with a letter or the answer. (25s)`,
          check: (t) => t.toUpperCase() === correctLetter || answers.some((a) => a.toLowerCase() === t.toLowerCase()),
          win: (m) => `✅ …${m.senderUuid.slice(-4)} is right: ${correctLetter}`,
          lose: `⌛ Time's up! The answer was ${correctLetter}: ${answers[0]}`,
          reward: 30,
        })
      },
    },
    {
      name: 'quickmath',
      description: 'quick maths race (first correct answer wins)',
      run: (c) => {
        const a = randInt(6, 40), b = randInt(3, 30), op = pick(['+', '-', '*'])
        const ans = op === '+' ? a + b : op === '-' ? a - b : a * b
        return race(c, {
          intro: `⚡ Quick maths: *${a} ${op} ${b} = ?*  (15s)`,
          check: (t) => t === String(ans),
          win: (m) => `✅ …${m.senderUuid.slice(-4)} solved it: ${ans}`,
          lose: `⌛ Time's up! ${a} ${op} ${b} = ${ans}`,
          timeout: 15_000,
          reward: 20,
        })
      },
    },
    {
      name: 'hangman',
      description: 'play hangman (anyone can guess letters)',
      run: async (c) => {
        if (bot.games.has(c.jid)) return c.reply('⏳ A game is already running in this chat.')
        bot.games.add(c.jid)
        const word = pick(WORDS)
        const guessed = new Set()
        let lives = 6
        const show = () => [...word].map((ch) => (guessed.has(ch) ? ch : '_')).join(' ')
        try {
          await c.reply(`🪢 Hangman!\n${show()}\nSend one letter at a time. ${lives} lives. 2 minutes.`)
          const deadline = Date.now() + 120_000
          while (lives > 0 && Date.now() < deadline) {
            const m = await bot.sock.waitForMessage(c.jid, { timeout: deadline - Date.now(), filter: (x) => /^[a-z]$/i.test(x.message?.conversation?.trim() ?? '') })
            if (!m) break
            const ch = m.message.conversation.trim().toLowerCase()
            if (guessed.has(ch)) continue
            guessed.add(ch)
            if (word.includes(ch)) {
              if ([...word].every((x) => guessed.has(x))) { bot.addCoins(m.senderUuid, 50, 10); return c.reply(`🎉 …${m.senderUuid.slice(-4)} finished it! The word was ${word}. (+50 coins)`) }
              await c.reply(`✅ ${show()}   ❤️ ${lives}`)
            } else {
              lives--
              await c.reply(`❌ No "${ch}".  ${show()}   ❤️ ${lives}`)
            }
          }
          return c.reply(`💀 Game over. The word was ${word}.`)
        } finally { bot.games.delete(c.jid) }
      },
    },
    {
      name: 'tictactoe',
      aliases: ['ttt'],
      description: 'Tic-Tac-Toe vs the bot (send 1-9 to play)',
      run: async (c) => {
        if (bot.games.has(c.jid)) return c.reply('⏳ A game is already running in this chat.')
        bot.games.add(c.jid)
        const b = Array(9).fill(null)
        const L = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]
        const winner = (x) => L.map(([p, q, r]) => (x[p] && x[p] === x[q] && x[q] === x[r] ? x[p] : null)).find(Boolean)
        const draw = () => [0, 1, 2].map((r) => [0, 1, 2].map((k) => ({ X: '❌', O: '⭕' }[b[r * 3 + k]] ?? `${r * 3 + k + 1}️⃣`)).join('')).join('\n')
        const botMove = () => {
          const free = b.map((v, i) => (v ? null : i)).filter((i) => i !== null)
          for (const who of ['O', 'X']) for (const i of free) { const t = [...b]; t[i] = who; if (winner(t) === who) return i }
          return b[4] ? pick(free) : 4
        }
        try {
          await c.reply(`🎮 Tic-Tac-Toe: you are ❌\n${draw()}\nSend a number 1-9.`)
          for (let turn = 0; turn < 9; turn++) {
            const m = await bot.sock.waitForMessage(c.jid, { from: c.sender, timeout: 60_000, filter: (x) => /^[1-9]$/.test(x.message?.conversation?.trim() ?? '') && !b[Number(x.message.conversation.trim()) - 1] })
            if (!m) return c.reply('⌛ Game cancelled (no move for 60s).')
            b[Number(m.message.conversation.trim()) - 1] = 'X'
            if (winner(b)) { bot.addCoins(c.sender, 40, 8); return c.reply(`${draw()}\n🎉 You win! (+40 coins)`) }
            if (b.every(Boolean)) break
            b[botMove()] = 'O'
            if (winner(b)) return c.reply(`${draw()}\n😎 I win!`)
            if (b.every(Boolean)) break
            await c.reply(draw())
          }
          return c.reply(`${draw()}\n🤝 It's a draw.`)
        } finally { bot.games.delete(c.jid) }
      },
    },
  ]
}
