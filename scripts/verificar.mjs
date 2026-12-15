// Confere o projeto antes de publicar.
// Uso:  node scripts/verificar.mjs
// Erros (✖) impedem a publicação; avisos (⚠) só informam.
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import vm from "node:vm";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// ---------- onde o número da versão aparece ----------
// re: grupo 1 = texto antes do número, grupo 2 = número, grupo 3 = texto depois
// qtd: [mínimo, máximo] de vezes que o trecho deve aparecer no arquivo
export const LUGARES = [
  { arq: "public/index.html", nome: "index.html, <meta name=\"version\">", re: /(<meta name="version" content=")(\d+)(">)/g, qtd: [1, 1] },
  { arq: "public/index.html", nome: "index.html, \"Versão N\" (tela inicial e resultado)", re: /(<span class="ver">Versão )(\d+)(<\/span>)/g, qtd: [2, 2] },
  { arq: "public/sw.js", nome: "sw.js, CACHE", re: /(const CACHE = "adivinhe-v)(\d+)(")/g, qtd: [1, 1] },
  { arq: "public/sw.js", nome: "sw.js, arquivos guardados (?v=N)", re: /(\.\/(?:estilo\.css|times\.js|jogo\.js)\?v=)(\d+)(")/g, qtd: [3, 3] },
  { arq: "public/index.html", nome: "index.html, estilo.css/times.js/jogo.js (?v=N)", re: /((?:estilo\.css|times\.js|jogo\.js)\?v=)(\d+)(")/g, qtd: [3, 3] },
  { arq: "public/admin.html", nome: "admin.html, admin.css/admin.js (?v=N)", re: /((?:admin\.css|admin\.js)\?v=)(\d+)(")/g, qtd: [2, 2] },
  { arq: "package.json", nome: "package.json, version", re: /("version":\s*")(\d+)(\.\d+\.\d+")/g, qtd: [1, 1], depois: '.0.0"' },
  { arq: "LEIA-ME.txt", nome: "LEIA-ME.txt, título", re: /(ADIVINHE O TIME — VERSÃO )(\d+)()/g, qtd: [1, 1] },
  { arq: "LEIA-ME.txt", nome: "LEIA-ME.txt, nome da pasta", re: /(adivinhe-o-time-v)(\d+)()/g, qtd: [0, 20] },
  { arq: "LEIA-ME.txt", nome: "LEIA-ME.txt, \"Versão N\"", re: /("Versão )(\d+)(")/g, qtd: [0, 20] },
  { arq: "CLAUDE.md", nome: "CLAUDE.md, versão atual", re: /(Versão atual: \*\*)(\d+)(\*\*)/g, qtd: [1, 1], opcional: true },
];

const ler = (root, arq) => readFileSync(join(root, arq), "utf8");
// arquivos de código do jogo, na ordem em que o index.html carrega
export const JS_JOGO = ["public/times.js", "public/jogo.js"], JS_ADMIN = ["public/admin.js"];

// Lê o número da versão em cada lugar. Devolve { versoes: [{nome, numeros}], erros: [] }
export function lerVersoes(root = ROOT) {
  const out = [], erros = [];
  for (const l of LUGARES) {
    if (!existsSync(join(root, l.arq))) { if (!l.opcional) erros.push(`Arquivo não encontrado: ${l.arq}`); continue; }
    const nums = [...ler(root, l.arq).matchAll(l.re)].map(m => +m[2]);
    if (nums.length < l.qtd[0] || nums.length > l.qtd[1])
      erros.push(`${l.nome}: esperava ${l.qtd[0] === l.qtd[1] ? l.qtd[0] : `${l.qtd[0]} a ${l.qtd[1]}`} ocorrência(s), achei ${nums.length}`);
    out.push({ ...l, numeros: nums });
  }
  return { versoes: out, erros };
}

// Troca o número da versão em todos os lugares (não confere nada; rode verificar depois)
export function trocarVersao(root, n) {
  const porArquivo = new Map();
  for (const l of LUGARES) {
    if (!existsSync(join(root, l.arq))) continue;
    if (!porArquivo.has(l.arq)) porArquivo.set(l.arq, ler(root, l.arq));
    porArquivo.set(l.arq, porArquivo.get(l.arq).replace(l.re, (_, a, _n, c) => a + n + (l.depois ?? c)));
  }
  // sublinhado "=====" do título do LEIA-ME acompanha o tamanho do título
  if (porArquivo.has("LEIA-ME.txt"))
    porArquivo.set("LEIA-ME.txt", porArquivo.get("LEIA-ME.txt").replace(/^(ADIVINHE O TIME — VERSÃO \d+)(\r?\n)=+/m, (_, t, nl) => t + nl + "=".repeat(t.length)));
  return porArquivo; // Map arquivo -> conteúdo novo
}

// ---------- ferramentas para ler trechos do código ----------
function scriptsInline(html) {
  return [...html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(m => !/type=["']?application\/(ld\+)?json/i.test(m[1])).map(m => m[2]);
}
// pega "function nome(...) { ... }" contando as chaves
function pegarFuncao(code, nome) {
  const i = code.search(new RegExp(`function ${nome}\\s*\\(`));
  if (i < 0) return null;
  let j = code.indexOf("{", i), nivel = 0;
  for (; j < code.length; j++) {
    if (code[j] === "{") nivel++;
    else if (code[j] === "}" && --nivel === 0) return code.slice(i, j + 1);
  }
  return null;
}
const pegarLinha = (code, re) => { const m = code.match(re); return m ? m[0] : null; };
const rodarJS = (code, ctx = {}) => vm.runInNewContext(code, ctx, { timeout: 5000 });
const mesmoConjunto = (a, b) => a.length === b.length && [...a].sort().join("|") === [...b].sort().join("|");

// ---------- verificação completa ----------
export function verificar(root = ROOT) {
  const erros = [], avisos = [], ok = [];
  const tentar = (titulo, fn) => { try { fn(); } catch (e) { erros.push(`${titulo}: ${e.message}`); } };

  // 1) versão igual em todos os lugares
  const { versoes, erros: ev } = lerVersoes(root);
  erros.push(...ev);
  const todos = new Set(versoes.flatMap(v => v.numeros));
  let versao = null;
  if (todos.size === 1) { versao = [...todos][0]; ok.push(`Versão ${versao} igual em todos os arquivos`); }
  else if (todos.size > 1) erros.push("Número da versão diferente entre os arquivos:\n" + versoes.filter(v => v.numeros.length).map(v => `      ${v.nome}: ${[...new Set(v.numeros)].join(", ")}`).join("\n"));

  // 2) sintaxe do JavaScript
  const index = ler(root, "public/index.html"), ranking = ler(root, "netlify/functions/ranking.mjs");
  const codigoJogo = [...scriptsInline(index), ...JS_JOGO.filter(a => existsSync(join(root, a))).map(a => ler(root, a))].join("\n");
  // cada arquivo separado precisa estar no index.html/admin.html e, os do jogo, guardados no sw.js (para funcionar offline)
  const sw = ler(root, "public/sw.js");
  for (const [html, arqs] of [["public/index.html", [...JS_JOGO, "public/estilo.css"]], ["public/admin.html", [...JS_ADMIN, "public/admin.css"]]]) {
    const h = ler(root, html);
    for (const a of arqs) {
      const nome = a.replace("public/", "");
      if (!existsSync(join(root, a))) erros.push(`Arquivo não encontrado: ${a}`);
      else if (!h.includes(`"${nome}?v=`)) erros.push(`${html} não carrega ${nome} (com "?v=N")`);
      else if (html.endsWith("index.html") && !sw.includes(`"./${nome}?v=`)) erros.push(`sw.js não guarda ${nome} (o jogo não abriria sem internet)`);
    }
  }
  // plano Open Source do Netlify: a página inicial precisa ter um link "This site is powered by Netlify" para netlify.com
  if (!/<a [^>]*href="https:\/\/www\.netlify\.com"[^>]*>This site is powered by Netlify<\/a>/.test(index))
    erros.push('index.html precisa do link "This site is powered by Netlify" para https://www.netlify.com (exigência do plano Open Source)');
  const ordem = JS_JOGO.map(a => index.indexOf(a.replace("public/", "") + "?v="));
  if (ordem.every(i => i >= 0) && ordem.some((i, k) => k && i < ordem[k - 1])) erros.push("index.html precisa carregar times.js antes de jogo.js");
  // salas online: o servidor da sala usa as mesmas regras de nome e bônus do ranking, e o limite de jogadores é o mesmo na tela
  if (existsSync(join(root, "netlify/functions/sala.mjs"))) {
    const sala = ler(root, "netlify/functions/sala.mjs");
    const prob = [];
    if (!/import\s*\{[^}]*\bcleanName\b[^}]*\bmult\b[^}]*\}\s*from\s*["']\.\/ranking\.mjs["']/.test(sala)) prob.push("sala.mjs precisa importar cleanName e mult de ranking.mjs");
    const max = (sala.match(/MAX_P\s*=\s*(\d+)/) || [])[1];
    if (!max) prob.push("não achei MAX_P em sala.mjs");
    else if (!index.includes(`<span id="lbN">1</span> de ${max})`)) prob.push(`a sala de espera (index.html) não mostra o limite de ${max} jogadores do servidor`);
    if (prob.length) erros.push("Salas online: " + prob.join("; "));
    else ok.push(`Salas online: mesmas regras do ranking e limite de ${max} jogadores igual no jogo e no servidor`);
  }
  // formulário "Relatar um problema" (Netlify Forms): sem isto o e-mail para de chegar sem aviso
  {
    const f = index.match(/<form\b[^>]*\bname="relato"[^>]*>[\s\S]*?<\/form>/);
    if (!f) erros.push('Formulário "relato" (Relatar um problema) não encontrado no index.html');
    else {
      const falta = [];
      if (!/data-netlify="true"/.test(f[0])) falta.push('data-netlify="true"');
      if (!/name="form-name" value="relato"/.test(f[0])) falta.push('<input type="hidden" name="form-name" value="relato">');
      for (const c of ["tipo", "mensagem", "info"]) if (!new RegExp(`name="${c}"`).test(f[0])) falta.push(`campo "${c}"`);
      if (falta.length) erros.push(`Formulário "relato" incompleto, falta: ${falta.join(", ")}`);
      else ok.push('Formulário "Relatar um problema" pronto para o Netlify Forms');
    }
  }
  for (const arq of ["public/index.html", "public/admin.html"]) {
    const html = ler(root, arq);
    if (/<script[^>]+\bsrc=["']?https?:/i.test(html)) erros.push(`${arq} carrega script de fora (o projeto não usa bibliotecas externas)`);
    for (const m of html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi)) {
      if (/type=["']?application\/(ld\+)?json/i.test(m[1])) continue;
      const linha0 = html.slice(0, m.index + m[0].indexOf(">") + 1).split("\n").length - 1;
      try { new vm.Script(m[2], { filename: arq, lineOffset: linha0 }); }
      catch (e) {
        const onde = (String(e.stack).split("\n")[0].match(/:(\d+)$/) || [])[1];
        erros.push(`Erro de JavaScript em ${arq}${onde ? `, linha ${onde}` : ""}: ${e.message}`);
      }
    }
  }
  for (const arq of [...JS_JOGO, ...JS_ADMIN]) {
    if (!existsSync(join(root, arq))) continue;
    try { new vm.Script(ler(root, arq), { filename: arq }); }
    catch (e) {
      const onde = (String(e.stack).split("\n")[0].match(/:(\d+)$/) || [])[1];
      erros.push(`Erro de JavaScript em ${arq}${onde ? `, linha ${onde}` : ""}: ${e.message}`);
    }
  }
  const funcs = readdirSync(join(root, "netlify/functions")).filter(f => /\.m?js$/.test(f));
  for (const f of funcs) {
    const r = spawnSync(process.execPath, ["--check", join(root, "netlify/functions", f)], { encoding: "utf8" });
    if (r.status !== 0) erros.push(`Erro de JavaScript em netlify/functions/${f}:\n${(r.stderr || "").trim().split("\n").slice(0, 6).join("\n")}`);
  }
  if (!erros.some(e => e.startsWith("Erro de JavaScript"))) ok.push(`JavaScript sem erro de sintaxe (times.js, jogo.js, admin.js, os HTML e ${funcs.length} funções)`);

  // 3) dados dos times
  let dados = null;
  tentar("Não consegui ler os dados dos times (D, TT, PL, SLV)", () => {
    const code = codigoJogo;
    if (!existsSync(join(root, "public/times.js"))) throw new Error("não achei public/times.js");
    if (!code.includes("const T=D.map(")) throw new Error("não achei 'const T=D.map(' em jogo.js");
    dados = rodarJS(ler(root, "public/times.js") + "\n;({L,GROUPS,D,TT,PL,SLV})");
    const cores = new Set([...pegarLinha(code, /const R=.*$/m).matchAll(/\b[A-Z]{1,2}="(#[0-9a-fA-F]{3,8})"/g)].map(m => m[1]));
    const { L, D, TT, PL, SLV } = dados;
    const PADROES = new Set(["solid", "v", "h", "d", "half", "dh", "check", "cross", "vc", "vee", "band"]);
    const nomes = new Map(), antes = erros.length, corSolta = [];
    D.forEach((t, i) => {
      const quem = `Time ${i + 1} (${t && t[0]})`;
      if (!Array.isArray(t) || t.length < 9 || t.length > 10) return erros.push(`${quem}: a linha precisa ter 9 ou 10 campos`);
      const [nome, liga, nivel, padrao, cs] = t;
      if (typeof nome !== "string" || !nome.trim()) erros.push(`${quem}: nome vazio`);
      if (nomes.has(nome)) erros.push(`Nome de time repetido: "${nome}" (linhas ${nomes.get(nome) + 1} e ${i + 1})`); else nomes.set(nome, i);
      if (!L[liga]) erros.push(`${quem}: liga "${liga}" não existe (use ${Object.keys(L).join(" ")})`);
      if (![1, 2, 3].includes(nivel)) erros.push(`${quem}: nível precisa ser 1, 2 ou 3`);
      if (!PADROES.has(padrao)) erros.push(`${quem}: padrão "${padrao}" não existe (use ${[...PADROES].join(" ")})`);
      if (!Array.isArray(cs) || !cs.length) erros.push(`${quem}: sem cores`);
      else if (cs.some(c => typeof c !== "string" || !/^#[0-9a-fA-F]{3,8}$/.test(c))) erros.push(`${quem}: cor inválida (use as constantes R K W B ...)`);
      else if (cs.some(c => !cores.has(c))) corSolta.push(nome);
      for (const k of [5, 6, 8]) if (typeof t[k] !== "string" || !t[k].trim()) erros.push(`${quem}: campo ${k + 1} vazio`);
      if (typeof t[7] !== "string") erros.push(`${quem}: campo 8 (apelido ou mascote) precisa ser texto`);
      if (L[liga] && !L[liga][1] && !t[9]) erros.push(`${quem}: liga "${liga}" precisa do país no 10º campo`);
    });
    for (const [mapa, obj] of Object.entries({ TT, PL, SLV }))
      for (const k of Object.keys(obj)) if (!nomes.has(k)) erros.push(`${mapa}: "${k}" não é nome de nenhum time (erro de digitação?)`);
    for (const [k, v] of Object.entries(TT)) if (!Array.isArray(v) || v.some(x => typeof x !== "string")) erros.push(`TT["${k}"] precisa ser uma lista de textos`);
    for (const [k, v] of Object.entries(PL)) if (typeof v !== "string") erros.push(`PL["${k}"] precisa ser texto`);
    if (erros.length === antes) ok.push(`${D.length} times conferidos (nomes únicos, ligas, níveis, padrões, cores e países)`);

    // avisos
    if (corSolta.length) avisos.push(`Cor com código solto em vez de constante (no Difícil não conta como "cor parecida"): ${corSolta.join(", ")}`);
    const m = index.match(/(\d+) times do mundo todo/);
    if (m && +m[1] !== D.length) avisos.push(`A descrição do site diz "${m[1]} times", mas há ${D.length} times no jogo`);
    for (const k of Object.keys(L)) {
      const n = D.filter(t => t[1] === k).length;
      if (n < 5) avisos.push(`Campeonato "${L[k][0]}" tem só ${n} time(s); as 5 opções vão completar com times de outro campeonato`);
    }
    // mesmo jogador como pista de dois times do mesmo campeonato
    const porLiga = {};
    for (const [time, txt] of Object.entries(PL)) {
      const liga = D[nomes.get(time)]?.[1];
      for (let j of txt.split(/,\s*|\s+e\s+/)) {
        j = j.replace(/\s*\(.*?\)\s*/g, "").trim().toLowerCase();
        if (!j) continue;
        const chave = liga + "|" + j;
        (porLiga[chave] ||= []).push(time);
      }
    }
    for (const [chave, times] of Object.entries(porLiga))
      if (times.length > 1) avisos.push(`Jogador "${chave.split("|")[1]}" é pista de ${times.join(" e ")} no mesmo campeonato`);
  });

  // 4) regras que existem no jogo e no servidor
  tentar("Bônus (LW e mult)", () => {
    const code = codigoJogo;
    const lwJ = rodarJS("(" + code.match(/const LW\s*=\s*(\{[^}]*\})/)[1] + ")");
    const lwS = rodarJS("(" + ranking.match(/const LW\s*=\s*(\{[^}]*\})/)[1] + ")");
    if (JSON.stringify(Object.entries(lwJ).sort()) !== JSON.stringify(Object.entries(lwS).sort()))
      return erros.push("LW (pesos dos campeonatos) diferente entre jogo.js e ranking.mjs");
    if (dados) {
      const semPeso = Object.keys(dados.L).filter(k => !lwJ[k]);
      if (semPeso.length) erros.push(`Campeonato(s) sem peso no LW: ${semPeso.join(", ")} (mude em jogo.js e em ranking.mjs)`);
    }
    const multJ = rodarJS(`const LW=${JSON.stringify(lwJ)};${pegarFuncao(code, "mult")};mult`);
    const multS = rodarJS(`const LW=${JSON.stringify(lwS)};${pegarFuncao(ranking, "mult")};mult`);
    const ks = Object.keys(lwJ);
    for (let bits = 1; bits < 1 << ks.length; bits++) {
      const lg = ks.filter((_, i) => bits & (1 << i));
      const a = multJ(lg), b = multS(lg);
      if (a !== b) return erros.push(`mult() dá resultado diferente no jogo (${a}) e no servidor (${b}) para [${lg.join(", ")}]`);
    }
    ok.push(`Bônus igual no jogo e no servidor (${(1 << ks.length) - 1} combinações de campeonatos testadas)`);
  });

  tentar("Regras de nome (nameProblem e cleanName)", () => {
    const code = codigoJogo;
    const arr = (src, n) => rodarJS(src.match(new RegExp(`const ${n}\\s*=\\s*(\\[[^\\]]*\\])`))[1]);
    const [bl1, bw1, bl2, bw2] = [arr(code, "BADL"), arr(code, "BADW"), arr(ranking, "BADL"), arr(ranking, "BADW")];
    if (!mesmoConjunto(bl1, bl2)) erros.push("Lista BADL (palavrões) diferente entre jogo.js e ranking.mjs");
    if (!mesmoConjunto(bw1, bw2)) erros.push("Lista BADW (palavras proibidas) diferente entre jogo.js e ranking.mjs");
    const jogo = rodarJS(`const BADL=${JSON.stringify(bl1)},BADW=${JSON.stringify(bw1)};${pegarLinha(code, /const nrm\s*=.*$/m)};${pegarFuncao(code, "nameProblem")};nameProblem`);
    const serv = rodarJS(`const BADL=${JSON.stringify(bl2)},BADW=${JSON.stringify(bw2)};${pegarLinha(ranking, /const norm\s*=.*$/m)};${pegarFuncao(ranking, "cleanName")};cleanName`);
    const testes = ["Pedro", "Ana Clara", "João Pedro", "Zé", "A", "Jo", "Bruno10", "Maria!", "Caaarlos", "Ana Maria Joana Luiza", "Maximiliano Jr", "Lia 😀",
      "Sexta", "Raul", "Ótario", "Pau Brasil", "Bobo", "Ana Bobo", "Fofão", "Ivo", ...bl1.map(b => "Ze" + b), ...bw1.map(w => "Ana " + w), ...bw1.map(w => w + "inho")];
    const dif = testes.filter(n => (jogo(n) === "") !== (serv(n) !== null));
    if (dif.length) erros.push(`O jogo e o servidor discordam sobre estes nomes: ${dif.join(", ")}`);
    else ok.push(`Regras de nome iguais no jogo e no servidor (${testes.length} nomes testados)`);
  });

  tentar("Tempo por pergunta", () => {
    const code = codigoJogo;
    const LV = rodarJS(code.match(/const LV\s*=\s*(\[.*?\]);/)[1]);
    const lim = ranking.match(/per\s*\*\s*(\d+)000/);
    if (lim && LV.some(v => v.s > +lim[1])) erros.push(`Um nível tem mais de ${lim[1]} s por pergunta, e o servidor recusa partidas acima disso (ranking.mjs)`);
  });

  return { erros, avisos, ok, versao };
}

export function mostrar({ erros, avisos, ok }) {
  for (const x of ok) console.log("  ✔ " + x);
  for (const x of avisos) console.log("  ⚠ " + x);
  for (const x of erros) console.log("  ✖ " + x);
}

// rodando direto: node scripts/verificar.mjs
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  console.log("\nConferindo o projeto...\n");
  const r = verificar(process.argv[2] || ROOT);
  mostrar(r);
  console.log(r.erros.length ? `\n${r.erros.length} problema(s) encontrado(s).\n` : "\nTudo certo.\n");
  process.exit(r.erros.length ? 1 : 0);
}
