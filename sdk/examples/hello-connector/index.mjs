// Minimal AllBot connector plugin. Contract: export `actions`, a map of
// name -> async (params, ctx) => JSON-serializable result.
// ctx (when run inside AllBot) provides { fetch, log, config } — never
// assume secrets are present; declare what you need in plugin.json.
import { pathToFileURL } from "node:url";

export const actions = {
  async ping() {
    return { pong: true, at: new Date().toISOString() };
  },
  async echo(params = {}) {
    return { echo: String(params.text ?? "") };
  },
};

export async function runAction(name, params = {}, ctx = {}) {
  const fn = actions[name];
  if (!fn) throw new Error(`unknown action: ${name}`);
  return fn(params, ctx);
}

// Runnable standalone: node index.mjs ping | node index.mjs echo '{"text":"hi"}'
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [name = "ping", raw] = process.argv.slice(2);
  runAction(name, raw ? JSON.parse(raw) : {})
    .then((r) => console.log(JSON.stringify(r, null, 2)))
    .catch((e) => { console.error(e.message); process.exit(1); });
}
