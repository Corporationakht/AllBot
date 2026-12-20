# Login langganan lokal di APK (eksperimental, risiko tinggi)

> **Status: eksperimental dan bukan jalur yang didukung.** Jalur utama
> AllBot adalah server + web/PWA dengan CLI resmi login lokal di mesin
> pengguna ([ARCHITECTURE.md](ARCHITECTURE.md),
> [ENGINES.md](ENGINES.md)); untuk APK, arah yang lebih aman adalah CLI
> resmi di terminal lokal HP ([TERMINAL-LOKAL.md](TERMINAL-LOKAL.md)).
> Halaman ini mendokumentasikan jalur lama yang dipertahankan sebagai
> eksperimen opt-in. Kontribusi baru tidak boleh memperluas jalur ini —
> aturan proyek hanya CLI/API resmi, lihat
> [CONTRIBUTING.md](../CONTRIBUTING.md#official-clisapis-only).

Sejak APK 0.3.0, AllBot Android punya layar **🔑 Akun AI**: pengguna
memencet **Hubungkan ChatGPT/Gemini/Claude/Grok/Copilot/Muse**, login di
situs resmi provider lewat browser HP-nya sendiri, lalu token akses +
refresh tersimpan **terenkripsi Android KeyStore hanya di HP itu**.
Chat jalan langsung dari HP memakai langganan pengguna sendiri. Token
tidak pernah dikirim ke server AllBot, VPS pemilik proyek, atau pihak
lain. Pengguna lain yang menginstall AllBot login dengan akunnya sendiri
dan tidak bisa mengakses akun siapa pun. **Putuskan** menghapus token
dari HP.

Bot diarahkan ke akun langganan lewat mode bot
`Langganan ChatGPT/Claude/Gemini/Copilot/Grok/Muse (login lokal)`
(tahan lama nama bot → Jalur engine). Model bisa diisi bebas.

## ⚠️ Risiko — baca sebelum login

Tidak ada provider di bawah ini yang membuka jalur resmi bagi aplikasi
pihak ketiga untuk memakai token langganan konsumen. AllBot memakai
jalur login + `client_id` publik milik CLI resmi masing-masing provider
(Codex, Claude Code, Antigravity, VS Code Copilot Chat, Grok CLI,
Muse CLI). Provider dapat menganggapnya pelanggaran ketentuan layanan
dan membatasi atau mensuspend akun. Aplikasi menampilkan peringatan ini
dan meminta persetujuan eksplisit sebelum setiap login (opt-in).

- **Claude (Anthropic) paling berisiko**: sejak 2026 Anthropic melarang
  token langganan di tool pihak ketiga dan menegakkannya di server.
- **Muse (Meta) eksperimental**: kredensial langganan dibatasi ke
  Muse Code; penegakan 403 sudah dilaporkan.
- Jalur aman yang resmi tetap ada: API key milik sendiri (mode API
  langsung) atau CLI resmi di server/mesin sendiri (mode server).

## Provider

| Provider | Login | Chat (streaming) | Refresh | Status |
|---|---|---|---|---|
| ChatGPT/Codex | OAuth PKCE, callback `localhost:1455` | `chatgpt.com/backend-api/codex/responses` | refresh_token | tidak resmi |
| Claude | OAuth PKCE, callback `localhost:54545` | `api.anthropic.com/v1/messages?beta=true`, Bearer + beta OAuth | refresh_token (JSON) | tidak resmi, risiko tinggi |
| Gemini/Antigravity | Google OAuth PKCE, callback `localhost:51121` | `cloudcode-pa.googleapis.com/v1internal:streamGenerateContent` | refresh_token | tidak resmi |
| Muse | Device code GitHub | tukar `copilot_internal/v2/token` → `api.githubcopilot.com/chat/completions` | tukar ulang token | device flow resmi, inference tidak resmi |
| Grok/xAI | Device code `auth.x.ai` | `cli-chat-proxy.grok.com/v1/chat/completions` | refresh_token | tidak resmi |
| Meta Muse | Device code `auth.meta.com` | mint key `api.meta.ai/muse-code/key` → `api.meta.ai/v1/chat/completions` | mint ulang | eksperimental, risiko tinggi |

Detail per provider (endpoint, client_id publik, scope, header) ada di
`android/.../SubAuth.java` dan `SubChat.java`. Konstanta ini bisa
berubah sewaktu-waktu oleh provider; bila login/chat mulai gagal,
perbarui dari sumber di bawah.

## Sumber (riset Des 2026)

- Codex OAuth + backend: repo resmi Codex dan
  <https://github.com/router-for-me/CLIProxyAPI> (MIT),
  <https://github.com/ks1686/peaproxy/blob/HEAD/docs/OAUTH.md>
- Claude Code OAuth: konstanta CLI publik, dirangkum di
  <https://github.com/janiorvalle/hop/blob/HEAD/docs/spike-claude-pkce.md>
  dan peaproxy OAUTH.md di atas.
- Antigravity OAuth + Cloud Code internal: CLIProxyAPI
  `internal/auth/antigravity`,
  <https://raw.githubusercontent.com/zeklop/opencode-antigravity-auth/HEAD/docs/ANTIGRAVITY_API_SPEC.md>
- Copilot device flow resmi GitHub:
  <https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app>;
  token internal + chat: peaproxy OAUTH.md.
- Grok device OAuth + CLI proxy:
  <https://github.com/madappgang/claudish/blob/HEAD/ai-docs/reports/grok-subscription/protocol-spec.md>
- Muse device login + mint key: CLIProxyAPI `internal/auth/meta`,
  <https://github.com/evangit2/muse-sub-proxy>; Model API resmi
  <https://dev.meta.ai/docs/coding-agents>
- Risiko ToS langganan pihak ketiga:
  <https://github.com/ivan-magda/swift-claw/blob/HEAD/docs/research/chatgpt-subscription-auth-provider-abstraction-2026-07-05.md>

Belum teruji login live di semua provider dari APK (butuh akun langganan
masing-masing); alur dibangun dari sumber publik di atas dan logika
PKCE/device/token teruji unit di VM. Laporkan provider yang gagal
beserta pesan errornya.
