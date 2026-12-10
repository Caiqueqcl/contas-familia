# Contas da Família — como publicar e instalar

Mesmo caminho do Album Dex: repositório no GitHub + link do GitHub Pages (PWA).

## 1. Criar o repositório (uma vez)
No GitHub: **New repository**, nome `contas-familia`, **Public**, sem README. Depois me diga o nome na conversa e eu subo tudo.
(Manual: **Add file → Upload files**, arraste todo o conteúdo desta pasta, inclusive a pasta oculta `.github`.)

## 2. Ativar o link
Repositório → **Settings → Pages → Source: GitHub Actions**. Em ~2 minutos o app fica em
`https://Caiqueqcl.github.io/contas-familia/` (aparece em Actions → "Publicar PWA").
Uma prévia com dados de exemplo fica em `.../contas-familia/previa.html`.

## 3. Liberar o login Google (uma vez, ~5 min)
1. https://console.cloud.google.com → novo projeto → **APIs e serviços → Biblioteca → Google Sheets API → Ativar**.
2. **Tela de consentimento OAuth** → Externo → em **Usuários de teste**, adicione o e-mail do Caíque e o da Daniela.
3. **Credenciais → Criar credenciais → ID do cliente OAuth → Aplicativo da Web**.
   Em **Origens JavaScript autorizadas** coloque exatamente: `https://caiqueqcl.github.io` (sem barra no fim e sem `/contas-familia`).
4. No app, abra ⚙ Configurações e cole o **Client ID** (não é segredo) e os **IDs das duas planilhas** (o trecho entre `/d/` e `/edit` no endereço de cada planilha). Isso é feito uma vez em cada celular. Os IDs ficam só no aparelho, não no repositório.

## 4. Instalar no celular
- **Android:** abra o link no Chrome → ⋮ → **Instalar app**.
- **iPhone:** Safari → Compartilhar → **Adicionar à Tela de Início**.
Cada pessoa entra uma vez com a própria conta Google (as duas precisam ter acesso às planilhas).

## Observações
- Sem APK: o login do Google não funciona dentro de WebView de app empacotado (Capacitor), por regra do Google. O PWA instalado funciona como app e faz o login normalmente.
- Em modo "teste" o Google pede o login de novo a cada 7 dias; para evitar, publique o app no console (uso pessoal, sem revisão).
- Os dados ficam na planilha. O app guarda só o último resultado para abrir sem internet.
- Testes: `node test/core.test.js`.
