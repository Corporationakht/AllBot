# AllBot landing page (`site/`)

Static, self-contained landing page — plain HTML/CSS/JS, no build step,
no external CDN/fonts/trackers. Assets in `site/assets/` are copies of
`brand/allbot-logo.png`, `docs/assets/allbot-ui.svg`, and the Chief /
Research bot icons from `public/bots/` (refresh the copies if the
masters change).

Preview locally:

```sh
python3 -m http.server 8000 --directory site
# or: npx serve site
```

Deploy: `.github/workflows/pages.yml` publishes this folder to GitHub
Pages on every push to `main` that touches `site/`. One-time owner
setup: repo **Settings → Pages → Source: GitHub Actions**. Expected URL:
<https://corporationakht.github.io/AllBot/>

Content rules: keep claims honest and in sync with `docs/FEATURES.md`
and `docs/DOWNLOAD.md` (beta status, no signed installers yet, limits).
