# Adivinhe o time ⚽

Jogo de quiz de futebol para crianças, em português do Brasil, **gratuito, sem anúncios e de código aberto**.

**Jogar:** https://adivinhe-o-time.netlify.app

A criança vê uma camisa genérica com as cores e o padrão do uniforme de um time, lê 3 dicas e escolhe entre 5 opções. Tem 302 times de 14 campeonatos, modo fácil e difícil, vários jogadores no mesmo celular, salas online para até 10 amigos, ranking geral, modo noite e instalação como app (PWA).

Feito por um pai para o filho, e compartilhado com outras famílias.

## Como rodar no computador

Não tem build nem framework: a pasta `public/` é servida como está.

```
npm install
netlify dev
```

Os times e as dicas ficam em `public/times.js`; o jogo em `public/jogo.js` e o visual em `public/estilo.css`. As funções do servidor ficam em `netlify/functions/` (Netlify Functions + Netlify Blobs). O guia completo do código está em [CLAUDE.md](CLAUDE.md). Antes de enviar uma mudança, rode `node scripts/verificar.mjs`.

## Como ajudar

- Achou um erro numa dica? Use o botão "Achou um erro nesta pergunta?" no jogo, ou abra uma issue.
- Mudanças são bem-vindas por pull request. Regras de conteúdo: nunca desenhar escudos ou logos reais; só fatos certos, com o ano.
- Leia o [código de conduta](CODE_OF_CONDUCT.md).

## Licença

[MIT](LICENSE). Nomes de clubes são usados só para identificar os times; o jogo não usa escudos, logos nem marcas dos clubes.

---

## English

**Adivinhe o time** ("Guess the team") is a free, ad-free, open-source football (soccer) quiz for kids, in Brazilian Portuguese. Players see a generic jersey with a club's colours and pattern, read three clues and pick one of five answers. It includes 302 clubs from 14 leagues, easy and hard modes, pass-the-phone multiplayer, online rooms for up to 10 friends, a global leaderboard, a night theme and PWA install.

Plain HTML/CSS/JS (no build step) in `public/`, with Netlify Functions and Netlify Blobs for the leaderboard, online rooms and anonymous usage counts. Contributions are welcome; please follow the [Code of Conduct](CODE_OF_CONDUCT.md). Licensed under [MIT](LICENSE).

Powered by [Netlify](https://www.netlify.com).
