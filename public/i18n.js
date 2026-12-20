/* AllBot i18n: en + id full for the main UI labels, es + ja for the main
   labels too (missing keys fall back to English). Static labels use
   data-i18n / data-i18n-placeholder / data-i18n-title in index.html;
   dynamic dialogs call AllBotI18n.t(key, fallback). Choice is saved in
   localStorage ("allbot-language") and applied on load. */
(function () {
  const dictionaries = {
    en: {
      tagline: "One app, every AI you own",
      loginTag: "One app, every AI you own. Sign in the friendly way to chat with your team.",
      signOutOther: "Sign out and use another account",
      searchBots: "Search bots  (Ctrl+K)",
      yourTeam: "Your AI team",
      customBot: "＋ Custom bot",
      templates: "🧩 Templates", groupChat: "👥 Group chat",
      searchHistory: "🔍 Search history", memory: "🧠 Memory",
      schedules: "⏰ Schedules", approvals: "✅ Approvals",
      connectors: "🔌 Connectors", browser: "🌐 Browser",
      computer: "🖥️ Computer", skills: "🎒 Skills",
      backupPush: "💾 Backup & push",
      marketplace: "🛍️ Marketplace", team: "👥 Team",
      language: "Language",
      aiAccountsBtn: "🔑 AI accounts & CLI status",
      shortcuts: "⌨️ Keyboard shortcuts",
      pickBot: "Pick a bot to start",
      messagePlaceholder: "Message your bot…",
      enterToSend: "Enter to send",
      aiAccounts: "🔑 AI accounts",
      aiAccountsSub: "Official CLIs sign in and run locally on this device. AllBot is only the bridge.",
      checkingEngines: "Checking engines…",
      refreshStatus: "↻ Refresh status",
      workspace: "📁 Workspace",
      workspaceHint: "Pick a bot to see its folder.",
      activity: "⚡ Activity", noTasks: "No tasks yet this session.",
      notifications: "🔔 Notifications", noNotifications: "No notifications.",
      markAllRead: "Mark all read",
      usageQuota: "📊 Usage & quota", loading: "Loading…",
      autoPick: "Chief auto-picks a freer engine over quota",
      sync: "🔄 Sync", botFiles: "📎 Bot files", noFiles: "No files yet.",
      terminal: ">_ Terminal (advanced)",
      close: "Close", cancel: "Cancel", saveBot: "Save bot",
      botFormHint: "Create your own bot. Chief can delegate matching tasks to it. Saved on this device.",
      name: "Name", botIcon: "Bot icon", emojiFallback: "Emoji (fallback)",
      taskInstructions: "Task / instructions", engineCli: "Engine / CLI",
      model: "Model", workspaceFolder: "Workspace folder",
      fallbackEngines: "Fallback engines (comma ids)",
      marketplaceTitle: "🛍️ Marketplace", teamTitle: "👥 Team",
      searchMarketplace: "Search skills & connectors…",
      all: "All", install: "Install", installed: "✅ Installed",
      enabled: "✅ Enabled", connected: "✅ Connected", curated: "curated",
      invite: "Invite", acceptInvite: "Accept invite",
      members: "Members", pendingInvites: "Pending invites",
      botVisibility: "Bot visibility (shared = whole team, private = owner/admin)",
    },
    id: {
      tagline: "Satu aplikasi, semua AI milikmu",
      loginTag: "Satu aplikasi, semua AI milikmu. Masuk dengan cara yang ramah untuk mengobrol dengan timmu.",
      signOutOther: "Keluar dan pakai akun lain",
      searchBots: "Cari bot  (Ctrl+K)",
      yourTeam: "Tim AI kamu",
      customBot: "＋ Bot khusus",
      templates: "🧩 Templat", groupChat: "👥 Obrolan grup",
      searchHistory: "🔍 Cari riwayat", memory: "🧠 Memori",
      schedules: "⏰ Jadwal", approvals: "✅ Persetujuan",
      connectors: "🔌 Konektor", browser: "🌐 Peramban",
      computer: "🖥️ Komputer", skills: "🎒 Skill",
      backupPush: "💾 Cadangan & push",
      marketplace: "🛍️ Marketplace", team: "👥 Tim",
      language: "Bahasa",
      aiAccountsBtn: "🔑 Akun AI & status CLI",
      shortcuts: "⌨️ Pintasan keyboard",
      pickBot: "Pilih bot untuk mulai",
      messagePlaceholder: "Kirim pesan ke botmu…",
      enterToSend: "Enter untuk kirim",
      aiAccounts: "🔑 Akun AI",
      aiAccountsSub: "CLI resmi masuk dan berjalan lokal di perangkat ini. AllBot hanya jembatannya.",
      checkingEngines: "Memeriksa engine…",
      refreshStatus: "↻ Perbarui status",
      workspace: "📁 Workspace",
      workspaceHint: "Pilih bot untuk melihat foldernya.",
      activity: "⚡ Aktivitas", noTasks: "Belum ada tugas di sesi ini.",
      notifications: "🔔 Notifikasi", noNotifications: "Tidak ada notifikasi.",
      markAllRead: "Tandai semua dibaca",
      usageQuota: "📊 Pemakaian & kuota", loading: "Memuat…",
      autoPick: "Chief otomatis memilih engine yang lebih longgar saat kuota lewat",
      sync: "🔄 Sinkronisasi", botFiles: "📎 File bot", noFiles: "Belum ada file.",
      terminal: ">_ Terminal (lanjutan)",
      close: "Tutup", cancel: "Batal", saveBot: "Simpan bot",
      botFormHint: "Buat botmu sendiri. Chief bisa mendelegasikan tugas yang cocok ke bot ini. Tersimpan di perangkat ini.",
      name: "Nama", botIcon: "Ikon bot", emojiFallback: "Emoji (cadangan)",
      taskInstructions: "Tugas / instruksi", engineCli: "Engine / CLI",
      model: "Model", workspaceFolder: "Folder workspace",
      fallbackEngines: "Engine cadangan (id, pisah koma)",
      marketplaceTitle: "🛍️ Marketplace", teamTitle: "👥 Tim",
      searchMarketplace: "Cari skill & konektor…",
      all: "Semua", install: "Pasang", installed: "✅ Terpasang",
      enabled: "✅ Aktif", connected: "✅ Terhubung", curated: "kurasi",
      invite: "Undang", acceptInvite: "Terima undangan",
      members: "Anggota", pendingInvites: "Undangan menunggu",
      botVisibility: "Visibilitas bot (shared = seluruh tim, private = owner/admin)",
    },
    es: {
      tagline: "Una app, todas tus IA",
      loginTag: "Una app, todas tus IA. Inicia sesión de forma sencilla para chatear con tu equipo.",
      signOutOther: "Cerrar sesión y usar otra cuenta",
      searchBots: "Buscar bots  (Ctrl+K)",
      yourTeam: "Tu equipo de IA",
      customBot: "＋ Bot personalizado",
      templates: "🧩 Plantillas", groupChat: "👥 Chat grupal",
      searchHistory: "🔍 Buscar historial", memory: "🧠 Memoria",
      schedules: "⏰ Programaciones", approvals: "✅ Aprobaciones",
      connectors: "🔌 Conectores", browser: "🌐 Navegador",
      computer: "🖥️ Computadora", skills: "🎒 Habilidades",
      backupPush: "💾 Copia y push",
      marketplace: "🛍️ Marketplace", team: "👥 Equipo",
      language: "Idioma",
      aiAccountsBtn: "🔑 Cuentas de IA y estado CLI",
      shortcuts: "⌨️ Atajos de teclado",
      pickBot: "Elige un bot para empezar",
      messagePlaceholder: "Escribe a tu bot…",
      enterToSend: "Enter para enviar",
      aiAccounts: "🔑 Cuentas de IA",
      aiAccountsSub: "Los CLI oficiales inician sesión y se ejecutan localmente en este dispositivo. AllBot es solo el puente.",
      checkingEngines: "Comprobando motores…",
      refreshStatus: "↻ Actualizar estado",
      workspace: "📁 Workspace",
      workspaceHint: "Elige un bot para ver su carpeta.",
      activity: "⚡ Actividad", noTasks: "Sin tareas en esta sesión.",
      notifications: "🔔 Notificaciones", noNotifications: "Sin notificaciones.",
      markAllRead: "Marcar todo leído",
      usageQuota: "📊 Uso y cuota", loading: "Cargando…",
      autoPick: "Chief elige un motor más libre al superar la cuota",
      sync: "🔄 Sincronización", botFiles: "📎 Archivos del bot", noFiles: "Sin archivos.",
      terminal: ">_ Terminal (avanzado)",
      close: "Cerrar", cancel: "Cancelar", saveBot: "Guardar bot",
      marketplaceTitle: "🛍️ Marketplace", teamTitle: "👥 Equipo",
      searchMarketplace: "Buscar habilidades y conectores…",
      all: "Todo", install: "Instalar", installed: "✅ Instalado",
      enabled: "✅ Activado", connected: "✅ Conectado", curated: "curado",
      invite: "Invitar", acceptInvite: "Aceptar invitación",
      members: "Miembros", pendingInvites: "Invitaciones pendientes",
      botVisibility: "Visibilidad del bot (shared = todo el equipo, private = owner/admin)",
    },
    ja: {
      tagline: "1つのアプリで、あなたのAIすべて",
      loginTag: "1つのアプリで、あなたのAIすべて。手軽にサインインしてチームとチャットしましょう。",
      signOutOther: "サインアウトして別のアカウントを使う",
      searchBots: "ボットを検索  (Ctrl+K)",
      yourTeam: "あなたのAIチーム",
      customBot: "＋ カスタムボット",
      templates: "🧩 テンプレート", groupChat: "👥 グループチャット",
      searchHistory: "🔍 履歴を検索", memory: "🧠 メモリ",
      schedules: "⏰ スケジュール", approvals: "✅ 承認",
      connectors: "🔌 コネクタ", browser: "🌐 ブラウザ",
      computer: "🖥️ コンピュータ", skills: "🎒 スキル",
      backupPush: "💾 バックアップとプッシュ",
      marketplace: "🛍️ マーケットプレイス", team: "👥 チーム",
      language: "言語",
      aiAccountsBtn: "🔑 AIアカウントとCLIの状態",
      shortcuts: "⌨️ キーボードショートカット",
      pickBot: "ボットを選んで開始",
      messagePlaceholder: "ボットにメッセージ…",
      enterToSend: "Enterで送信",
      aiAccounts: "🔑 AIアカウント",
      aiAccountsSub: "公式CLIがこのデバイスでローカルにサインインして実行されます。AllBotは橋渡しだけです。",
      checkingEngines: "エンジンを確認中…",
      refreshStatus: "↻ 状態を更新",
      workspace: "📁 ワークスペース",
      workspaceHint: "ボットを選ぶとフォルダが表示されます。",
      activity: "⚡ アクティビティ", noTasks: "このセッションのタスクはまだありません。",
      notifications: "🔔 通知", noNotifications: "通知はありません。",
      markAllRead: "すべて既読にする",
      usageQuota: "📊 使用量とクォータ", loading: "読み込み中…",
      autoPick: "クォータ超過時にChiefが空きエンジンを自動選択",
      sync: "🔄 同期", botFiles: "📎 ボットのファイル", noFiles: "ファイルはまだありません。",
      terminal: ">_ ターミナル（上級者向け）",
      close: "閉じる", cancel: "キャンセル", saveBot: "ボットを保存",
      marketplaceTitle: "🛍️ マーケットプレイス", teamTitle: "👥 チーム",
      searchMarketplace: "スキルとコネクタを検索…",
      all: "すべて", install: "インストール", installed: "✅ インストール済み",
      enabled: "✅ 有効", connected: "✅ 接続済み", curated: "厳選",
      invite: "招待", acceptInvite: "招待を受け入れる",
      members: "メンバー", pendingInvites: "保留中の招待",
      botVisibility: "ボットの公開範囲（shared = チーム全員、private = owner/admin）",
    },
  };
  const LANGUAGES = Object.keys(dictionaries);
  let current = "en";
  try {
    const saved = typeof localStorage !== "undefined" && localStorage.getItem("allbot-language");
    if (LANGUAGES.includes(saved)) current = saved;
    else if (typeof navigator !== "undefined") {
      const nav = String(navigator.language || "").slice(0, 2).toLowerCase();
      if (LANGUAGES.includes(nav)) current = nav;
    }
  } catch { /* storage unavailable */ }

  const t = (key, fallback) =>
    dictionaries[current]?.[key] ?? dictionaries.en[key] ?? fallback ?? key;

  function apply(root) {
    const scope = root || (typeof document !== "undefined" ? document : null);
    if (!scope) return;
    scope.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = t(el.dataset.i18n, el.textContent);
    });
    scope.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      el.placeholder = t(el.dataset.i18nPlaceholder, el.placeholder);
    });
    scope.querySelectorAll("[data-i18n-title]").forEach((el) => {
      const label = t(el.dataset.i18nTitle, el.title);
      el.title = label;
      if (el.getAttribute("aria-label")) el.setAttribute("aria-label", label);
    });
    if (typeof document !== "undefined") {
      document.documentElement.lang = current;
      const select = document.querySelector("#languageSelect");
      if (select) select.value = current;
    }
  }

  function setLanguage(lang) {
    if (!LANGUAGES.includes(lang)) return current;
    current = lang;
    try { localStorage.setItem("allbot-language", lang); } catch { /* ignore */ }
    apply();
    return current;
  }

  const api = { dictionaries, languages: LANGUAGES, t, apply, setLanguage,
    getLanguage: () => current };
  if (typeof window !== "undefined") window.AllBotI18n = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;

  if (typeof document !== "undefined") {
    const init = () => {
      apply();
      const select = document.querySelector("#languageSelect");
      if (select && !select.dataset.i18nBound) {
        select.dataset.i18nBound = "1";
        select.addEventListener("change", () => setLanguage(select.value));
      }
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", init);
    } else init();
  }
})();
