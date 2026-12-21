(() => {
  const GAME_LABELS = ["A", "B", "C", "D", "E"];
  const MIN_NUM = 1;
  const MAX_NUM = 45;
  const PICK_COUNT = 6;
  const MAX_HISTORY = 5;
  const MAX_INCLUDE = 5;
  const MAX_EXCLUDE = 20;

  const gamesListEl = document.getElementById("gamesList");
  const generateBtn = document.getElementById("generateBtn");
  const generateBtnLabel = document.getElementById("generateBtnLabel");
  const copyBtn = document.getElementById("copyBtn");
  const copyBtnLabel = document.getElementById("copyBtnLabel");
  const drawTimestampEl = document.getElementById("drawTimestamp");
  const drawCountEl = document.getElementById("drawCount");
  const historyPanelEl = document.getElementById("historyPanel");
  const historyListEl = document.getElementById("historyList");
  const clearHistoryBtn = document.getElementById("clearHistoryBtn");
  const toastEl = document.getElementById("toast");

  // Custom filter controls
  const numberGridEl = document.getElementById("numberGrid");
  const filterStatusEl = document.getElementById("filterStatus");
  const filterResetBtn = document.getElementById("filterResetBtn");
  const modeTabButtons = document.querySelectorAll(".mode-tab");

  // Batch analysis controls
  const batchAnalysisEl = document.getElementById("batchAnalysis");
  const batchMetaEl = document.getElementById("batchMeta");
  const distIds = [
    { key: "yellow", countEl: document.getElementById("distCountYellow"), barEl: document.getElementById("distBarYellow") },
    { key: "blue", countEl: document.getElementById("distCountBlue"), barEl: document.getElementById("distBarBlue") },
    { key: "red", countEl: document.getElementById("distCountRed"), barEl: document.getElementById("distBarRed") },
    { key: "gray", countEl: document.getElementById("distCountGray"), barEl: document.getElementById("distBarGray") },
    { key: "green", countEl: document.getElementById("distCountGreen"), barEl: document.getElementById("distBarGreen") },
  ];

  let currentGames = [];
  let history = [];
  let drawCount = 0;
  let currentTimestamp = null;
  let toastTimer = null;
  let copyResetTimer = null;
  let filterMode = "include";
  const includeSet = new Set();
  const excludeSet = new Set();

  /**
   * Modulo bias 없는 안전한 정수 난수 반환 [min, max]
   */
  function randomInt(min, max) {
    const range = max - min + 1;
    if (window.crypto && typeof window.crypto.getRandomValues === "function") {
      const maxUint = 0xffffffff;
      const limit = maxUint - (maxUint % range);
      const buf = new Uint32Array(1);
      let value;
      do {
        window.crypto.getRandomValues(buf);
        value = buf[0];
      } while (value >= limit);
      return min + (value % range);
    }
    return min + Math.floor(Math.random() * range);
  }

  function generateSingleGame() {
    const fixed = Array.from(includeSet);
    const pool = [];
    for (let n = MIN_NUM; n <= MAX_NUM; n += 1) {
      if (!includeSet.has(n) && !excludeSet.has(n)) {
        pool.push(n);
      }
    }

    const remainMain = PICK_COUNT - fixed.length;
    const totalDraw = remainMain + 1; // 남은 본번호 + 보너스 1개

    // Fisher-Yates 부분 셔플
    for (let i = pool.length - 1; i > pool.length - 1 - totalDraw; i -= 1) {
      const j = randomInt(0, i);
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    const drawn = pool.slice(pool.length - totalDraw);
    const bonus = drawn[0];
    const numbers = [...fixed, ...drawn.slice(1)].sort((a, b) => a - b);
    return { numbers, bonus };
  }

  function getGameKey(game) {
    return `${game.numbers.join(",")}+${game.bonus}`;
  }

  function cloneGame(game) {
    return { numbers: [...game.numbers], bonus: game.bonus };
  }

  function generateFiveGames() {
    const games = [];
    const seen = new Set();
    let safety = 0;
    while (games.length < GAME_LABELS.length && safety < 200) {
      safety += 1;
      const game = generateSingleGame();
      const key = getGameKey(game);
      if (!seen.has(key)) {
        seen.add(key);
        games.push(game);
      }
    }
    return games;
  }

  function getBallColorClass(num) {
    if (num <= 10) return "yellow";
    if (num <= 20) return "blue";
    if (num <= 30) return "red";
    if (num <= 40) return "gray";
    return "green";
  }

  function getGameStats(nums) {
    let odd = 0;
    let sum = 0;
    for (const n of nums) {
      sum += n;
      if (n % 2 !== 0) odd += 1;
    }
    const even = nums.length - odd;
    return `본번호 홀 ${odd} : 짝 ${even} · 합 ${sum}`;
  }

  function formatTimestamp(date) {
    const pad = (v) => String(v).padStart(2, "0");
    return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }

  function formatShortTime(date) {
    const pad = (v) => String(v).padStart(2, "0");
    return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("show");
    }, 2100);
  }

  function updateFilterUI() {
    if (!numberGridEl) return;
    const chips = numberGridEl.querySelectorAll(".num-chip");
    chips.forEach((chip) => {
      const n = Number(chip.dataset.num);
      chip.classList.toggle("is-include", includeSet.has(n));
      chip.classList.toggle("is-exclude", excludeSet.has(n));
      const stateText = includeSet.has(n)
        ? "고정수 선택됨"
        : excludeSet.has(n)
          ? "제외수 선택됨"
          : "선택 안 됨";
      chip.setAttribute("aria-label", `${n}번 (${stateText})`);
      chip.setAttribute("aria-pressed", String(includeSet.has(n) || excludeSet.has(n)));
    });

    if (filterStatusEl) {
      if (includeSet.size === 0 && excludeSet.size === 0) {
        filterStatusEl.textContent = "기본 완전 무작위";
      } else {
        filterStatusEl.textContent = `고정 ${includeSet.size} · 제외 ${excludeSet.size}`;
      }
    }
  }

  function handleNumberChipClick(num) {
    if (filterMode === "include") {
      if (includeSet.has(num)) {
        includeSet.delete(num);
      } else {
        if (includeSet.size >= MAX_INCLUDE) {
          showToast(`고정수는 최대 ${MAX_INCLUDE}개까지 선택할 수 있습니다.`);
          return;
        }
        excludeSet.delete(num);
        includeSet.add(num);
      }
    } else {
      if (excludeSet.has(num)) {
        excludeSet.delete(num);
      } else {
        if (excludeSet.size >= MAX_EXCLUDE) {
          showToast(`제외수는 최대 ${MAX_EXCLUDE}개까지 선택할 수 있습니다.`);
          return;
        }
        includeSet.delete(num);
        excludeSet.add(num);
      }
    }
    updateFilterUI();
  }

  function buildNumberGrid() {
    if (!numberGridEl) return;
    numberGridEl.innerHTML = "";
    for (let n = MIN_NUM; n <= MAX_NUM; n += 1) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "num-chip";
      btn.dataset.num = String(n);
      btn.textContent = String(n).padStart(2, "0");
      btn.addEventListener("click", () => handleNumberChipClick(n));
      numberGridEl.appendChild(btn);
    }
    updateFilterUI();
  }

  function renderBatchAnalysis(games) {
    if (!batchAnalysisEl || games.length === 0) return;
    const counts = { yellow: 0, blue: 0, red: 0, gray: 0, green: 0 };
    let oddTotal = 0;
    let sumTotal = 0;
    let ballTotal = 0;

    games.forEach((game) => {
      game.numbers.forEach((n) => {
        counts[getBallColorClass(n)] += 1;
        if (n % 2 !== 0) oddTotal += 1;
        sumTotal += n;
        ballTotal += 1;
      });
    });

    const evenTotal = ballTotal - oddTotal;
    const avgSum = Math.round(sumTotal / games.length);

    if (batchMetaEl) {
      batchMetaEl.textContent = `평균 합계 ${avgSum} · 전체 홀 ${oddTotal} : 짝 ${evenTotal}`;
    }

    const maxCount = Math.max(1, ...Object.values(counts));
    distIds.forEach(({ key, countEl, barEl }) => {
      const count = counts[key];
      if (countEl) countEl.textContent = `${count}개`;
      if (barEl) {
        const pct = Math.round((count / maxCount) * 100);
        barEl.style.width = `${count === 0 ? 0 : Math.max(10, pct)}%`;
      }
    });

    batchAnalysisEl.classList.add("visible");
  }

  function createRerollButton(rowIndex, enabled) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "reroll-btn";
    btn.id = `rerollBtn${GAME_LABELS[rowIndex]}`;
    btn.disabled = !enabled;
    btn.setAttribute("aria-label", `${GAME_LABELS[rowIndex]} 게임만 다시 추천`);
    btn.title = `${GAME_LABELS[rowIndex]} 게임만 다시 추천`;
    btn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M21 12a9 9 0 1 1-2.64-6.36" />
        <polyline points="21 3 21 9 15 9" />
      </svg>
    `;
    btn.addEventListener("click", () => rerollRow(rowIndex));
    return btn;
  }

  function renderPlaceholderRows() {
    if (!gamesListEl) return;
    gamesListEl.innerHTML = "";
    GAME_LABELS.forEach((label, rowIndex) => {
      const row = document.createElement("div");
      row.className = "game-row";

      const labelEl = document.createElement("div");
      labelEl.className = "game-label";
      labelEl.innerHTML = `<span class="game-letter">${label}</span><span class="game-mode">대기</span>`;

      const wrap = document.createElement("div");
      wrap.className = "balls-wrap";

      const balls = document.createElement("div");
      balls.className = "balls";
      for (let i = 0; i < PICK_COUNT; i += 1) {
        const dot = document.createElement("span");
        dot.className = "ball placeholder";
        dot.textContent = "?";
        balls.appendChild(dot);
      }

      const sep = document.createElement("span");
      sep.className = "bonus-sep";
      sep.setAttribute("aria-hidden", "true");
      sep.textContent = "+";
      balls.appendChild(sep);

      const bonusSlot = document.createElement("span");
      bonusSlot.className = "bonus-slot";
      const bonusDot = document.createElement("span");
      bonusDot.className = "ball placeholder bonus";
      bonusDot.textContent = "?";
      bonusDot.setAttribute("aria-label", "보너스 번호 대기");
      bonusSlot.appendChild(bonusDot);
      balls.appendChild(bonusSlot);

      wrap.appendChild(balls);
      row.append(labelEl, wrap, createRerollButton(rowIndex, false));
      gamesListEl.appendChild(row);
    });
  }

  function renderGames(games, animateRowIndex = null) {
    if (!gamesListEl) return;
    gamesListEl.innerHTML = "";
    const modeLabel = includeSet.size > 0 || excludeSet.size > 0 ? "반자동" : "자동";

    games.forEach((game, rowIndex) => {
      const { numbers: nums, bonus } = game;
      const label = GAME_LABELS[rowIndex];
      const row = document.createElement("div");
      row.className = "game-row";

      const labelEl = document.createElement("div");
      labelEl.className = "game-label";
      labelEl.innerHTML = `<span class="game-letter">${label}</span><span class="game-mode">${modeLabel}</span>`;

      const wrap = document.createElement("div");
      wrap.className = "balls-wrap";

      const balls = document.createElement("div");
      balls.className = "balls";

      const shouldAnimate = animateRowIndex === null || animateRowIndex === rowIndex;
      nums.forEach((num, ballIndex) => {
        const ball = document.createElement("span");
        ball.className = `ball filled ${getBallColorClass(num)}${shouldAnimate ? " pop" : ""}`;
        if (shouldAnimate) {
          const delayMs =
            animateRowIndex === null
              ? rowIndex * 45 + ballIndex * 28
              : ballIndex * 32;
          ball.style.setProperty("--delay", `${delayMs}ms`);
        }
        ball.textContent = String(num).padStart(2, "0");
        ball.setAttribute("aria-label", `${num}`);
        balls.appendChild(ball);
      });

      const sep = document.createElement("span");
      sep.className = "bonus-sep";
      sep.setAttribute("aria-hidden", "true");
      sep.textContent = "+";
      balls.appendChild(sep);

      const bonusSlot = document.createElement("span");
      bonusSlot.className = "bonus-slot";
      const bonusBall = document.createElement("span");
      bonusBall.className = `ball filled bonus ${getBallColorClass(bonus)}${shouldAnimate ? " pop" : ""}`;
      if (shouldAnimate) {
        const delayMs =
          animateRowIndex === null
            ? rowIndex * 45 + PICK_COUNT * 28 + 30
            : PICK_COUNT * 32 + 30;
        bonusBall.style.setProperty("--delay", `${delayMs}ms`);
      }
      bonusBall.textContent = String(bonus).padStart(2, "0");
      bonusBall.title = "보너스 번호";
      bonusBall.setAttribute("aria-label", `보너스 번호 ${bonus}`);
      bonusSlot.appendChild(bonusBall);

      const bonusCaption = document.createElement("span");
      bonusCaption.className = "bonus-caption";
      bonusCaption.setAttribute("aria-hidden", "true");
      bonusCaption.textContent = "보너스";
      bonusSlot.appendChild(bonusCaption);

      balls.appendChild(bonusSlot);

      const statsWrap = document.createElement("div");
      statsWrap.className = "row-stats-wrap";
      const stats = document.createElement("span");
      stats.className = "row-stats";
      stats.textContent = getGameStats(nums);
      statsWrap.appendChild(stats);

      wrap.append(balls, statsWrap);
      row.append(labelEl, wrap, createRerollButton(rowIndex, true));
      gamesListEl.appendChild(row);
    });

    renderBatchAnalysis(games);
  }

  function renderHistory() {
    if (!historyPanelEl || !historyListEl) return;
    if (history.length === 0) {
      historyPanelEl.classList.remove("visible");
      historyListEl.innerHTML = "";
      return;
    }
    historyPanelEl.classList.add("visible");
    historyListEl.innerHTML = "";

    history.forEach((entry) => {
      const item = document.createElement("div");
      item.className = "history-item";

      const timeEl = document.createElement("span");
      timeEl.className = "history-time";
      timeEl.textContent = formatShortTime(entry.time);

      const first = entry.games[0];
      const previewEl = document.createElement("span");
      previewEl.className = "history-preview";
      previewEl.textContent = `A: ${first.numbers.map((n) => String(n).padStart(2, "0")).join(" ")} + ${String(first.bonus).padStart(2, "0")} 외 4게임`;

      const restoreBtn = document.createElement("button");
      restoreBtn.type = "button";
      restoreBtn.className = "history-restore";
      restoreBtn.textContent = "불러오기";
      restoreBtn.addEventListener("click", () => {
        currentGames = entry.games.map(cloneGame);
        currentTimestamp = entry.time;
        drawTimestampEl.textContent = formatTimestamp(entry.time);
        renderGames(currentGames, null);
        copyBtn.disabled = false;
        showToast(`${formatShortTime(entry.time)} 추천 번호를 불러왔습니다.`);
      });

      item.append(timeEl, previewEl, restoreBtn);
      historyListEl.appendChild(item);
    });
  }

  function pushCurrentToHistory(timestamp) {
    if (currentGames.length === 0) return;
    history.unshift({
      games: currentGames.map(cloneGame),
      time: timestamp,
    });
    if (history.length > MAX_HISTORY) {
      history.length = MAX_HISTORY;
    }
    renderHistory();
  }

  function handleGenerateAll() {
    if (currentGames.length > 0 && currentTimestamp) {
      pushCurrentToHistory(currentTimestamp);
    }
    currentGames = generateFiveGames();
    currentTimestamp = new Date();
    drawCount += 1;

    drawTimestampEl.textContent = formatTimestamp(currentTimestamp);
    drawCountEl.textContent = `${drawCount}회 추천`;
    generateBtnLabel.textContent = "5게임 다시 추천받기";
    copyBtn.disabled = false;

    renderGames(currentGames, null);
  }

  function rerollRow(rowIndex) {
    if (currentGames.length === 0) return;
    const otherKeys = new Set(
      currentGames
        .filter((_, idx) => idx !== rowIndex)
        .map(getGameKey)
    );
    let nextGame;
    let safety = 0;
    do {
      safety += 1;
      nextGame = generateSingleGame();
    } while (otherKeys.has(getGameKey(nextGame)) && safety < 50);

    currentGames[rowIndex] = nextGame;
    currentTimestamp = new Date();
    drawTimestampEl.textContent = formatTimestamp(currentTimestamp);

    renderGames(currentGames, rowIndex);
    const newBtn = document.getElementById(`rerollBtn${GAME_LABELS[rowIndex]}`);
    if (newBtn) {
      newBtn.classList.add("spinning");
      setTimeout(() => newBtn.classList.remove("spinning"), 400);
    }
  }

  function formatGamesForCopy() {
    const lines = currentGames.map((game, idx) => {
      const formatted = game.numbers.map((n) => String(n).padStart(2, "0")).join(", ");
      const bonusStr = String(game.bonus).padStart(2, "0");
      return `${GAME_LABELS[idx]}: ${formatted} + 보너스 ${bonusStr}`;
    });
    return `[로또 6/45 추천 번호]\n${lines.join("\n")}`;
  }

  async function handleCopyAll() {
    if (currentGames.length === 0) return;
    const text = formatGamesForCopy();
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      copyBtn.classList.add("copied");
      copyBtnLabel.textContent = "복사됨";
      showToast("5게임 번호가 클립보드에 복사되었습니다.");
      if (copyResetTimer) clearTimeout(copyResetTimer);
      copyResetTimer = setTimeout(() => {
        copyBtn.classList.remove("copied");
        copyBtnLabel.textContent = "전체 복사";
      }, 1800);
    } catch {
      showToast("복사에 실패했습니다. 직접 선택해 복사해주세요.");
    }
  }

  // ---- Interactive Lotto Tax Calculator ----
  const prizeInputEl = document.getElementById("prizeAmountInput");
  const deductTicketEl = document.getElementById("deductTicketCost");
  const presetButtons = document.querySelectorAll(".preset-btn");
  const calcNetValueEl = document.getElementById("calcNetValue");
  const calcNetKorEl = document.getElementById("calcNetKor");
  const calcBracketBadgeEl = document.getElementById("calcBracketBadge");
  const calcGrossEl = document.getElementById("calcGross");
  const calcIncomeTaxEl = document.getElementById("calcIncomeTax");
  const calcLocalTaxEl = document.getElementById("calcLocalTax");
  const calcTotalTaxEl = document.getElementById("calcTotalTax");
  const calcEffectiveRateEl = document.getElementById("calcEffectiveRate");

  function formatWon(amount) {
    return `${Math.max(0, Math.floor(amount)).toLocaleString("ko-KR")}원`;
  }

  function formatKoreanUnit(amount) {
    const val = Math.max(0, Math.floor(amount));
    if (val === 0) return "0원";
    const eok = Math.floor(val / 100000000);
    const man = Math.floor((val % 100000000) / 10000);
    const rest = val % 10000;
    const parts = [];
    if (eok > 0) parts.push(`${eok.toLocaleString("ko-KR")}억`);
    if (man > 0) parts.push(`${man.toLocaleString("ko-KR")}만`);
    if (eok === 0 && rest > 0) parts.push(`${rest.toLocaleString("ko-KR")}`);
    return `약 ${parts.join(" ")} 원`;
  }

  function parseWonInput(raw) {
    const digits = String(raw || "").replace(/[^0-9]/g, "");
    if (!digits) return 0;
    return Math.min(Number(digits), 100000000000); // 최대 1,000억 원
  }

  function updateTaxCalculator(grossAmount) {
    if (!calcNetValueEl) return;
    const gross = Math.max(0, Math.floor(grossAmount));
    const deductCost = deductTicketEl ? deductTicketEl.checked : true;

    let incomeTax = 0;
    let localTax = 0;
    let bracketLabel = "비과세 구간 (200만 원 이하)";

    if (gross > 2000000) {
      const taxable = Math.max(0, gross - (deductCost ? 1000 : 0));
      const tier1 = Math.min(taxable, 300000000);
      const tier2 = Math.max(0, taxable - 300000000);

      // 국고금 관리법 10원 미만 절사 반영
      incomeTax = Math.floor((tier1 * 0.2 + tier2 * 0.3) / 10) * 10;
      localTax = Math.floor((incomeTax * 0.1) / 10) * 10;

      bracketLabel =
        taxable > 300000000
          ? "3억 원 초과 구간 (22% + 초과분 33%)"
          : "200만 원 초과 ~ 3억 원 이하 (22%)";
    }

    const totalTax = incomeTax + localTax;
    const netAmount = Math.max(0, gross - totalTax);
    const effectiveRate = gross > 0 ? ((totalTax / gross) * 100).toFixed(2) : "0.00";

    calcNetValueEl.textContent = formatWon(netAmount);
    calcNetKorEl.textContent = formatKoreanUnit(netAmount);
    calcBracketBadgeEl.textContent = bracketLabel;
    calcGrossEl.textContent = formatWon(gross);
    calcIncomeTaxEl.textContent = formatWon(incomeTax);
    calcLocalTaxEl.textContent = formatWon(localTax);
    calcTotalTaxEl.textContent = formatWon(totalTax);
    calcEffectiveRateEl.textContent = `${effectiveRate}%`;
  }

  function syncPresetHighlight(amount) {
    presetButtons.forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.amount) === amount);
    });
  }

  if (prizeInputEl) {
    prizeInputEl.addEventListener("input", () => {
      const parsed = parseWonInput(prizeInputEl.value);
      prizeInputEl.value = parsed > 0 ? parsed.toLocaleString("ko-KR") : "";
      syncPresetHighlight(parsed);
      updateTaxCalculator(parsed);
    });
  }

  if (deductTicketEl) {
    deductTicketEl.addEventListener("change", () => {
      const parsed = parseWonInput(prizeInputEl ? prizeInputEl.value : 0);
      updateTaxCalculator(parsed);
    });
  }

  presetButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const amount = Number(btn.dataset.amount);
      if (prizeInputEl) {
        prizeInputEl.value = amount.toLocaleString("ko-KR");
      }
      syncPresetHighlight(amount);
      updateTaxCalculator(amount);
    });
  });

  // Event bindings
  modeTabButtons.forEach((tab) => {
    tab.addEventListener("click", () => {
      filterMode = tab.dataset.mode === "exclude" ? "exclude" : "include";
      modeTabButtons.forEach((btn) => {
        const isActive = btn === tab;
        btn.classList.toggle("active", isActive);
        btn.setAttribute("aria-selected", String(isActive));
      });
    });
  });

  if (filterResetBtn) {
    filterResetBtn.addEventListener("click", () => {
      includeSet.clear();
      excludeSet.clear();
      updateFilterUI();
      showToast("고정수·제외수 설정을 초기화했습니다.");
    });
  }

  if (generateBtn) generateBtn.addEventListener("click", handleGenerateAll);
  if (copyBtn) copyBtn.addEventListener("click", handleCopyAll);
  if (clearHistoryBtn) {
    clearHistoryBtn.addEventListener("click", () => {
      history = [];
      renderHistory();
      showToast("이전 추천 기록을 지웠습니다.");
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.code !== "Space") return;
    const tag = event.target && event.target.tagName;
    if (
      tag === "BUTTON" ||
      tag === "INPUT" ||
      tag === "TEXTAREA" ||
      tag === "SELECT" ||
      tag === "A" ||
      tag === "SUMMARY"
    ) {
      return;
    }
    event.preventDefault();
    handleGenerateAll();
  });

  buildNumberGrid();
  renderPlaceholderRows();
  updateTaxCalculator(2000000000);
})();
