# Contributing

Thanks for helping AllBot grow.

- **New engine?** Add it to `src/engines.mjs` with its official headless
  command and sign-in method, and document it in `docs/ENGINES.md` with a
  link to the vendor docs. Only official CLIs/APIs — no token scraping.
- **Tests:** `npm test` must pass. Add a test for new behavior.
- **Style:** Node stdlib only in the server; keep the UI dependency-free.
- Small, focused pull requests with a clear description.
