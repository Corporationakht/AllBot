// Chief delegation: when the user talks to Chief, Chief may hand sub-tasks
// to the other bots (Research + any custom bots), run each on its own
// engine, then combine the results into one Chief answer.
//
// Safety rails:
// - Delegated bots run directly (no further delegation), so loops are
//   impossible by construction.
// - At most MAX_SUBTASKS sub-tasks per Chief message.
// - Chief itself is never a delegation target.

export const MAX_SUBTASKS = 3;

const RESEARCH_HINTS = [
  "research", "riset", "fact", "fakta", "cek fakta", "fact-check", "verify",
  "verifikasi", "source", "sumber", "compare", "bandingkan", "perbandingan",
  "latest", "terbaru", "news", "berita", "price", "harga", "search", "cari",
  "find out", "investigate", "selidiki", "survey", "survei", "data",
  "statistics", "statistik", "who is", "siapa", "when did", "kapan",
];

const words = (s) =>
  new Set(String(s || "").toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((w) => w.length > 3));

// Decide which bots Chief should delegate to for this message.
// Returns [{ bot, task }] — possibly empty (Chief answers alone).
export function planDelegation(chief, bots, message) {
  const others = bots.filter((b) => b.id !== chief.id);
  if (!others.length) return [];
  const text = ` ${String(message).toLowerCase()} `;
  const picked = new Map();

  for (const bot of others) {
    // Explicit mention: "@Research …" or "ask Research to …"
    const name = bot.name.toLowerCase();
    if (text.includes(`@${name}`) || text.includes(`ask ${name}`) ||
        text.includes(`minta ${name}`) || text.includes(`tanya ${name}`)) {
      picked.set(bot.id, { bot, task: message, reason: `You asked ${bot.name} directly` });
    }
  }

  // Research-style requests go to the Research bot when it exists.
  const research = others.find((b) => b.id === "research" || /research|riset/i.test(b.name));
  if (research && !picked.has(research.id) &&
      RESEARCH_HINTS.some((h) => text.includes(h))) {
    picked.set(research.id, {
      bot: research,
      task: `Research this and report verified facts with sources, separating facts from guesses: ${message}`,
      reason: "Research / fact-checking",
    });
  }

  // Custom bots whose role clearly matches the request.
  const msgWords = words(message);
  for (const bot of others) {
    if (picked.has(bot.id) || picked.size >= MAX_SUBTASKS) continue;
    const roleWords = words(`${bot.name} ${bot.role}`);
    const overlap = [...roleWords].filter((w) => msgWords.has(w)).length;
    if (overlap >= 2) {
      picked.set(bot.id, {
        bot,
        task: `Handle your part of this request (${bot.role || bot.name}): ${message}`,
        reason: `Matches ${bot.name}'s role`,
      });
    }
  }

  return [...picked.values()].slice(0, MAX_SUBTASKS);
}

// Run a Chief turn: delegate first (emitting progress events), then let
// Chief synthesize one combined answer. `run(bot, prompt, onChunk)` runs a
// single bot turn; `emit(event)` streams UI events.
export async function runChiefTurn({ chief, bots, message, history, run, emit, buildPrompt }) {
  const plan = planDelegation(chief, bots, message);
  if (!plan.length) {
    return run(chief, buildPrompt(chief, history, message));
  }

  const results = await Promise.all(plan.map(async ({ bot, task, reason }) => {
    emit({ type: "delegation", status: "started", botId: bot.id, botName: bot.name,
      emoji: bot.emoji || "🤖", icon: bot.icon, task, reason });
    try {
      const text = await run(bot, buildPrompt(bot, [], task), { delegated: true });
      emit({ type: "delegation", status: "done", botId: bot.id, botName: bot.name,
        emoji: bot.emoji || "🤖", icon: bot.icon, task, reason });
      return { bot, task, text, ok: true };
    } catch (e) {
      emit({ type: "delegation", status: "error", botId: bot.id, botName: bot.name,
        emoji: bot.emoji || "🤖", icon: bot.icon, task, reason, error: e.message });
      return { bot, task, text: `(failed: ${e.message})`, ok: false };
    }
  }));

  const report = results
    .map((r) => `### ${r.bot.name} — ${r.ok ? "done" : "failed"}\nTask: ${r.task}\nResult:\n${r.text}`)
    .join("\n\n");
  const synthesis = [
    buildPrompt(chief, history, message),
    "",
    "You delegated sub-tasks to your team and they reported back below.",
    "Combine their results into ONE clear answer for the user. Credit each bot",
    "briefly (e.g. \"Research found…\"), flag anything unverified or failed,",
    "and end with the concrete next step. Do not invent facts beyond the reports.",
    "",
    report,
  ].join("\n");
  return run(chief, synthesis);
}
