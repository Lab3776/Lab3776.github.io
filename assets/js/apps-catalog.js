window.Lab3776Catalog = (function () {
  var APPS = [
    {
      id: "ai-model-power",
      category: "web",
      monogram: "AI",
      fallbackGlyph: "chart",
      accent: "web",
      name: { ja: "AIモデル戦闘力データベース", en: "AI Model Power Database" },
      badge: { ja: "Web DB", en: "Web DB" },
      shortDesc: {
        ja: "主要AIモデルの性能指標・APIコスト・コスパ・無料枠・ローカル実行可否を横断比較。",
        en: "Compare AI model power scores, API cost, value, free access, and local availability."
      },
      desc: {
        ja: "主要AIモデルの現在戦闘力（性能指標）・標準APIコスト・コスパ・無料利用・ローカル実行可否をひとつの表で横断比較できる公開データベース。ブラウザだけで即座に検索・並び替えできます。",
        en: "A public database for comparing current model power, standard API cost, cost-performance, free access, and local availability across major AI models in one searchable table."
      },
      metaTag: { ja: "ブラウザ完結・無料", en: "Browser-only" },
      primaryAction: {
        label: { ja: "データベースを開く", en: "Open Database" },
        href: "ai-model-power/",
        external: false
      },
      secondaryActions: [
        { label: { ja: "更新履歴を見る", en: "View History" }, href: "ai-model-power/history.html", external: false }
      ],
      legalLinks: []
    },
    {
      id: "hoshinerune",
      category: "web",
      monogram: "HN",
      fallbackGlyph: "island",
      accent: "web-game",
      name: { ja: "ほしねるね", en: "Hoshinerune" },
      badge: { ja: "Web 試作", en: "Prototype" },
      shortDesc: {
        ja: "動物たちの小さな島を神様視点で眺める箱庭ゲーム。雨・落雷・噴火でそっと干渉。",
        en: "A god-view miniature island sandbox with animal residents. Intervene with rain, lightning, and eruptions."
      },
      desc: {
        ja: "動物たちが暮らす小さな島を神様視点で眺める箱庭ゲーム（試作）。住民は自動で村を作り、文明を進めていきます。文字や数字は出しません。雨・落雷・噴火で干渉でき、ブラウザ内に自動保存されます。",
        en: "A miniature-garden game (prototype) where you watch a small island of animal residents build their village and advance civilization with no text or numbers. Intervene with rain, lightning, and eruptions. Progress is saved automatically in your browser."
      },
      metaTag: { ja: "ブラウザで即プレイ", en: "Play in browser" },
      primaryAction: {
        label: { ja: "遊ぶ（試作）", en: "Play (Prototype)" },
        href: "hoshinerune/",
        external: false
      },
      secondaryActions: [],
      legalLinks: []
    },
    {
      id: "uchiteria",
      category: "web",
      monogram: "UC",
      fallbackGlyph: "island",
      accent: "web-game",
      name: { ja: "うちてりあ", en: "Uchiteria" },
      badge: { ja: "Web 試作", en: "Prototype" },
      shortDesc: {
        ja: "島にテントを置いて家族を迎え、家を大きくしながら内装と着せ替えを整えるドールハウス箱庭ゲーム。",
        en: "A dollhouse miniature-garden game: pitch a tent, welcome a family, grow your home, and style interiors."
      },
      desc: {
        ja: "島にテントを置いて家族を迎え、家を大きくしながら内装と着せ替えを整えるドールハウス的な箱庭ゲーム（試作）。住人は自動で生活します。ブラウザ内に自動保存され、セーブの書き出し／読み込みにも対応しています。",
        en: "A dollhouse-style miniature-garden game (prototype) where you pitch a tent on an island, welcome a family, expand your home, and customize interiors and outfits. Residents live autonomously. Progress is saved automatically in your browser, with save export and import support."
      },
      metaTag: { ja: "ブラウザで即プレイ・書き出し/読込対応", en: "Play in browser · Save export/import" },
      primaryAction: {
        label: { ja: "遊ぶ（試作）", en: "Play (Prototype)" },
        href: "uchiteria/",
        external: false
      },
      secondaryActions: [],
      legalLinks: []
    },
    {
      id: "loveteri",
      category: "web",
      monogram: "LI",
      fallbackGlyph: "island",
      accent: "web-game",
      name: { ja: "らぶてり（ラブインテリア）", en: "Love Interior (Loveteri)" },
      badge: { ja: "Web 体験版", en: "Web demo" },
      shortDesc: {
        ja: "青い屋根のおうちと花いっぱいの庭で、模様替えと着せ替えを楽しもう。",
        en: "Decorate a blue-roofed cottage and its flower garden, then pick an outfit to match."
      },
      desc: {
        ja: "女の子をタップして試着室へ。髪型と服は各12種類、色はそれぞれ10色で、組み合わせは14,400通り。家具を選ぶと置けるマスが表示されます。白猫と一緒にお気に入りの一枚を撮ってみてください。配置と衣装はブラウザに自動保存されます。",
        en: "Tap the girl to try 12 hairstyles and 12 outfits in 10 colors each, for 14,400 combinations. Pick a furnishing to see where it fits, then take a photo with the white kitten. Your layout and look are saved in this browser. The game is in Japanese."
      },
      metaTag: { ja: "無料・ブラウザでプレイ", en: "Free · Play in browser" },
      primaryAction: {
        label: { ja: "無料で遊ぶ", en: "Play for free" },
        href: "loveteri/",
        external: false
      },
      secondaryActions: [],
      legalLinks: []
    },
    {
      id: "viewer3776win",
      category: "windows",
      monogram: "VW",
      icon: "assets/icons/viewer3776win.png",
      accent: "windows",
      name: { ja: "Viewer3776win", en: "Viewer3776win" },
      badge: { ja: "Windows", en: "Windows" },
      shortDesc: {
        ja: "画像・漫画アーカイブ・PDF・動画・音声・HTMLなどを単一EXEで瞬時に開く超軽量汎用ビューア。",
        en: "Ultra-lightweight standalone file viewer for images, comic archives, PDFs, media, HTML, and RTF."
      },
      desc: {
        ja: "Windows標準機能だけで構築された、超軽量で汎用性の高いファイルビューア。画像、PDF、動画、音声、HTML、RTFなど多種多様なフォーマットを単一の実行ファイルで瞬時に開くことができます。インストール不要で動作します。",
        en: "An ultra-lightweight, versatile file viewer built using standard Windows APIs. Instantly open images, PDFs, media, HTML, RTF, and more with a single standalone executable. No installation required."
      },
      metaTag: { ja: "ポータブル / Store", en: "Portable / Store" },
      repo: { owner: "Lab3776", name: "viewer3776win-downloads" },
      primaryAction: {
        label: { ja: "詳細を見る", en: "View Details" },
        href: "viewer3776win/",
        external: false
      },
      secondaryActions: [
        { label: { ja: "Microsoft Store", en: "Microsoft Store" }, href: "https://apps.microsoft.com/detail/9N3K90Q9X9L8", external: true },
        { label: { ja: "ダウンロード (.zip)", en: "Download (.zip)" }, href: "https://github.com/Lab3776/viewer3776win-downloads/releases", external: true, role: "download" },
        { label: { ja: "更新履歴", en: "Release Notes" }, href: "https://github.com/Lab3776/viewer3776win-downloads/releases", external: true, role: "release" }
      ],
      legalLinks: [
        { label: { ja: "プライバシーポリシー", en: "Privacy Policy" }, href: "viewer3776win/privacy-policy.html", external: false },
        { label: { ja: "OSS ライセンス", en: "OSS Licenses" }, href: "viewer3776win/oss-licenses.html", external: false }
      ]
    },
    {
      id: "monicon3776win",
      category: "windows",
      monogram: "MC",
      icon: "assets/icons/monicon3776win.png",
      accent: "windows",
      name: { ja: "MoniCon3776win", en: "MoniCon3776win" },
      badge: { ja: "Windows", en: "Windows" },
      shortDesc: {
        ja: "マルチモニターの輝度・コントラスト・入力ソース切替を一覧とホットキーで一括管理。",
        en: "Manage brightness, contrast, and input sources across multiple monitors with hotkeys."
      },
      desc: {
        ja: "マルチモニター環境での輝度やコントラスト、入力ソースの切り替えを直感的に行える管理ツール。複数のモニターを1つの画面で一括管理し、ホットキーによる瞬時の呼び出しに対応しています。",
        en: "An application that allows you to intuitively manage the brightness, contrast, and input sources of multiple monitors in a list, with instant hotkey access."
      },
      metaTag: { ja: "ポータブル (.zip)", en: "Portable (.zip)" },
      repo: { owner: "Lab3776", name: "MoniCon3776win-downloads" },
      primaryAction: {
        label: { ja: "詳細を見る", en: "View Details" },
        href: "monicon3776win/",
        external: false
      },
      secondaryActions: [
        { label: { ja: "ダウンロード (.zip)", en: "Download (.zip)" }, href: "https://github.com/Lab3776/MoniCon3776win-downloads/releases", external: true, role: "download" },
        { label: { ja: "更新履歴", en: "Release Notes" }, href: "https://github.com/Lab3776/MoniCon3776win-downloads/releases", external: true, role: "release" }
      ],
      legalLinks: [
        { label: { ja: "プライバシーポリシー", en: "Privacy Policy" }, href: "monicon3776win/privacy-policy.html", external: false },
        { label: { ja: "OSS ライセンス", en: "OSS Licenses" }, href: "monicon3776win/oss-licenses.html", external: false }
      ]
    },
    {
      id: "note3776win",
      category: "windows",
      monogram: "NT",
      icon: "assets/icons/note3776win.png",
      iconTransparent: true,
      accent: "windows",
      name: { ja: "Note3776win", en: "Note3776win" },
      badge: { ja: "Windows", en: "Windows" },
      shortDesc: {
        ja: "クリップボード自動収集・見やすいMarkdown装飾・表整形を備えた常駐テキストエディタ。",
        en: "Tray-friendly portable text editor with clipboard capture, Markdown styling, and table formatting."
      },
      desc: {
        ja: "Clipboard 自動収集、Markdown の見やすさ、常駐利用を重視した Windows 向けテキストエディタです。インストール不要で動作し、タブ付き編集、軽量な Markdown 装飾、表整形を 1 本にまとめています。",
        en: "A portable Windows text editor focused on clipboard capture, Markdown readability, and tray-friendly workflow. It combines tabbed editing, lightweight Markdown styling, and table formatting in a single standalone package."
      },
      metaTag: { ja: "ポータブル (.zip)", en: "Portable (.zip)" },
      repo: { owner: "Lab3776", name: "note3776win-downloads" },
      primaryAction: {
        label: { ja: "詳細を見る", en: "View Details" },
        href: "note3776win/",
        external: false
      },
      secondaryActions: [
        { label: { ja: "ダウンロード (.zip)", en: "Download (.zip)" }, href: "https://github.com/Lab3776/note3776win-downloads/releases", external: true, role: "download" },
        { label: { ja: "更新履歴", en: "Release Notes" }, href: "https://github.com/Lab3776/note3776win-downloads/releases", external: true, role: "release" }
      ],
      legalLinks: [
        { label: { ja: "プライバシーポリシー", en: "Privacy Policy" }, href: "note3776win/privacy-policy.html", external: false },
        { label: { ja: "OSS ライセンス", en: "OSS Licenses" }, href: "note3776win/oss-licenses.html", external: false }
      ]
    },
    {
      id: "sticker3776win",
      category: "windows",
      monogram: "SW",
      icon: "assets/icons/sticker3776win.png",
      iconTransparent: true,
      accent: "windows",
      name: { ja: "Sticker3776win", en: "Sticker3776win" },
      badge: { ja: "Windows", en: "Windows" },
      shortDesc: {
        ja: "ショートカットで瞬時に呼び出し、クリップボード経由で貼り付けられる常駐ステッカーアプリ。",
        en: "Resident Windows sticker picker launched via hotkey and pasted through clipboard."
      },
      desc: {
        ja: "よく使うステッカーや画像を素早く呼び出して貼り付けることができる、Windows 向け常駐型ステッカーアプリ。キーボードショートカットで瞬時に起動し、クリップボード経由で様々なアプリへシームレスに送信できます。",
        en: "A resident Windows sticker app that lets you quickly summon and paste your favorite stickers. Launch instantly with a keyboard shortcut and send seamlessly to any app via the clipboard."
      },
      metaTag: { ja: "ポータブル (.zip)", en: "Portable (.zip)" },
      repo: { owner: "Lab3776", name: "sticker3776win-downloads" },
      primaryAction: {
        label: { ja: "詳細を見る", en: "View Details" },
        href: "sticker3776win/",
        external: false
      },
      secondaryActions: [
        { label: { ja: "ダウンロード (.zip)", en: "Download (.zip)" }, href: "https://github.com/Lab3776/sticker3776win-downloads/releases", external: true, role: "download" },
        { label: { ja: "更新履歴", en: "Release Notes" }, href: "https://github.com/Lab3776/sticker3776win-downloads/releases", external: true, role: "release" }
      ],
      legalLinks: []
    },
    {
      id: "translayer3776",
      category: "android",
      monogram: "TL",
      icon: "assets/icons/translayer3776.png",
      accent: "android",
      name: { ja: "TransLayer 3776", en: "TransLayer 3776" },
      badge: { ja: "Android", en: "Android" },
      shortDesc: {
        ja: "画面上のテキストをリアルタイムAI翻訳してオーバーレイ表示。海外ゲーム・アプリに。",
        en: "Real-time AI screen translation displayed as an overlay for foreign games and apps."
      },
      desc: {
        ja: "画面上のテキストをリアルタイムでAI翻訳し、オーバーレイ表示する強力なアシスタントツール。海外ゲームのプレイや、外国語アプリの利用時に画面上の文字をそのまま翻訳して被せて表示します。",
        en: "A powerful assistant tool that translates on-screen text in real-time using AI and displays it as an overlay. Perfect for playing foreign games or using apps in other languages without losing context."
      },
      metaTag: { ja: "Google Play", en: "Google Play" },
      primaryAction: {
        label: { ja: "Google Play で取得", en: "Get on Google Play" },
        href: "https://play.google.com/store/apps/details?id=com.lab3776.translayer3776",
        external: true
      },
      secondaryActions: [],
      legalLinks: [
        { label: { ja: "プライバシーポリシー", en: "Privacy Policy" }, href: "translayer3776/privacy-policy.html", external: false },
        { label: { ja: "OSS ライセンス", en: "OSS Licenses" }, href: "translayer3776/oss-licenses.html", external: false }
      ]
    },
    {
      id: "qr3776",
      category: "android",
      monogram: "QR",
      icon: "assets/icons/qr3776.png",
      accent: "android",
      name: { ja: "QR3776", en: "QR3776" },
      badge: { ja: "Android", en: "Android" },
      shortDesc: {
        ja: "無駄を省いたシンプル＆高速QRコードリーダー。開いて迷わず即スキャン。",
        en: "Minimal, lightning-fast QR code scanner stripped of unnecessary clutter."
      },
      desc: {
        ja: "無駄を一切省いた、シンプルで高速なQRコードリーダー。必要な時にすぐに起動し、迷うことなく読み取ることができます。",
        en: "A simple, lightning-fast QR code reader stripped of all unnecessary features. Opens instantly when you need it, scanning without hesitation."
      },
      metaTag: { ja: "Google Play", en: "Google Play" },
      primaryAction: {
        label: { ja: "Google Play で取得", en: "Get on Google Play" },
        href: "https://play.google.com/store/apps/details?id=com.lab3776.qr3776",
        external: true
      },
      secondaryActions: [],
      legalLinks: [
        { label: { ja: "プライバシーポリシー", en: "Privacy Policy" }, href: "qr3776/privacy-policy.html", external: false },
        { label: { ja: "OSS ライセンス", en: "OSS Licenses" }, href: "qr3776/oss-licenses.html", external: false }
      ]
    },
    {
      id: "resizer3776",
      category: "android",
      monogram: "RS",
      icon: "assets/icons/resizer3776.png",
      accent: "android",
      name: { ja: "Resizer 3776", en: "Resizer 3776" },
      badge: { ja: "Android", en: "Android" },
      shortDesc: {
        ja: "画像リサイズに特化した軽量アプリ。SNS投稿前や容量節約を数タップで完了。",
        en: "Lightweight app dedicated to resizing images in a few taps for sharing or storage."
      },
      desc: {
        ja: "画像のリサイズだけに特化した軽量アプリ。SNSへのアップロード前や容量節約のために、数タップで素早くサイズを変更できます。",
        en: "A lightweight application dedicated solely to image resizing. Quickly change dimensions in a few taps before uploading to social media or to save space."
      },
      metaTag: { ja: "Google Play", en: "Google Play" },
      primaryAction: {
        label: { ja: "Google Play で取得", en: "Get on Google Play" },
        href: "https://play.google.com/store/apps/details?id=com.lab3776.resizer3776",
        external: true
      },
      secondaryActions: [],
      legalLinks: [
        { label: { ja: "プライバシーポリシー", en: "Privacy Policy" }, href: "resizer3776/privacy-policy.html", external: false },
        { label: { ja: "OSS ライセンス", en: "OSS Licenses" }, href: "resizer3776/oss-licenses.html", external: false }
      ]
    },
    {
      id: "sticker3776",
      category: "android",
      monogram: "ST",
      icon: "assets/icons/sticker3776.svg",
      accent: "android",
      name: { ja: "Sticker3776", en: "Sticker3776" },
      badge: { ja: "Android", en: "Android" },
      shortDesc: {
        ja: "クイック設定タイルから一瞬で起動し、よく使うステッカーをあらゆるアプリへ送信。",
        en: "Quick Settings sticker picker for instant sharing and copying into any app."
      },
      desc: {
        ja: "よく使うステッカーを最速で呼び出し、共有・コピーできるピッカーアプリ。クイック設定タイルから一瞬で起動し、どんなアプリへもスムーズにステッカーを送れます。",
        en: "A lightning-fast picker for your most used stickers. Launch instantly from the Quick Settings tile and share stickers effortlessly to any application."
      },
      metaTag: { ja: "Google Play", en: "Google Play" },
      primaryAction: {
        label: { ja: "Google Play で取得", en: "Get on Google Play" },
        href: "https://play.google.com/store/apps/details?id=com.lab3776.sticker3776",
        external: true
      },
      secondaryActions: [],
      legalLinks: [
        { label: { ja: "プライバシーポリシー", en: "Privacy Policy" }, href: "sticker3776/privacy-policy.html", external: false },
        { label: { ja: "OSS ライセンス", en: "OSS Licenses" }, href: "sticker3776/oss-licenses.html", external: false }
      ]
    }
  ];

  var CATEGORIES = [
    { id: "all", label: { ja: "すべて", en: "All" } },
    { id: "web", label: { ja: "Web", en: "Web" } },
    { id: "android", label: { ja: "Android", en: "Android" } },
    { id: "windows", label: { ja: "Windows", en: "Windows" } }
  ];

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function countByCategory(catId) {
    if (catId === "all") return APPS.length;
    return APPS.filter(function (a) { return a.category === catId; }).length;
  }

  function renderAppIcon(app, lang) {
    var UI = window.Lab3776UI;
    var cls = "app-icon " + app.accent;
    if (app.icon) {
      var kindCls = app.iconTransparent ? " is-transparent" : " is-fullbleed";
      var altText = app.name[lang] || app.name.en || app.id;
      return '<div class="' + cls + kindCls + '">' +
        '<img src="' + escapeHtml(app.icon) + '" alt="' + escapeHtml(altText) + '" loading="lazy" decoding="async">' +
      '</div>';
    }
    if (app.fallbackGlyph && UI) {
      return '<div class="' + cls + ' is-fallback" aria-hidden="true">' + UI.iconSvg(app.fallbackGlyph) + '</div>';
    }
    return '<div class="' + cls + ' is-fallback" aria-hidden="true">' + escapeHtml(app.monogram) + '</div>';
  }

  return {
    APPS: APPS,
    CATEGORIES: CATEGORIES,
    escapeHtml: escapeHtml,
    countByCategory: countByCategory,
    renderAppIcon: renderAppIcon
  };
})();
