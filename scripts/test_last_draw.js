const fs = require('fs');
const path = require('path');

const results = JSON.parse(fs.readFileSync(path.join(__dirname,'..','results.json'),'utf8'));

function mapResultToDraw(result) {
  return {
    drawName: result.game || result.drawName || result.name || 'Unknown Game',
    date: result.date || result.drawDate || result.draw_date || result.date_draw || 'Unknown Date',
    numbers: Array.isArray(result.winning_numbers) ? result.winning_numbers.slice(0,5)
             : Array.isArray(result.winningNumbers) ? result.winningNumbers.slice(0,5)
             : Array.isArray(result.numbers) ? result.numbers.slice(0,5) : []
  };
}

function normalizeDraw(draw) {
  const numbers = Array.isArray(draw.numbers)? draw.numbers.map(Number).filter(n=>Number.isInteger(n)&&n>=1&&n<=90):[];
  if (numbers.length<5) return null;
  return { drawName: draw.drawName, date: draw.date, numbers: numbers.slice(0,5) };
}

const mapped = results.map(mapResultToDraw).map(normalizeDraw).filter(Boolean);

// set 'today' to 2026-03-29 so yesterday is 2026-03-28
const today = new Date('2026-03-29T00:00:00Z');
const yesterday = new Date(today);
yesterday.setUTCDate(today.getUTCDate()-1);

function normalizeForMatch(s) { return String(s||'').toLowerCase().replace(/[^a-z0-9\s]/g,'').split(/\s+/).filter(Boolean); }
const dayToDraw = {0:'SUNDAY ASEDA',1:'MONDAY SPECIAL',2:'LUCKY TUESDAY',3:'MID WEEK',4:'FORTUNE THURSDAY',5:'FRIDAY BONANZA',6:'NATIONAL'};
const yesterdayDrawName = dayToDraw[yesterday.getUTCDay()];

const candidates = mapped.filter(d=>{
  const dt = new Date(d.date);
  if (isNaN(dt)) return false;
  dt.setHours(0,0,0,0);
  return dt.getTime() === yesterday.getTime();
});

console.log('Candidates for', yesterday.toISOString().slice(0,10), 'count=', candidates.length);
if (candidates.length===0) { console.log('No candidates found'); process.exit(0); }
if (candidates.length===1) { console.log('Selected:', candidates[0]); process.exit(0); }
const exact = candidates.find(d=>d.drawName && d.drawName.toUpperCase()===yesterdayDrawName);
if (exact) { console.log('Exact selected:', exact); process.exit(0); }
let best = {score:-1,draw:null};
const targetTokens = new Set(normalizeForMatch(yesterdayDrawName));
for (const c of candidates) {
  const tokens = normalizeForMatch(c.drawName||c.name||'');
  let score=0; for (const t of tokens) if (targetTokens.has(t)) score++;
  if (score>best.score) best={score,draw:c};
}
console.log('Best match:', best.score, best.draw);
