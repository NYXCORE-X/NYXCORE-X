export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
export const randInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1))
export const shortId = (uuid) => `…${String(uuid).slice(-4)}`

export function box(title, lines) {
  return [`╭─「 ${title} 」`, ...lines.map((l) => `│ ${l}`), '╰────────────'].join('\n')
}

export function fmtDuration(ms) {
  let s = Math.max(0, Math.floor(ms / 1000))
  const d = Math.floor(s / 86400); s %= 86400
  const h = Math.floor(s / 3600); s %= 3600
  const m = Math.floor(s / 60); s %= 60
  return [d && `${d}d`, h && `${h}h`, m && `${m}m`, (s || (!d && !h && !m)) && `${s}s`].filter(Boolean).join(' ')
}

/** "10m", "1h30m", "45s", "2d" -> milliseconds, or null if it is not a duration. */
export function parseDuration(input) {
  const re = /(\d+)\s*(d|h|m|s)/gi
  const unit = { d: 86400e3, h: 3600e3, m: 60e3, s: 1e3 }
  let total = 0, matched = 0, m
  while ((m = re.exec(input))) { total += Number(m[1]) * unit[m[2].toLowerCase()]; matched += m[0].length }
  return matched && matched === String(input).replace(/\s/g, '').length ? total : null
}

export async function fetchJson(url, { timeout = 8000, headers } = {}) {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), timeout)
  try {
    const res = await fetch(url, { signal: ctl.signal, headers: { 'user-agent': 'signal-x-bot', ...headers } })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } finally {
    clearTimeout(t)
  }
}

/** Safe maths: recursive-descent parser, no eval. */
export function safeCalc(input) {
  const src = String(input).toLowerCase().replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '')
  if (!src || src.length > 200) throw new Error('Invalid expression')
  const tokens = src.match(/\d+\.?\d*|\.\d+|[a-z]+|[-+*/%^(),]/g)
  if (!tokens || tokens.join('') !== src) throw new Error('Invalid characters')
  let i = 0
  const consts = { pi: Math.PI, e: Math.E }
  const funcs = { sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, log: Math.log10, ln: Math.log, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil }
  const peek = () => tokens[i]
  const eat = (t) => { if (tokens[i] !== t) throw new Error(`Expected ${t}`); i++ }
  function expr() { let v = term(); while (peek() === '+' || peek() === '-') v = tokens[i++] === '+' ? v + term() : v - term(); return v }
  function term() {
    let v = factor()
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = tokens[i++]; const r = factor()
      v = op === '*' ? v * r : op === '/' ? v / r : v % r
    }
    return v
  }
  // exponent binds tighter than unary minus: -2^2 = -4, and 2^-2 = 0.25
  function factor() {
    if (peek() === '-') { i++; return -factor() }
    if (peek() === '+') { i++; return factor() }
    const b = primary()
    if (peek() === '^') { i++; return Math.pow(b, factor()) }
    return b
  }
  function primary() {
    const t = tokens[i++]
    if (t === undefined) throw new Error('Unexpected end')
    if (/^[\d.]/.test(t)) return Number(t)
    if (t === '(') { const v = expr(); eat(')'); return v }
    if (t in consts) return consts[t]
    if (t in funcs) { eat('('); const v = expr(); eat(')'); return funcs[t](v) }
    throw new Error(`Unknown "${t}"`)
  }
  const result = expr()
  if (i < tokens.length) throw new Error('Unexpected input')
  if (!Number.isFinite(result)) throw new Error('Result is not a finite number')
  return result
}

const UNITS = {
  length: { m: 1, km: 1000, cm: 0.01, mm: 0.001, mi: 1609.344, ft: 0.3048, in: 0.0254, yd: 0.9144 },
  mass: { kg: 1, g: 0.001, lb: 0.45359237, oz: 0.0283495231 },
  volume: { l: 1, ml: 0.001, gal: 3.785411784 },
}

export function convertUnits(value, from, to) {
  from = from.toLowerCase(); to = to.toLowerCase()
  const temp = { c: (v) => v, f: (v) => (v - 32) * 5 / 9, k: (v) => v - 273.15 }
  const fromC = { c: (v) => v, f: (v) => v * 9 / 5 + 32, k: (v) => v + 273.15 }
  if (from in temp && to in temp) return fromC[to](temp[from](value))
  for (const table of Object.values(UNITS)) {
    if (from in table && to in table) return (value * table[from]) / table[to]
  }
  throw new Error(`Can't convert ${from} to ${to}`)
}

export const num = (n, digits = 4) => String(Number(Number(n).toFixed(digits)))
