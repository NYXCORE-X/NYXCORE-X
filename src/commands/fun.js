import { pick, randInt, shortId } from '../utils.js'

const EIGHT = ['It is certain.', 'Without a doubt.', 'Yes, definitely.', 'You may rely on it.', 'Most likely.', 'Outlook good.', 'Yes.', 'Signs point to yes.',
  'Reply hazy, try again.', 'Ask again later.', 'Better not tell you now.', 'Cannot predict now.', 'Concentrate and ask again.',
  "Don't count on it.", 'My reply is no.', 'My sources say no.', 'Outlook not so good.', 'Very doubtful.']
const JOKES = ['Why do programmers prefer dark mode? Because light attracts bugs.', "I told my computer I needed a break. It said: 'No problem, I'll go to sleep.'",
  'Why did the developer go broke? He used up all his cache.', "There are 10 kinds of people: those who understand binary and those who don't.",
  'A SQL query walks into a bar, walks up to two tables and asks: can I join you?', "Debugging: being the detective in a crime movie where you are also the murderer.",
  "Why was the JavaScript developer sad? Because he didn't know how to null his feelings.", 'I would tell you a UDP joke, but you might not get it.',
  'Why do Java developers wear glasses? Because they do not C#.', "It works on my machine. — Famous last words."]
const FACTS = ['Honey never spoils. Edible honey has been found in ancient Egyptian tombs.', 'Octopuses have three hearts and blue blood.',
  'A day on Venus is longer than a year on Venus.', 'Bananas are berries, but strawberries are not.', 'Lagos is one of the largest cities in Africa.',
  'The first computer bug was an actual moth found in a relay in 1947.', 'Sharks existed before trees.', 'Your brain uses about 20% of your body energy.',
  'There are more possible chess games than atoms in the observable universe.', 'The Signal protocol is used to encrypt messages in several popular apps.']
const QUOTES = ['"The only way to do great work is to love what you do." — Steve Jobs', '"Stay hungry, stay foolish." — Steve Jobs',
  '"It always seems impossible until it\'s done." — Nelson Mandela', '"Whether you think you can or you think you can\'t, you\'re right." — Henry Ford',
  '"The best time to plant a tree was 20 years ago. The second best time is now." — Proverb', '"Simplicity is the ultimate sophistication." — Leonardo da Vinci',
  '"Done is better than perfect." — Sheryl Sandberg', '"Fall seven times, stand up eight." — Japanese proverb']
const COMPLIMENTS = ['You have great taste in bots.', 'You light up every chat you join.', 'Your ideas are seriously sharp.', 'You make hard things look easy.',
  'You are the kind of person people are glad to meet.', 'Your energy is contagious in the best way.', 'You are doing better than you think.']
const TRUTHS = ['What is the most embarrassing thing you have done online?', 'What is a secret talent you have?', 'What is the last lie you told?',
  'What app do you waste the most time on?', 'Who was your first crush?', 'What is something you are scared of?', 'What is the worst gift you ever got?']
const DARES = ['Send a voice note singing your favourite song.', 'Change your profile name to "Potato" for an hour.', 'Text the 3rd contact in your list "I miss you".',
  'Do 15 push-ups and report back.', 'Speak in rhymes for the next 5 messages.', 'Send the most recent photo in your gallery.', 'Talk like a pirate for 10 minutes.']

const list = (items) => (c) => c.reply(pick(items))

export default (bot) => [
  { name: '8ball', usage: '<question>', description: 'ask the magic 8-ball', run: (c) => c.text ? c.reply(`🎱 ${pick(EIGHT)}`) : c.reply(`Ask a question: ${bot.prefix}8ball will I be rich?`) },
  { name: 'joke', description: 'a random joke', run: (c) => c.reply(`😂 ${pick(JOKES)}`) },
  { name: 'fact', description: 'a random fact', run: (c) => c.reply(`💡 ${pick(FACTS)}`) },
  { name: 'quote', description: 'a random quote', run: list(QUOTES) },
  { name: 'compliment', description: 'get a compliment', run: (c) => c.reply(`💖 ${pick(COMPLIMENTS)}`) },
  { name: 'truth', description: 'truth question', run: (c) => c.reply(`🫢 Truth: ${pick(TRUTHS)}`) },
  { name: 'dare', description: 'dare challenge', run: (c) => c.reply(`😈 Dare: ${pick(DARES)}`) },
  {
    name: 'dice',
    aliases: ['roll'],
    usage: '[sides]',
    description: 'roll a dice (default 6 sides)',
    run: (c) => { const n = Math.min(1000, Math.max(2, parseInt(c.args[0], 10) || 6)); return c.reply(`🎲 d${n}: ${randInt(1, n)}`) },
  },
  { name: 'coin', aliases: ['flip'], description: 'flip a coin', run: (c) => c.reply(`🪙 ${Math.random() < 0.5 ? 'Heads' : 'Tails'}`) },
  {
    name: 'choose',
    usage: 'a | b | c',
    description: 'pick one option, separated by |',
    run: (c) => {
      const opts = c.text.split('|').map((s) => s.trim()).filter(Boolean)
      return opts.length < 2 ? c.reply(`Usage: ${bot.prefix}choose pizza | rice | burger`) : c.reply(`🤔 I choose: ${pick(opts)}`)
    },
  },
  { name: 'rate', usage: '<thing>', description: 'rate anything out of 10', run: (c) => c.text ? c.reply(`⭐ I rate "${c.text}" ${randInt(0, 10)}/10`) : c.reply(`Rate what? ${bot.prefix}rate my cooking`) },
  {
    name: 'ship',
    usage: 'name1 | name2',
    description: 'love calculator',
    run: (c) => {
      const [a, b] = c.text.split('|').map((s) => s.trim())
      if (!a || !b) return c.reply(`Usage: ${bot.prefix}ship Ada | Tunde`)
      const seed = [...(a + b).toLowerCase()].reduce((s, ch) => s + ch.charCodeAt(0), 0)
      return c.reply(`💘 ${a} + ${b} = ${seed % 101}%`)
    },
  },
  {
    name: 'rps',
    usage: '<rock|paper|scissors>',
    description: 'rock paper scissors vs the bot',
    run: (c) => {
      const mine = c.args[0]?.toLowerCase()
      const opts = ['rock', 'paper', 'scissors']
      if (!opts.includes(mine)) return c.reply(`Usage: ${bot.prefix}rps rock`)
      const bots = pick(opts)
      const win = { rock: 'scissors', paper: 'rock', scissors: 'paper' }
      const res = mine === bots ? "It's a draw 🤝" : win[mine] === bots ? 'You win 🎉' : 'I win 😎'
      if (win[mine] === bots) bot.addCoins(c.sender, 10, 2)
      return c.reply(`You: ${mine}\nMe: ${bots}\n${res}${win[mine] === bots ? ' (+10 coins)' : ''}`)
    },
  },
  { name: 'id', hidden: true, description: 'show your short id', run: (c) => c.reply(shortId(c.sender)) },
]
