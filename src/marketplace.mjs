// Marketplace: a curated, in-repo JSON catalog of installable skills
// (real public GitHub repos, "owner/repo") plus AllBot's built-in
// connectors. Installing a skill reuses installGitHubSkills(); installing
// a connector only marks it enabled and returns setup instructions —
// credentials are still entered in the Connectors dialog, never here.
import { CONNECTORS } from "./platform.mjs";

const skill = (id, name, icon, repo, subfolder, category, tags, description) => ({
  id, type: "skill", name, icon, repo, ...(subfolder ? { subfolder } : {}),
  category, tags, description, curated: true, source: "github",
  homepage: `https://github.com/${repo}`,
});

// Curated skill entries. Entries with a subfolder install in one click;
// whole-repo entries may answer needsSelection (pick skills) on install.
export const SKILL_CATALOG = [
  skill("skill-anthropic-pdf", "PDF (Anthropic)", "📄", "anthropics/skills", "skills/pdf",
    "documents", ["pdf", "documents", "anthropic"],
    "Read, create, merge, split and fill PDF documents."),
  skill("skill-anthropic-docx", "Word / DOCX (Anthropic)", "📝", "anthropics/skills", "skills/docx",
    "documents", ["docx", "word", "documents", "anthropic"],
    "Create and edit Word documents with tracked changes and formatting."),
  skill("skill-anthropic-xlsx", "Excel / XLSX (Anthropic)", "📊", "anthropics/skills", "skills/xlsx",
    "documents", ["xlsx", "excel", "spreadsheet", "anthropic"],
    "Create and edit spreadsheets, formulas and charts."),
  skill("skill-anthropic-pptx", "PowerPoint / PPTX (Anthropic)", "🖥️", "anthropics/skills", "skills/pptx",
    "documents", ["pptx", "slides", "presentation", "anthropic"],
    "Create and edit slide decks."),
  skill("skill-anthropic-frontend-design", "Frontend Design (Anthropic)", "🎨", "anthropics/skills",
    "skills/frontend-design", "design", ["frontend", "ui", "design", "anthropic"],
    "Distinctive, production-grade frontend interfaces."),
  skill("skill-anthropic-mcp-builder", "MCP Builder (Anthropic)", "🔌", "anthropics/skills",
    "skills/mcp-builder", "development", ["mcp", "tools", "development", "anthropic"],
    "Build Model Context Protocol servers that expose tools to agents."),
  skill("skill-anthropic-skill-creator", "Skill Creator (Anthropic)", "🎒", "anthropics/skills",
    "skills/skill-creator", "development", ["skills", "authoring", "anthropic"],
    "Create and improve agent skills of your own."),
  skill("skill-anthropic-webapp-testing", "Webapp Testing (Anthropic)", "🧪", "anthropics/skills",
    "skills/webapp-testing", "development", ["testing", "playwright", "web", "anthropic"],
    "Test local web apps with Playwright: screenshots, logs, interactions."),
  skill("skill-anthropic-canvas-design", "Canvas Design (Anthropic)", "🖼️", "anthropics/skills",
    "skills/canvas-design", "design", ["poster", "art", "design", "anthropic"],
    "Posters and static visual art as PNG/PDF."),
  skill("skill-anthropic-brand-guidelines", "Brand Guidelines (Anthropic)", "🏷️", "anthropics/skills",
    "skills/brand-guidelines", "design", ["brand", "style", "anthropic"],
    "Apply consistent brand colors and typography to artifacts."),
  skill("skill-anthropic-doc-coauthoring", "Doc Co-authoring (Anthropic)", "✍️", "anthropics/skills",
    "skills/doc-coauthoring", "writing", ["writing", "docs", "anthropic"],
    "Structured co-authoring workflow for docs, specs and proposals."),
  skill("skill-anthropic-internal-comms", "Internal Comms (Anthropic)", "📣", "anthropics/skills",
    "skills/internal-comms", "writing", ["comms", "updates", "anthropic"],
    "Status reports, newsletters, FAQs and other internal writing."),
  skill("skill-openai-skills", "OpenAI Skills catalog", "🤖", "openai/skills", "",
    "catalog", ["openai", "codex", "catalog"],
    "OpenAI's skill catalog for Codex. Pick which skills to install."),
  skill("skill-superpowers", "Superpowers", "🦸", "obra/superpowers", "",
    "development", ["workflow", "tdd", "planning", "debugging"],
    "Agentic development workflow skills: brainstorming, TDD, debugging, plans."),
  skill("skill-claude-skills-alireza", "Claude Skills (alirezarezvani)", "🧰",
    "alirezarezvani/claude-skills", "", "catalog", ["catalog", "engineering", "marketing"],
    "Large community collection of Claude skills across many domains."),
  skill("skill-awesome-claude-skills-composio", "Awesome Claude Skills (ComposioHQ)", "⭐",
    "ComposioHQ/awesome-claude-skills", "", "catalog", ["catalog", "awesome"],
    "Curated awesome-list of Claude skills and resources."),
  skill("skill-scientific-skills", "Claude Scientific Skills", "🔬",
    "K-Dense-AI/claude-scientific-skills", "", "research", ["science", "research", "data"],
    "Scientific research skills: bioinformatics, cheminformatics, data analysis."),
  skill("skill-awesome-agent-skills", "Awesome Agent Skills (VoltAgent)", "⚡",
    "VoltAgent/awesome-agent-skills", "", "catalog", ["catalog", "awesome", "agents"],
    "Curated list of agent skills from many official and community sources."),
  skill("skill-claude-code-templates", "Claude Code Templates", "🧩",
    "davila7/claude-code-templates", "", "development", ["templates", "claude-code"],
    "Templates and components for configuring Claude Code projects."),
];

export const CONNECTOR_CATALOG = CONNECTORS.map((c) => ({
  id: `connector-${c.id}`, type: "connector", connectorId: c.id,
  name: c.name, icon: c.icon, category: "connectors",
  tags: ["connector", c.auth, ...c.actions], description: c.help,
  curated: true, builtin: true, source: "builtin",
  fields: c.fields, actions: c.actions, sensitiveActions: c.sensitive,
  instructions: c.fields.length
    ? `Open 🔌 Connectors and save: ${c.fields.join(", ")}. ${c.help}`
    : `No credentials needed. Open 🔌 Connectors to run it. ${c.help}`,
}));

export const MARKETPLACE_CATALOG = [...SKILL_CATALOG, ...CONNECTOR_CATALOG];

export const marketplaceEntry = (id) => MARKETPLACE_CATALOG.find((e) => e.id === id) || null;

export function searchMarketplace({ q = "", type = "" } = {}) {
  const needle = String(q || "").trim().toLowerCase();
  return MARKETPLACE_CATALOG.filter((e) => {
    if (type && type !== "all" && e.type !== type) return false;
    if (!needle) return true;
    const hay = [e.id, e.name, e.description, e.category, e.repo || "",
      ...(e.tags || [])].join(" ").toLowerCase();
    return needle.split(/\s+/).every((w) => hay.includes(w));
  });
}

// Annotate catalog rows with local state: skill installed? connector
// enabled (marked in marketplace) / connected (credentials saved)?
export function annotateMarketplace(items, store, installedSkills = []) {
  const enabled = new Set(store?.data?.marketplace?.enabledConnectors || []);
  return items.map((e) => {
    if (e.type === "skill") {
      const installed = installedSkills.some((s) => s.installed && s.source === e.repo &&
        (!e.subfolder || (s.subfolder || "") === e.subfolder));
      return { ...e, installed };
    }
    const conn = store?.data?.connectors?.[e.connectorId] || {};
    return { ...e, enabled: enabled.has(e.connectorId) || !!conn.connectedAt,
      connected: !!conn.connectedAt };
  });
}

// Mark a built-in connector enabled. Does not invent credentials: the
// connector stays "not connected" until fields are saved in Connectors.
export function enableConnector(store, entry) {
  store.data.marketplace ||= { enabledConnectors: [] };
  store.data.marketplace.enabledConnectors ||= [];
  if (!store.data.marketplace.enabledConnectors.includes(entry.connectorId)) {
    store.data.marketplace.enabledConnectors.push(entry.connectorId);
  }
  store.data.connectors[entry.connectorId] ||= { fields: {} };
  const connected = !!store.data.connectors[entry.connectorId].connectedAt;
  return { ok: true, type: "connector", id: entry.id, connectorId: entry.connectorId,
    enabled: true, connected, instructions: entry.instructions,
    nextStep: connected ? "Already connected — run it from 🔌 Connectors or /connector in chat."
      : "Finish setup in 🔌 Connectors, then run it there or with /connector in chat." };
}
