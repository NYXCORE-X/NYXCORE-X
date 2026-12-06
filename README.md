<div align="center">

# ⚡ SIGNAL X

**A fast, friendly command bot for Signal.**

60 commands · Games · Economy · Tools · Reminders · Owner controls

![Node](https://img.shields.io/badge/Node-%E2%89%A5%2020-6A0DAD?style=for-the-badge&logo=nodedotjs&logoColor=white&labelColor=0b0b10)
![License](https://img.shields.io/badge/License-MIT-6A0DAD?style=for-the-badge&labelColor=0b0b10)
![Signal](https://img.shields.io/badge/Platform-Signal-3A76F0?style=for-the-badge&logo=signal&logoColor=white&labelColor=0b0b10)

[Features](#-features) • [Quick start](#-quick-start) • [Deploy](#%EF%B8%8F-deploy) • [Settings](#%EF%B8%8F-settings) • [Commands](#-commands) • [Add your own](#-add-your-own-command) • [FAQ](#-faq)

</div>

---

SIGNAL X is the Signal version of the bots you know from WhatsApp, such as LIGHT MD and VOID X. It runs on [`@nyxcore/signal-baileys`](https://github.com/NYXCORE-X/signal-baileys), the NYXCORE Signal library with the same Baileys-style API. Under the hood the library drives [signal-cli](https://github.com/AsamK/signal-cli), which the bot downloads for you on first start (Linux x86_64).

You link it to Signal as a device (scan a QR code once), and it answers commands in private chats and groups.

> [!NOTE]
> **Status:** the bot and all 60 commands are covered by automated tests, including a full run (link, receive a command, reply) on the real engine code against a simulated signal-cli. It has not been run against the live Signal service yet, so expect to report and fix small things during your first real run.

## ⚡ Features

| | |
|---|---|
| 🎮 **Games** | Tic-Tac-Toe vs the bot, hangman, trivia, unscramble, quick maths and guess-the-number. Anyone in the group can join in. |
| 💰 **Economy** | Coins, levels, daily streaks, work, gambling, sending coins, leaderboard. |
| 🛠️ **Tools** | Safe calculator, unit converter, timezones, **reminders that survive restarts**, password and UUID generators, base64, hashes. |
| 🌍 **Web** | Weather, dictionary, Wikipedia, crypto prices, country facts. Free public APIs, no keys needed. |
| 🎉 **Fun** | 8-ball, jokes, facts, quotes, truth or dare, rock paper scissors, love calculator. |
| 👑 **Owner controls** | Public / private mode, ban and unban, extra owners, broadcast, health status, restart. |
| 🛡️ **Built to stay up** | Auto-reconnect, flood protection, crash-safe database, one game per chat. |
| 🔌 **Easy to extend** | One file per category. Add a command in a few lines. |

## 🚀 Quick start

```bash
git clone https://github.com/NYXCORE-X/NYXCORE-X.git
cd NYXCORE-X
npm install
cp .env.example .env      # optional: edit your settings
npm start
```

1. On first start the bot downloads signal-cli (a one-time download), then a **QR code** appears in the console. If the QR looks broken in your panel, set `SHOW_LINK_URL=true` and use the printed link text with an offline QR tool.
2. On your phone open **Signal → Settings → Linked devices → Link new device** and scan it.
3. The console prints a one-time line like `.claim 1a2b3c4d`. Send that to the bot **in a private chat** to become the owner.
4. Send `.ping`, then `.menu`.

> [!IMPORTANT]
> Use a **spare Signal account** for the bot, not your personal one. A bot is a linked device, so it can read everything on that account.

## ☁️ Deploy

The session lives in the data folder, so it **must be on a persistent disk**. If the disk is wiped you will have to scan the QR again.

**Docker**

```bash
docker build -t signal-x .
docker run -d --name signal-x --restart unless-stopped -v signal-x-data:/data signal-x
docker logs -f signal-x     # shows the QR code and the owner claim code
```

**VPS / any Linux with Node 20+** (keep it running with PM2)

```bash
npm install -g pm2
pm2 start src/index.js --name signal-x
pm2 save
```

**Bot panels** (Bot-Hosting, Pterodactyl and similar): upload the files, keep the start file as `index.js`, and start the server. The panel runs `npm install` for you.

**Railway, Render, Koyeb, Fly.io** use the included `Dockerfile` and `Procfile`. Add a persistent volume mounted at `/data` and set `DATA_DIR=/data`.

**Termux (Android)**

```bash
pkg install nodejs git
git clone https://github.com/NYXCORE-X/NYXCORE-X.git && cd NYXCORE-X
npm install && npm start
```

## ⚙️ Settings

Set these in `.env` or as environment variables. All are optional.

| Setting | Default | What it does |
|---|---|---|
| `BOT_NAME` | `SIGNAL X` | Name shown in the menu |
| `PREFIX` | `.` | Command prefix. Several allowed, comma separated: `.,!` |
| `MODE` | `public` | `public` (everyone) or `private` (owners only) |
| `OWNER_UUIDS` | empty | Owner Signal UUIDs, comma separated. Leave empty to use the claim code |
| `DEVICE_NAME` | `SIGNAL X` | Name of the linked device in Signal |
| `DATA_DIR` | `./data` | Where the session and bot data live |
| `TIMEZONE` | `Africa/Lagos` | Default for `.time` |
| `PRINT_QR` | `true` | Show the link QR in the terminal |
| `AUTO_INSTALL` | `true` | Download signal-cli on first start if it is missing (Linux x86_64) |
| `SIGNAL_CLI_PATH` | empty | Use your own signal-cli program instead |
| `SHOW_LINK_URL` | `false` | Also print the link text next to the QR |
| `LOG_LEVEL` | `info` | `trace`, `debug`, `info`, `warn`, `error` |

## 📜 Commands

Send `.menu` in chat for the live list, or `.menu <command>` for help on one.

| Category | Commands |
|---|---|
| ⚡ **General** | `ping` `menu` `alive` `uptime` `about` `owner` `groups` `whoami` |
| 🛠️ **Tools** | `calc` `convert` `time` `remind` `uuid` `password` `base64` `hash` `reverse` `upper` `lower` `count` `say` |
| 🌍 **Web** | `weather` `define` `wiki` `crypto` `country` |
| 🎉 **Fun** | `8ball` `joke` `fact` `quote` `compliment` `truth` `dare` `dice` `coin` `choose` `rate` `ship` `rps` |
| 🎮 **Games** | `guess` `scramble` `trivia` `quickmath` `hangman` `tictactoe` |
| 💰 **Economy** | `balance` `daily` `work` `gamble` `give` `leaderboard` |
| 👑 **Owner** | `claim` `mode` `ban` `unban` `addowner` `broadcast` `status` `restart` |

## 🧩 Add your own command

Every file in `src/commands/` exports a function that returns a list of commands. Drop a new file in that folder and it is loaded automatically:

```js
// src/commands/hello.js
export default (bot) => [
  {
    name: 'hello',
    aliases: ['hi'],
    description: 'say hello',
    run: (c) => c.reply(`Hello! You sent: ${c.text || 'nothing'}`),
  },
]
```

Useful options on a command: `usage`, `owner: true`, `groupOnly`, `dmOnly`, `cooldownMs`, `hidden`. Inside `run` you get `c.reply()`, `c.args`, `c.text`, `c.jid`, `c.sender`, `c.isGroup`, and the whole bot through `bot` (`bot.db`, `bot.sock`, `bot.addCoins()`). To wait for an answer: `await bot.sock.waitForReply(c.jid, c.sender, { timeout: 20000 })`.

## ❓ FAQ

**"signal-cli is not available".** The bot could not find or download signal-cli. Check the lines under "What I tried" in the console. On a non-Linux or ARM machine, install signal-cli yourself (it needs Java there) and set `SIGNAL_CLI_PATH`. Details: [docs/SIGNAL-CLI.md](https://github.com/NYXCORE-X/signal-baileys/blob/main/docs/SIGNAL-CLI.md).

**The bot uses a lot of memory.** signal-cli adds roughly 100 to 300 MB on top of the bot. Small free hosts may be too tight.

**The QR code expired.** Restart the bot and scan the new one.

**The bot ignores me.** Check the prefix, check `MODE` is not `private`, and make sure you are not banned. Flooding (more than 8 commands in 10 seconds) pauses you for 30 seconds.

**I lost the owner claim code.** Stop the bot, set `"owners": []` and `"claimCode": null` in `data/bot-db.json`, then start it again to get a new code. Or set `OWNER_UUIDS` directly.

**Can it send images, voice notes or files?** The library can, but the bot's commands only send text for now.

**Will my account get banned?** Signal does not run an official bot platform, so use a spare account, keep broadcasts small, and don't spam.

## ⚠️ Disclaimer

SIGNAL X is an unofficial project and is not affiliated with or endorsed by Signal. Use it responsibly and follow Signal's terms. No spam, no harassment, no bulk unsolicited messaging.

## 📄 License

MIT. See [LICENSE](LICENSE).

<div align="center">

Built by [NYXCORE-X](https://github.com/NYXCORE-X)

</div>
