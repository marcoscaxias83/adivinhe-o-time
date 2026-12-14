// Contagem anônima de uso (sem nomes de jogadores e sem identificar o aparelho), somada por dia.
// POST /api/stat com um destes eventos:
//   { e: "open", dv: "a"|"i"|"p", app: 0|1, noite: 0|1, som: 0|1 }   abriu o jogo (1 vez por sessão)
//   { e: "start", l: 1|2 }                                          começou uma partida
//   { e: "quit", q: 1..20 }                                         saiu no meio (pergunta em que parou)
//   { e: "game", n, l, p, lgs: [códigos], ac: [times], er: [times], aj, ex, tm }   terminou uma partida
//   { e: "sala" }  criou sala online · { e: "salajogo", ns }  começou partida online com ns jogadores
//   { e: "rel" }   mandou um relato
import { getStore } from "@netlify/blobs";

const json = (x, status = 200) => new Response(JSON.stringify(x), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});
const TZ = "America/Sao_Paulo";
export const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: TZ }); // AAAA-MM-DD
export const hora = () => Number(new Date().toLocaleString("en-US", { timeZone: TZ, hour: "numeric", hourCycle: "h23" })) % 24;
const LGS = ["br", "ar", "sa", "mx", "us", "en", "es", "it", "de", "fr", "pt", "eu", "as", "af"];
const EVENTOS = ["open", "start", "quit", "game", "sala", "salajogo", "rel"];
const MAX_TIMES = 800; // limite de times diferentes guardados (proteção contra lixo)
const nomeTime = s => typeof s === "string" && s.length >= 2 && s.length <= 40 && /^[\p{L}\p{N} .'’\-]+$/u.test(s);
const int = (v, min, max) => Math.min(max, Math.max(min, Math.round(Number(v) || 0)));
const add = (o, k, v = 1) => { o[k] = (o[k] || 0) + v; };

// aplica um evento no registro (função pura, testável)
export function aplicar(st, b, dia = today(), h = hora()) {
  st.d = st.d || {}; st.times = st.times || {};
  if (!st.desde) st.desde = dia;
  const day = st.d[dia] || (st.d[dia] = { o: 0, g: 0, j: 0, f: 0, h: 0 });
  const e = b.e;
  if (e === "open") {
    day.o++;
    day.dv = day.dv || {}; add(day.dv, ["a", "i", "p"].includes(b.dv) ? b.dv : "p");
    if (b.app) add(day, "app");
    if (b.noite) add(day, "noi");
    if (b.som === 0 || b.som === false) add(day, "ss");
    day.hr = day.hr || Array(24).fill(0); day.hr[h]++;
  } else if (e === "start") {
    add(day, "s");
  } else if (e === "quit") {
    add(day, "q");
    day.qq = day.qq || Array(20).fill(0); day.qq[int(b.q, 1, 20) - 1]++;
  } else if (e === "game") {
    const n = int(b.n, 1, 10);
    day.g++; day.j += n;
    if (Number(b.l) === 2) day.h++; else day.f++;
    if (b.on) add(day, "on");
    day.lg = day.lg || {};
    for (const k of new Set(Array.isArray(b.lgs) ? b.lgs : [])) if (LGS.includes(k)) add(day.lg, k);
    add(day, "aj", int(b.aj, 0, 60)); add(day, "ex", int(b.ex, 0, 180));
    if (Number(b.tm) > 0) { add(day, "tm", int(b.tm, 0, 31000)); add(day, "tg"); }
    // acertos e erros por time (soma de todos os dias)
    const conta = (lista, i) => {
      for (const t of (Array.isArray(lista) ? lista : []).slice(0, 120)) {
        if (!nomeTime(t)) continue;
        if (!st.times[t]) { if (Object.keys(st.times).length >= MAX_TIMES) continue; st.times[t] = [0, 0]; }
        st.times[t][i]++;
      }
    };
    conta(b.ac, 0); conta(b.er, 1);
  } else if (e === "sala") {
    add(day, "sl");
  } else if (e === "salajogo") {
    add(day, "sj"); add(day, "sn", int(b.ns, 2, 10));
  } else if (e === "rel") {
    add(day, "rel");
  }
  const keys = Object.keys(st.d).sort();
  for (const old of keys.slice(0, Math.max(0, keys.length - 180))) delete st.d[old]; // guarda 180 dias
  return st;
}

export async function handleStat(req, store) {
  if (req.method !== "POST") return json({ ok: false }, 405);
  let b; try { b = JSON.parse(await req.text()); } catch { return json({ ok: false }, 400); }
  if (!b || !EVENTOS.includes(b.e)) return json({ ok: false }, 400);
  // gravação com controle de versão: se dois celulares contarem juntos, tenta de novo
  for (let i = 0; i < 6; i++) {
    const r = store.getWithMetadata ? await store.getWithMetadata("stats", { type: "json" }) : { data: await store.get("stats", { type: "json" }) };
    const st = aplicar((r && r.data) || { d: {} }, b);
    const w = await store.setJSON("stats", st, r && r.etag ? { onlyIfMatch: r.etag } : (r && r.data ? {} : { onlyIfNew: true }));
    if (!w || w.modified !== false) return json({ ok: true });
    await new Promise(res => setTimeout(res, 20 + Math.random() * 60 * (i + 1)));
  }
  return json({ ok: false }, 409);
}

export default async (req) => handleStat(req, getStore({ name: "adivinhe-ranking", consistency: "strong" }));
export const config = { path: "/api/stat" };
