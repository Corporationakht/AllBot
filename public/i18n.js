(function () {
  const dictionaries = {
    en: {
      tagline: "One app, every AI you own",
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
      engineReady: "Ready", engineNotInstalled: "Not installed", engineInstalling: "Installing", engineHowTo: "How to install",
      engineInstallStopped: "Install stopped before it finished.", engineInstalledLog: "installed. Sign in by running it once.", engineNotFoundLog: "installed, but AllBot cannot find it yet. Restart AllBot.",
      enabled: "✅ Enabled", connected: "✅ Connected", curated: "curated",
      invite: "Invite", acceptInvite: "Accept invite",
      members: "Members", pendingInvites: "Pending invites",
      botVisibility: "Bot visibility (shared = whole team, private = owner/admin)",
    },
    id: {
      tagline: "Satu aplikasi, semua AI milikmu",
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
      engineReady: "Siap", engineNotInstalled: "Belum terpasang", engineInstalling: "Memasang", engineHowTo: "Cara pasang",
      engineInstallStopped: "Pemasangan berhenti sebelum selesai.", engineInstalledLog: "terpasang. Login dengan menjalankannya sekali.", engineNotFoundLog: "terpasang, tapi AllBot belum menemukannya. Mulai ulang AllBot.",
      enabled: "✅ Aktif", connected: "✅ Terhubung", curated: "kurasi",
      invite: "Undang", acceptInvite: "Terima undangan",
      members: "Anggota", pendingInvites: "Undangan menunggu",
      botVisibility: "Visibilitas bot (shared = seluruh tim, private = owner/admin)",
    },
    es: {
      tagline: "Una app, todas tus IA",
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
      engineReady: "Listo", engineNotInstalled: "No instalado", engineInstalling: "Instalando", engineHowTo: "Cómo instalar",
      engineInstallStopped: "La instalación se detuvo antes de terminar.", engineInstalledLog: "instalado. Inicia sesión ejecutándolo una vez.", engineNotFoundLog: "instalado, pero AllBot aún no lo encuentra. Reinicia AllBot.",
      enabled: "✅ Activado", connected: "✅ Conectado", curated: "curado",
      invite: "Invitar", acceptInvite: "Aceptar invitación",
      members: "Miembros", pendingInvites: "Invitaciones pendientes",
      botVisibility: "Visibilidad del bot (shared = todo el equipo, private = owner/admin)",
    },
    ja: {
      tagline: "1つのアプリで、あなたのAIすべて",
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
      engineReady: "準備完了", engineNotInstalled: "未インストール", engineInstalling: "インストール中", engineHowTo: "インストール方法",
      engineInstallStopped: "完了前にインストールが止まりました。", engineInstalledLog: "をインストールしました。一度実行してサインインしてください。", engineNotFoundLog: "をインストールしましたが、まだ見つかりません。AllBot を再起動してください。",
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
  } catch {}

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
    try { localStorage.setItem("allbot-language", lang); } catch {}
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
