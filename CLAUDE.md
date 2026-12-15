# Adivinhe o time — guia do projeto para o Claude Code

Jogo de quiz de futebol para crianças, em português do Brasil. A criança vê uma **camisa genérica** com as cores e o padrão do uniforme de um time, lê 3 dicas e escolhe entre 5 opções. Tem modo para vários jogadores (passando o celular), pontos por rapidez com bônus de dificuldade, ranking geral online, painel de admin e instalação como app (PWA).

- Site: https://adivinhe-o-time.netlify.app
- Código aberto (MIT): https://github.com/marcoscaxias83/adivinhe-o-time (público: nunca colocar senha, e-mail ou dado pessoal no código; `divulgacao/`, `.claude/` e o texto do pedido ao Netlify ficam fora pelo `.gitignore`). Commits usam o e-mail noreply do GitHub (config local do repositório).
- Admin: https://adivinhe-o-time.netlify.app/admin
- Versão atual: **28**
- Desenvolvedor exibido no jogo: "pai do Pereira"

## Estrutura

```
adivinhe-o-time/              (o nome da pasta não importa para o publicar)
├─ CLAUDE.md                  este guia
├─ LEIA-ME.txt                passo a passo de publicação para o dono (Windows/PowerShell)
├─ publicar.cmd               publica com dois cliques (chama scripts/publicar.mjs)
├─ verificar.cmd              só confere, sem publicar (chama scripts/verificar.mjs)
├─ scripts/
│  ├─ publicar.mjs            confere → sobe a versão → netlify deploy --prod → confere o site
│  └─ verificar.mjs           checagens + lista LUGARES (onde o número da versão aparece)
├─ netlify.toml               publish = "public", functions = "netlify/functions", redirect /admin, headers
├─ package.json               dependência: @netlify/blobs
├─ public/
│  ├─ index.html              estrutura das telas (HTML), formulário de relato e o script do tema no <head>
│  ├─ estilo.css              visual do jogo (dia e noite)
│  ├─ times.js                os times e as dicas (D, TT, PL, SLV, L, cores) — carregado antes de jogo.js
│  ├─ jogo.js                 a lógica do jogo (telas, perguntas, pontos, ranking, salas)
│  ├─ admin.html, admin.css, admin.js   painel do admin
│  ├─ sw.js                   service worker (offline + atualização)
│  ├─ manifest.webmanifest    PWA
│  └─ icon-180.png, icon-192.png, icon-512.png
└─ netlify/functions/
   ├─ ranking.mjs             GET/POST /api/ranking
   ├─ stat.mjs                POST /api/stat (contagem anônima)
   ├─ admin.mjs               GET/POST /api/admin (protegido por senha)
   └─ sala.mjs                GET/POST /api/sala (salas online)
```

Sem build e sem framework: `public/` é servido como está. Sem bibliotecas externas (só Google Fonts: Lilita One + Nunito).

**Arquivos separados com versão no endereço:** o `index.html` chama `estilo.css?v=N`, `times.js?v=N` e `jogo.js?v=N` (o admin, `admin.css?v=N` e `admin.js?v=N`). O `publicar` troca o N junto com a versão; o `netlify.toml` deixa esses arquivos guardados no navegador por 1 ano (`immutable`), e o `sw.js` guarda os do jogo para funcionar offline. **Arquivo novo de CSS/JS:** chamar com `?v=N`, acrescentar em `LUGARES` e `JS_JOGO`/`JS_ADMIN` (`verificar.mjs`), no `CORE` do `sw.js` e no `netlify.toml`. Para testar local, o servidor precisa mandar `.css` como `text/css`.

## Como publicar (automático)

O dono publica com **`publicar.cmd`** (dois cliques, ou `.\publicar` no PowerShell). O script `scripts/publicar.mjs`:

1. roda todas as checagens de `scripts/verificar.mjs` (se houver erro, para sem mudar nada);
2. lê a versão do site no ar e **recusa publicar de uma pasta mais antiga** que o site;
3. pergunta "Publicar a versão N?" e troca o número da versão em todos os lugares (lista `LUGARES` em `verificar.mjs`);
4. roda `npm install` se faltar `node_modules`, e `netlify deploy --prod --site <id>` (não precisa de `netlify link`);
5. confere no site: versão nova no ar, `/api/ranking` respondendo, `/api/admin` com senha configurada;
6. se a pasta tiver git, faz commit "Versão N" e tag `vN`, e envia para o GitHub (`origin`).

Opções: `publicar 20` (escolhe o número), `--mesma` (publica de novo sem subir a versão, ex.: o envio falhou), `--teste` (link de rascunho, não mexe no site oficial nem na versão; o link exige login no Netlify e usa o **mesmo** Blobs/ranking do site oficial), `--sem-enviar` (só confere e sobe a versão), `--sim` (não pergunta), `--forcar`.

**Para o Claude:**
- Depois de mexer no código ou nos dados, rode `node scripts/verificar.mjs` e corrija os erros (✖). Avisos (⚠) só informam.
- **Não troque o número da versão à mão**: o `publicar` faz isso.
- **Nunca publique sem o OK do dono na conversa.** Com o OK: `node scripts/publicar.mjs --sim` (link de teste: `--teste --sim`).
- Se surgir um lugar novo com o número da versão, ou uma regra nova que precisa ficar igual no jogo e no servidor, acrescente em `verificar.mjs`.

Outras informações:
- Rodar local: `netlify dev` (funções e um Blobs de teste).
- **Não usar** "Drop new files" (arrastar) no Netlify: o arraste não publica as funções.
- O Netlify CLI já está instalado e logado neste computador. Se faltar: `npm.cmd install -g netlify-cli` e `netlify.cmd login`.
- Senha do admin (`ADMIN_SENHA`) **já está configurada no Netlify**; não precisa configurar de novo a cada versão. Só para trocar: `netlify env:set ADMIN_SENHA "..."` e publicar.
- No PowerShell, `npm` e `netlify` podem ser bloqueados (scripts .ps1): use `npm.cmd` e `netlify.cmd`. O `publicar.cmd` não tem esse problema.
- O dono numera as versões em sequência (v18, v19…).

## Organização do jogo (index.html, estilo.css, jogo.js)

O `index.html` tem o HTML das telas, na ordem. O `estilo.css` segue a mesma ordem: um bloco por tela, depois o tema infantil (sobrescreve os anteriores) e, no fim, o **modo noite** (estádio à noite), com regras `:root[data-tema=noite] ...`. A ordem dos blocos importa.

**Dia e noite:** o atributo `data-tema="dia"|"noite"` no `<html>` é aplicado por um pequeno `<script>` no `<head>` (evita piscar). Sem escolha salva, segue o modo escuro do celular (`prefers-color-scheme`); o botão 🌙/☀️ salva a escolha em `adt-tema`. No modo noite, `--ink` continua sendo a cor das bordas e sombras e o texto usa `--txt`. **Ao criar um elemento com fundo claro fixo, acrescentar a versão dele no bloco do modo noite.** As cores das camisas não mudam; atrás da camisa há uma luz para camisas escuras aparecerem.

Telas (só uma visível por vez, via `show(id)`):
- `s-names`: botões de som 🔊 e de tema 🌙 no canto, botão "📲 Instalar o jogo no celular" no topo (logo abaixo do título; some quando o jogo já está instalado), nomes dos jogadores (1 a 6), "Jogar online com amigos", "❓ Como jogar", histórico local, botão Ranking geral, crédito e "Relatar um problema"
- `s-opts`: campeonatos (chips por grupo), nível, quadro do bônus, participar ou não do ranking
- `s-turn`: "Passe o celular para…" (só com 2+ jogadores)
- `s-game`: pergunta (camisa, 3 dicas, 5 opções, cronômetro, ajuda, dica extra, botão de som `#somG`); depois da resposta, a camisa aparece sem o "?" e, meio segundo depois, sobe do pé da tela a janela `#resp`: resultado (`#fb`), camisa revelada com nome e cores, "💡 Você sabia?" (`#sabia`), botão Próxima (`#next`) e o link de relatar (`#relQ`)
- `s-end`: resultado, ranking da partida, WhatsApp, copiar, ver ranking geral, e `#missBox` com as camisas dos times errados
- `s-rank`: ranking geral (abas Recordes, Jogadores, Últimas; modo fácil ou difícil)
- `s-sala`: "Jogar online" (nome, criar sala ou entrar com o código de 5 números)
- `s-lobby`: sala de espera (código, convite pelo WhatsApp, jogadores, começar)
- `#how`: "Como jogar" (lista montada em `drawHow()`; segundos e ajudas vêm de `LV`, então mudam sozinhos se `LV` mudar)
- `#rel`: "Relatar um problema" (ver abaixo); também abre pelo link "Achou um erro nesta pergunta?" depois de cada resposta, já com o time da pergunta
- `#inst`: aviso de instalação (Android: `beforeinstallprompt`; iPhone: passos com seta)

O código fica em `jogo.js`, todo dentro de um bloco `{ ... }`; os dados vêm de `times.js` (constantes globais, carregado antes).

## Dados dos times (302 times) — `public/times.js`

Array `D`, uma linha por time:

```js
[nome, liga, nível, padrão, cores, cidade, coresEmTexto, apelidoOuMascote, pistaDifícil, país?]
// ex.: ["Flamengo","br",1,"h",[R,K],"Rio de Janeiro (RJ)","Vermelho e preto","Mascote: Urubu","Estádio: Maracanã"]
```

- **liga**: `br ar sa mx us en es it de fr pt eu as af` (definidas em `L` com nome, país e grupo `sam|nam|eur|out`). Para `sa us eu as af` o país vai no 10º campo.
- **nível** (fama): 1 muito conhecido, 2 conhecido, 3 menos conhecido. Fácil usa níveis 1 e 2; Difícil usa todos. Se faltar time (ex.: 2 jogadores precisam de 40), o `pool()` acrescenta do nível seguinte só os que faltam, primeiro os que não aparecem há mais tempo.
- **padrão** da camisa: `solid v h d half dh check cross vc vee band` (ver `jfill`). Cores usam constantes (`R K W B N S G DG Y O GR P CL GD AZ PK GY BG BB LG`); use as mesmas constantes para que a comparação de cores funcione.
- **Mapas extras**: `TT` (títulos e feitos, lista por time), `PL` (jogadores famosos, texto), `SLV` (cor das mangas, ex.: Arsenal).
- Nomes de time são únicos (são usados como chave no rodízio e nos mapas).

Regras de conteúdo:
- **Nunca desenhar ou imitar escudos ou logos reais.** A imagem é sempre uma camisa genérica (padrão + cores).
- Fatos com **ano** ("Campeão da Libertadores em 1999, 2020, 2021 e 2026"), não contagens que envelhecem ("5 vezes campeão").
- Só incluir fatos que se tem certeza; na dúvida, deixar sem pista.
- O título do Palmeiras na Libertadores de 2026 foi informado pelo dono do jogo.
- Num mesmo campeonato, evitar o mesmo jogador como pista de dois times.

## Regras do jogo

- **Níveis** (`LV`): Fácil 30 s, 2 ajudas, times de nível 1 e 2. Difícil 20 s, 1 ajuda, todos os times, camisa começa embaçada e fica nítida em 5 s (`#shield.fog` → `.go`, `ease-out`: revela mais depressa no começo).
- **Sempre 20 perguntas** por jogador (`cfg.per = 20`).
- **Dicas**: sempre 3, País + Cores + Pista. No Fácil a pista preferida é de jogadores ou títulos; no Difícil, estádio ou títulos.
- **Dica extra** (`#extra`, −50 pts cada): Cidade → Mascote ou apelido (com emoji do bicho, `BICHOS`) → Outra pista. Acima da barra de tempo, `#vale` mostra ao vivo quanto o acerto vale (`valor()`, mesma conta do servidor) e pisca em vermelho ao usar uma dica extra; no acerto, `#fb` mostra quanto a dica tirou.
- **Ajuda** "tirar 2 erradas": grátis, limitada por nível.
- **Opções**: 5, do mesmo campeonato (depois do mesmo continente). No Fácil, as erradas são times conhecidos (níveis 1 e 2); os de nível 3 só entram se faltar time. No Difícil, as erradas têm cores parecidas.
- **Rodízio**: `adt-seen` guarda em que partida cada time apareceu; os menos recentes vêm primeiro.
- **Você sabia?**: depois de cada resposta, mostra um fato do time que ainda não apareceu como dica (títulos ou jogadores; se não houver, estádio/pista ou mascote).
- **Times errados**: o fim da partida mostra a camisa, o nome e as cores de cada time errado (com o nome do jogador quando há mais de um). `jersey(t, {id, q})`: `id` único do recorte quando há várias camisas na tela; `q:false` tira o "?".
- **Campeonatos**: a tela de opções lembra os campeonatos da última partida (`cfg.lg` salvo em `adt-cfg2`).
- **Som**: botão 🔊/🔇 na tela inicial e no jogo (`adt-som`); `beep()` não toca com o som desligado.

## Pontuação (manter igual no jogo e no servidor)

```
acerto = round( max(50, 100 + round(100 * tempoRestante / tempoTotal) - 50 * dicasExtras) * bônus )
erro ou tempo esgotado = 0
```

Bônus de dificuldade = média dos pesos dos campeonatos escolhidos × variedade, arredondado em 2 casas:

```js
LW = {br:1, ar:1.15, sa:1.3, mx:1.35, us:1.35, en:1.1, es:1.1, it:1.15, de:1.2, fr:1.25, pt:1.2, eu:1.4, as:1.5, af:1.5}
variedade: 1 liga 1 · 2 → 1.1 · 3 → 1.2 · 4-5 → 1.3 · 6-8 → 1.45 · 9-13 → 1.6 · 14 → 1.75
// só Brasil ×1 · Brasil+Europa ×1,7 · todos ×2,19
```

**`LW` e a função `mult` existem em `jogo.js` e em `netlify/functions/ranking.mjs`. Ao mudar uma, mudar a outra.** (o `verificar` compara as duas em todas as combinações de campeonatos). Se a regra de pontos mudar de forma incompatível, aumentar `SCORE_V` no servidor (as partidas antigas deixam de entrar no ranking, mas continuam no admin).

## Nomes (adequados para crianças)

Só letras e espaços, 2 a 15 letras, sem 3 letras iguais seguidas, sem palavrões ou xingamentos (listas `BADL`, que bloqueia se a palavra aparece em qualquer parte do nome, e `BADW`, só palavra inteira). **A mesma regra está em `nameProblem()` no jogo e em `cleanName()` no servidor**; manter as duas em sincronia (o `verificar` compara as listas e testa ~100 nomes nas duas).

## Salas online (até 10 amigos, cada um no seu celular)

- **Fluxo:** um jogador cria a sala (escolhe campeonatos e nível) e recebe um código de 5 números. Os amigos entram pelo código ou pelo link `?sala=12345` (botão do WhatsApp). O dono vê a lista, pode tirar alguém (✕) e mudar as opções, e toca em "Começar" com 2 ou mais jogadores.
- **Mesmas perguntas:** o dono sorteia as 20 perguntas (time, as 5 opções na mesma ordem e a pista) com `montarPerguntas()` e manda para o servidor. O servidor marca a hora de início (6 s depois) e todos veem a contagem e começam juntos. Cada um responde no seu ritmo, e cada resposta atualiza o placar da sala (`enviarJogada()`).
- **Fim:** a tela de resultado mostra o "Placar da sala" ao vivo, até todos terminarem ou saírem (ou passar o tempo máximo). O dono pode abrir uma "Nova partida na sala"; quem está na tela de resultado entra sozinho na próxima (por até 5 min).
- **Sem conexão ao vivo:** o celular pergunta o estado da sala (`GET /api/sala?c=`) a cada 2,5 s na espera e a cada 3,5 s no resultado. Na partida, só envia as respostas. Isso usa chamadas de função do Netlify (cerca de 1.000 numa partida de 10 jogadores).
- **Servidor** (`netlify/functions/sala.mjs`, store `adivinhe-salas`): ações `criar`, `entrar` (ou voltar com id e código secreto), `sair`, `tirar`, `opcoes`, `comecar`, `jogada`, `denovo`. Cada jogador recebe um código secreto (`tk`); o servidor guarda só o hash. As gravações usam `onlyIfMatch` (etag) e tentam de novo, para dois amigos entrando juntos não se apagarem. A sala some 3 h depois de criada.
- Usa `cleanName` e `mult` do `ranking.mjs` (mesmas regras; o `verificar` confere). Recusa entrada de versão diferente do jogo (`ver` = número da versão), nome repetido, sala cheia (`MAX_P` = 10, igual ao texto da sala de espera) ou partida já começada. Pontos acima de 200 × bônus por acerto são recusados.
- No aparelho: `sessionStorage` `adt-sala` (código, id e código secreto) para voltar à sala se a página recarregar. Cada partida online também vai para o ranking geral, se o jogador participa.
- Testar localmente: `netlify dev --offline --port 8888` (demora uns 30 s para subir; usa um Blobs de teste) e uma aba do navegador para cada jogador.

## Relatar um problema (Netlify Forms → e-mail)

O formulário `<form name="relato" data-netlify="true">` fica fixo no `index.html` (o Netlify só reconhece formulários que estão no HTML publicado). O jogo envia por `fetch("/", POST, x-www-form-urlencoded)`. Campos: `tipo`, `mensagem` (até 500 letras), `info` (versão, time e dicas da pergunta, modo, tema, aparelho; sem nome do jogador) e `bot-field` (armadilha contra robôs). Limite de 5 relatos por dia em cada aparelho (`adt-rel`).
- No Netlify: a detecção de formulários precisa estar **ligada** no site, e um aviso por e-mail (evento "submission_created") manda cada relato para o dono. O e-mail do dono fica só nessa configuração do Netlify, nunca no código.
- Os relatos também aparecem no painel do Netlify, em Forms → relato. O plano grátis aceita 100 envios por mês.
- O `verificar` confere se o formulário está completo; se mudar nomes de campos, mude também o código do envio.

## Servidor (Netlify Functions + Netlify Blobs)

Store `adivinhe-ranking` (`consistency: "strong"`):
- `games`: lista das últimas 3000 partidas. Registro: `{ n nome, h acertos, s pontos, p 20, l nível 1|2, t tempo ms, g rótulo da config, x bônus, v versão da pontuação, m 1 se em grupo, d data ISO }`
- `stats`: contagem anônima (sem nomes de jogadores, sem identificar o aparelho). `{ desde, d: { "AAAA-MM-DD": {...} }, times: { nomeDoTime: [acertos, erros] } }`. Cada dia: `o` aberturas, `g` partidas terminadas, `j` jogadores-partida, `f`/`h` fácil/difícil, `s` começadas, `q` saídas no meio, `qq[20]` em que pergunta saíram, `dv {a,i,p}` Android/iPhone/computador, `app` abriu pelo app instalado, `noi` modo noite, `ss` som desligado, `hr[24]` aberturas por hora, `lg {código: n}` campeonatos, `aj` ajudas, `ex` dicas extras, `tm`/`tg` soma do tempo médio por resposta e nº de partidas, `on` partidas online, `sl` salas criadas, `sj`/`sn` partidas online e soma de jogadores, `rel` relatos. Guarda 180 dias (dia no fuso America/Sao_Paulo); `times` soma desde o começo (até 800 times).

Endpoints:
- `GET /api/ranking`: `{ total, by: { 1: {total, nplayers, best[], players[], recent[]}, 2: {...} } }`, só partidas com `v >= SCORE_V`
- `POST /api/ranking`: `{ per: 20, lvl, lg, lgs: [códigos], results: [{name, hits, time, pts}] }`. Valida nome, tempo (≤ 31 s por pergunta) e pontos (entre 50×bônus e 200×bônus por acerto). O bônus é recalculado no servidor a partir de `lgs`.
- `POST /api/stat`: eventos anônimos (inclui quem não participa do ranking), lista completa no topo de `stat.mjs`: `open` (1 vez por sessão, com tipo de aparelho, app, tema e som), `start`, `quit` (sair no meio ou fechar a página: `pagehide`), `game` (fim: campeonatos, times acertados/errados, ajudas, extras, tempo médio), `sala`, `salajogo`, `rel`. A lógica fica em `aplicar()` (testável) e grava com `onlyIfMatch` e nova tentativa.
- O painel (`admin.html`) mostra essas contagens na parte "Como o jogo está sendo usado" (montada por `uso()` em `admin.mjs`): times mais difíceis e mais fáceis (mín. 5 aparições), partidas até o fim, ajudas e tempo, celulares e app, noite e som, horários, todos os campeonatos, salas online e relatos (com link para o Netlify Forms).
- `GET /api/admin` e `POST /api/admin` (`{action:"delete", name}` ou `{action:"reset", confirm:"APAGAR"}`): exige `Authorization: Bearer <ADMIN_SENHA>`; comparação em tempo constante.

Cada função exporta a lógica testável (`handle`, `handleStat`, `handleAdmin`, `cleanName`, `mult`, `summarize`, `report`) separada do `default` que cria o store. Para testar sem Netlify, passe um store em memória com `get(key, {type:"json"})` e `setJSON(key, value)`.

## PWA e service worker

- `sw.js`: página inicial com rede primeiro (cai na cópia salva se estiver offline); `estilo.css`, `times.js` e `jogo.js` com `?v=N` guardados na instalação e usados direto da cópia (o endereço muda a cada versão); ícones, manifesto e fontes com cache e atualização por trás; **nunca** guarda `/api/*` nem `/admin`.
- `manifest.webmanifest`: `start_url "./"`, `display "standalone"`, tema `#1fb1ff`.
- iPhone não tem instalação automática: o aviso mostra passos e uma seta (iOS 26+: botão ⋯ embaixo à direita; iOS antigo: Compartilhar no meio; iPad: em cima). O aviso volta a cada 3 dias até instalar.
- **Link para o Netlify (exigência do plano Open Source):** o rodapé da tela inicial e da tela de resultado tem o link "This site is powered by Netlify" para https://www.netlify.com, escrito no HTML (o selo do canto é colocado pelo Netlify e não aparece no código da página). Não tirar; o `verificar` confere.
- O selo "Powered by Netlify" fica no canto de baixo: o `body` tem espaço extra embaixo para ele não cobrir botões. Não esconder o selo por código.

## Armazenamento no aparelho

`localStorage`: `adt-names`, `adt-cfg2` (lg, lvl, per, rk), `adt-stats` (histórico por jogador), `adt-seen` e `adt-seq` (rodízio de times), `adt-inst` e `adt-installed` (aviso de instalação), `adt-tema` (`"dia"` ou `"noite"`; sem valor segue o celular), `adt-som` (`true`/`false`, padrão ligado), `adt-rel` (relatos enviados hoje: `{d, n}`). `sessionStorage`: `adt-open` (abertura já contada), `adm` (senha no painel), `adt-sala` (sala online atual). Sempre usar `try/catch`. O app instalado no iPhone tem armazenamento separado do Safari.

## Estilo e cuidados

- Texto da interface em **português do Brasil**, curto e simples (público: crianças).
- Visual: céu azul, gramado listrado, bola mascote, botões grossos com borda `#1d1a4f`, opções coloridas (vermelho, azul, laranja, verde, roxo), confete nos acertos. No modo noite: céu azul-marinho com estrelas e lua, gramado escuro, cartões azul-escuros com texto claro. Respeitar `prefers-reduced-motion`.
- Camisa na pergunta: 140 px (até 400 px de largura: 118 px; telas baixas, até 700 px de altura: 76 px). A janela da resposta fica acima do selo "Powered by Netlify" (o `.ov` tem espaço embaixo para ele).
- Botões com pelo menos 44 px, inputs com 16 px (evita zoom no iPhone), `env(safe-area-inset-*)` nas bordas.
- Mensagem do WhatsApp: `https://wa.me/?text=...` com o link do site (constante `SITE`).
- Testar no celular (largura de 360 a 430 px): a pergunta com as 5 opções deve caber sem rolar na maioria dos aparelhos.
