// UI: wydruk planu z 12 (i 16) tygodniami — teksty nie wychodzą poza komórki, A4 poziomo.
// Zgłoszenie Piotra 15.12.2026: przy T1–T12 „RPE 7.5 · 25 kg” nachodziło na sąsiednią kolumnę.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const shotDir = process.env.SS_SHOT_DIR || (fs.existsSync('/opt/cursor/artifacts') ? '/opt/cursor/artifacts' : path.join(require('os').tmpdir(), 'pl-pdf'));
fs.mkdirSync(shotDir, { recursive: true });

let failed = 0;
function ok(name, cond, extra) {
  if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name);
}

// A4 poziomo minus marginesy 8 mm (297 − 16 mm) w px przy 96 dpi.
const A4_W = Math.floor((297 - 16) * 96 / 25.4);

(async () => {
  const port = process.env.LAYOUT_PORT || '8080';
  const browser = await chromium.launch({ headless: process.env.LAYOUT_HEADED !== '1' });
  const page = await browser.newPage({ viewport: { width: 1300, height: 1400 } });
  page.setDefaultTimeout(20000);
  await page.addInitScript(() => { window.print = () => {}; });
  await page.goto('http://localhost:' + port + '/index.html?nocache=planpdfweeks', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(700);

  const build = n => page.evaluate(n => {
    window.persistById = async (_c, o) => o;
    const auth = document.getElementById('auth-screen'); if (auth) auth.style.display = 'none';
    const app = document.getElementById('app-root'); if (app) app.style.display = '';
    const loading = document.getElementById('app-loading'); if (loading) loading.style.display = 'none';
    const keys = Array.from({ length: n }, (_, i) => 'w' + (i + 1));
    const names = ['Adaptacja', 'Adaptacja', 'Hipertrofia I', 'Hipertrofia I', 'Hipertrofia II', 'Hipertrofia II', 'Siła', 'Siła', 'Deload', 'Intensyfikacja', 'Szczyt', 'Test/Realizacja'];
    const phases = {}; keys.forEach((k, i) => { phases[k] = names[i % names.length]; });
    const mk = (name, kg0, step) => {
      const ex = { name, notes: 'Łopatki w dół i do tyłu, bez bujania tułowia', rest: '90s', sets: '5', reps: '10-12', muscleGroup: 'Plecy' };
      keys.forEach((k, i) => { ex[k] = { s: '5', r: i % 2 ? '11-12' : '10-12', rpe: '7.5', kg: String(kg0 + step * i) }; });
      return ex;
    };
    window.aplLastPlan = {
      planName: 'FBW ' + n + ' tyg.', daysPerWeek: 1, weeks: n, progression: 'double', weekKeys: keys, phases,
      days: [{ dayName: 'Dzień 1 — FBW A (wtorek)', focus: 'FBW', exercises: [mk('Ściąganie drążka wyciąg', 22.5, 2.5), mk('Hip thrust ze sztangą na ławce', 30, 2.5), mk('Wyciskanie hantli siedząc', 6, 1)] }]
    };
    if (typeof reportClose === 'function') reportClose();
    aplExportPlanPDF();
  }, n);

  // Wydruk w ramce o szerokości strony A4 poziomo; zwraca kolumny, w których tekst wystaje poza komórkę.
  const measure = () => page.evaluate(async w => {
    const html = planPdfPrintHTML(document.querySelector('#report-container .plan-pdf'));
    let fr = document.getElementById('pp-test-frame');
    if (fr) fr.remove();
    fr = document.createElement('iframe'); fr.id = 'pp-test-frame';
    fr.style.cssText = 'position:absolute;left:0;top:0;border:0;background:#fff;width:' + w + 'px;height:1600px;z-index:99999';
    document.body.appendChild(fr);
    fr.contentDocument.open(); fr.contentDocument.write(html); fr.contentDocument.close();
    await new Promise(r => setTimeout(r, 300));
    const d = fr.contentDocument;
    const over = [];
    d.querySelectorAll('td.pp-wk, thead th').forEach(td => {
      const r = td.getBoundingClientRect();
      td.querySelectorAll('b, span, small, em').forEach(el => {
        const range = d.createRange(); range.selectNodeContents(el);
        const rr = range.getBoundingClientRect();
        if (rr.width && (rr.left < r.left - 0.5 || rr.right > r.right + 0.5)) over.push(el.textContent.trim());
      });
    });
    const tables = d.querySelectorAll('.pp-day table').length;
    const docW = d.documentElement.scrollWidth;
    return { over, tables, docW, dense: !!d.querySelector('.pp-doc.pp-dense'), heads: [...d.querySelectorAll('.pp-day-h')].map(h => h.textContent), cell: (d.querySelector('td.pp-wk') || {}).innerText || '' };
  }, A4_W);

  await build(8);
  const m8 = await measure();
  ok('8 tyg.: bez gęstego układu (jak dotąd)', !m8.dense, JSON.stringify(m8.cell));
  ok('8 tyg.: nic nie wystaje', m8.over.length === 0, m8.over.slice(0, 6).join(' | '));

  await build(12);
  const m12 = await measure();
  await page.screenshot({ path: path.join(shotDir, 'plan_pdf_12_tyg.png'), clip: { x: 0, y: 0, width: A4_W, height: 700 } });
  ok('12 tyg.: gęsty układ', m12.dense);
  ok('12 tyg.: jedna tabela na dzień', m12.tables === 1, String(m12.tables));
  ok('12 tyg.: RPE i ciężar w osobnych liniach', /RPE 7\.5\n22\.5 kg/.test(m12.cell), JSON.stringify(m12.cell));
  ok('12 tyg.: żaden tekst nie wychodzi poza komórkę', m12.over.length === 0, m12.over.slice(0, 8).join(' | '));
  ok('12 tyg.: tabela mieści się na szerokości A4', m12.docW <= A4_W + 1, m12.docW + ' > ' + A4_W);

  await build(16);
  const m16 = await measure();
  ok('16 tyg.: tabela dzielona na bloki tygodni', m16.tables === 2 && /T1–T8/.test(m16.heads[0]) && /T9–T16/.test(m16.heads[1]), m16.heads.join(' / '));
  ok('16 tyg.: nic nie wystaje', m16.over.length === 0, m16.over.slice(0, 6).join(' | '));

  // Pobierz PDF używa tych samych stylów zawężonych do .pp-root.
  const scoped = await page.evaluate(() => /\.pp-root \.pp-dense td\.pp-wk b/.test(planPdfScopedCSS()));
  ok('Pobierz PDF: style gęstego wydruku zawężone do .pp-root', scoped);

  await browser.close();
  if (failed) { console.error('\n' + failed + ' plan-pdf weeks UI test(s) failed'); process.exit(1); }
  console.log('\nAll plan-pdf weeks UI tests passed');
})().catch(e => { console.error(e); process.exit(1); });
