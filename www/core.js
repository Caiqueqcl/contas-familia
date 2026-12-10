/* Núcleo: parsing das planilhas (por marcadores), formatação e localização de células livres.
   Funciona no navegador (window.Core) e no Node (testes). Sem dependências. */
const Core = (function () {
  const MESES = ['JANEIRO','FEVEREIRO','MARÇO','ABRIL','MAIO','JUNHO','JULHO','AGOSTO','SETEMBRO','OUTUBRO','NOVEMBRO','DEZEMBRO'];
  const MESES_CURTO = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

  const str = v => (v == null ? '' : String(v).trim());

  // Número vindo da API: já número (UNFORMATTED) ou texto pt-BR ("-R$ 1.234,56", "15,0%", "-").
  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    if (v == null) return null;
    let s = String(v).trim();
    if (s === '' || s === '-' || s === '—') return null;
    if (/^#/.test(s)) return null; // #REF!, #N/A…
    const neg = /^-/.test(s) || /^\(/.test(s) || /-\s*R\$/.test(s);
    const pct = /%/.test(s);
    s = s.replace(/R\$|%|\s|[()]/g, '').replace(/^-/, '').replace(/\./g, '').replace(',', '.');
    if (!/^\d*\.?\d+$/.test(s) && !/^\d+\.?$/.test(s)) return null;
    let n = parseFloat(s);
    if (isNaN(n)) return null;
    if (pct) n /= 100;
    return neg ? -n : n;
  }

  const brlFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const brl = n => (n == null || isNaN(n) ? '—' : brlFmt.format(Math.abs(n) < 0.005 ? 0 : n).replace(/ /g, ' '));
  const pct = (n, d = 1) => (n == null || isNaN(n) ? '—' : (n * 100).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%');

  function find(rows, col, pred, from = 0, to = rows.length) {
    for (let i = Math.max(0, from); i < Math.min(to, rows.length); i++) {
      if (pred(str(rows[i] && rows[i][col]))) return i;
    }
    return -1;
  }
  const at = (rows, r, c) => (rows[r] ? rows[r][c] : undefined);
  const rowEmpty = (row, c0, c1) => {
    for (let c = c0; c <= c1; c++) if (row && row[c] != null && String(row[c]).trim() !== '') return false;
    return true;
  };

  // ------------------------------------------------------------------ mês de 2027
  function parseMonth(rows) {
    const out = { ref: str(at(rows, 0, 8)), summary: null, metas: null, receitas: [], terceiros: [], totalTerceiros: null,
      tetos: [], contas: [], totalContas: null, cartoes: [], markers: {} };

    const iSum = find(rows, 0, s => s === 'Receita fixa');
    if (iSum >= 0) {
      const v = rows[iSum + 1] || [];
      out.summary = { receitaFixa: num(v[0]), receitaExtra: num(v[1]), receitaTotal: num(v[2]), contas: num(v[3]), cartoes: num(v[4]),
        despesas: num(v[5]), sobra: num(v[6]), pctPoupado: num(v[7]), sobraFixa: num(v[8]), pctFixa: num(v[9]),
        faltaPagar: num(v[10]), terceiros: num(v[11]), comprometido: num(v[12]) };
      const m = rows[iSum + 2] || [];
      out.metas = { minPct: num(m[1]), minValor: num(m[3]), idealPct: num(m[5]), idealValor: num(m[7]) };
    }

    // receitas + terceiros + tetos (mesmas linhas)
    const iR = find(rows, 0, s => s.startsWith('RECEITAS ('));
    const iRe = iR < 0 ? -1 : find(rows, 0, s => s.startsWith('Total de receitas'), iR);
    out.markers.receitas = { start: iR, end: iRe };
    if (iR >= 0 && iRe > iR) {
      for (let i = iR + 2; i < iRe; i++) {
        const r = rows[i] || [];
        const desc = str(r[0]), valor = num(r[4]);
        if (desc || valor != null) out.receitas.push({ row: i, desc, pessoa: str(r[1]), tipo: str(r[2]), natureza: str(r[3]), valor });
        const h = str(r[7]);
        if (h === 'Total a receber') out.totalTerceiros = num(r[8]);
        else if (h && !out.terceirosClosed) out.terceiros.push({ pessoa: h, total: num(r[8]), status: str(r[9]) });
        if (h === 'Total a receber') out.terceirosClosed = true;
      }
      delete out.terceirosClosed;
      for (let i = iR + 2; i < rows.length; i++) {
        const r = rows[i] || [];
        const cat = str(r[11]);
        if (!cat) break;
        const teto = num(r[12]), gasto = num(r[13]);
        out.tetos.push({ categoria: cat, teto, gasto, pct: teto ? (gasto || 0) / teto : null });
      }
    }

    // contas fora do cartão
    const iC = find(rows, 0, s => s.startsWith('CONTAS FORA DO CARTÃO'));
    const iCe = iC < 0 ? -1 : find(rows, 0, s => s.startsWith('Total de contas'), iC);
    out.markers.contas = { start: iC, end: iCe };
    if (iC >= 0 && iCe > iC) {
      let sec = '';
      for (let i = iC + 2; i < iCe; i++) {
        const r = rows[i] || [];
        const d = str(r[0]);
        if (d.startsWith('▸')) { sec = d; continue; }
        const previsto = num(r[3]), real = num(r[4]);
        if (!d && previsto == null && real == null) continue;
        out.contas.push({ row: i, desc: d || '(sem descrição)', categoria: str(r[1]), parcela: str(r[2]), previsto, real,
          efetivo: real != null ? real : (previsto || 0), status: str(r[5]), secao: sec });
      }
      out.totalContas = num(at(rows, iCe, 3));
    }

    // cartões
    const iK = find(rows, 0, s => s.startsWith('CARTÕES DE CRÉDITO'));
    out.markers.cartoes = { start: iK };
    if (iK >= 0) {
      const iN = find(rows, 0, s => s !== '', iK + 1);
      out.markers.cartoes.nameRow = iN;
      if (iN >= 0) {
        for (let b = 0; b < 12; b++) {
          const c = b * 5;
          const name = str(at(rows, iN, c));
          if (!name) break;
          const tot = rows[iN + 1] || [], real = rows[iN + 2] || [];
          const card = { name, col: c, nameRow: iN, total: num(tot[c + 1]), casal: num(tot[c + 3]), status: str(tot[c + 4]),
            real: num(real[c + 1]), diff: num(real[c + 3]), items: [], lancRow: -1 };
          card.terceiros = (card.total || 0) - (card.casal || 0);
          let sec = '';
          for (let i = iN + 4; i < rows.length; i++) {
            const r = rows[i] || [];
            const d = str(r[c]);
            if (d.startsWith('▸')) { sec = d; if (d.startsWith('▸ Lançamentos')) card.lancRow = i; continue; }
            const valor = num(r[c + 3]);
            if (!d && valor == null) continue;
            card.items.push({ row: i, desc: d || '(sem descrição)', categoria: str(r[c + 1]), parcela: str(r[c + 2]), valor,
              terceiro: str(r[c + 4]), secao: sec, card: name });
          }
          out.cartoes.push(card);
        }
      }
    }

    // derivados (o que a planilha não entrega)
    const all = [];
    out.cartoes.forEach(k => k.items.forEach(it => { if (!it.terceiro && it.valor > 0) all.push(it); }));
    out.top10 = all.sort((a, b) => b.valor - a.valor).slice(0, 10);
    out.poupanca = out.contas.filter(c => /poupan/i.test(c.desc)).reduce((s, c) => s + c.efetivo, 0);
    out.sobraSemPoupanca = out.summary && out.summary.sobra != null ? Math.round((out.summary.sobra + out.poupanca) * 100) / 100 : null;
    return out;
  }

  function parseYear(rows) {
    const i0 = find(rows, 0, s => s === 'Mês');
    const meses = []; let total = null;
    if (i0 >= 0) for (let i = i0 + 1; i < rows.length; i++) {
      const r = rows[i] || [];
      const a = str(r[0]);
      if (!a) break;
      const o = { mes: a, aba: str(r[1]), receita: num(r[2]), despesas: num(r[3]), sobra: num(r[4]), pct: num(r[5]),
        sobraFixa: num(r[6]), pctFixa: num(r[7]), comprometido: num(r[8]) };
      if (a.startsWith('Total do ano')) { total = o; break; }
      meses.push(o);
    }
    return { meses, total };
  }

  function parseLists(rows) {
    const i0 = find(rows, 0, s => s === 'Categorias');
    const col = n => { const a = []; if (i0 >= 0) for (let i = i0 + 1; i < rows.length; i++) { const v = str(at(rows, i, n)); if (v) a.push(v); } return a; };
    return { categorias: col(0), pessoas: col(1), terceiros: col(2), tipo: col(3), status: col(4), tipoReceita: col(5), natureza: col(6),
      metaMin: num(at(rows, 2, 1)), metaIdeal: num(at(rows, 3, 1)) };
  }

  // ------------------------------------------------------------------ dezembro/2026 (formato antigo, somente leitura)
  function parseDec26(rows) {
    const out = { summary: null, metas: null, receitas: [], contas: [], cartoes: [], terceiros: [], shopping: null, parcelas: { ultima: [], penultima: [], longe: [] } };
    const iS = find(rows, 0, s => s === 'Receitas líquidas');
    if (iS >= 0) {
      const v = rows[iS + 1] || [];
      out.summary = { receitas: num(v[0]), contas: num(v[1]), cartoes: num(v[2]), despesas: num(v[3]), sobra: num(v[4]), pctPoupado: num(v[5]),
        faltaPagar: num(v[6]), terceiros: num(v[7]), comprometido: num(v[8]) };
      const m = rows[iS + 2] || [];
      out.metas = { minPct: num(m[1]), minValor: num(m[3]), idealPct: num(m[5]), idealValor: num(m[7]) };
    }
    const iR = find(rows, 0, s => s.startsWith('RECEITAS ('));
    const iRe = iR < 0 ? -1 : find(rows, 0, s => s.startsWith('Total de receitas'), iR);
    if (iR >= 0 && iRe > iR) for (let i = iR + 2; i < iRe; i++) {
      const r = rows[i] || [];
      if (str(r[0]) && num(r[6]) != null) out.receitas.push({ desc: str(r[0]), pessoa: str(r[1]), tipo: str(r[2]), valor: num(r[6]) });
    }
    const iC = find(rows, 0, s => s.startsWith('CONTAS FORA DO CARTÃO'));
    const iK = find(rows, 0, s => s.startsWith('CARTÕES DE CRÉDITO'));
    if (iC >= 0) for (let i = iC + 2; i < (iK > 0 ? iK : rows.length); i++) {
      const r = rows[i] || [];
      const d = str(r[0]);
      if (!d || /^gastos vari/i.test(d)) continue;
      out.contas.push({ desc: d, categoria: str(r[1]), pessoa: str(r[2]), tipo: str(r[3]), parcela: r[4] ? `${r[4]}/${r[5]}` : '', valor: num(r[6]),
        terceiro: str(r[7]), status: str(r[8]), situacao: str(r[9]), vence: num(r[10]) });
    }
    if (iK >= 0) {
      const names = [];
      for (let i = iK + 1; i < rows.length; i++) if (str(at(rows, i, 11)) === 'Total da fatura (calculado)') names.push(i);
      names.forEach((n, idx) => {
        const lim = idx + 1 < names.length ? names[idx + 1] : rows.length;
        const k = { name: str(rows[n][0]), total: num(at(rows, n, 12)), terceiros: num(at(rows, n + 1, 12)), casal: num(at(rows, n + 2, 12)),
          real: num(at(rows, n + 3, 12)), diff: num(at(rows, n + 4, 12)), status: str(at(rows, n + 5, 12)), items: [] };
        for (let i = n + 2; i < lim; i++) {
          const r = rows[i] || [];
          if (str(r[0]) && num(r[6]) != null && !/^(Total|Descrição)/.test(str(r[0])))
            k.items.push({ desc: str(r[0]), categoria: str(r[1]), pessoa: str(r[2]), parcela: r[4] ? `${r[4]}/${r[5]}` : '', valor: num(r[6]), terceiro: str(r[7]), situacao: str(r[9]), card: k.name });
        }
        out.cartoes.push(k);
      });
    }
    const iW = find(rows, 0, s => /^SHOPPING WELLINGTON/i.test(s));
    if (iW >= 0) {
      const iWe = find(rows, 0, s => s.startsWith('Total em aberto'), iW);
      if (iWe >= 0) { const r = rows[iWe]; for (let c = r.length - 1; c > 0; c--) { const n = num(r[c]); if (n != null) { out.shopping = n; break; } } }
    }
    const iT = find(rows, 0, s => s.startsWith('TERCEIROS ('));
    if (iT >= 0) for (let i = iT + 1; i < rows.length; i++) {
      const r = rows[i] || [];
      const a = str(r[0]);
      if (a.startsWith('Total a receber')) break;
      if (!a || /^(Pessoa|Terceiro)/i.test(a)) continue;
      let v = null, st = '';
      for (let c = 1; c < r.length; c++) { const n = num(r[c]); if (v == null && n != null) v = n; else if (str(r[c]) && n == null) st = str(r[c]); }
      if (v != null) out.terceiros.push({ pessoa: a, total: v, status: st });
    }
    const itens = [...out.contas.map(c => ({ ...c, card: 'Conta' })), ...out.cartoes.flatMap(k => k.items)];
    itens.forEach(it => {
      if (/^última/i.test(it.situacao)) out.parcelas.ultima.push(it);
      else if (/^penúltima/i.test(it.situacao)) out.parcelas.penultima.push(it);
      else if (/longe/i.test(it.situacao)) out.parcelas.longe.push(it);
    });
    // categorias (% do total) e maiores gastos do casal
    const cat = {};
    itens.forEach(it => { if (!it.terceiro && it.valor > 0) cat[it.categoria || 'Sem categoria'] = (cat[it.categoria || 'Sem categoria'] || 0) + it.valor; });
    const tot = Object.values(cat).reduce((a, b) => a + b, 0);
    out.categorias = Object.entries(cat).map(([categoria, valor]) => ({ categoria, valor, pct: tot ? valor / tot : 0 })).sort((a, b) => b.valor - a.valor);
    out.top10 = out.cartoes.flatMap(k => k.items).filter(i => !i.terceiro && i.valor > 0).sort((a, b) => b.valor - a.valor).slice(0, 10);
    const poup = out.contas.filter(c => /poupan/i.test(c.desc)).reduce((s, c) => s + (c.valor || 0), 0);
    out.poupanca = poup;
    out.sobraSemPoupanca = out.summary && out.summary.sobra != null ? Math.round((out.summary.sobra + poup) * 100) / 100 : null;
    out.agenda = out.contas.filter(c => c.vence != null).sort((a, b) => a.vence - b.vence);
    return out;
  }

  // ------------------------------------------------------------------ onde gravar (linha livre dentro do bloco)
  // `rows` deve vir com valueRenderOption=FORMULA: célula com fórmula nunca conta como vazia.
  // Retorna { row (0-based), col (0-based), width, beyondGrid } ou { error }.
  function findSlot(rows, kind, cardName) {
    if (kind === 'receita') {
      const iR = find(rows, 0, s => s.startsWith('RECEITAS ('));
      const iRe = iR < 0 ? -1 : find(rows, 0, s => s.startsWith('Total de receitas'), iR);
      if (iR < 0 || iRe < 0) return { error: 'Bloco de receitas não encontrado na aba.' };
      for (let i = iR + 2; i < iRe; i++) if (rowEmpty(rows[i], 0, 4)) return { row: i, col: 0, width: 5 };
      return { error: 'Não há linha livre no bloco de receitas. Insira uma linha dentro do bloco na planilha e tente de novo.' };
    }
    if (kind === 'conta') {
      const iM = find(rows, 0, s => s.startsWith('▸ Pix e débito'));
      const iE = iM < 0 ? -1 : find(rows, 0, s => s.startsWith('Total de contas'), iM);
      if (iM < 0 || iE < 0) return { error: 'Bloco "Pix e débito do mês" não encontrado na aba.' };
      for (let i = iM + 1; i < iE; i++) {
        // F (status) pode vir pré-preenchido com texto simples ("Pendente"); fórmula nunca é sobrescrita
        const f = rows[i] && rows[i][5];
        if (rowEmpty(rows[i], 0, 4) && (f == null || f === '' || !String(f).startsWith('='))) return { row: i, col: 0, width: 6 };
      }
      return { error: 'Não há linha livre em "Pix e débito do mês". Insira uma linha dentro do bloco na planilha e tente de novo.' };
    }
    if (kind === 'cartao') {
      const iK = find(rows, 0, s => s.startsWith('CARTÕES DE CRÉDITO'));
      const iN = iK < 0 ? -1 : find(rows, 0, s => s !== '', iK + 1);
      if (iN < 0) return { error: 'Bloco de cartões não encontrado na aba.' };
      let c = -1;
      for (let b = 0; b < 12; b++) { const n = str(at(rows, iN, b * 5)); if (!n) break; if (n === cardName) { c = b * 5; break; } }
      if (c < 0) return { error: `Cartão "${cardName}" não encontrado na aba.` };
      const iL = find(rows, c, s => s.startsWith('▸ Lançamentos'), iN);
      if (iL < 0) return { error: `Marcador "▸ Lançamentos do mês" não encontrado no cartão ${cardName}.` };
      for (let i = iL + 1; i <= rows.length; i++) if (rowEmpty(rows[i], c, c + 4)) return { row: i, col: c, width: 5, beyondGrid: i >= rows.length };
    }
    return { error: 'Tipo de lançamento inválido.' };
  }

  function colLetter(n) { let s = ''; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
  function a1(sheet, row, col, width) { return `'${sheet}'!${colLetter(col)}${row + 1}:${colLetter(col + width - 1)}${row + 1}`; }

  return { MESES, MESES_CURTO, num, brl, pct, str, parseMonth, parseYear, parseLists, parseDec26, findSlot, colLetter, a1 };
})();
if (typeof module !== 'undefined') module.exports = Core;
if (typeof window !== 'undefined') window.Core = Core;
