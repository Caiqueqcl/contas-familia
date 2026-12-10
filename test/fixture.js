// Subconjunto fiel do layout real de JANEIRO/2027 (valores como a API devolve com FORMATTED_VALUE).
const pad = (arr, n = 0) => arr;
function sparse(...cells) { const r = []; cells.forEach(([c, v]) => { r[c] = v; }); return r; }
const rows = [];
rows[0] = ['Janeiro 2027: controle do casal', '', '', '', '', '', '', 'Mês de referência:', 'janeiro/2027'];
rows[3] = ['Receita fixa','Receita extra','Receita total','Contas fora do cartão (casal)','Cartões (casal)','Despesas do casal','Sobra','% poupado','Sobra só com receita fixa','% poupado (só fixa)','Falta pagar','Terceiros a receber','Comprometido p/ próximo mês'];
rows[4] = ['R$ 27.995,24','R$ 3.400,00','R$ 31.395,24','R$ 14.786,24','R$ 17.423,46','R$ 32.209,70','-R$ 814,44','-2,6%','-R$ 4.214,46','-15,1%','R$ 34.884,74','R$ 2.054,04','R$ 19.199,48'];
rows[5] = ['Meta mínima','15,0%','Sobra p/ meta mínima','R$ 4.709,28','Meta ideal','20,0%','Sobra p/ meta ideal','R$ 6.279,04'];
rows[7] = sparse([0,'RECEITAS (ganhos e descontos em folha)'],[7,'TERCEIROS (não entram no custo do casal)'],[11,'TETOS POR CATEGORIA (alerta em 50%, 70%, 80% e 100%)']);
rows[8] = ['Descrição','Pessoa','Tipo','Natureza','Valor','','','Pessoa','Total a receber','Reembolso','','Categoria','Teto do mês (digite)','Gasto no mês','% usado'];
const rec = [['Vale alimentação','Caíque','Ganho','Fixa','R$ 3.836,00'],['Salário','Caíque','Ganho','Fixa','R$ 7.078,00'],['Extra','Caíque','Ganho','Extra','R$ 3.400,00'],['13°','Caíque','Ganho','Extra',''],['Bradesco Dani','Caíque','Desconto','Fixa','-R$ 728,56']];
const ter = [['Marta','R$ 1.322,54','Pendente'],['Ivone','R$ 646,60','Pendente'],['Breno','R$ 84,90','Pendente'],['Tia Rita','R$ 621,00','Reembolsado']];
const tet = [['Moradia','R$ 5.000,00','R$ 4.324,84','86,5%'],['Contas da casa','R$ 2.000,00','R$ 2.543,72','127,2%'],['Mercado','R$ 2.000,00','R$ 2.608,88','130,4%'],['Fezinha','R$ 2.000,00','R$ 192,00','9,6%'],['Compras pessoais','','R$ 2.883,88']];
for (let i = 0; i < 6; i++) {
  const r = [...(rec[i] || ['', '', '', '', '']), '', ''];
  const t = ter[i] || (i === 4 ? ['Total a receber', 'R$ 2.054,04', ''] : ['', '', '']);
  r.push(...t, '', ...(tet[i] || ['', '', '', '']));
  rows[9 + i] = r;
}
rows[19] = ['Total de receitas líquidas','','','','R$ 31.395,24'];
rows[21] = ['CONTAS FORA DO CARTÃO (fixas, Pix e débito)'];
rows[22] = ['Descrição','Categoria','Parcela','Valor previsto','Valor real (digite)','Status'];
rows[23] = ['▸ Recorrentes (automático, vêm da aba RECORRENTES)'];
rows[24] = ['Aluguel','Moradia','','R$ 4.200,00','','Pendente'];
rows[25] = ['Caixinha de aniversários','Presentes','','','','Pendente'];
rows[26] = ['Financiamento do carro','Transporte e carro','4/60','R$ 3.728,34','','Pendente'];
rows[28] = ['▸ Pix e débito do mês (lançar abaixo)'];
rows[29] = ['Poupança','Outros','','R$ 1.000,00','','Pendente'];
rows[34] = ['Total de contas (usa o valor real quando preenchido)','','','R$ 14.786,24'];
rows[36] = ['CARTÕES DE CRÉDITO (um cartão por coluna)'];
rows[38] = ['Carrefour Dani','','','','','Carrefour Caíque','','','','','EQI'];
rows[39] = ['Total','R$ 3.221,74','Casal','R$ 1.990,08','Pendente','Total','R$ 169,80','Casal','R$ 84,90','Pendente','Total','R$ 10.855,96','Casal','R$ 10.530,46','Pendente'];
rows[40] = ['Fatura real (digite)','','Diferença','','','Fatura real (digite)','R$ 160,00','Diferença','-R$ 9,80','','Fatura real (digite)','','Diferença'];
rows[41] = ['Descrição','Categoria','Parcela','Valor','Terceiro','Descrição','Categoria','Parcela','Valor','Terceiro','Descrição','Categoria','Parcela','Valor','Terceiro'];
rows[42] = ['▸ Recorrentes (automático)','','','','','▸ Recorrentes (automático)','','','','','▸ Recorrentes (automático)'];
rows[43] = ['TV Ivone','Outros','13/15','R$ 213,34','','Grancursos Caíque','Educação','11/12','R$ 84,90','','Estratégia Concursos','Educação','5/12','R$ 219,80'];
rows[44] = ['Ingressos U2 Ivone','Lazer','3/4','R$ 207,00','Ivone','','','','','','Perfume árabe','Compras pessoais','3/3','R$ 320,60'];
rows[46] = ['▸ Lançamentos do mês','','','','','▸ Lançamentos do mês','','','','','▸ Lançamentos do mês'];
rows[47] = ['Cadeira Analice','Outros','','R$ 461,86','','','','','','','Casa amarela','Alimentação fora','','R$ 718,00'];
rows[48] = ['','','','','','','','','','','Fazenda Kalu','Mercado','','R$ 905,78'];
rows[49] = ['','','','','','','','','','','','','','R$ 59,40'];

const year = [['Resumo anual 2027'],[],['Mês','Aba do mês','Receita total','Despesas do casal','Sobra','% poupado','Sobra só com receita fixa','% poupado (só fixa)','Comprometido com fixos e parcelas'],
 ['jan./2027','JANEIRO','R$ 31.395,24','R$ 32.209,70','-R$ 814,44','-2,6%','-R$ 4.214,46','-15,1%','R$ 19.796,10'],
 ['fev./2027','FEVEREIRO','R$ 26.669,12','R$ 18.726,86','R$ 7.942,28','29,8%','R$ 7.942,28','29,8%','R$ 17.926,86'],
 ['Total do ano','','R$ 58.064,36','R$ 50.936,56','R$ 7.127,84','12,3%','R$ 3.727,84','','R$ 37.722,96']];
const listas = [['Listas'],[],['Meta mínima de poupança','15,0%'],['Meta ideal de poupança','20,0%'],[],['Categorias','Pessoas','Terceiros','Tipo','Status','Tipo de receita','Natureza da receita'],
 ['Moradia','Caíque','Marta','Fixo','Pago','Ganho','Fixa'],['Mercado','Daniela','Ivone','Parcelado','Pendente','Desconto','Extra'],['Outros','Casal','Breno','À vista']];
for (let i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = [];
module.exports = { rows, year, listas };
