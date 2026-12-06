import { box, fetchJson, num } from '../utils.js'

const WMO = {
  0: 'Clear ☀️', 1: 'Mostly clear 🌤️', 2: 'Partly cloudy ⛅', 3: 'Overcast ☁️', 45: 'Fog 🌫️', 48: 'Fog 🌫️',
  51: 'Light drizzle 🌦️', 53: 'Drizzle 🌦️', 55: 'Heavy drizzle 🌧️', 61: 'Light rain 🌧️', 63: 'Rain 🌧️', 65: 'Heavy rain 🌧️',
  71: 'Light snow 🌨️', 73: 'Snow 🌨️', 75: 'Heavy snow ❄️', 80: 'Showers 🌦️', 81: 'Showers 🌧️', 82: 'Violent showers ⛈️',
  95: 'Thunderstorm ⛈️', 96: 'Thunderstorm + hail ⛈️', 99: 'Thunderstorm + hail ⛈️',
}
const COINS = { btc: 'bitcoin', eth: 'ethereum', sol: 'solana', bnb: 'binancecoin', doge: 'dogecoin', xrp: 'ripple', ada: 'cardano', ton: 'the-open-network', usdt: 'tether', ltc: 'litecoin' }

/** These commands call free public APIs (no keys). They fail politely if a service is down. */
export default (bot) => {
  const need = (c, what) => c.reply(`Usage: ${bot.prefix}${c.command} ${what}`)
  const down = (c) => c.reply('🌐 That service is not answering right now. Try again in a bit.')

  return [
    {
      name: 'weather',
      usage: '<city>',
      description: 'current weather (Open-Meteo)',
      run: async (c) => {
        if (!c.text) return need(c, '<city>')
        try {
          const geo = await fetchJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(c.text)}&count=1`)
          const place = geo.results?.[0]
          if (!place) return c.reply('❌ I could not find that place.')
          const w = await fetchJson(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto`)
          const cur = w.current
          return c.reply(box(`${place.name}, ${place.country ?? ''}`, [
            WMO[cur.weather_code] ?? 'Unknown',
            `Temp    : ${cur.temperature_2m}°C (low ${w.daily.temperature_2m_min[0]}° / high ${w.daily.temperature_2m_max[0]}°)`,
            `Humidity: ${cur.relative_humidity_2m}%`,
            `Wind    : ${cur.wind_speed_10m} km/h`,
          ]))
        } catch { return down(c) }
      },
    },
    {
      name: 'define',
      aliases: ['dictionary'],
      usage: '<word>',
      description: 'dictionary definition',
      run: async (c) => {
        const word = c.args[0]
        if (!word) return need(c, '<word>')
        try {
          const data = await fetchJson(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`)
          const e = data[0]
          const lines = e.meanings.slice(0, 3).map((m) => `• (${m.partOfSpeech}) ${m.definitions[0].definition}`)
          return c.reply(box(e.word, lines))
        } catch { return c.reply('❌ No definition found.') }
      },
    },
    {
      name: 'wiki',
      aliases: ['wikipedia'],
      usage: '<topic>',
      description: 'short Wikipedia summary',
      run: async (c) => {
        if (!c.text) return need(c, '<topic>')
        try {
          const d = await fetchJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(c.text.replace(/\s+/g, '_'))}`)
          if (!d.extract) return c.reply('❌ Nothing found.')
          return c.reply(`📖 ${d.title}\n\n${d.extract.slice(0, 900)}${d.extract.length > 900 ? '…' : ''}\n\n${d.content_urls?.desktop?.page ?? ''}`.trim())
        } catch { return c.reply('❌ Nothing found.') }
      },
    },
    {
      name: 'crypto',
      aliases: ['price'],
      usage: '<btc|eth|sol|bnb|doge|xrp|ada|ton|ltc>',
      description: 'crypto price (CoinGecko)',
      run: async (c) => {
        const sym = (c.args[0] ?? 'btc').toLowerCase()
        const id = COINS[sym] ?? sym
        try {
          const d = await fetchJson(`https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(id)}&vs_currencies=usd,ngn&include_24hr_change=true`)
          const p = d[id]
          if (!p) return c.reply(`❌ Unknown coin. Try: ${Object.keys(COINS).join(', ')}`)
          const ch = p.usd_24h_change
          return c.reply(box(sym.toUpperCase(), [
            `USD: $${p.usd.toLocaleString('en-US')}`,
            `NGN: ₦${p.ngn.toLocaleString('en-US')}`,
            `24h: ${ch >= 0 ? '🟢 +' : '🔴 '}${num(ch, 2)}%`,
          ]))
        } catch { return down(c) }
      },
    },
    {
      name: 'country',
      usage: '<name>',
      description: 'facts about a country',
      run: async (c) => {
        if (!c.text) return need(c, '<name>')
        try {
          const [d] = await fetchJson(`https://restcountries.com/v3.1/name/${encodeURIComponent(c.text)}?fields=name,capital,population,region,currencies,languages,flag`)
          return c.reply(box(`${d.flag ?? ''} ${d.name.common}`, [
            `Capital   : ${d.capital?.join(', ') ?? '—'}`,
            `Region    : ${d.region}`,
            `Population: ${d.population.toLocaleString('en-US')}`,
            `Currency  : ${Object.values(d.currencies ?? {}).map((x) => x.name).join(', ') || '—'}`,
            `Languages : ${Object.values(d.languages ?? {}).join(', ') || '—'}`,
          ]))
        } catch { return c.reply('❌ Country not found.') }
      },
    },
  ]
}
