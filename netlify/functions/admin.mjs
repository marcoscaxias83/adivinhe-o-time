// Painel do admin: GET /api/admin (relatório) e POST /api/admin (apagar jogador / zerar ranking)
// Protegido pela senha da variável de ambiente ADMIN_SENHA (configure no Netlify).
import { getStore } from "@netlify/blobs";
import { createHash, timingSafeEqual } from "node:crypto";

const json = (x, status = 200) => new Response(JSON.stringify(x), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});
const norm = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const pts = g => (g.s == null ? g.h * 100 : g.s);
const sp = iso => new Date(iso).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
const hash = s => createHash("sha256").update(String(s)).digest();

export function checkAuth(req, senha) {
  if (!senha) return "naoconfig";
  const got = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  return got && timingSafeEqual(hash(got), hash(senha)) ? "ok" : "negado";
}

export function report(games, stats) {
  const players = new Map(), leagues = {}, days = {};
  let hits = 0, qs = 0, multi = 0;
  const mode = { 1: 0, 2: 0 }, per = { 10: 0, 20: 0 };
  for (const g of games) {
    const k = norm(g.n);
    const p = players.get(k) || { n: g.n, games: 0, pts: 0, hits: 0, qs: 0, best: 0, f: 0, h: 0, first: g.d, last: g.d };
    p.n = g.n; p.games++; p.pts += pts(g); p.hits += g.h; p.qs += g.p; p.best = Math.max(p.best, pts(g)); p.last = g.d;
    if (g.l === 2) p.h++; else p.f++;
    players.set(k, p);
    hits += g.h; qs += g.p; if (g.m) multi++;
    mode[g.l] = (mode[g.l] || 0) + 1; per[g.p] = (per[g.p] || 0) + 1;
    for (const lg of String(g.g || "").split(" · ")[1]?.split(", ") || []) {
      const name = lg.replace(/ e mais \d+$/, "").trim(); if (name) leagues[name] = (leagues[name] || 0) + 1;
    }
    const d = sp(g.d), day = days[d] || { r: 0, names: new Set() };
    day.r++; day.names.add(k); days[d] = day;
  }
  const sd = (stats && stats.d) || {};
  const allDays = [...new Set([...Object.keys(sd), ...Object.keys(days)])].sort().slice(-30);
  return {
    gerado: new Date().toISOString(),
    total: games.length, jogadores: players.size, multi,
    acerto: qs ? Math.round(hits / qs * 100) : 0,
    modo: mode, perguntas: per,
    dias: allDays.map(d => ({ d, aberturas: sd[d]?.o || 0, partidas: sd[d]?.g || 0, jogadas: sd[d]?.j || 0, ranking: days[d]?.r || 0, nomes: days[d]?.names.size || 0 })),
    campeonatos: Object.entries(leagues).sort((a, b) => b[1] - a[1]).slice(0, 12),
    lista: [...players.values()].sort((a, b) => b.games - a.games || b.pts - a.pts),
    ultimas: games.slice(-60).reverse(),
    uso: uso(stats)
  };
}

// estatísticas anônimas (contadas por /api/stat) dos últimos 30 dias, e acertos/erros por time desde o começo
export function uso(stats) {
  const sd = (stats && stats.d) || {}, ks = Object.keys(sd).sort().slice(-30);
  const u = { desde: (stats && stats.desde) || null, dias: ks.length, s: 0, g: 0, q: 0, qq: Array(20).fill(0), dv: { a: 0, i: 0, p: 0 }, o: 0, app: 0, noi: 0, ss: 0,
    hr: Array(24).fill(0), sem: Array(7).fill(0), on: 0, sl: 0, sj: 0, sn: 0, rel: 0, aj: 0, ex: 0, tm: 0, tg: 0, gNovo: 0, lg: {} };
  for (const k of ks) {
    const d = sd[k];
    const novo = d.s != null || d.dv != null; // dia já com a contagem nova
    u.o += d.o || 0; u.g += d.g || 0;
    if (novo) { u.gNovo += d.g || 0; u.s += d.s || 0; u.q += d.q || 0; }
    (d.qq || []).forEach((v, i) => { u.qq[i] += v; });
    for (const x of ["a", "i", "p"]) u.dv[x] += (d.dv && d.dv[x]) || 0;
    for (const x of ["app", "noi", "ss", "on", "sl", "sj", "sn", "rel", "aj", "ex", "tm", "tg"]) u[x] += d[x] || 0;
    (d.hr || []).forEach((v, i) => { u.hr[i] += v; });
    u.sem[new Date(k + "T12:00:00Z").getUTCDay()] += d.o || 0;
    for (const [c, v] of Object.entries(d.lg || {})) u.lg[c] = (u.lg[c] || 0) + v;
  }
  u.abrNovo = ks.reduce((a, k) => a + (sd[k].dv ? sd[k].o || 0 : 0), 0); // aberturas já com aparelho contado
  const tl = Object.entries((stats && stats.times) || {}).map(([n, [a, e]]) => ({ n, a, e, t: a + e })).filter(x => x.t >= 5);
  u.timesN = tl.length;
  u.dificeis = tl.filter(x => x.e * 2 >= x.t).sort((x, y) => y.e / y.t - x.e / x.t || y.t - x.t).slice(0, 15);
  u.faceis = tl.filter(x => x.a * 2 > x.t).sort((x, y) => y.a / y.t - x.a / x.t || y.t - x.t).slice(0, 15);
  return u;
}

export async function handleAdmin(req, store, senha) {
  const a = checkAuth(req, senha);
  if (a === "naoconfig") return json({ ok: false, error: "A senha do admin ainda não foi configurada no Netlify (ADMIN_SENHA)." }, 503);
  if (a !== "ok") return json({ ok: false, error: "Senha errada." }, 401);
  if (req.method === "GET") {
    const games = (await store.get("games", { type: "json" })) || [];
    const stats = (await store.get("stats", { type: "json" })) || { d: {} };
    return json({ ok: true, ...report(games, stats) });
  }
  if (req.method === "POST") {
    let b; try { b = await req.json(); } catch { return json({ ok: false, error: "json" }, 400); }
    const games = (await store.get("games", { type: "json" })) || [];
    if (b.action === "delete" && b.name) {
      const k = norm(b.name), keep = games.filter(g => norm(g.n) !== k);
      await store.setJSON("games", keep);
      return json({ ok: true, removidas: games.length - keep.length });
    }
    if (b.action === "reset" && b.confirm === "APAGAR") {
      await store.setJSON("games", []);
      return json({ ok: true, removidas: games.length });
    }
    return json({ ok: false, error: "Ação inválida." }, 400);
  }
  return json({ ok: false }, 405);
}

const env = k => (globalThis.Netlify && Netlify.env && Netlify.env.get(k)) || process.env[k];
export default async (req) => handleAdmin(req, getStore({ name: "adivinhe-ranking", consistency: "strong" }), env("ADMIN_SENHA"));
export const config = { path: "/api/admin" };
