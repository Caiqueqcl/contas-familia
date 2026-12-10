/* Contas da Família: PWA que lê e grava direto no Google Sheets (token do Google no navegador, sem servidor). */
(function () {
  const C = window.Core, CFG = window.APP_CONFIG;
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => localStorage.setItem(k, JSON.stringify(v)) };
  const SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
  const API = 'https://sheets.googleapis.com/v4/spreadsheets/';

  const settings = () => Object.assign({}, CFG, store.get('settings', {}));
  const S = { tab: new Date().getFullYear() < 2027 ? '2026' : '2027', mon: new Date().getFullYear() === 2027 ? new Date().getMonth() : 0, lists: null, cache: {}, lancar: { tipo: 'gasto' } };

  // ------------------------------------------------------------------ autenticação (Google Identity Services)
  let tokenClient = null;
  const tok = () => { const t = store.get('tok'); return t && Date.now() < t.exp - 60000 ? t.v : null; };
  function loadGsi() {
    return new Promise((res, rej) => {
      if (window.google && google.accounts) return res();
      const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = res; s.onerror = () => rej(new Error('Sem conexão com o Google.'));
      document.head.appendChild(s);
    });
  }
  async function signIn(silent) {
    const id = settings().googleClientId;
    if (!id) throw new Error('NO_CLIENT_ID');
    await loadGsi();
    return new Promise((res, rej) => {
      tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: id, scope: SCOPE, prompt: silent ? 'none' : '',
        callback: r => { if (r.error) return rej(new Error(r.error)); store.set('tok', { v: r.access_token, exp: Date.now() + r.expires_in * 1000 }); res(r.access_token); },
        error_callback: e => rej(new Error(e.type || 'login_cancelado')),
      });
      tokenClient.requestAccessToken();
    });
  }
  async function token() { return tok() || signIn(true).catch(() => { throw new Error('LOGIN'); }); }

  async function api(path, opts = {}, retry = true) {
    const t = await token();
    const r = await fetch(API + path, { ...opts, headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' } });
    if (r.status === 401 && retry) { localStorage.removeItem('tok'); return api(path, opts, false); }
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error((j.error && j.error.message) || 'Erro ' + r.status); }
    return r.json();
  }
  const q = (sheet, range) => `'${sheet}'!${range}`;
  async function batchGet(id, ranges, render = 'UNFORMATTED_VALUE') {
    const qs = ranges.map(r => 'ranges=' + encodeURIComponent(r)).join('&');
    const j = await api(`${id}/values:batchGet?${qs}&valueRenderOption=${render}&dateTimeRenderOption=SERIAL_NUMBER`);
    return j.valueRanges.map(v => v.values || []);
  }

  // ------------------------------------------------------------------ carregamento (com cache offline)
  function banner(msg, kind = '') { const b = $('#banner'); b.hidden = !msg; b.className = 'banner ' + kind; b.innerHTML = msg || ''; }
  async function cached(key, fn) {
    try { const v = await fn(); store.set('c:' + key, { t: Date.now(), v }); return v; }
    catch (e) {
      if (e.message === 'LOGIN' || e.message === 'NO_CLIENT_ID') throw e;
      const c = store.get('c:' + key);
      if (c) { banner('Sem conexão com a planilha. Mostrando dados salvos em ' + new Date(c.t).toLocaleString('pt-BR') + '.'); return c.v; }
      throw e;
    }
  }
  const loadLists = () => cached('listas', async () => C.parseLists((await batchGet(settings().sheet2027, [q('LISTAS', 'A1:H60')]))[0]));
  const loadYear = () => cached('ano', async () => C.parseYear((await batchGet(settings().sheet2027, [q('RESUMO ANUAL', 'A1:I30')]))[0]));
  const loadMonth = name => cached('m:' + name, async () => C.parseMonth((await batchGet(settings().sheet2027, [q(name, 'A1:AZ700')]))[0]));
  const loadDec26 = () => cached('dec26', async () => C.parseDec26((await batchGet(settings().sheet2026, [q(settings().tab2026, 'A1:M400')]))[0]));

  // ------------------------------------------------------------------ componentes
  const kv = (k, v, cls = '') => `<div class="kv"><span>${esc(k)}</span><span class="${cls}">${v}</span></div>`;
  const signCls = n => (n == null ? '' : n < 0 ? 'bad' : 'good');
  const barCls = p => (p >= 1 ? 'bad' : p >= 0.8 ? 'warn' : '');
  function tetoBar(p) { return `<div class="bar"><i class="${barCls(p)}" style="width:${Math.min(p, 1) * 100}%"></i></div>`; }
  const statusTag = s => { const t = C.str(s); if (!t) return ''; return `<span class="tag ${/pago|reembolsado/i.test(t) ? 'good' : /pendente/i.test(t) ? 'warn' : ''}">${esc(t)}</span>`; };

  function cartaoCard(k) {
    const tot = k.total || 0, pc = tot > 0 ? Math.max(0, Math.min(1, (k.casal || 0) / tot)) : 0;
    let conf;
    if (k.real == null) conf = '<span class="muted small">Fatura do banco ainda não digitada</span>';
    else if (Math.abs(k.diff || 0) > 0.005) conf = `<span class="bad small">Banco ${C.brl(k.real)} · diferença ${C.brl(k.diff)}</span>`;
    else conf = `<span class="good small">Banco ${C.brl(k.real)} · confere</span>`;
    return `<div class="card"><div class="row"><b>${esc(k.name)}</b><span>${statusTag(k.status)}</span></div>
      <div class="mid">${C.brl(k.total)}</div>
      <div class="bar split"><i class="s1" style="width:${pc * 100}%"></i><i style="width:${(1 - pc) * 100}%;background:var(--s4)"></i></div>
      <div class="row small muted"><span>Casal ${C.brl(k.casal)}</span><span>Terceiros ${C.brl(k.terceiros)}</span></div>
      <div style="margin-top:6px">${conf}</div></div>`;
  }
  const top10 = list => `<div class="card">${list.map((i, n) => `<div class="item row"><span>${n + 1}. ${esc(i.desc)}<br><span class="muted small">${esc(i.card)} · ${esc(i.categoria)}${i.parcela ? ' · ' + esc(i.parcela) : ''}</span></span><b>${C.brl(i.valor)}</b></div>`).join('') || '<span class="muted">Sem lançamentos.</span>'}</div>`;

  // ------------------------------------------------------------------ telas
  function renderMonth(m, nome) {
    const s = m.summary;
    if (!s) return `<div class="center muted">Não encontrei o resumo da aba ${esc(nome)}.</div>`;
    const semReceita = !s.receitaTotal;
    const meta = m.metas || {};
    const okMin = s.sobra != null && meta.minValor != null && s.sobra >= 0 && (s.pctPoupado || 0) >= (meta.minPct || 0);
    let h = '';
    if (semReceita) h += `<div class="banner" style="margin:8px 0">Sem receita lançada neste mês. Mostrando só o comprometido.</div>`;
    h += `<section><div class="card"><div class="muted small">Sobra do mês · ${esc(m.ref)}</div>
      <div class="big ${signCls(s.sobra)}">${C.brl(s.sobra)}</div>
      <div class="small">${C.pct(s.pctPoupado)} poupado ${okMin ? '<span class="tag good">meta mínima ok</span>' : ''}</div>
      <div class="small muted" style="margin-top:6px">Meta mínima ${C.pct(meta.minPct, 0)}: ${C.brl(meta.minValor)} · Meta ideal ${C.pct(meta.idealPct, 0)}: ${C.brl(meta.idealValor)}</div>
      <div class="small" style="margin-top:6px">Só com receita fixa: <b class="${signCls(s.sobraFixa)}">${C.brl(s.sobraFixa)}</b> (${C.pct(s.pctFixa)})</div>
      ${m.poupanca ? `<div class="small muted">Sem a poupança de ${C.brl(m.poupanca)}: <b class="${signCls(m.sobraSemPoupanca)}">${C.brl(m.sobraSemPoupanca)}</b></div>` : ''}
      <div style="margin-top:10px">${kv('Receita fixa', C.brl(s.receitaFixa))}${kv('Receita extra', C.brl(s.receitaExtra))}${kv('Receita total', C.brl(s.receitaTotal))}
      ${kv('Contas fora do cartão', C.brl(s.contas))}${kv('Cartões (casal)', C.brl(s.cartoes))}${kv('Despesas do casal', C.brl(s.despesas))}</div></div></section>`;
    h += `<section><div class="grid"><div class="card"><div class="muted small">Falta pagar</div><div class="mid">${C.brl(s.faltaPagar)}</div></div>
      <div class="card"><div class="muted small">Terceiros a receber</div><div class="mid">${C.brl(s.terceiros)}</div></div>
      <div class="card"><div class="muted small">Comprometido p/ próximo mês</div><div class="mid">${C.brl(s.comprometido)}</div></div></div></section>`;
    if (m.tetos.length) h += `<section><h2>Gastos por categoria × teto</h2><div class="card">${m.tetos.map(t => `<div class="item"><div class="row"><span>${esc(t.categoria)}</span><b>${C.brl(t.gasto)}${t.teto ? ` <span class="muted small">/ ${C.brl(t.teto)}</span>` : ''}</b></div>
      ${t.teto ? tetoBar(t.pct) + `<div class="small ${barCls(t.pct)}">${C.pct(t.pct, 0)} do teto</div>` : '<div class="small muted">sem teto</div>'}</div>`).join('')}</div></section>`;
    if (m.contas.length) {
      let sec = null, rows = '';
      m.contas.forEach(c => { if (c.secao !== sec) { sec = c.secao; rows += `<tr><td colspan="3" class="muted small">${esc(sec)}</td></tr>`; }
        rows += `<tr><td>${esc(c.desc)}${c.parcela ? ` <span class="tag">${esc(c.parcela)}</span>` : ''}<br><span class="muted small">${esc(c.categoria)}</span></td><td class="r">${C.brl(c.efetivo)}${c.real != null && c.previsto != null && c.real !== c.previsto ? `<br><span class="muted small">prev. ${C.brl(c.previsto)}</span>` : ''}</td><td class="r">${statusTag(c.status)}</td></tr>`; });
      h += `<section><h2>Contas fora do cartão</h2><div class="card"><table>${rows}<tr><td><b>Total</b></td><td class="r"><b>${C.brl(m.totalContas)}</b></td><td></td></tr></table></div></section>`;
    }
    if (m.cartoes.length) h += `<section><h2>Faturas dos cartões</h2>${m.cartoes.map(cartaoCard).join('')}</section>`;
    h += `<section><h2>Maiores gastos do casal nos cartões</h2>${top10(m.top10)}</section>`;
    if (m.terceiros.length) h += `<section><h2>Quem deve reembolsar</h2><div class="card">${m.terceiros.map(t => `<div class="item row"><span>${esc(t.pessoa)} ${statusTag(t.status)}</span><b>${C.brl(t.total)}</b></div>`).join('')}</div></section>`;
    return h;
  }

  const nf = n => (n == null ? '—' : C.brl(n).replace('R$ ', ''));
  function renderYear(y) {
    const W = 720, H = 230, pad = 28, bw = (W - pad) / 12;
    const max = Math.max(1, ...y.meses.flatMap(m => [m.receita || 0, m.despesas || 0]));
    const bars = y.meses.map((m, i) => {
      const x = pad + i * bw, h1 = (m.receita || 0) / max * (H - 40), h2 = (m.despesas || 0) / max * (H - 40);
      return `<g data-m="${i}" style="cursor:pointer"><rect x="${x}" y="0" width="${bw}" height="${H}" fill="transparent"/>
        <rect class="a" x="${x + 4}" y="${H - 20 - h1}" width="${bw / 2 - 5}" height="${h1}" rx="2"/><rect class="b" x="${x + bw / 2}" y="${H - 20 - h2}" width="${bw / 2 - 5}" height="${h2}" rx="2"/>
        <text x="${x + bw / 2}" y="${H - 5}" text-anchor="middle">${C.MESES_CURTO[i]}</text></g>`;
    }).join('');
    const semReceita = y.meses.some(m => !m.receita);
    return `<section><h2>Receita × despesas do casal</h2><div class="card"><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Receita e despesas por mês">${bars}</svg>
      <div class="legend"><span><i style="background:var(--s2)"></i>Receita total</span><span><i style="background:var(--s1)"></i>Despesas do casal</span></div></div></section>
      <section><div class="card"><table><tr><th>Mês (R$)</th><th class="r">Receita</th><th class="r">Despesas</th><th class="r">Sobra</th><th class="r">Comprom.</th></tr>
      ${y.meses.map((m, i) => `<tr class="link" data-m="${i}"><td>${esc(m.mes)}</td><td class="r">${nf(m.receita)}</td><td class="r">${nf(m.despesas)}</td><td class="r ${m.receita ? signCls(m.sobra) : 'muted'}">${m.receita ? nf(m.sobra) : '—'}</td><td class="r">${nf(m.comprometido)}</td></tr>`).join('')}
      ${y.total ? `<tr><td><b>Ano</b></td><td class="r"><b>${nf(y.total.receita)}</b></td><td class="r"><b>${nf(y.total.despesas)}</b></td><td class="r"><b class="${signCls(y.total.sobra)}">${nf(y.total.sobra)}</b></td><td class="r"><b>${nf(y.total.comprometido)}</b></td></tr>` : ''}</table>
      ${semReceita ? '<p class="muted small">Meses sem receita lançada mostram só o comprometido.</p>' : ''}</div></section>`;
  }

  function renderDec26(d) {
    const s = d.summary || {};
    let h = `<div class="banner" style="margin:8px 0">Dezembro/2026 é somente leitura.</div>
      <section><div class="card"><div class="muted small">Saldo do mês</div><div class="big ${signCls(s.sobra)}">${C.brl(s.sobra)}</div>
      <div class="small">${C.pct(s.pctPoupado)} poupado${d.poupanca ? ` · sem poupança: <b class="${signCls(d.sobraSemPoupanca)}">${C.brl(d.sobraSemPoupanca)}</b>` : ''}</div>
      <div style="margin-top:10px">${kv('Receitas líquidas', C.brl(s.receitas))}${kv('Contas fora do cartão', C.brl(s.contas))}${kv('Cartões (casal)', C.brl(s.cartoes))}${kv('Despesas do casal', C.brl(s.despesas))}</div></div></section>
      <section><div class="grid"><div class="card"><div class="muted small">Falta pagar</div><div class="mid">${C.brl(s.faltaPagar)}</div></div>
      <div class="card"><div class="muted small">Comprometido p/ janeiro</div><div class="mid">${C.brl(s.comprometido)}</div></div>
      <div class="card"><div class="muted small">Terceiros a receber</div><div class="mid">${C.brl(s.terceiros)}</div></div>
      ${d.shopping != null ? `<div class="card"><div class="muted small">Shopping Wellington em aberto</div><div class="mid">${C.brl(d.shopping)}</div></div>` : ''}</div></section>`;
    h += `<section><h2>Gastos por categoria</h2><div class="card">${d.categorias.map(c => `<div class="item"><div class="row"><span>${esc(c.categoria)}</span><b>${C.brl(c.valor)} <span class="muted small">${C.pct(c.pct, 0)}</span></b></div><div class="bar"><i class="s1" style="width:${c.pct * 100}%"></i></div></div>`).join('')}</div></section>`;
    if (d.agenda.length) h += `<section><h2>Agenda de pagamentos</h2><div class="card">${d.agenda.map(c => `<div class="item row"><span><b>Dia ${c.vence}</b> · ${esc(c.desc)} ${statusTag(c.status)}</span><b>${C.brl(c.valor)}</b></div>`).join('')}</div></section>`;
    h += `<section><h2>Faturas dos cartões</h2>${d.cartoes.map(cartaoCard).join('')}</section>`;
    if (d.terceiros.length) h += `<section><h2>Terceiros</h2><div class="card">${d.terceiros.map(t => `<div class="item row"><span>${esc(t.pessoa)} ${statusTag(t.status)}</span><b>${C.brl(t.total)}</b></div>`).join('')}</div></section>`;
    const pl = (t, l) => l.length ? `<div class="card"><b>${t}</b>${l.map(i => `<div class="item row small"><span>${esc(i.desc)} <span class="muted">${esc(i.parcela)} · ${esc(i.card)}</span></span><b>${C.brl(i.valor)}</b></div>`).join('')}</div>` : '';
    h += `<section><h2>Parcelas</h2>${pl('Última parcela', d.parcelas.ultima)}${pl('Penúltima', d.parcelas.penultima)}${pl('Longe de acabar', d.parcelas.longe)}</section>`;
    const pp = {}; d.receitas.forEach(r => { pp[r.pessoa] = (pp[r.pessoa] || 0) + r.valor; });
    h += `<section><h2>Receitas por pessoa</h2><div class="card">${Object.entries(pp).map(([k, v]) => kv(k, C.brl(v))).join('')}</div></section>`;
    h += `<section><h2>Maiores gastos do casal nos cartões</h2>${top10(d.top10)}</section>`;
    return h;
  }

  // ------------------------------------------------------------------ lançar
  function renderLancar(L, m) {
    const f = S.lancar, hoje = new Date().toISOString().slice(0, 10);
    const opt = (arr, sel) => arr.map(v => `<option ${v === sel ? 'selected' : ''}>${esc(v)}</option>`).join('');
    const mesesOpt = C.MESES.map((n, i) => `<option value="${n}" ${i === S.mon ? 'selected' : ''}>${C.MESES_CURTO[i]}/2027</option>`).join('');
    const onde = ['Conta (Pix/débito)', ...(m ? m.cartoes.map(k => k.name) : [])];
    return `<section><div class="seg"><button data-t="gasto" class="${f.tipo === 'gasto' ? 'on' : ''}">Gasto</button><button data-t="receita" class="${f.tipo === 'receita' ? 'on' : ''}">Receita</button></div>
    <form id="form" class="card" style="margin-top:12px" autocomplete="off">
      <label>Mês<select name="mes" id="f-mes">${mesesOpt}</select></label>
      ${f.tipo === 'gasto' ? `
      <label>Data<input type="date" name="data" value="${hoje}"></label>
      <label>Descrição<input name="desc" required></label>
      <label>Categoria<select name="cat">${opt(L.categorias)}</select></label>
      <label>Valor (R$)<input name="valor" inputmode="decimal" placeholder="0,00" required></label>
      <label>Onde<select name="onde" id="f-onde">${opt(onde)}</select></label>
      <label>Parcela (opcional, ex.: 1/3)<input name="parcela" placeholder="1/3"></label>
      <label>Terceiro (quem vai reembolsar)<select name="terc"><option value="">— ninguém (gasto do casal) —</option>${opt(L.terceiros)}</select></label>
      <label id="f-status-l">Status (só contas)<select name="status">${opt(L.status.length ? L.status : ['Pago', 'Pendente'], 'Pago')}</select></label>`
      : `
      <label>Descrição<input name="desc" required></label>
      <label>Pessoa<select name="pessoa">${opt(L.pessoas.filter(p => p !== 'Casal'))}</select></label>
      <label>Tipo<select name="tipo">${opt(L.tipoReceita)}</select></label>
      <label>Natureza<select name="nat">${opt(L.natureza)}</select></label>
      <label>Valor (R$, sempre positivo)<input name="valor" inputmode="decimal" placeholder="0,00" required></label>`}
      <button class="primary" type="submit">Gravar na planilha</button>
    </form></section>`;
  }
  const parseValor = v => C.num(String(v).replace(/\s/g, '').replace(/^R\$/, '').replace(/\.(?=\d{3}(\D|$))/g, '')) ;

  async function submitLancamento(form) {
    const id = settings().sheet2027, fd = Object.fromEntries(new FormData(form).entries());
    const aba = fd.mes, valor = parseValor(fd.valor);
    if (valor == null || valor <= 0) throw new Error('Valor inválido.');
    // sempre relê a aba (com fórmulas) imediatamente antes de gravar, para não sobrescrever nada
    const rows = (await batchGet(id, [q(aba, 'A1:AZ700')], 'FORMULA'))[0];
    let kind, cardName, values;
    if (S.lancar.tipo === 'receita') { kind = 'receita'; values = [fd.desc.trim(), fd.pessoa, fd.tipo, fd.nat, fd.tipo === 'Desconto' ? -valor : valor]; }
    else {
      const d = fd.data ? fd.data.split('-').reverse().slice(0, 2).join('/') : '';
      const hoje = new Date().toISOString().slice(0, 10);
      const desc = fd.desc.trim() + (fd.data && fd.data !== hoje ? ` (${d})` : '');
      if (fd.onde.startsWith('Conta')) { kind = 'conta'; values = [desc, fd.cat, fd.parcela.trim(), valor, '', fd.status]; }
      else { kind = 'cartao'; cardName = fd.onde; values = [desc, fd.cat, fd.parcela.trim(), valor, fd.terc]; }
    }
    const slot = C.findSlot(rows, kind, cardName);
    if (slot.error) throw new Error(slot.error);
    if (slot.beyondGrid) { // aba acabou: acrescenta linhas no fim, sem tocar no resto
      const meta = await api(`${id}?fields=sheets.properties(sheetId,title,gridProperties.rowCount)`);
      const p = meta.sheets.map(s => s.properties).find(s => s.title === aba);
      if (p && slot.row >= p.gridProperties.rowCount)
        await api(`${id}:batchUpdate`, { method: 'POST', body: JSON.stringify({ requests: [{ appendDimension: { sheetId: p.sheetId, dimension: 'ROWS', length: 50 } }] }) });
    }
    const range = C.a1(aba, slot.row, slot.col, slot.width);
    // RAW: números ficam números e "1/3" não vira data
    await api(`${id}/values/${encodeURIComponent(range)}?valueInputOption=RAW`, { method: 'PUT', body: JSON.stringify({ range, majorDimension: 'ROWS', values: [values] }) });
    localStorage.removeItem('c:m:' + aba);
    return `Gravado em ${aba}, linha ${slot.row + 1}.`;
  }

  // ------------------------------------------------------------------ configurações / login
  function renderSettings() {
    const s = settings();
    return `<section><div class="card"><h2>Configurações</h2><form id="cfg">
      <label>Google OAuth Client ID<input name="googleClientId" value="${esc(s.googleClientId)}" placeholder="xxxx.apps.googleusercontent.com"></label>
      <label>ID da planilha 2027<input name="sheet2027" value="${esc(s.sheet2027)}"></label>
      <label>ID da planilha 2026<input name="sheet2026" value="${esc(s.sheet2026)}"></label>
      <button class="primary" type="submit">Salvar</button></form>
      <p class="small muted">Como obter o Client ID: veja o README (Google Cloud → APIs → Credenciais → ID do cliente OAuth, tipo "Aplicativo da Web", com a URL deste app em "Origens JavaScript autorizadas").</p>
      <button class="primary" id="logout" style="background:var(--card);color:var(--text);border-color:var(--border)">Sair / trocar conta Google</button></div></section>`;
  }
  const renderLogin = msg => `<div class="center"><p>${msg}</p><button class="primary" id="login">Entrar com Google</button></div>`;

  // ------------------------------------------------------------------ roteamento
  function nav() {
    $('#tabs').innerHTML = [['2027', '2027'], ['2026', 'Dez 2026'], ['lancar', '＋ Lançar']].map(([k, l]) => `<button data-tab="${k}" class="${S.tab === k ? 'on' : ''}">${l}</button>`).join('');
    $('#months').hidden = !(S.tab === '2027' || S.tab === 'lancar');
    $('#months').innerHTML = S.tab === '2027' || S.tab === 'lancar' ? `<button data-mon="ano" class="${S.mon === 'ano' ? 'on' : ''}">Ano</button>` + C.MESES_CURTO.map((n, i) => `<button data-mon="${i}" class="${S.mon === i ? 'on' : ''}">${n}</button>`).join('') : '';
    if (S.tab === 'lancar') $('#months').hidden = true;
  }

  let seq = 0;
  async function render() {
    const my = ++seq, v = $('#view');
    nav(); banner('');
    if (S.tab === 'config') { v.innerHTML = renderSettings(); return bindSettings(); }
    if (!settings().googleClientId) { v.innerHTML = renderSettings() + '<div class="banner" style="margin:12px 0">Falta o Client ID do Google para o app falar com a planilha.</div>'; return bindSettings(); }
    v.innerHTML = '<div class="center muted">Carregando…</div>';
    try {
      let html;
      if (S.tab === '2026') html = renderDec26(await loadDec26());
      else if (S.tab === 'lancar') {
        S.lists = S.lists || await loadLists();
        const mi = S.mon === 'ano' ? 0 : S.mon; S.mon = mi;
        html = renderLancar(S.lists, await loadMonth(C.MESES[mi]));
      } else if (S.mon === 'ano') html = renderYear(await loadYear());
      else html = renderMonth(await loadMonth(C.MESES[S.mon]), C.MESES[S.mon]);
      if (my !== seq) return;
      v.innerHTML = html; bind();
    } catch (e) {
      if (my !== seq) return;
      if (e.message === 'LOGIN') v.innerHTML = renderLogin('Entre com a conta Google que tem acesso às planilhas.');
      else v.innerHTML = `<div class="center"><p class="bad">${esc(e.message)}</p><button class="primary" id="retry">Tentar de novo</button></div>`;
      const l = $('#login'); if (l) l.onclick = async () => { try { await signIn(false); render(); } catch (er) { banner('Login não concluído: ' + esc(er.message), 'err'); } };
      const r = $('#retry'); if (r) r.onclick = render;
    }
  }

  function bind() {
    document.querySelectorAll('[data-m]').forEach(el => el.onclick = () => { S.mon = +el.dataset.m; S.tab = '2027'; render(); });
    document.querySelectorAll('[data-t]').forEach(el => el.onclick = () => { S.lancar.tipo = el.dataset.t; render(); });
    const mes = $('#f-mes'); if (mes) mes.onchange = () => { S.mon = C.MESES.indexOf(mes.value); render(); };
    const onde = $('#f-onde'), stl = $('#f-status-l');
    if (onde) { const sync = () => { stl.style.display = onde.value.startsWith('Conta') ? '' : 'none'; }; onde.onchange = sync; sync(); }
    const form = $('#form');
    if (form) form.onsubmit = async ev => {
      ev.preventDefault(); const b = form.querySelector('button.primary'); b.disabled = true; b.textContent = 'Gravando…';
      try { const msg = await submitLancamento(form); banner(msg, 'ok'); form.reset(); if (onde) onde.onchange(); }
      catch (e) { banner('Não gravei: ' + esc(e.message), 'err'); }
      b.disabled = false; b.textContent = 'Gravar na planilha';
    };
  }
  function bindSettings() {
    const f = $('#cfg'); if (f) f.onsubmit = e => { e.preventDefault(); store.set('settings', Object.fromEntries(new FormData(f).entries())); S.tab = '2027'; S.lists = null; render(); };
    const l = $('#logout'); if (l) l.onclick = () => { localStorage.removeItem('tok'); if (window.google && google.accounts) google.accounts.id.disableAutoSelect(); banner('Sessão encerrada.', 'ok'); };
  }

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-tab]'); if (t) { S.tab = t.dataset.tab; if (S.mon === 'ano' && S.tab === 'lancar') S.mon = 0; render(); return; }
    const m = e.target.closest('#months [data-mon]'); if (m) { S.mon = m.dataset.mon === 'ano' ? 'ano' : +m.dataset.mon; S.tab = '2027'; render(); }
  });
  $('#btn-refresh').onclick = () => { Object.keys(localStorage).filter(k => k.startsWith('c:')).forEach(k => localStorage.removeItem(k)); S.lists = null; render(); };
  $('#btn-settings').onclick = () => { S.tab = 'config'; render(); };
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  render();
})();
