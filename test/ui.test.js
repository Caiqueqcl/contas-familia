const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { rows, year, listas } = require('./fixture.js');
const root = path.join(__dirname, '..', 'www');
const srv = http.createServer((req, res) => { const p = path.join(root, req.url === '/' ? 'index.html' : req.url.split('?')[0]); fs.readFile(p, (e, d) => { if (e) { res.statusCode = 404; return res.end(); } res.setHeader('content-type', p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : p.endsWith('.html') ? 'text/html' : 'application/octet-stream'); res.end(d); }); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 }); const pg = await ctx.newPage();
  const writes = []; const errs = [];
  pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await ctx.route('https://sheets.googleapis.com/**', async route => {
    const u = decodeURIComponent(route.request().url());
    if (route.request().method() === 'PUT') { writes.push({ url: u, body: route.request().postDataJSON() }); return route.fulfill({ json: {} }); }
    if (/fields=sheets/.test(u)) return route.fulfill({ json: { sheets: [{ properties: { sheetId: 1, title: 'JANEIRO', gridProperties: { rowCount: 50 } } }] } });
    if (route.request().method() === 'POST') { writes.push({ url: u, body: 'grid+' }); return route.fulfill({ json: {} }); }
    const data = /RESUMO ANUAL/.test(u) ? year : /LISTAS/.test(u) ? listas : /DEZEMBRO NOVO/.test(u) ? [] : rows;
    route.fulfill({ json: { valueRanges: [{ values: data }] } });
  });
  await pg.addInitScript(() => { localStorage.setItem('settings', JSON.stringify({ googleClientId: 'x.apps.googleusercontent.com', sheet2027: 'A', sheet2026: 'B' })); localStorage.setItem('tok', JSON.stringify({ v: 't', exp: Date.now() + 3600e3 })); });
  await pg.goto(`http://localhost:${port}/`);
  await pg.click('[data-tab="2027"]'); await pg.waitForTimeout(800); console.log('tabs:', await pg.innerHTML('#tabs'), 'months:', (await pg.innerHTML('#months')).slice(0,120), errs); await pg.click('[data-mon="0"]'); await pg.waitForSelector('.big');
  console.log('sobra:', await pg.textContent('.big'));
  console.log('cartões:', await pg.locator('section:has(h2:text("Faturas")) .card').count());
  await pg.screenshot({ path: '/tmp/claude-0/s/993589398613/scratchpad/mes.png', fullPage: true });
  await pg.click('[data-mon="ano"]'); await pg.waitForSelector('svg'); await pg.screenshot({ path: '/tmp/claude-0/s/993589398613/scratchpad/ano.png' });
  await pg.click('[data-tab="lancar"]'); await pg.waitForSelector('#form');
  await pg.fill('[name=desc]', 'Teste mercado'); await pg.fill('[name=valor]', '1.234,56'); await pg.selectOption('#f-onde', 'EQI'); await pg.fill('[name=parcela]', '1/3');
  await pg.click('button.primary[type=submit]'); await pg.waitForSelector('.banner.ok, .banner.err');
  console.log('banner:', await pg.textContent('#banner'));
  console.log('write:', JSON.stringify(writes));
  console.log('errors:', errs);
  await b.close(); srv.close();
})();
