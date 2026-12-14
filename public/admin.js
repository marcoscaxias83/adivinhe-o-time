/* Adivinhe o time — painel do admin (precisa da senha ADMIN_SENHA) */
{
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
const ss={get(k){try{return sessionStorage.getItem(k)}catch(e){return null}},set(k,v){try{v==null?sessionStorage.removeItem(k):sessionStorage.setItem(k,v)}catch(e){}}};
let pw=ss.get("adm"),data=null;
const dmy=iso=>new Date(iso).toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});
const dshort=d=>{const [y,m,dd]=d.split("-");return `${dd}/${m}`};
const num=n=>Number(n||0).toLocaleString("pt-BR");
const ptsOf=g=>g.s==null?g.h*100:g.s;

async function api(method,body){
  const r=await fetch("/api/admin",{method,headers:{authorization:"Bearer "+pw,"content-type":"application/json"},body:body?JSON.stringify(body):undefined,cache:"no-store"});
  let j={};try{j=await r.json()}catch(e){}
  if(!r.ok)throw new Error(j.error||("Erro "+r.status));
  return j;
}
async function load(){
  try{data=await api("GET");$("login").hidden=true;$("dash").hidden=false;$("reload").hidden=false;$("logout").hidden=false;draw()}
  catch(e){$("login").hidden=false;$("dash").hidden=true;$("lerr").textContent=e.message;ss.set("adm",null)}
}
function draw(){
  const d=data,last30=d.dias,sum=k=>last30.reduce((a,x)=>a+x[k],0);
  $("upd").textContent="Atualizado em "+dmy(d.gerado);
  const K=[[num(d.jogadores),"Jogadores no ranking","nomes diferentes"],[num(d.total),"Partidas no ranking","últimas 3000 guardadas"],[num(sum("aberturas")),"Aberturas do site","últimos 30 dias"],[num(sum("partidas")),"Partidas jogadas","30 dias, com quem não entra no ranking"],[d.acerto+"%","Média de acertos","de todas as partidas do ranking"],[num(d.multi),"Resultados em grupo","partidas com 2 ou mais jogadores"]];
  $("kpis").innerHTML=K.map(([a,b,c])=>`<div class="kpi"><b>${a}</b><span>${b}</span><small>${c}</small></div>`).join("");
  const mx=Math.max(1,...last30.map(x=>Math.max(x.partidas,x.aberturas)));
  $("days").innerHTML=last30.length?last30.slice().reverse().map(x=>`<div class="day"><span>${dshort(x.d)}</span><div class="bars"><div style="width:${x.partidas/mx*100}%;background:var(--b)" title="${x.partidas} partidas"></div><div style="width:${x.aberturas/mx*100}%;background:var(--y)" title="${x.aberturas} aberturas"></div></div><span class="n">${x.partidas} · ${x.aberturas}</span></div>`).join(""):`<p class="empty">Ainda sem movimento registrado.</p>`;
  const split=(el,parts)=>{const t=parts.reduce((a,p)=>a+p[1],0)||1;$(el).innerHTML=parts.map(([n,v,c])=>v?`<div style="width:${v/t*100}%;background:${c}">${n} ${Math.round(v/t*100)}%</div>`:"").join("")||`<div style="width:100%;background:#c9d0e6">sem dados</div>`};
  split("modeSplit",[["Fácil",d.modo[1]||0,"var(--g)"],["Difícil",d.modo[2]||0,"var(--r)"]]);
  split("perSplit",[["10",d.perguntas[10]||0,"var(--b)"],["20",d.perguntas[20]||0,"var(--p)"]]);
  const lm=Math.max(1,...d.campeonatos.map(x=>x[1]));
  $("lgs").innerHTML=d.campeonatos.length?d.campeonatos.map(([n,v])=>`<div class="hbar"><span>${esc(n)}</span><div class="t"><div style="width:${v/lm*100}%;background:var(--b)"></div></div><span class="v">${v}</span></div>`).join(""):`<p class="empty">Sem dados ainda.</p>`;
  drawUso(d.uso||{},split);
  drawPlayers();
  $("lastb").innerHTML=d.ultimas.map(g=>`<tr><td data-l="Quando">${dmy(g.d)}</td><td data-l="Nome"><b>${esc(g.n)}</b></td><td data-l="Modo"><span class="tag ${g.l===2?"h":"f"}">${g.l===2?"Difícil":"Fácil"}</span></td><td class="num" data-l="Acertos">${g.h}/${g.p}</td><td class="num" data-l="Pontos">${num(ptsOf(g))}</td><td class="num" data-l="Tempo">${Math.round(g.t/1000)} s</td><td data-l="Campeonatos">${esc(String(g.g||"").split(" · ")[1]||"")}</td></tr>`).join("")||`<tr><td colspan="7" class="empty">Nenhuma partida ainda.</td></tr>`;
}
// estatísticas anônimas (ver netlify/functions/stat.mjs e uso() em admin.mjs)
const LGN={br:"Brasil",ar:"Argentina",sa:"Uruguai, Chile e outros",mx:"México",us:"EUA e Canadá",en:"Inglaterra",es:"Espanha",it:"Itália",de:"Alemanha",fr:"França",pt:"Portugal",eu:"Outros da Europa",as:"Ásia e Oceania",af:"África"};
const pc=(a,b)=>b?Math.round(a/b*100)+"%":"—";
const mini=(el,itens)=>{$(el).innerHTML=itens.map(([v,t])=>`<div><b>${v}</b><span>${t}</span></div>`).join("")};
function drawUso(u,split){
  $("usoNota").textContent=u.desde?`Contagem anônima (sem nomes), começou em ${dshort(u.desde)}. As partes novas só têm dados a partir da versão 25.`:"Contagem anônima (sem nomes). Ainda sem dados.";
  const tl=(el,lista,i)=>{$(el).innerHTML=lista&&lista.length?lista.map(x=>`<li><b>${esc(x.n)}</b><span class="p" style="color:${i?"var(--g)":"var(--r)"}">${pc(i?x.a:x.e,x.t)}</span><small>${x.t}×</small></li>`).join(""):`<li class="empty">Ainda poucos dados (cada time precisa aparecer 5 vezes).</li>`};
  tl("tDif",u.dificeis,0);tl("tFac",u.faceis,1);
  // partidas até o fim
  const fim=u.gNovo||0,sairam=u.q||0,outros=Math.max(0,(u.s||0)-fim-sairam);
  split("fimSplit",[["Terminaram",fim,"var(--g)"],["Saíram no meio",sairam,"var(--r)"],["Fecharam sem aviso",outros,"#8a8fb0"]]);
  const qq=u.qq||[],faixa=(a,b)=>qq.slice(a,b).reduce((x,y)=>x+y,0),fx=[["Perguntas 1 a 5",faixa(0,5)],["6 a 10",faixa(5,10)],["11 a 15",faixa(10,15)],["16 a 20",faixa(15,20)]],fm=Math.max(1,...fx.map(x=>x[1]));
  $("paramEm").innerHTML=sairam?fx.map(([n,v])=>`<div class="hbar"><span>${n}</span><div class="t"><div style="width:${v/fm*100}%;background:var(--r)"></div></div><span class="v">${v}</span></div>`).join(""):`<p class="empty">Ninguém saiu no meio ainda.</p>`;
  // ajudas e tempo
  const g=u.gNovo||0,f1=v=>g?(v/g).toLocaleString("pt-BR",{maximumFractionDigits:1}):"—";
  mini("ajudas",[[f1(u.aj||0),"ajudas (tirar 2 erradas)"],[f1(u.ex||0),"dicas extras"],[u.tg?Math.round(u.tm/u.tg/100)/10+" s":"—","tempo médio por resposta"]]);
  // aparelhos, app, tema, som
  const dv=u.dv||{},ab=u.abrNovo||0;
  split("dvSplit",[["Android",dv.a||0,"var(--g)"],["iPhone",dv.i||0,"var(--ink)"],["Computador",dv.p||0,"var(--b)"]]);
  split("appSplit",[["App instalado",u.app||0,"var(--p)"],["Navegador",Math.max(0,ab-(u.app||0)),"#8a8fb0"]]);
  split("noiSplit",[["Noite",u.noi||0,"var(--ink)"],["Dia",Math.max(0,ab-(u.noi||0)),"var(--y)"]]);
  split("somSplit",[["Ligado",Math.max(0,ab-(u.ss||0)),"var(--g)"],["Desligado",u.ss||0,"var(--r)"]]);
  // horários
  const vb=(el,lel,vals,labs)=>{const m=Math.max(1,...vals);$(el).innerHTML=vals.map((v,i)=>`<div style="height:${v/m*100}%" title="${labs[i]}: ${v}"></div>`).join("");$(lel).innerHTML=labs.map(l=>`<span>${l}</span>`).join("")};
  vb("hrs","hrsL",u.hr||Array(24).fill(0),Array.from({length:24},(_,i)=>i%3?"":i+"h"));
  vb("sem","semL",u.sem||Array(7).fill(0),["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"]);
  // campeonatos de todas as partidas
  const lg=Object.entries(u.lg||{}).sort((a,b)=>b[1]-a[1]),lm=Math.max(1,...lg.map(x=>x[1]));
  $("lgAll").innerHTML=lg.length?lg.map(([k,v])=>`<div class="hbar"><span>${esc(LGN[k]||k)}</span><div class="t"><div style="width:${v/lm*100}%;background:var(--p)"></div></div><span class="v">${v}</span></div>`).join(""):`<p class="empty">Sem dados ainda.</p>`;
  // salas e relatos
  mini("salas",[[num(u.sl||0),"salas criadas"],[num(u.sj||0),"partidas online"],[u.sj?(u.sn/u.sj).toLocaleString("pt-BR",{maximumFractionDigits:1}):"—","jogadores por partida"]]);
  mini("rels",[[num(u.rel||0),"relatos nos últimos 30 dias"]]);
}
function drawPlayers(){
  const q=$("q").value.trim().toLowerCase();
  const list=data.lista.filter(p=>!q||p.n.toLowerCase().includes(q));
  $("plb").innerHTML=list.map((p,i)=>`<tr><td data-l="Nome"><b>${esc(p.n)}</b></td><td class="num" data-l="Partidas">${p.games}</td><td class="num" data-l="Pontos">${num(p.pts)}</td><td class="num" data-l="Recorde">${num(p.best)}</td><td class="num" data-l="Acerto">${p.qs?Math.round(p.hits/p.qs*100):0}%</td><td data-l="Modos">${p.f?`<span class="tag f">Fácil ${p.f}</span> `:""}${p.h?`<span class="tag h">Difícil ${p.h}</span>`:""}</td><td data-l="Primeira vez">${dmy(p.first)}</td><td data-l="Última vez">${dmy(p.last)}</td><td data-l=""><span class="conf" data-i="${i}"><button class="btn sm gh" data-del="${esc(p.n)}">Apagar</button></span></td></tr>`).join("")||`<tr><td colspan="9" class="empty">Nenhum jogador encontrado.</td></tr>`;
}
$("lf").addEventListener("submit",e=>{e.preventDefault();pw=$("pw").value;if(!pw)return;ss.set("adm",pw);$("lerr").textContent="";load()});
$("reload").addEventListener("click",load);
$("logout").addEventListener("click",()=>{ss.set("adm",null);pw=null;data=null;$("dash").hidden=true;$("login").hidden=false;$("reload").hidden=true;$("logout").hidden=true;$("pw").value=""});
$("q").addEventListener("input",drawPlayers);
$("plb").addEventListener("click",async e=>{
  const b=e.target.closest("button");if(!b)return;
  const box=b.parentElement;
  if(b.dataset.del!=null){const n=b.dataset.del;box.innerHTML=`<span>Apagar todas as partidas de ${esc(n)}?</span><button class="btn sm red" data-yes="${esc(n)}">Sim</button><button class="btn sm gh" data-no>Não</button>`;return}
  if(b.dataset.no!=null){drawPlayers();return}
  if(b.dataset.yes!=null){try{const r=await api("POST",{action:"delete",name:b.dataset.yes});$("plmsg").textContent=`${r.removidas} partida(s) de ${b.dataset.yes} apagada(s).`;await load()}catch(err){$("plmsg").textContent=err.message}}
});
$("rzb").addEventListener("click",async()=>{
  if($("rz").value.trim()!=="APAGAR"){$("rzmsg").textContent="Digite APAGAR para confirmar.";return}
  try{const r=await api("POST",{action:"reset",confirm:"APAGAR"});$("rz").value="";$("rzmsg").textContent=`Ranking zerado: ${r.removidas} partidas apagadas.`;await load()}catch(err){$("rzmsg").textContent=err.message}
});
if(pw)load();
}
