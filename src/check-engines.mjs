import { ENGINES } from "./engines.mjs";
import { checkEngine } from "./runner.mjs";

for (const engine of ENGINES) {
  const r = await checkEngine(engine);
  console.log(`${r.installed ? "OK " : "-- "} ${engine.name.padEnd(26)} ${engine.status.padEnd(12)} ${r.version || engine.login}`);
}
