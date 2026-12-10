# Contas da Família (PWA)

App web instalável (funciona no Chrome do Android e em qualquer navegador) que lê e grava direto nas planilhas do Google Sheets. Sem servidor: o navegador fala com a API do Sheets usando o login Google de cada pessoa (Caíque e Daniela).

## Telas
- **2027**: visão do ano (gráfico + tabela) e detalhe de cada mês (sobra, metas, tetos, contas, faturas com conferência do banco, top 10, terceiros).
- **Dez 2026**: somente leitura (saldo com/sem poupança, agenda, parcelas, categorias etc.).
- **＋ Lançar**: grava gasto (conta ou cartão) ou receita na aba do mês.

## Ligar ao Google (uma vez só, ~5 min)
1. https://console.cloud.google.com → crie um projeto → **APIs e serviços → Biblioteca → Google Sheets API → Ativar**.
2. **Tela de consentimento OAuth** → Externo → adicione Caíque e Daniela como **usuários de teste**.
3. **Credenciais → Criar credenciais → ID do cliente OAuth → Aplicativo da Web**. Em **Origens JavaScript autorizadas** coloque a URL onde o app vai ficar (ex.: `https://SEUUSUARIO.github.io`, e `http://localhost:8080` para testar).
4. Copie o Client ID (não é segredo) e cole em ⚙ Configurações do app (ou em `config.js`).

## Hospedar
É só uma pasta estática. Opções: GitHub Pages, Netlify, Cloudflare Pages, ou local: `python3 -m http.server 8080`. No Android: abra a URL no Chrome → menu → **Instalar app**.

## Como grava (opção 8A da especificação)
Antes de cada gravação o app relê a aba **com as fórmulas**, acha o bloco pelos marcadores (`▸ Lançamentos do mês` do cartão, `▸ Pix e débito do mês`, `RECEITAS (`) e escreve na primeira linha totalmente vazia do bloco, só nas colunas do próprio bloco, em modo RAW (número é número; `1/3` não vira data). Nunca escreve em célula com fórmula. Se o bloco estiver cheio, o app avisa em vez de inserir linhas.
- A data do gasto não tem coluna na planilha: se não for hoje, o app a acrescenta à descrição, ex. `Mercado (05/01)`.
- Quando as abas passarem a somar de uma aba `LANCAMENTOS_APP` (opção 8B), só `submitLancamento` em `app.js` muda.

## Arquivos
`www/` é o app (PWA) · `test/` testes (`node test/core.test.js`) · veja COMO-PUBLICAR.md
