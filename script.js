// Date and Time Display
function updateDateTime() {
  const now = new Date();
  const dateElem = document.getElementById('current-date');
  const timeElem = document.getElementById('current-time');
  if (dateElem && timeElem) {
    dateElem.textContent = now.toLocaleDateString(undefined, {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });
    timeElem.textContent = now.toLocaleTimeString();
  }
}

setInterval(updateDateTime, 1000);
updateDateTime();

const API_ENDPOINT = "/api/results";
const LOCAL_KEY = "ghanaLottoResults";

const state = {
  draws: [],
  latestPrediction: []
};

// Canonical draw names (from theb2blotto CSV) - used across frontend and data
const CANONICAL_DRAW_NAMES = [
  "B2B Saturday",
  "National Weekly Lotto",
  "Noon Rush Saturday",
  "NLA VAG Saturday",
  "B2B Friday",
  "Friday Bonanza",
  "Noon Rush Friday",
  "NLA VAG Friday",
  "B2B Thursday",
  "Fortune Thursday",
  "Noon Rush Thursday",
  "NLA VAG Thursday",
  "B2B Wednesday",
  "Mid Week",
  "VAG West",
  "Noon Rush Wednesday",
  "NLA VAG Wednesday",
  "B2B Tuesday",
  "Lucky Tuesday",
  "VAG East",
  "Noon Rush Tuesday",
  "NLA VAG Tuesday",
  "B2B Monday",
  "Monday Special",
  "Noon Rush Monday",
  "NLA VAG Monday",
  "Sunday International",
  "Sunday Special",
  "Sunday Aseda"
];

const OFFICIAL_DAY_TO_CANONICAL = {
  0: "Sunday Aseda",
  1: "Monday Special",
  2: "Lucky Tuesday",
  3: "Mid Week",
  4: "Fortune Thursday",
  5: "Friday Bonanza",
  6: "National Weekly Lotto"
};

function normalizeDrawName(raw) {
  if (!raw) return raw;
  const s = String(raw).trim();
  const lower = s.toLowerCase();
  // direct match or contains
  for (const cand of CANONICAL_DRAW_NAMES) {
    const candLower = cand.toLowerCase();
    if (lower === candLower || lower.includes(candLower) || candLower.includes(lower)) return cand;
  }
  // token overlap scoring
  const targetTokens = lower.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  let best = { score: 0, name: s };
  for (const cand of CANONICAL_DRAW_NAMES) {
    const tokens = cand.toLowerCase().split(/\s+/);
    let score = 0;
    for (const t of tokens) if (targetTokens.includes(t)) score++;
    if (score > best.score) best = { score, name: cand };
  }
  return best.score > 0 ? best.name : s;
}

const predictButton = document.getElementById("predictButton");
const predictedNumbersEl = document.getElementById("predictedNumbers");
const todayResultsEl = document.getElementById("todayResults");
const hotColdChartEl = document.getElementById("hotColdChart");
const adminPanel = document.getElementById("adminPanel");
const toggleAdminBtn = document.getElementById("toggleAdminBtn");
const adminForm = document.getElementById("adminForm");
const backupBtn = document.getElementById("backupBtn");
const adminMsg = document.getElementById("adminMsg");
const drawSelector = document.getElementById("drawSelector");

document.addEventListener("DOMContentLoaded", () => {
  setDefaultDrawSelector();
  init();
}
);

function setDefaultDrawSelector() {
  const drawSelector = document.getElementById("drawSelector");
  if (!drawSelector) return;
  const today = new Date();
  const drawName = OFFICIAL_DAY_TO_CANONICAL[today.getDay()];
  for (const option of drawSelector.options) {
    if (option.value && option.value.trim().toLowerCase() === String(drawName).trim().toLowerCase()) {
      drawSelector.value = option.value;
      break;
    }
  }
}

function getLocalResults() {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function setLocalResults(results) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(results));
}

async function init() {
  setLoading(predictButton, true, "Loading draws...");
  let draws;
  try {
    draws = await loadInitialResults();
    setLocalResults(draws);
  } catch (e) {
    renderError(todayResultsEl, `Could not load draw data: ${e.message}`);
    renderError(hotColdChartEl, "Could not render chart.");
    setLoading(predictButton, false, "Predict Winning Numbers");
    return;
  }
  state.draws = draws;
  renderTodayResults(draws);
  renderHotCold(draws);
  renderComparisonTable(draws);
  setLoading(predictButton, false, "Predict Winning Numbers");
}

async function loadInitialResults() {
  // Try results.json (no-cache), accept either an array or an object with `results`.
  try {
    const response = await fetch(`results.json?t=${Date.now()}`, { headers: { "Accept": "application/json" }, cache: "no-store" });
    if (!response.ok) throw new Error("results.json not found");
    const data = await response.json();
    let list = [];
    if (Array.isArray(data)) list = data;
    else if (Array.isArray(data.results)) list = data.results;
    else if (Array.isArray(data.draws)) list = data.draws;
    else throw new Error("Invalid results.json format");

    // Map and normalize draws
    const mapped = list.map(mapResultToDraw).map(normalizeDraw).filter(Boolean);
    if (!mapped.length) throw new Error("No valid draws in results.json");
    return mapped;
  } catch (err) {
    // fallback to sample-draws.json
    try {
      const response = await fetch("sample-draws.json", { headers: { "Accept": "application/json" } });
      if (!response.ok) throw new Error("No local data found");
      const data = await response.json();
      const list = Array.isArray(data.draws) ? data.draws : Array.isArray(data.results) ? data.results : [];
      const mapped = list.map(mapResultToDraw).map(normalizeDraw).filter(Boolean);
      if (!mapped.length) throw new Error("Invalid sample-draws.json format");
      return mapped;
    } catch (e) {
      throw err;
    }
  }
}

function mapResultToDraw(result) {
  // Convert results.json format to draw object
  return {
    drawName: normalizeDrawName(result.game || result.drawName || result.name || "Unknown Game"),
    date: result.date || result.drawDate || result.draw_date || "Unknown Date",
    numbers: Array.isArray(result.winning_numbers)
      ? result.winning_numbers.slice(0, 5)
      : Array.isArray(result.winningNumbers)
        ? result.winningNumbers.slice(0, 5)
        : Array.isArray(result.numbers)
          ? result.numbers.slice(0,5)
          : []
  };
}

predictButton.addEventListener("click", () => {
  if (!state.draws.length) {
    renderError(predictedNumbersEl, "No draw data available for prediction.");
    return;
  }
  // Use calendar to determine today's draw if not manually selected
  let drawName = drawSelector && drawSelector.value ? drawSelector.value : "Unknown Draw";
  if (!drawSelector || !drawSelector.value) {
    const today = new Date();
    drawName = OFFICIAL_DAY_TO_CANONICAL[today.getDay()];
  }
  // Vary prediction on each click by shuffling top candidates
  state.latestPrediction = generatePrediction(state.draws, drawName);
  renderPredictions(state.latestPrediction);
  // Save generated numbers to results with date, time, and draw name
  const now = new Date();
  const newDraw = {
    drawName: normalizeDrawName(drawName),
    date: now.toISOString().slice(0, 10),
    time: now.toLocaleTimeString(),
    numbers: state.latestPrediction
  };
  let draws = getLocalResults() || [];
  draws = [newDraw, ...draws];
  setLocalResults(draws);
  state.draws = draws;
  renderTodayResults(draws);
  renderHotCold(draws);
  renderComparisonTable(draws);
});

if (toggleAdminBtn) {
  toggleAdminBtn.addEventListener("click", () => {
    adminPanel.classList.toggle("active");
    adminPanel.style.display = adminPanel.classList.contains("active") ? "block" : "none";
    adminMsg.textContent = "";
  });
}

if (adminForm) {
  adminForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const game = document.getElementById("gameName").value.trim();
    const date = document.getElementById("drawDate").value;
    const nums = [1,2,3,4,5].map(i => parseInt(document.getElementById(`num${i}`).value, 10));
    if (!game || !date || nums.some(n => isNaN(n) || n < 1 || n > 90)) {
      adminMsg.textContent = "Please fill all fields with valid values.";
      adminMsg.style.color = "#ff9e9e";
      return;
    }
    const newDraw = {
      drawName: normalizeDrawName(game),
      date: date,
      numbers: nums
    };
    let draws = getLocalResults() || [];
    draws = [newDraw, ...draws];
    setLocalResults(draws);
    state.draws = draws;
    renderTodayResults(draws);
    renderHotCold(draws);
    renderComparisonTable(draws);
    if (state.latestPrediction.length) {
      state.latestPrediction = generatePrediction(draws);
      renderPredictions(state.latestPrediction);
    }
    adminMsg.textContent = "Result added!";
    adminMsg.style.color = "#31d07f";
    adminForm.reset();
  });
}

if (backupBtn) {
  backupBtn.addEventListener("click", () => {
    const draws = getLocalResults() || [];
    // Convert to results.json format
    const results = draws.map(d => ({
      date: d.date,
      game: d.drawName,
      winning_numbers: d.numbers
    }));
    const blob = new Blob([JSON.stringify({ results }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `results-backup-${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
  });
}

// fetchLatestDraws is now unused; all data comes from localStorage or initial file load

function normalizeDraw(draw) {
  const numbers = Array.isArray(draw.numbers)
    ? draw.numbers.map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 90)
    : [];

  if (numbers.length < 5) {
    return null;
  }

  return {
    drawName: draw.drawName || "Unknown Draw",
    date: draw.date || "Unknown Date",
    numbers: numbers.slice(0, 5)
  };
}

function generatePrediction(draws, drawName) {
  // --- Enhanced: Combine multiple strategies for stronger prediction ---
  const freqScores = calculateFrequencyScores(draws, drawName);
  const combinedScores = new Map(freqScores);
  applyNinetyCenterKey(draws, combinedScores);

  // Get numbers from all strategies
  const hot = getHotNumbers(draws);
  const gap = getGapStrategy(draws);
  const lapping = getLappingNumbers(draws);
  const ninetyCenter = get90CenterKey(draws);

  // Count appearances across strategies
  const strategyCounts = new Map();
  [hot, gap, lapping, ninetyCenter].forEach(arr => {
    arr.forEach(n => {
      strategyCounts.set(n, (strategyCounts.get(n) || 0) + 1);
    });
  });

  // Boost numbers that appear in multiple strategies
  for (const [num, count] of strategyCounts.entries()) {
    if (count > 1) {
      combinedScores.set(num, (combinedScores.get(num) || 0) + count * 10);
    }
  }

  // Optionally, deprioritize numbers from the most recent draw (avoid immediate repeats)
  const lastDraw = draws[0] && draws[0].numbers ? draws[0].numbers : [];
  lastDraw.forEach(n => {
    combinedScores.set(n, (combinedScores.get(n) || 0) - 5);
  });

  // Get top 20 candidates, shuffle, pick 5 for more variety
  const topCandidates = [...combinedScores.entries()]
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, 20)
    .map(([number]) => number);
  shuffleArray(topCandidates);
  return topCandidates.slice(0, 5).sort((a, b) => a - b);
}

// --- Multi-Strategy Testing Engine ---
function getHotNumbers(draws) {
  const freq = calculateFrequencyScores(draws);
  return [...freq.entries()].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([n])=>n);
}

function getColdNumbers(draws) {
  const freq = calculateFrequencyScores(draws);
  return [...freq.entries()].sort((a,b)=>a[1]-b[1]).slice(0,5).map(([n])=>n);
}

function getGapStrategy(draws) {
  // Find numbers whose last appearance was exactly 10,15,20 draws ago (if possible)
  const lastIndex = new Map();
  for (let i = 0; i < draws.length; i++) {
    const draw = draws[i];
    draw.numbers.forEach(n => {
      if (!lastIndex.has(n)) lastIndex.set(n, i);
    });
  }
  const targets = [10,15,20];
  const matched = [];
  for (const [num, idx] of lastIndex.entries()) {
    for (const t of targets) {
      if (idx === t) matched.push({num, gap: t});
    }
  }
  // If not enough exact matches, pick numbers missing for at least those gaps
  if (matched.length < 5) {
    for (const [num, idx] of lastIndex.entries()) {
      if (idx >= 10 && matched.findIndex(m=>m.num===num)===-1) matched.push({num, gap: idx});
    }
  }
  return matched.sort((a,b)=>b.gap-a.gap).slice(0,5).map(m=>m.num);
}

function get90CenterKey(draws) {
  const latest = draws[0];
  if (!latest) return [];
  if (latest.numbers[2] !== 90) return [];
  // look for draw from previous week with same drawName (date -7)
  const date = new Date(latest.date);
  const target = new Date(date);
  target.setDate(date.getDate() - 7);
  const targetIso = target.toISOString().slice(0,10);
  const prevWeek = draws.find(d => d.date === targetIso && d.drawName === latest.drawName);
  const source = prevWeek || draws[1] || null;
  if (!source) return [];
  return [source.numbers[0], source.numbers[4]].filter(Boolean).slice(0,5);
}

function getLappingNumbers(draws) {
  // find numbers that appeared in same position in last two draws
  if (!draws[0] || !draws[1]) return [];
  const a = draws[0].numbers;
  const b = draws[1].numbers;
  const partners = new Set();
  for (let i=0;i<5;i++){
    if (a[i] === b[i]){
      const v = a[i];
      partners.add(wrapToNinety(v+1));
      partners.add(wrapToNinety(v-1));
    }
  }
  return [...partners].slice(0,5);
}

function runAllStrategies(draws, drawName) {
  // Use draws as-is (most recent first). For formulas that require pre-latest data, provide draws.slice(1)
  const beforeLatest = draws.slice(1);
  const strategies = [
    { id: 'hot', name: 'Hot Numbers', fn: () => getHotNumbers(beforeLatest.length?beforeLatest:draws) },
    { id: 'cold', name: 'Cold Numbers', fn: () => getColdNumbers(beforeLatest.length?beforeLatest:draws) },
    { id: 'gap', name: 'Gap Strategy', fn: () => getGapStrategy(beforeLatest.length?beforeLatest:draws) },
    { id: '90center', name: '90 Center Key', fn: () => get90CenterKey(beforeLatest.length?beforeLatest:draws) },
    { id: 'lapping', name: 'Lapping Numbers', fn: () => getLappingNumbers(beforeLatest.length?beforeLatest:draws) }
  ];
  const results = strategies.map(s => ({ id: s.id, name: s.name, numbers: s.fn() }));
  return results;
}

function testAccuracy(predictions, actual) {
  if (!actual || !actual.numbers) return { matched: 0, matchedNumbers: [], percent: 0 };
  const matchedNumbers = predictions.filter(n => actual.numbers.includes(n));
  const matched = matchedNumbers.length;
  const percent = Math.round((matched / predictions.length) * 100);
  return { matched, matchedNumbers, percent };
}

function loadAccuracyStorage() {
  try {
    const raw = localStorage.getItem('accuracyScores');
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

function saveAccuracyStorage(obj) {
  try { localStorage.setItem('accuracyScores', JSON.stringify(obj)); } catch {}
}

function renderComparisonTable(draws) {
  // container: create or reuse
  let container = document.getElementById('comparisonTable');
  if (!container) {
    container = document.createElement('section');
    container.className = 'card comparison';
    container.id = 'comparisonTable';
    container.innerHTML = `<h2>Strategy Comparison</h2>`;
    const main = document.querySelector('main.app');
    const ref = document.querySelector('section.card');
    if (ref && main) main.insertBefore(container, ref.nextSibling);
    else if (main) main.appendChild(container);
  }
  const latest = draws[0];
  const strategies = runAllStrategies(draws);
  const storage = loadAccuracyStorage();
  const table = document.createElement('table');
  table.className = 'comparison-table';
  table.innerHTML = `
    <thead><tr><th>Formula</th><th>Predicted Numbers</th><th>Matched</th><th>Success Rate</th></tr></thead>
    <tbody></tbody>
  `;
  const tbody = table.querySelector('tbody');
  strategies.forEach(s => {
    const acc = testAccuracy(s.numbers, latest);
    // persist rolling average
    const prev = storage[s.id] || { runs: 0, totalPercent: 0 };
    const newRuns = prev.runs + 1;
    const newTotal = prev.totalPercent + acc.percent;
    storage[s.id] = { runs: newRuns, totalPercent: newTotal };
    const avg = Math.round(newTotal / newRuns);

    const tr = document.createElement('tr');
    const predictedHtml = s.numbers.map(n => {
      const matched = latest && latest.numbers && latest.numbers.includes(n);
      return `<span class="number-pill predicted ${matched? 'matched':''}">${String(n||'--').padStart(2,'0')}</span>`;
    }).join('');
    tr.innerHTML = `
      <td>${escapeHtml(s.name)}</td>
      <td class="pred-list">${predictedHtml}</td>
      <td>${acc.matched} (${acc.matchedNumbers.map(n=>String(n).padStart(2,'0')).join(',')})</td>
      <td>${avg}%</td>
    `;
    tbody.appendChild(tr);
  });
  saveAccuracyStorage(storage);
  // replace contents
  container.querySelectorAll('.comparison-table, .placeholder').forEach(n=>n.remove());
  container.appendChild(table);
}

function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

function calculateFrequencyScores(draws) {
  const scores = new Map();
  for (let i = 1; i <= 90; i += 1) {
    scores.set(i, 0);
  }

  draws.forEach((draw, index) => {
    const recencyWeight = Math.max(1, draws.length - index);
    draw.numbers.forEach((num) => {
      scores.set(num, scores.get(num) + recencyWeight);
    });
  });

  return scores;
}

function applyNinetyCenterKey(draws, scores) {
  const latest = draws[0];
  if (!latest || latest.numbers[2] !== 90) {
    return;
  }

  const previous = draws[1];
  if (!previous) {
    return;
  }

  const previousCenter = previous.numbers[2];
  const keyNumber = wrapToNinety(previousCenter + 1);

  const boostedNumbers = [
    keyNumber,
    previousCenter,
    wrapToNinety(keyNumber - 1),
    wrapToNinety(keyNumber + 1),
    previous.numbers[1],
    previous.numbers[3]
  ];

  boostedNumbers.forEach((num, idx) => {
    const bonus = idx === 0 ? 30 : 12;
    scores.set(num, (scores.get(num) || 0) + bonus);
  });
}

function wrapToNinety(value) {
  if (value < 1) return 90;
  if (value > 90) return 1;
  return value;
}

function renderPredictions(numbers) {
  predictedNumbersEl.innerHTML = "";

  numbers.forEach((num) => {
    const badge = document.createElement("span");
    badge.className = "number-pill predicted";
    badge.textContent = String(num).padStart(2, "0");
    predictedNumbersEl.appendChild(badge);
  });
}

function renderTodayResults(draws) {
  // Find the most recent draw for yesterday's official game
  if (!draws || !draws.length) {
    renderError(todayResultsEl, "No last draw available.");
    return;
  }
  const dayToDraw = {
    0: "SUNDAY ASEDA", // Sunday
    1: "MONDAY SPECIAL", // Monday
    2: "LUCKY TUESDAY", // Tuesday
    3: "MID WEEK", // Wednesday
    4: "FORTUNE THURSDAY", // Thursday
    5: "FRIDAY BONANZA", // Friday
    6: "NATIONAL" // Saturday
  };
  const today = new Date();
  today.setHours(0,0,0,0);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const yesterdayDrawName = OFFICIAL_DAY_TO_CANONICAL[yesterday.getDay()];
  // collect draws that occurred on yesterday
  const candidates = [];
  for (const draw of draws) {
    let drawDate = new Date(draw.date);
    if (isNaN(drawDate)) drawDate = new Date(Date.parse(draw.date));
    if (isNaN(drawDate)) continue;
    drawDate.setHours(0,0,0,0);
    if (drawDate.getTime() === yesterday.getTime()) candidates.push(draw);
  }

  let lastDraw = null;
  if (candidates.length === 1) {
    lastDraw = candidates[0];
  } else if (candidates.length > 1) {
    // prefer exact name match (case-insensitive)
    const exact = candidates.find(d => d.drawName && String(d.drawName).trim().toLowerCase() === String(yesterdayDrawName).trim().toLowerCase());
    if (exact) lastDraw = exact;
    else {
      // fallback: choose candidate with best token overlap with official name
      const normalizeForMatch = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g,'').split(/\s+/).filter(Boolean);
      const targetTokens = new Set(normalizeForMatch(yesterdayDrawName));
      let best = { score: -1, draw: null };
      for (const c of candidates) {
        const tokens = normalizeForMatch(c.drawName || c.name || '');
        let score = 0;
        for (const t of tokens) if (targetTokens.has(t)) score++;
        if (score > best.score) best = { score, draw: c };
      }
      lastDraw = best.draw || candidates[0];
    }
  }
  todayResultsEl.innerHTML = "";
  if (!lastDraw) {
    renderError(todayResultsEl, "No last draw available for yesterday's official game.");
    return;
  }
  const row = document.createElement("div");
  row.className = "draw-row";
  row.innerHTML = `
    <p class="draw-title">${escapeHtml(lastDraw.drawName)}</p>
    <p class="meta">${escapeHtml(lastDraw.date)}${lastDraw.time ? ' ' + escapeHtml(lastDraw.time) : ''}</p>
    <div class="numbers-row">
      ${lastDraw.numbers
        .map((n) => `<span class="number-pill">${String(n).padStart(2, "0")}</span>`)
        .join("")}
    </div>
  `;
  todayResultsEl.appendChild(row);
}

function renderHotCold(draws) {
  hotColdChartEl.innerHTML = "";

  if (!draws.length) {
    renderError(hotColdChartEl, "No data to calculate hot/cold numbers.");
    return;
  }

  const frequency = calculateFrequencyScores(draws);
  const sorted = [...frequency.entries()].sort((a, b) => b[1] - a[1]);

  const hot = sorted.slice(0, 5);
  const cold = sorted.slice(-5).reverse();

  const maxValue = sorted[0][1] || 1;

  hotColdChartEl.appendChild(buildChartSection("Hot Numbers", hot, maxValue, "hot"));
  hotColdChartEl.appendChild(buildChartSection("Cold Numbers", cold, maxValue, "cold"));
}

function buildChartSection(title, items, maxValue, kind) {
  const section = document.createElement("section");
  section.className = "chart-section";

  const heading = document.createElement("h3");
  heading.textContent = title;
  section.appendChild(heading);

  items.forEach(([num, count]) => {
    const row = document.createElement("div");
    row.className = "chart-item";

    const ratio = Math.max(4, Math.round((count / maxValue) * 100));
    row.innerHTML = `
      <span>${String(num).padStart(2, "0")}</span>
      <div class="bar ${kind}"><span style="width:${ratio}%"></span></div>
      <span>${count}</span>
    `;
    section.appendChild(row);
  });

  return section;
}

function setLoading(button, isLoading, label) {
  button.disabled = isLoading;
  button.textContent = label;
}

function renderError(container, message) {
  container.innerHTML = `<p class="error">${escapeHtml(message)}</p>`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
