# Plugin SDK

Build **connectors** (code that talks to a service) and **skills**
(prompt packs) for AllBot. Templates, examples, and the validator live in
[`sdk/`](../sdk/README.md).

## Quick start

```sh
cp -r sdk/templates/connector my-connector   # folder name = plugin id
# edit my-connector/plugin.json and index.mjs
node sdk/validate.mjs my-connector           # or: npm run validate-plugin -- my-connector
node sdk/examples/hello-connector/index.mjs echo '{"text":"hi"}'
```

## Manifest (`plugin.json`)

| Field | Connector | Skill | Notes |
|---|---|---|---|
| `id` | required | required | kebab-case, **must match folder name** |
| `type` | `"connector"` | `"skill"` | |
| `name`, `description` | required | required | shown to users |
| `version` | required | required | semver, e.g. `1.0.0` |
| `entry` | required | — | relative path inside the folder, e.g. `index.mjs` |
| `actions` | required, non-empty | — | `[{name, description}]`, names `snake_case`, unique |
| `prompt` | — | required | injected into the bot's prompt |
| `icon`, `tools` | — | optional | emoji; declared tool wishes (not auto-granted) |
| `permissions` | optional | optional | declared needs, e.g. `["network"]` |

Skills also need a non-empty `SKILL.md` (when to use, steps, limits).

## Connector contract

Export an `actions` map; each action is
`async (params, ctx) => JSON-serializable result`:

```js
export const actions = {
  async ping(params, ctx) { return { pong: true }; },
};
```

`ctx` provides `{ fetch, log, config }` when run inside AllBot. Read
secrets from `ctx.config` only — never hard-code tokens. Declare
`"network"` in `permissions` if you fetch, and expect sensitive actions
(send/post/delete/pay) to go through AllBot's approval gate.

## Validator

```sh
node sdk/validate.mjs <plugin-dir> [more-dirs...]   # exit 0 = all valid
```

It checks the manifest shape, id/folder match, semver, entry file
existence (no `..`/absolute paths), action names/descriptions/uniqueness,
and skill `SKILL.md`/`prompt`. It is also a library:
`import { validatePlugin } from "./sdk/validate.mjs"`.

## Honest limits

- The SDK defines the **format + validation + runnable examples** today.
  Built-in connectors (GitHub/Telegram/…) and GitHub-installed skills are
  the supported runtime paths; loading arbitrary third-party connector
  code into the server is deliberately not automatic — review code before
  running it, because a connector runs with your server's privileges.
- Skills are prompt packs, not sandboxed code: scripts inside a skill are
  listed and need explicit approval, and AllBot never runs them itself.
- `permissions`/`tools` are declarations for review, not an enforced
  sandbox.
