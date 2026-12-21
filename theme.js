(() => {
  const THEME_STORAGE_KEY = "lotto-theme";
  const themeToggleBtn = document.getElementById("themeToggle");
  const themeLabelEl = document.getElementById("themeLabel");

  function getCurrentTheme() {
    return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  }

  function applyTheme(theme, persist = false) {
    const nextTheme = theme === "dark" ? "dark" : "light";
    const isDark = nextTheme === "dark";
    document.documentElement.setAttribute("data-theme", nextTheme);
    if (themeToggleBtn) {
      themeToggleBtn.setAttribute("aria-checked", String(isDark));
      themeToggleBtn.setAttribute(
        "aria-label",
        isDark ? "라이트 모드로 전환" : "다크 모드로 전환"
      );
    }
    if (themeLabelEl) {
      themeLabelEl.textContent = isDark ? "다크" : "라이트";
    }
    if (persist) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
      } catch {
        // 저장소 접근이 차단된 환경에서는 현재 세션에만 적용
      }
    }
  }

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", () => {
      const next = getCurrentTheme() === "dark" ? "light" : "dark";
      applyTheme(next, true);
    });
  }

  if (window.matchMedia) {
    const colorSchemeQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleSystemThemeChange = (event) => {
      try {
        const saved = localStorage.getItem(THEME_STORAGE_KEY);
        if (saved === "dark" || saved === "light") return;
      } catch {
        return;
      }
      applyTheme(event.matches ? "dark" : "light", false);
    };
    if (typeof colorSchemeQuery.addEventListener === "function") {
      colorSchemeQuery.addEventListener("change", handleSystemThemeChange);
    }
  }

  applyTheme(getCurrentTheme(), false);
})();
