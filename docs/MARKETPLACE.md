# Marketplace

🛍️ Marketplace (sidebar) is a curated catalog shipped in the repo
(`src/marketplace.mjs`) — no remote catalog server, nothing is fetched
until you press **Install**.

## What's in it

- **Skills** — curated entries pointing at real public GitHub repos in
  `owner/repo` format, each marked `curated: true` with a GitHub link.
  Entries with a subfolder (e.g. `anthropics/skills` → `skills/pdf`)
  install in one click. Whole-repo catalogs (e.g. `openai/skills`,
  `obra/superpowers`) answer with a skill picker first.
- **Connectors** — AllBot's built-in connectors (GitHub, Telegram,
  Google, WhatsApp, Zernio, webhook, RSS). Installing one only marks it
  **enabled** and shows setup instructions; credentials are still
  entered in 🔌 Connectors and are never invented or stored by the
  marketplace. An enabled-but-unconfigured connector is not "connected".

## API

```text
GET  /api/marketplace?q=pdf&type=skill|connector|all
POST /api/marketplace/:id/install            { } or { "selected": ["path", …] }
```

Skill installs reuse the existing GitHub skill installer
(`installGitHubSkills`): same archive limits, same rule that scripts
inside a skill are **never run automatically** and need approval before
the skill can be enabled for a bot in 🎒 Skills. Responses include
`installed`/`needsSelection` + `candidates`, or for connectors
`enabled`, `connected`, `instructions`, `nextStep`. Catalog rows are
annotated with local state (`installed` / `enabled` / `connected`).

Viewers (team role) cannot install; see [TEAM.md](TEAM.md).

## Limits

- The catalog is curated in code — adding an entry is a pull request,
  there is no user-submitted listing, rating, or payment flow.
- "Curated" means hand-picked and format-checked, not security-audited.
  Review a repo before enabling its skill, especially with scripts.
- Connector entries mirror `CONNECTORS` in `src/platform.mjs`; a new
  built-in connector appears in the marketplace automatically.
