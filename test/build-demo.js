// Gera previa.html: app inteiro em um arquivo, com dados de exemplo (sem login, sem tocar na planilha).
const fs = require('fs'), path = require('path');
const { rows, year, listas } = require('./fixture.js');
const r = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8');
const dec = [];
dec[0] = ['Dezembro 2026: controle do casal'];
dec[3] = ['Receitas líquidas','Contas fora do cartão (casal)','Cartões (casal)','Despesas do casal','Sobra','% poupado','Falta pagar','Terceiros a receber','Já comprometido para janeiro'];
dec[4] = ['R$ 36.747,82','R$ 16.014,94','R$ 21.112,60','R$ 37.127,54','-R$ 379,72','-1,0%','R$ 6.387,64','R$ 1.829,78','R$ 18.800,54'];
dec[5] = ['Meta mínima','15,0%','Sobra para a meta mínima','R$ 5.512,18','Meta ideal','20,0%','Sobra para a meta ideal','R$ 7.349,56'];
dec[7] = ['RECEITAS (ganhos e descontos em folha)'];
dec[9] = ['Salário','Caíque','Ganho','','','','R$ 7.826,94']; dec[10] = ['Salário','Daniela','Ganho','','','','R$ 18.254,46'];
dec[11] = ['Total de receitas líquidas','','','','','','R$ 36.747,82'];
dec[13] = ['CONTAS FORA DO CARTÃO (fixas, Pix e débito)'];
dec[14] = ['Descrição','Categoria','Pessoa','Tipo','Parcela atual','Total de parcelas','Valor','Terceiro','Status','Situação da parcela','Vence dia'];
dec[15] = ['Aluguel','Moradia','Casal','Fixo','','','R$ 4.200,00','','Pago','','3'];
dec[16] = ['Financiamento do carro','Transporte e carro','Casal','Parcelado','3','60','R$ 3.728,34','','Pendente','Longe de acabar','22'];
dec[17] = ['Paletó Mateus','Compras pessoais','Casal','Parcelado','5','6','R$ 400,00','','Pago','Penúltima parcela','18'];
dec[19] = ['CARTÕES DE CRÉDITO (uma caixinha por cartão)'];
dec[20] = ['EQI','','','','','','','','','','','Total da fatura (calculado)','R$ 12.940,90'];
dec[21] = ['Descrição','Categoria','Pessoa','Tipo','Parcela atual','Total de parcelas','Valor','Terceiro','','Situação da parcela','','Terceiros','R$ 325,50'];
dec[22] = ['Estratégia Concursos','Educação','Caíque','Parcelado','4','12','R$ 219,80','','','Longe de acabar','','Do casal','R$ 12.615,40'];
dec[23] = ['Arkanabar','Alimentação fora','Casal','À vista','','','R$ 354,60','','','','','Fatura real (digite)','R$ 12.784,40'];
dec[24] = ['Granado Box','Assinaturas','Casal','À vista','','','R$ 360,00','','','','','Diferença','-R$ 156,50'];
dec[25] = ['DB','Mercado','Casal','À vista','','','R$ 752,62','','','','','Status da fatura','Pago'];
for (let i = 0; i < dec.length; i++) if (!dec[i]) dec[i] = [];
const stub = `<script>
(function(){var D=${JSON.stringify({ rows, year, listas, dec })};
localStorage.setItem('settings',JSON.stringify({googleClientId:'demo',sheet2027:'A',sheet2026:'B'}));
localStorage.setItem('tok',JSON.stringify({v:'demo',exp:Date.now()+3.6e6}));
Object.keys(localStorage).filter(function(k){return k.indexOf('c:')===0}).forEach(function(k){localStorage.removeItem(k)});
var of=window.fetch;window.fetch=function(u,o){u=decodeURIComponent(String(u));if(u.indexOf('sheets.googleapis.com')<0)return of.apply(this,arguments);
var ok=function(j){return Promise.resolve(new Response(JSON.stringify(j),{status:200}))};
if(o&&o.method==='PUT'){window.__last=JSON.parse(o.body);return ok({})}
if(o&&o.method==='POST')return ok({});
if(u.indexOf('fields=sheets')>-1)return ok({sheets:[{properties:{sheetId:1,title:'JANEIRO',gridProperties:{rowCount:9999}}}]});
var d=/RESUMO ANUAL/.test(u)?D.year:/LISTAS/.test(u)?D.listas:/DEZEMBRO NOVO/.test(u)?D.dec:D.rows;return ok({valueRanges:[{values:d}]})};
document.addEventListener('DOMContentLoaded',function(){var b=document.createElement('div');b.className='banner';b.style.margin='0';b.style.borderRadius='0';b.textContent='PRÉVIA com dados de exemplo. Nada é lido nem gravado na sua planilha.';document.body.prepend(b)});
})();<\/script>`;
let html = r('index.html')
  .replace('<link rel="stylesheet" href="style.css">', '<style>' + r('style.css') + '</style>')
  .replace('<link rel="manifest" href="manifest.webmanifest">', '')
  .replace('<script src="config.js"></script>', stub + '<script>window.APP_CONFIG={sheet2027:"A",sheet2026:"B",tab2026:"DEZEMBRO NOVO"};<\/script>')
  .replace('<script src="core.js"></script>', '<script>' + r('core.js') + '<\/script>')
  .replace('<script src="app.js"></script>', '<script>' + r('app.js').replace("navigator.serviceWorker.register('sw.js')", "Promise.reject()") + '<\/script>');
fs.writeFileSync(path.join(__dirname, '..', 'www', 'previa.html'), html);
console.log('previa.html', html.length);
