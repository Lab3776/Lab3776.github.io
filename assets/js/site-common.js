window.Lab3776UI = (function () {
  var THEME_KEY = "lab3776_theme";
  var LANG_KEY = "lab3776_lang";

  function systemTheme() {
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function getSavedTheme() {
    var saved = localStorage.getItem(THEME_KEY);
    return (saved === "dark" || saved === "light") ? saved : null;
  }

  function getEffectiveTheme() {
    return getSavedTheme() || systemTheme();
  }

  function applyTheme(theme) {
    if (theme === "dark" || theme === "light") {
      document.documentElement.setAttribute("data-theme", theme);
      localStorage.setItem(THEME_KEY, theme);
    } else {
      document.documentElement.removeAttribute("data-theme");
      localStorage.removeItem(THEME_KEY);
    }
  }

  function initThemeFromStorage() {
    var saved = getSavedTheme();
    if (saved) {
      document.documentElement.setAttribute("data-theme", saved);
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  }

  function toggleTheme() {
    var next = getEffectiveTheme() === "dark" ? "light" : "dark";
    applyTheme(next);
    return next;
  }

  function getLang() {
    var saved = localStorage.getItem(LANG_KEY);
    if (saved === "ja" || saved === "en") return saved;
    return navigator.language && navigator.language.toLowerCase().indexOf("ja") === 0 ? "ja" : "en";
  }

  function setLang(lang) {
    localStorage.setItem(LANG_KEY, lang);
    document.documentElement.lang = lang;
  }

  function iconSvg(name) {
    switch (name) {
      case "search":
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
      case "sun":
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
      case "moon":
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"/></svg>';
      case "chevron":
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
      case "back":
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5"/><path d="m11 6-6 6 6 6"/></svg>';
      case "download":
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/></svg>';
      case "external":
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 5h5v5"/><path d="M10 14 19 5"/><path d="M19 14v5H5V5h5"/></svg>';
      case "x":
        return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.244 2H21.5l-7.117 8.134L22.75 22h-6.553l-5.13-7.12L4.84 22H1.58l7.61-8.7L1.25 2h6.72l4.636 6.443L18.244 2Zm-1.141 18h1.804L6.99 3.896H5.055L17.103 20Z"/></svg>';
      case "chart":
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19h16"/><path d="M7 15v-4"/><path d="M12 15V7"/><path d="M17 15v-6"/></svg>';
      case "island":
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17c2.5-2.5 5.5-3.5 9-3.5s6.5 1 9 3.5"/><path d="M12 13.5V8"/><path d="M12 8c0-2 1.8-3.5 4-3.5-1 1.6-1.2 3-1.2 4.2"/><path d="M12 8c0-2-1.8-3.5-4-3.5 1 1.6 1.2 3 1.2 4.2"/><circle cx="18" cy="6" r="1.2" fill="currentColor" stroke="none"/></svg>';
      default:
        return "";
    }
  }

  function updateThemeButton(btn) {
    if (!btn) return;
    var effective = getEffectiveTheme();
    btn.innerHTML = iconSvg(effective === "dark" ? "sun" : "moon");
    btn.title = effective === "dark" ? "Switch to light mode" : "Switch to dark mode";
  }

  function initDetailPage(options) {
    initThemeFromStorage();

    var langBtn = document.getElementById("langToggle");
    var themeBtn = document.getElementById("themeToggle");
    var xIcon = document.getElementById("xIcon");
    if (xIcon) xIcon.innerHTML = iconSvg("x");

    var backIcon = document.getElementById("backIcon");
    if (backIcon) backIcon.innerHTML = iconSvg("back");

    var elements = document.querySelectorAll("[data-en][data-ja]");
    var currentLang = getLang();
    var currentSummary = { title: "", items: [] };

    function renderLanguage(lang) {
      setLang(lang);
      for (var i = 0; i < elements.length; i++) {
        elements[i].textContent = elements[i].getAttribute("data-" + lang);
      }
      if (langBtn) {
        langBtn.textContent = lang === "ja" ? "EN" : "JA";
      }
      var dateNodes = document.querySelectorAll("[data-iso-date]");
      for (var j = 0; j < dateNodes.length; j++) {
        if (dateNodes[j].dataset.isoDate && window.Lab3776ReleaseFeed) {
          dateNodes[j].textContent = window.Lab3776ReleaseFeed.formatPublishedDate(dateNodes[j].dataset.isoDate, lang);
        }
      }
      if (currentSummary.title || currentSummary.items.length > 0) {
        renderReleaseSummary(currentSummary);
      }
    }

    function normalizeSummary(release) {
      var title = release.title || release.tagName || (currentLang === "ja" ? "最新リリース" : "Latest Release");
      var items = Array.isArray(release.summaryItems) ? release.summaryItems.slice() : [];
      if (items.length > 0) {
        var first = items[0].replace(/\s+/g, " ").trim();
        var normTitle = title.replace(/\s+/g, " ").trim();
        if (first === normTitle) items.shift();
      }
      return { title: title, items: items };
    }

    function renderReleaseSummary(summary) {
      currentSummary = {
        title: summary.title || "",
        items: Array.isArray(summary.items) ? summary.items.slice() : []
      };
      var listEl = document.getElementById("releaseSummaryList");
      if (!listEl) return;
      listEl.innerHTML = "";

      var box = document.createElement("div");
      box.className = "summary-item";

      var heading = document.createElement("strong");
      heading.textContent = currentSummary.title || (currentLang === "ja" ? "最新リリース" : "Latest Release");
      box.appendChild(heading);

      if (currentSummary.items.length > 0) {
        var ul = document.createElement("ul");
        ul.className = "summary-bullets";
        for (var i = 0; i < currentSummary.items.length; i++) {
          var li = document.createElement("li");
          li.textContent = currentSummary.items[i];
          ul.appendChild(li);
        }
        box.appendChild(ul);
      } else {
        var span = document.createElement("span");
        span.textContent = currentLang === "ja"
          ? "更新内容は Release ページで確認してください。"
          : "See the Release page for the full update notes.";
        box.appendChild(span);
      }
      listEl.appendChild(box);
    }

    async function loadRelease() {
      if (!options || !options.repo || !window.Lab3776ReleaseFeed) return;
      try {
        var release = await window.Lab3776ReleaseFeed.fetchLatestRelease({
          owner: options.owner || "Lab3776",
          repo: options.repo,
          summaryCount: options.summaryCount || 5
        });

        var versionNodes = document.querySelectorAll("[data-release-version], [data-release-tag]");
        for (var i = 0; i < versionNodes.length; i++) {
          versionNodes[i].textContent = release.tagName || release.title || "Latest";
          versionNodes[i].classList.remove("loading");
        }

        var dateNodes = document.querySelectorAll("[data-release-date], [data-release-updated]");
        for (var j = 0; j < dateNodes.length; j++) {
          dateNodes[j].dataset.isoDate = release.publishedAt || "";
          dateNodes[j].textContent = window.Lab3776ReleaseFeed.formatPublishedDate(release.publishedAt, currentLang);
          dateNodes[j].classList.remove("loading");
        }

        var dlLink = document.querySelector("[data-download-link]");
        if (dlLink && release.asset && release.asset.browser_download_url) {
          dlLink.href = release.asset.browser_download_url;
        }

        var pkgNode = document.querySelector("[data-release-package]");
        if (pkgNode && release.asset && release.asset.name) {
          pkgNode.textContent = release.asset.name;
          pkgNode.classList.remove("loading");
        }

        var relLinks = document.querySelectorAll("[data-release-link], [data-release-link-secondary]");
        for (var k = 0; k < relLinks.length; k++) {
          if (release.htmlUrl) {
            relLinks[k].href = release.htmlUrl.replace(/\/tag\/[^/]+$/, "");
          }
        }

        renderReleaseSummary(normalizeSummary(release));
      } catch (err) {
        var pkg = document.querySelector("[data-release-package]");
        if (pkg) {
          pkg.textContent = currentLang === "ja" ? "Release ページから取得" : "See Release page";
          pkg.classList.remove("loading");
        }
        var fb = document.getElementById("releaseFallback");
        if (fb) fb.hidden = false;
        renderReleaseSummary({
          title: currentLang === "ja" ? "更新内容" : "Release Notes",
          items: [
            currentLang === "ja"
              ? "GitHub からの取得に失敗しました。Release ページから最新版を確認してください。"
              : "Automatic fetch failed. Please check the GitHub Releases page."
          ]
        });
      }
    }

    if (themeBtn) {
      updateThemeButton(themeBtn);
      themeBtn.addEventListener("click", function () {
        toggleTheme();
        updateThemeButton(themeBtn);
      });
    }

    if (langBtn) {
      langBtn.addEventListener("click", function () {
        currentLang = currentLang === "ja" ? "en" : "ja";
        renderLanguage(currentLang);
      });
    }

    renderLanguage(currentLang);
    loadRelease();
  }

  return {
    initThemeFromStorage: initThemeFromStorage,
    getEffectiveTheme: getEffectiveTheme,
    toggleTheme: toggleTheme,
    updateThemeButton: updateThemeButton,
    getLang: getLang,
    setLang: setLang,
    iconSvg: iconSvg,
    initDetailPage: initDetailPage
  };
})();
