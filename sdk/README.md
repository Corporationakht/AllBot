# AllBot Plugin SDK

Build **connectors** (code that talks to a service) and **skills**
(prompt packs for a bot) for AllBot. See [docs/PLUGIN-SDK.md](../docs/PLUGIN-SDK.md)
for the full guide.

```text
sdk/
  validate.mjs                 validator CLI + library
  templates/
    connector/                 copy me: plugin.json + index.mjs
    skill/                     copy me: plugin.json + SKILL.md
  examples/
    hello-connector/           working connector (ping/echo, runnable)
    hello-skill/               working skill
```

Quick start:

```sh
cp -r sdk/templates/connector my-connector   # rename folder = plugin id
# edit my-connector/plugin.json + index.mjs
node sdk/validate.mjs my-connector
node sdk/examples/hello-connector/index.mjs echo '{"text":"hi"}'
```
