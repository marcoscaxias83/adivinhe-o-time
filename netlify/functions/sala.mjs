// Salas online do "Adivinhe o time": até 10 amigos, cada um no seu celular, com as mesmas perguntas.
// GET  /api/sala?c=12345  -> estado da sala (sem os códigos secretos dos jogadores)
// POST /api/sala {a: "criar" | "entrar" | "sair" | "tirar" | "opcoes" | "comecar" | "jogada" | "denovo", ...}
// Quem cria a sala é o "dono": escolhe campeonatos e nível, pode tirar jogadores e começa a partida.
// Cada jogador joga no seu ritmo; o servidor só guarda o placar de cada um.
import { getStore } from "@netlify/blobs";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { cleanName, mult } from "./ranking.mjs";

export const MAX_P = 10;          // jogadores por sala
export const PER = 20;            // perguntas por partida
export const LIM_S = 31;          // segundos por pergunta (mesmo limite do ranking)
const VIDA = 3 * 3600e3;          // a sala some 3 horas depois de criada
const LGS = ["br", "ar", "sa", "mx", "us", "en", "es", "it", "de", "fr", "pt", "eu", "as", "af"];
const KEY = c => "sala/" + c;

const json = (x, status = 200) => new Response(JSON.stringify(x), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});
const erro = (msg, status = 400, cod) => json({ ok: false, error: msg, cod }, status);
const hash = t => createHash("sha256").update(String(t)).digest("hex");
const nrm = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const str = (s, max) => typeof s === "string" && s.length > 0 && s.length <= max;

// o que todos podem ver da sala
export function vista(s, agora = Date.now()) {
  return {
    c: s.c, st: s.st, ver: s.ver, lvl: s.lvl, lgs: s.lgs, host: s.host, jogo: s.jogo || 0,
    Q: s.st === "espera" ? null : s.Q, t0: s.t0 || 0, fimAte: s.fimAte || 0, agora,
    p: s.p.map(p => ({ id: p.id, n: p.n, h: p.h, s: p.s, q: p.q, t: p.t, fim: p.fim, out: p.out }))
  };
}

// a partida acaba quando todos terminaram ou saíram, ou quando passou o tempo máximo
function talvezFim(s, agora) {
  if (s.st === "jogo" && (s.p.every(p => p.fim || p.out) || agora > s.fimAte)) s.st = "fim";
}

function dono(s, id, tk) {
  const p = s.p.find(p => p.id === id);
  return p && p.tk === hash(tk) ? p : null;
}

function validaQ(Q) {
  if (!Array.isArray(Q) || Q.length !== PER) return false;
  // (um time pode repetir quando o campeonato escolhido tem menos de 20 times)
  for (const q of Q) {
    if (!q || !str(q.n, 40) || !str(q.h, 300) || !Array.isArray(q.o) || q.o.length !== 5) return false;
    if (!q.o.every(o => str(o, 40)) || !q.o.includes(q.n) || new Set(q.o).size !== 5) return false;
  }
  return true;
}

// lê, muda e grava com controle de versão (etag): se dois mudarem ao mesmo tempo, tenta de novo
async function mudar(store, c, fn, tentativas = 12) {
  for (let i = 0; i < tentativas; i++) {
    if (i) await new Promise(r => setTimeout(r, 15 + Math.random() * 40 * i)); // espera um pouco antes de tentar de novo
    const r = await store.getWithMetadata(KEY(c), { type: "json" });
    const agora = Date.now();
    if (!r || !r.data || agora - r.data.cr > VIDA) return { erro: erro("Não achei essa sala. Confira o código.", 404, "nao") };
    const s = r.data;
    const out = fn(s, agora);
    if (out && out.erro) return out;
    s.up = agora;
    const w = await store.setJSON(KEY(c), s, { onlyIfMatch: r.etag });
    if (!w || w.modified !== false) return { s, out, agora };
  }
  return { erro: erro("A sala está muito movimentada. Tente de novo.", 409, "ocupada") };
}

async function novoCodigo(store, agora) {
  for (let i = 0; i < 30; i++) {
    const c = String(randomInt(10000, 100000));
    const r = await store.getWithMetadata(KEY(c), { type: "json" });
    if (!r) return { c, etag: null };
    if (agora - (r.data && r.data.cr || 0) > VIDA) return { c, etag: r.etag }; // sala velha: reaproveita
  }
  return null;
}

// apaga salas velhas de vez em quando (para o armazenamento não crescer)
async function limpar(store, agora) {
  try {
    const { blobs } = await store.list({ prefix: "sala/" });
    let n = 0;
    for (const b of blobs) {
      if (n >= 40) break;
      const s = await store.get(b.key, { type: "json" });
      if (!s || agora - s.cr > VIDA) { await store.delete(b.key); n++; }
    }
  } catch (e) { /* não atrapalha o jogo */ }
}

export async function handleSala(req, store, { limpeza = Math.random() < 0.1 } = {}) {
  if (req.method === "GET") {
    const c = new URL(req.url).searchParams.get("c");
    if (!/^\d{5}$/.test(c || "")) return erro("Código da sala inválido.");
    const s = await store.get(KEY(c), { type: "json" });
    const agora = Date.now();
    if (!s || agora - s.cr > VIDA) return erro("Não achei essa sala. Confira o código.", 404, "nao");
    talvezFim(s, agora);
    return json({ ok: true, sala: vista(s, agora) });
  }
  if (req.method !== "POST") return erro("Método não permitido.", 405);
  let b;
  try { b = await req.json(); } catch (e) { return erro("Pedido inválido."); }
  if (!b || typeof b !== "object") return erro("Pedido inválido.");
  const a = b.a, ver = String(b.ver || "").slice(0, 10);

  if (a === "criar") {
    const n = cleanName(b.nome);
    if (!n) return erro("Esse nome não pode. Use só letras, de 2 a 15.", 400, "nome");
    const lvl = b.lvl === 2 ? 2 : 1;
    const lgs = Array.isArray(b.lgs) ? [...new Set(b.lgs.filter(k => LGS.includes(k)))] : [];
    if (!lgs.length) return erro("Escolha pelo menos um campeonato.");
    const agora = Date.now();
    const cod = await novoCodigo(store, agora);
    if (!cod) return erro("Não consegui criar a sala agora. Tente de novo.", 503);
    const id = randomBytes(6).toString("hex"), tk = randomBytes(16).toString("hex");
    const s = {
      v: 1, c: cod.c, cr: agora, up: agora, ver, st: "espera", host: id, lvl, lgs, jogo: 0, Q: null, t0: 0, fimAte: 0,
      p: [{ id, tk: hash(tk), n, h: 0, s: 0, q: 0, t: 0, fim: false, out: false }]
    };
    const w = await store.setJSON(KEY(cod.c), s, cod.etag ? { onlyIfMatch: cod.etag } : { onlyIfNew: true });
    if (w && w.modified === false) return erro("Não consegui criar a sala agora. Tente de novo.", 409, "ocupada");
    if (limpeza) await limpar(store, agora);
    return json({ ok: true, id, tk, sala: vista(s, agora) });
  }

  const c = String(b.c || "");
  if (!/^\d{5}$/.test(c)) return erro("O código da sala tem 5 números.", 400, "codigo");

  if (a === "entrar") {
    // voltar para a sala (ex.: a página recarregou): basta o id e o código secreto
    if (b.id && b.tk) {
      const r = await mudar(store, c, (s) => (dono(s, b.id, b.tk) ? null : { erro: erro("Você não está mais nesta sala.", 403, "fora") }));
      return r.erro || json({ ok: true, id: b.id, tk: b.tk, sala: vista(r.s, r.agora) });
    }
    const n = cleanName(b.nome);
    if (!n) return erro("Esse nome não pode. Use só letras, de 2 a 15.", 400, "nome");
    const id = randomBytes(6).toString("hex"), tk = randomBytes(16).toString("hex");
    const r = await mudar(store, c, (s) => {
      if (s.ver && ver && s.ver !== ver) return { erro: erro("Seu jogo está numa versão diferente da do seu amigo. Feche e abra o jogo de novo.", 409, "versao") };
      if (s.st !== "espera") return { erro: erro("Essa partida já começou. Peça para o dono da sala começar outra.", 409, "comecou") };
      if (s.p.length >= MAX_P) return { erro: erro(`A sala está cheia (${MAX_P} jogadores).`, 409, "cheia") };
      if (s.p.some(p => nrm(p.n) === nrm(n))) return { erro: erro(`Já tem um ${n} na sala. Use outro nome ou apelido.`, 409, "repetido") };
      s.p.push({ id, tk: hash(tk), n, h: 0, s: 0, q: 0, t: 0, fim: false, out: false });
    });
    return r.erro || json({ ok: true, id, tk, sala: vista(r.s, r.agora) });
  }

  if (!b.id || !b.tk) return erro("Pedido inválido.");

  if (a === "sair") {
    const r = await mudar(store, c, (s) => {
      const p = dono(s, b.id, b.tk);
      if (!p) return null;
      if (s.st === "espera") {
        s.p = s.p.filter(x => x !== p);
        if (s.host === p.id && s.p.length) s.host = s.p[0].id; // o próximo vira dono
        if (!s.p.length) s.cr = 0; // sala vazia: some
      } else p.out = true;
    });
    return r.erro || json({ ok: true });
  }

  if (a === "tirar") {
    const r = await mudar(store, c, (s) => {
      const p = dono(s, b.id, b.tk);
      if (!p || s.host !== p.id) return { erro: erro("Só o dono da sala pode tirar jogadores.", 403) };
      if (s.st !== "espera") return { erro: erro("Não dá para tirar ninguém durante a partida.", 409) };
      s.p = s.p.filter(x => x.id === p.id || x.id !== b.alvo);
    });
    return r.erro || json({ ok: true, sala: vista(r.s, r.agora) });
  }

  if (a === "comecar") {
    if (!validaQ(b.Q)) return erro("Perguntas inválidas.");
    const lvl = b.lvl === 2 ? 2 : 1;
    const r = await mudar(store, c, (s, agora) => {
      const p = dono(s, b.id, b.tk);
      if (!p || s.host !== p.id) return { erro: erro("Só o dono da sala pode começar.", 403) };
      if (s.st === "jogo") return { erro: erro("A partida já começou.", 409, "comecou") };
      if (s.p.length < 2) return { erro: erro("Espere pelo menos um amigo entrar.", 409, "sozinho") };
      const lgs = Array.isArray(b.lgs) ? [...new Set(b.lgs.filter(k => LGS.includes(k)))] : [];
      if (lgs.length) s.lgs = lgs;
      s.lvl = lvl;
      s.st = "jogo"; s.Q = b.Q; s.jogo = (s.jogo || 0) + 1;
      s.t0 = agora + 6000; // 6 s para todos verem a contagem 3, 2, 1
      s.fimAte = s.t0 + PER * LIM_S * 1000 + 90e3;
      for (const x of s.p) Object.assign(x, { h: 0, s: 0, q: 0, t: 0, fim: false, out: false });
    });
    return r.erro || json({ ok: true, sala: vista(r.s, r.agora) });
  }

  if (a === "jogada") {
    const q = Math.floor(+b.q), h = Math.floor(+b.h), sc = Math.round(+b.s), t = Math.round(+b.t);
    if (![q, h, sc, t].every(Number.isFinite) || q < 0 || q > PER || h < 0 || h > q || sc < 0 || t < 0) return erro("Jogada inválida.");
    const r = await mudar(store, c, (s, agora) => {
      const p = dono(s, b.id, b.tk);
      if (!p) return { erro: erro("Você não está nesta sala.", 403, "fora") };
      if (s.st === "espera" || (b.jogo && b.jogo !== s.jogo)) return { erro: erro("Essa partida já acabou.", 409, "outra") };
      if (q < p.q) return null; // chegou atrasada: ignora
      if (sc > Math.ceil(h * 200 * mult(s.lgs)) || t > q * LIM_S * 1000) return { erro: erro("Jogada inválida.") };
      Object.assign(p, { q, h, s: sc, t, fim: !!b.fim || q >= PER });
      talvezFim(s, agora);
    });
    return r.erro || json({ ok: true, sala: vista(r.s, r.agora) });
  }

  if (a === "opcoes") {
    // o dono troca campeonatos e nível enquanto espera
    const lgs = Array.isArray(b.lgs) ? [...new Set(b.lgs.filter(k => LGS.includes(k)))] : [];
    if (!lgs.length) return erro("Escolha pelo menos um campeonato.");
    const r = await mudar(store, c, (s) => {
      const p = dono(s, b.id, b.tk);
      if (!p || s.host !== p.id) return { erro: erro("Só o dono da sala pode mudar as opções.", 403) };
      if (s.st === "jogo") return { erro: erro("A partida já começou.", 409, "comecou") };
      s.lvl = b.lvl === 2 ? 2 : 1; s.lgs = lgs;
    });
    return r.erro || json({ ok: true, sala: vista(r.s, r.agora) });
  }

  if (a === "denovo") {
    // depois da partida, o dono volta a sala para a espera (pode entrar mais gente)
    const r = await mudar(store, c, (s) => {
      const p = dono(s, b.id, b.tk);
      if (!p || s.host !== p.id) return { erro: erro("Só o dono da sala pode fazer isso.", 403) };
      s.st = "espera"; s.Q = null; s.t0 = 0; s.fimAte = 0;
      s.p = s.p.filter(x => !x.out);
      for (const x of s.p) Object.assign(x, { h: 0, s: 0, q: 0, t: 0, fim: false });
    });
    return r.erro || json({ ok: true, sala: vista(r.s, r.agora) });
  }

  return erro("Ação desconhecida.");
}

export default async (req) => handleSala(req, getStore({ name: "adivinhe-salas", consistency: "strong" }));

export const config = { path: "/api/sala" };
