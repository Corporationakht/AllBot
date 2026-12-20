// Connector template. Copy this folder, rename it to your plugin id,
// update plugin.json (id must match the folder name), then validate:
//   node sdk/validate.mjs path/to/your-connector
// Contract: export `actions` — name -> async (params, ctx) => result.
// ctx: { fetch, log, config }. Read secrets from ctx.config only; never
// hard-code tokens, and declare "network" in permissions if you fetch.
export const actions = {
  async example_action(params = {}, ctx = {}) {
    ctx.log?.("example_action called");
    return { ok: true, received: params };
  },
};
