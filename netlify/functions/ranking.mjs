// Ranking geral do "Adivinhe o time"
// GET  /api/ranking  -> melhores partidas, jogadores e últimas partidas
// POST /api/ranking  -> salva o resultado de uma partida
import { getStore } from "@netlify/blobs";

const MAX_GAMES = 3000; // guarda as últimas 3000 partidas
// nomes adequados para crianças (mesmas regras do jogo)
const BADL = ["porra","caralh","merda","puta","buceta","foda","fude","fode","viad","bosta","piroca","cacete","arromb","punhet","xoxota","xereca","corno","babaca","otari","idiota","imbecil","retardad","desgrac","vagabund","safad","piranha","bunda","peido","fuck","shit","bitch","dick","pussy","asshole","cunt","porn","nazi","hitler","sexo","boquete","chupa"];
const BADW = ["cu","pau","fdp","pqp","vsf","krl","bct","tnc","sex","cuzao","pinto","rola","burro","burra","feio","feia","bobo","boba","chato","chata"];
const norm = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const json = (x, status = 200) => new Response(JSON.stringify(x), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});

export function cleanName(n) {
  if (typeof n !== "string") return null;
  n = n.replace(/\s+/g, " ").trim();
  if (!/^[\p{L} ]+$/u.test(n)) return null;          // só letras
  const l = n.replace(/ /g, "");
  if (l.length < 2 || l.length > 15) return null;
  if (/(.)\1\1/u.test(norm(l))) return null;           // "aaaa"
  const z = norm(n), flat = z.replace(/ /g, "");
  if (BADL.some(b => flat.includes(b)) || z.split(" ").some(w => BADW.includes(w))) return null;
  return n;
}

// bônus de dificuldade (mesma regra do jogo): peso de cada campeonato x variedade
const LW = { br: 1, ar: 1.15, sa: 1.3, mx: 1.35, us: 1.35, en: 1.1, es: 1.1, it: 1.15, de: 1.2, fr: 1.25, pt: 1.2, eu: 1.4, as: 1.5, af: 1.5 };
export function mult(lg) {
  const ks = [...new Set((Array.isArray(lg) ? lg : []).filter(k => LW[k]))];
  if (!ks.length) return 1;
  const avg = ks.reduce((a, k) => a + LW[k], 0) / ks.length, n = ks.length;
  const v = n >= 14 ? 1.75 : n >= 9 ? 1.6 : n >= 6 ? 1.45 : n >= 4 ? 1.3 : n === 3 ? 1.2 : n === 2 ? 1.1 : 1;
  return Math.round(avg * v * 100) / 100;
}
const SCORE_V = 2; // partidas com a pontuação nova (20 perguntas + bônus)

const pts = g => (g.s == null ? g.h * 100 : g.s);

function board(games) {
  // melhor partida de cada jogador, por pontos (desempate: mais acertos, menos tempo)
  const byName = new Map();
  const better = (a, b) => pts(a) - pts(b) || a.h - b.h || b.t - a.t;
  for (const g of games) {
    const k = norm(g.n), cur = byName.get(k);
    if (!cur || better(g, cur) > 0) byName.set(k, g);
  }
  return [...byName.values()].sort((a, b) => better(b, a) || a.d.localeCompare(b.d)).slice(0, 15);
}

export function summarize(all) {
  const games = all.filter(g => g.v >= SCORE_V);
  const by = {};
  for (const lvl of [1, 2]) {
    const gl = games.filter(g => g.l === lvl);
    const pl = new Map();
    for (const g of gl) {
      const k = norm(g.n);
      const p = pl.get(k) || { n: g.n, games: 0, hits: 0, qs: 0, pts: 0, best: 0, last: g.d };
      p.n = g.n; p.games++; p.hits += g.h; p.qs += g.p; p.pts += pts(g); p.last = g.d;
      p.best = Math.max(p.best, pts(g));
      pl.set(k, p);
    }
    by[lvl] = {
      total: gl.length,
      nplayers: pl.size,
      best: board(gl),
      players: [...pl.values()].sort((a, b) => b.pts - a.pts || b.games - a.games).slice(0, 25),
      recent: gl.slice(-20).reverse()
    };
  }
  return { total: games.length, by };
}

export async function handle(req, store) {
  if (req.method === "GET") {
    const games = (await store.get("games", { type: "json" })) || [];
    return json(summarize(games));
  }
  if (req.method === "POST") {
    let b;
    try { b = await req.json(); } catch { return json({ ok: false, error: "json" }, 400); }
    const per = Number(b && b.per), lvl = Number(b && b.lvl);
    if (per !== 20 || ![1, 2].includes(lvl)) return json({ ok: false, error: "dados" }, 400);
    const m = mult(b.lgs);
    const list = Array.isArray(b.results) ? b.results.slice(0, 6) : [];
    const lg = String(b.lg || "").slice(0, 90), d = new Date().toISOString(), add = [];
    for (const r of list) {
      const n = cleanName(r && r.name), h = Math.round(Number(r && r.hits)), t = Math.round(Number(r && r.time));
      const sc = Math.round(Number(r && r.pts));
      // cada acerto vale de 50 a 200 pontos (rapidez soma, dica extra desconta), vezes o bônus
      if (!n || !(h >= 0 && h <= per) || !(t >= 0 && t <= per * 31000) || !(sc >= Math.floor(h * 50 * m) - h && sc <= Math.ceil(h * 200 * m) + h)) continue;
      add.push({ n, h, s: sc, p: per, l: lvl, t, g: lg, x: m, v: SCORE_V, m: list.length > 1 ? 1 : 0, d });
    }
    if (!add.length) return json({ ok: false, error: "nome" }, 400);
    const games = (await store.get("games", { type: "json" })) || [];
    games.push(...add);
    await store.setJSON("games", games.slice(-MAX_GAMES));
    return json({ ok: true, added: add.length });
  }
  return json({ ok: false, error: "método" }, 405);
}

export default async (req) => handle(req, getStore({ name: "adivinhe-ranking", consistency: "strong" }));

export const config = { path: "/api/ranking" };
