/**
 * Check that a Signal engine can be loaded before we start, so a missing engine
 * gives a clear message instead of a long stack trace.
 */
export async function checkEngine(importer = (name) => import(name)) {
  try {
    await importer('@milady/signal-native')
    return { ok: true }
  } catch (cause) {
    return { ok: false, cause, message: ENGINE_HELP }
  }
}

export const ENGINE_HELP = `
  ❌ The Signal engine is not installed, so the bot cannot connect to Signal.

  Fix it in the console of your host (or terminal), then start the bot again:

      npm install @milady/signal-native

  If that command prints an error, copy the whole error. It tells us whether the
  package is missing for your system or needs build tools. The bot cannot link to
  Signal until the engine installs.
`
