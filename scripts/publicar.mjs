// Publica o Adivinhe o time no Netlify, sem passos manuais.
//
//   publicar              confere, sobe a versão (17 -> 18), publica e confere o site
//   publicar 20           o mesmo, mas com a versão 20
//   publicar --mesma      publica de novo sem mudar a versão (ex.: o envio anterior falhou)
//   publicar --teste      publica só um link de teste (rascunho), sem mexer no site oficial nem na versão
//   publicar --sem-enviar confere e sobe a versão nos arquivos, mas não publica
//   publicar --sim        não pergunta "Publicar agora?" (para rodar sem ninguém olhando)
//   publicar --forcar     publica mesmo se o site estiver numa versão mais nova que esta pasta
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import readline from "node:readline/promises";
import { ROOT, verificar, mostrar, trocarVersao } from "./verificar.mjs";

const SITE = "https://adivinhe-o-time.netlify.app";
const SITE_ID = "d76a83a8-0449-4695-8476-208fd48a3962"; // site adivinhe-o-time (dispensa o "netlify link")

const args = process.argv.slice(2);
const tem = f => args.includes(f);
if (tem("--ajuda") || tem("-h") || tem("/?")) {
  console.log(readFileSync(new URL(import.meta.url), "utf8").split("\nimport")[0].replace(/^\/\/ ?/gm, ""));
  process.exit(0);
}
const conhecidas = ["--mesma", "--teste", "--sem-enviar", "--sim", "--forcar"];
const estranhas = args.filter(a => !conhecidas.includes(a) && !/^\d+$/.test(a));
if (estranhas.length) parar(`Opção desconhecida: ${estranhas.join(" ")}. Use "publicar --ajuda" para ver as opções.`);
const numero = args.find(a => /^\d+$/.test(a));
const mesma = tem("--mesma"), teste = tem("--teste"), semEnviar = tem("--sem-enviar"), sim = tem("--sim"), forcar = tem("--forcar");

function parar(msg) { console.log(`\n✖ ${msg}\n`); process.exit(1); }
const titulo = t => console.log(`\n=== ${t} ===\n`);
const sh = (cmd, opts = {}) => spawnSync(cmd, { shell: true, cwd: ROOT, stdio: "inherit", ...opts });
const esperar = ms => new Promise(r => setTimeout(r, ms));

async function versaoOnline() {
  try {
    const r = await fetch(`${SITE}/?nocache=${Date.now()}`, { cache: "no-store", signal: AbortSignal.timeout(15000) });
    const m = (await r.text()).match(/<meta name="version" content="(\d+)">/);
    return m ? +m[1] : null;
  } catch { return null; }
}

async function perguntar(texto) {
  if (sim) return true;
  if (!process.stdin.isTTY) parar('Sem janela para perguntar. Rode de novo com --sim para publicar sem pergunta.');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const r = (await rl.question(texto)).trim().toLowerCase();
  rl.close();
  return r === "s" || r === "sim";
}

// ---------- 1. conferir ----------
titulo("1. Conferindo o projeto");
let r = verificar();
mostrar(r);
if (r.erros.length) parar("Corrija os problemas acima antes de publicar. Nada foi alterado.");
const atual = r.versao;

// ---------- 2. versão ----------
titulo("2. Versão");
const online = await versaoOnline();
console.log(`  Versão nesta pasta: ${atual}`);
console.log(`  Versão no site:     ${online ?? "(não consegui ler o site agora)"}`);
if (online != null && online > atual && !forcar)
  parar(`O site já está na versão ${online}, e esta pasta é a ${atual}. Parece uma pasta antiga.\n  Abra a pasta da versão mais nova. Se quiser publicar esta mesmo assim, use --forcar.`);

let alvo = atual;
if (teste) console.log("  Teste: a versão não muda e o site oficial não é alterado.");
else if (mesma) console.log(`  Publicar de novo a versão ${atual}, sem mudar o número.`);
else {
  alvo = numero ? +numero : atual + 1;
  if (alvo <= atual && !forcar) parar(`A versão nova (${alvo}) precisa ser maior que a atual (${atual}). Para publicar sem mudar o número, use --mesma.`);
  console.log(`  Versão nova:        ${alvo}`);
}

// ---------- 3. confirmar e trocar o número da versão ----------
if (!semEnviar) {
  const ok = await perguntar(teste ? "\nPublicar um link de TESTE agora? (s/n) " : `\nPublicar a versão ${alvo} no site ${SITE}? (s/n) `);
  if (!ok) parar("Cancelado. Nada foi alterado.");
}
if (alvo !== atual) {
  titulo(`3. Trocando a versão ${atual} -> ${alvo}`);
  for (const [arq, txt] of trocarVersao(ROOT, alvo)) { writeFileSync(join(ROOT, arq), txt, "utf8"); console.log("  ✔ " + arq); }
  r = verificar();
  if (r.erros.length || r.versao !== alvo) { mostrar(r); parar("Algo deu errado ao trocar a versão. Confira os arquivos acima."); }
}
if (semEnviar) { console.log(`\n✔ Pronto. Arquivos na versão ${alvo}. Nada foi publicado (--sem-enviar).\n`); process.exit(0); }

// ---------- 4. publicar ----------
titulo(teste ? "4. Publicando link de teste" : "4. Publicando no Netlify");
if (sh("netlify --version", { stdio: "ignore" }).status !== 0)
  parar('O Netlify CLI não está instalado. Rode no PowerShell:\n    npm.cmd install -g netlify-cli\n    netlify.cmd login\n  e depois "publicar" de novo.');
if (!existsSync(join(ROOT, "node_modules", "@netlify", "blobs"))) {
  console.log("  Instalando dependências (npm install)...");
  if (sh("npm install --no-audit --no-fund").status !== 0) parar("O npm install falhou. Veja a mensagem acima.");
}
const msg = teste ? "Teste" : `Versao ${alvo}`;
const deploy = sh(`netlify deploy ${teste ? "" : "--prod"} --site ${SITE_ID} --message "${msg}"`);
if (deploy.status !== 0)
  parar(`O envio para o Netlify falhou (veja a mensagem acima).${alvo !== atual ? `\n  Os arquivos já estão na versão ${alvo}. Para tentar de novo sem subir outro número:\n    publicar --mesma` : ""}`);
if (teste) {
  console.log(`\n✔ Link de teste criado: é o endereço "Draft URL" acima. O site oficial não mudou.
  - O link só abre com login no Netlify (proteção de links de teste do site).
  - O ranking do link de teste é o MESMO do site oficial: para só testar, escolha "Não participar".
  - Gostou? Publique de verdade com:  publicar\n`);
  process.exit(0);
}

// ---------- 5. conferir o site ----------
titulo("5. Conferindo o site");
let v = null;
for (let i = 0; i < 6 && v !== alvo; i++) { if (i) await esperar(5000); v = await versaoOnline(); }
console.log(v === alvo ? `  ✔ ${SITE} mostra a versão ${alvo}` : `  ⚠ O site ainda mostra a versão ${v ?? "?"}; pode levar alguns segundos. Abra ${SITE} para conferir.`);
try {
  const j = await (await fetch(`${SITE}/api/ranking`, { cache: "no-store", signal: AbortSignal.timeout(15000) })).json();
  console.log(typeof j.total === "number" ? `  ✔ Ranking geral respondendo (${j.total} partidas no ranking)` : "  ⚠ O ranking respondeu de um jeito estranho");
} catch { console.log("  ⚠ Não consegui abrir o ranking (/api/ranking)"); }
try {
  const a = await fetch(`${SITE}/api/admin`, { cache: "no-store", signal: AbortSignal.timeout(15000) }); // sem senha: só confere se a função existe
  console.log(a.status === 401 ? "  ✔ Painel do admin no ar, com senha configurada"
    : a.status === 503 ? "  ⚠ Painel do admin sem senha configurada (ADMIN_SENHA)" : `  ⚠ Painel do admin respondeu ${a.status}`);
} catch { console.log("  ⚠ Não consegui abrir o painel do admin (/api/admin)"); }

// ---------- 6. histórico (se a pasta usa git) ----------
if (existsSync(join(ROOT, ".git"))) {
  titulo("6. Guardando no histórico (git)");
  sh("git add -A");
  sh(`git commit -q -m "Versão ${alvo}"`);
  if (alvo !== atual || sh(`git rev-parse -q --verify refs/tags/v${alvo}`, { stdio: "ignore" }).status !== 0) sh(`git tag -f v${alvo}`);
  console.log(`  ✔ Guardado como v${alvo}`);
  // código aberto: manda também para o GitHub (se tiver o "origin" configurado)
  if (sh("git remote get-url origin", { stdio: "ignore" }).status === 0) {
    const p = sh(`git push -q origin HEAD && git push -q -f origin v${alvo}`);
    console.log(p.status === 0 ? "  ✔ Enviado para o GitHub" : "  ⚠ Não consegui enviar para o GitHub (o site já está no ar; rode \"git push\" depois)");
  }
}

console.log(`\n✔ Versão ${alvo} publicada: ${SITE}\n`);
