/* Adivinhe o time — o jogo (telas, perguntas, pontos, ranking, salas online).
   Usa os dados de times.js, carregado antes. */
{
const SITE="https://adivinhe-o-time.netlify.app";
const T=D.map((d,i)=>({i,n:d[0],l:d[1],t:d[2],p:d[3],c:d[4],city:d[5],cor:d[6],k:d[7],x:d[8],co:d[9]||L[d[1]][1],tt:TT[d[0]]||[],pl:PL[d[0]],sl:SLV[d[0]]}));

const $=id=>document.getElementById(id);
/* nomes adequados para crianças: só letras, sem palavrões */
const BADL=["porra","caralh","merda","puta","buceta","foda","fude","fode","viad","bosta","piroca","cacete","arromb","punhet","xoxota","xereca","corno","babaca","otari","idiota","imbecil","retardad","desgrac","vagabund","safad","piranha","bunda","peido","fuck","shit","bitch","dick","pussy","asshole","cunt","porn","nazi","hitler","sexo","boquete","chupa"];
const BADW=["cu","pau","fdp","pqp","vsf","krl","bct","tnc","sex","cuzao","pinto","rola","burro","burra","feio","feia","bobo","boba","chato","chata"];
const nrm=t=>t.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
function nameProblem(n){
  if(!/^[\p{L} ]+$/u.test(n))return "Use só letras no nome, sem números, símbolos ou emojis.";
  const l=n.replace(/ /g,"");
  if(l.length<2)return "O nome precisa ter pelo menos 2 letras.";
  if(l.length>15)return "Use um nome mais curto, com até 15 letras.";
  if(/(.)\1\1/u.test(nrm(l)))return "Esse nome tem letras repetidas demais.";
  const z=nrm(n),ws=z.split(" "),flat=z.replace(/ /g,"");
  if(BADL.some(b=>flat.includes(b))||ws.some(w=>BADW.includes(w)))return "Esse nome não pode. Escolha outro nome ou apelido.";
  return "";
}
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const esc=s=>String(s).replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const LV=[{n:"Fácil",d:"30 segundos por pergunta",s:30,h:2,tier:2},{n:"Difícil",d:"20 segundos, todos os times e camisa embaçada",s:20,h:1,tier:3}];

let names=store.get("adt-names",[""]);
let cfg=Object.assign({lvl:1,per:20,rk:true},store.get("adt-cfg2",{}));
cfg.lg=(Array.isArray(cfg.lg)?cfg.lg:[]).filter(k=>L[k]); // lembra os campeonatos da última partida
if(!LV[cfg.lvl-1])cfg.lvl=1;cfg.tm=true;cfg.per=20;
/* bônus de dificuldade: peso de cada campeonato (para crianças do Brasil) x variedade */
const LW={br:1,ar:1.15,sa:1.3,mx:1.35,us:1.35,en:1.1,es:1.1,it:1.15,de:1.2,fr:1.25,pt:1.2,eu:1.4,as:1.5,af:1.5};
function mult(lg){const ks=lg.filter(k=>LW[k]);if(!ks.length)return 1;const avg=ks.reduce((a,k)=>a+LW[k],0)/ks.length,n=ks.length;
  const v=n>=14?1.75:n>=9?1.6:n>=6?1.45:n>=4?1.3:n===3?1.2:n===2?1.1:1;return Math.round(avg*v*100)/100}
const fmtM=m=>String(m).replace(".",",");
let stats=store.get("adt-stats",{});

function show(id){for(const s of ["s-names","s-opts","s-turn","s-game","s-end","s-rank","s-sala","s-lobby"])$(s).hidden=s!==id;window.scrollTo(0,0)}

/* ---------- nomes ---------- */
function drawNames(){
  $("plist").innerHTML=names.map((n,i)=>`<div class="pl"><span>${i+1}</span><input id="pn${i}" data-i="${i}" maxlength="15" autocomplete="off" autocapitalize="words" enterkeyhint="done" placeholder="${i?"Nome do jogador "+(i+1):"Seu nome"}" value="${esc(n)}">${names.length>1?`<button data-r="${i}" aria-label="Remover jogador ${i+1}">×</button>`:""}</div>`).join("");
  $("addP").hidden=names.length>=6;
  checkNames();
  const h=Object.values(stats).sort((a,b)=>b.games-a.games).slice(0,6);
  $("hist").hidden=!h.length;
  $("histL").innerHTML=h.map(s=>`<li><b>${esc(s.name)}</b> · ${s.games} ${s.games===1?"partida":"partidas"} · ${s.qs?Math.round(s.hits/s.qs*100):0}% de acerto · recorde ${s.bestPts!=null?s.bestPts+" pts":s.best+" de "+s.bestN}${s.wins?` · ${s.wins} ${s.wins===1?"vitória":"vitórias"}`:""}</li>`).join("");
}
function checkNames(){$("toOpts").disabled=!names.some(n=>n.trim())}
$("plist").addEventListener("input",e=>{if(e.target.dataset.i!=null){names[+e.target.dataset.i]=e.target.value;e.target.classList.remove("err");$("nmErr").hidden=true;checkNames()}});
$("plist").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();e.target.blur()}});
$("plist").addEventListener("click",e=>{const r=e.target.closest("[data-r]");if(r){names.splice(+r.dataset.r,1);drawNames()}});
$("addP").addEventListener("click",()=>{names.push("");drawNames();const el=$("pn"+(names.length-1));if(el)el.focus()});
$("toOpts").addEventListener("click",()=>{
  const seen=new Set();
  names=names.map(n=>n.trim().replace(/\s+/g," "));
  let bad=-1,why="";
  names.forEach((n,i)=>{if(bad<0&&n){const w=nameProblem(n);if(w){bad=i;why=w}}});
  if(bad>=0){drawNames();const el=$("pn"+bad);if(el){el.classList.add("err");el.focus()}$("nmErr").textContent=why;$("nmErr").hidden=false;return}
  names=names.filter(n=>n&&!seen.has(n.toLowerCase())&&seen.add(n.toLowerCase()));
  if(!names.length){names=[""];drawNames();return}
  store.set("adt-names",names);drawOpts();show("s-opts");
});

/* ---------- opções ---------- */
function drawOpts(){
  $("whoP").textContent=optsSala?"Partida online":names.length===1?`Jogador: ${names[0]}`:`${names.length} jogadores: ${names.join(", ")}`;
  $("go").textContent=optsSala==="criar"?"Criar sala":optsSala==="mudar"?"Voltar para a sala":"Começar";
  const on=new Set(cfg.lg);
  $("leagues").innerHTML=Object.entries(GROUPS).map(([g,gn])=>{
    const ls=Object.keys(L).filter(k=>L[k][2]===g),all=ls.every(k=>on.has(k));
    return `<div class="grp"><div class="gh"><b>${gn}</b><button data-g="${g}">${all?"Desmarcar":"Marcar todos"}</button></div><div class="chips">${ls.map(k=>`<button class="chip" data-l="${k}" aria-pressed="${on.has(k)}">${L[k][0]}</button>`).join("")}</div></div>`}).join("");
  $("allL").textContent=on.size===Object.keys(L).length?"Desmarcar todos":"Marcar todos";
  $("lvl").innerHTML=LV.map((v,i)=>`<button data-v="${i+1}" aria-pressed="${cfg.lvl===i+1}"><strong>${v.n}</strong><small>${v.d}</small></button>`).join("");
  const mu=mult(cfg.lg);
  $("bonus").innerHTML=cfg.lg.length?`<b>Bônus de pontos ×${fmtM(mu)}</b><span>Quanto mais campeonatos, e mais difíceis, mais vale cada acerto. Só Brasil vale ×1.</span>`:"";
  const n=pool().length;
  $("go").disabled=!cfg.lg.length;
  $("rkOptBox").hidden=!rankOK;
  $("rkOpt").innerHTML=[[true,"Participar","Meu nome aparece no ranking"],[false,"Não participar","Fica só neste celular"]].map(([v,a,b])=>`<button data-rk="${v}" aria-pressed="${cfg.rk===v}"><strong>${a}</strong><small>${b}</small></button>`).join("");
  $("pinfo").textContent=cfg.lg.length?`${n} times disponíveis nesta seleção`:"Escolha pelo menos um campeonato";
  store.set("adt-cfg2",cfg);
}
$("s-opts").addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;
  const on=new Set(cfg.lg);
  if(b.dataset.l){on.has(b.dataset.l)?on.delete(b.dataset.l):on.add(b.dataset.l)}
  else if(b.dataset.g){const ls=Object.keys(L).filter(k=>L[k][2]===b.dataset.g),all=ls.every(k=>on.has(k));ls.forEach(k=>all?on.delete(k):on.add(k))}
  else if(b.id==="allL"){if(on.size===Object.keys(L).length)on.clear();else Object.keys(L).forEach(k=>on.add(k))}
  else if(b.dataset.v){cfg.lvl=+b.dataset.v}
  else if(b.dataset.p){cfg.per=+b.dataset.p}
  else if(b.dataset.rk){cfg.rk=b.dataset.rk==="true"}
  else return;
  cfg.lg=Object.keys(L).filter(k=>on.has(k));drawOpts();
});
$("back").addEventListener("click",()=>{if(optsSala==="criar"){optsSala=null;show("s-sala")}else if(optsSala==="mudar"){optsSala=null;abrirLobby()}else{drawNames();show("s-names")}});
$("go").addEventListener("click",()=>{if(optsSala==="criar")criarSala();else if(optsSala==="mudar")mudarOpcoesSala();else start()});

/* ---------- jogo ---------- */
function pool(){
  const base=T.filter(x=>cfg.lg.includes(x.l));
  let lv=LV[cfg.lvl-1].tier,p=base.filter(x=>x.t<=lv);
  const need=Math.min(base.length,cfg.per*names.length);
  // faltou time: do nível seguinte entram só os que faltam, primeiro os que não aparecem há mais tempo
  if(p.length<need){const seen=store.get("adt-seen",{});
    while(p.length<need&&lv<3){lv++;const ex=shuffle(base.filter(x=>x.t===lv)).sort((a,b)=>(seen[a.n]||0)-(seen[b.n]||0));p=p.concat(ex.slice(0,need-p.length))}}
  return p;
}
function fill(t){
  const c=t.c,L2=c.length;let s="";
  if(t.p==="v"){const n=L2===3?6:7,w=200/n;for(let i=0;i<n;i++)s+=`<rect x="${i*w}" y="0" width="${w+1}" height="240" fill="${c[i%L2]}"/>`}
  else if(t.p==="h"){const n=L2===3?6:7,h=240/n;for(let i=0;i<n;i++)s+=`<rect x="0" y="${i*h}" width="200" height="${h+1}" fill="${c[i%L2]}"/>`}
  else if(t.p==="d"){s=`<rect width="200" height="240" fill="${c[0]}"/><rect x="-60" y="96" width="320" height="46" fill="${c[1]}" transform="rotate(38 100 120)"/>`}
  else if(t.p==="half"){s=`<rect width="100" height="240" fill="${c[0]}"/><rect x="100" width="100" height="240" fill="${c[1]}"/>`}
  else if(t.p==="check"){for(let y=0;y<8;y++)for(let x=0;x<7;x++)s+=`<rect x="${x*30}" y="${y*30}" width="30" height="30" fill="${c[(x+y)%2]}"/>`}
  else if(t.p==="cross"){s=`<rect width="200" height="240" fill="${c[0]}"/><rect x="86" width="28" height="240" fill="${c[1]}"/><rect y="92" width="200" height="28" fill="${c[1]}"/>`}
  else if(t.p==="dh"){s=`<rect width="200" height="240" fill="${c[1]}"/><polygon points="0,0 200,0 0,240" fill="${c[0]}"/>`}
  else if(t.p==="vc"){s=`<rect width="200" height="240" fill="${c[0]}"/><rect x="72" width="56" height="240" fill="${c[1]}"/>`+(c[2]?`<rect x="66" width="6" height="240" fill="${c[2]}"/><rect x="128" width="6" height="240" fill="${c[2]}"/>`:"")}
  else if(t.p==="band"){s=`<rect width="200" height="240" fill="${c[0]}"/>`;const b=c.slice(1),h=24,y0=150-b.length*h/2;b.forEach((col,i)=>s+=`<rect x="0" y="${y0+i*h}" width="200" height="${h}" fill="${col}"/>`)}
  else{s=`<rect width="200" height="240" fill="${c[0]}"/><path d="${SP}" fill="none" stroke="${c[1]}" stroke-width="26"/>`}
  return s;
}
const SP="M100 6 L188 34 V118 C188 176 148 212 100 234 C52 212 12 176 12 118 V34 Z";
const JP="M62 18 L84 10 Q100 28 116 10 L138 18 L188 50 L170 92 L148 80 L148 198 L52 198 L52 80 L30 92 L12 50 Z";
function jfill(t){
  const c=t.c,L2=c.length;let s="";
  if(t.p==="v"){const n=L2===3?6:7,w=176/n;for(let i=0;i<n;i++)s+=`<rect x="${12+i*w}" y="0" width="${w+1}" height="210" fill="${c[i%L2]}"/>`}
  else if(t.p==="h"){const n=L2===3?6:7,h=200/n;for(let i=0;i<n;i++)s+=`<rect x="0" y="${8+i*h}" width="200" height="${h+1}" fill="${c[i%L2]}"/>`}
  else if(t.p==="d"){s=`<rect width="200" height="210" fill="${c[0]}"/><rect x="-60" y="84" width="320" height="38" fill="${c[1]}" transform="rotate(40 100 104)"/>`}
  else if(t.p==="half"){s=`<rect width="100" height="210" fill="${c[0]}"/><rect x="100" width="100" height="210" fill="${c[1]}"/>`}
  else if(t.p==="check"){for(let y=0;y<9;y++)for(let x=0;x<9;x++)s+=`<rect x="${x*24}" y="${y*24}" width="24" height="24" fill="${c[(x+y)%2]}"/>`}
  else if(t.p==="cross"){s=`<rect width="200" height="210" fill="${c[0]}"/><rect x="88" width="24" height="210" fill="${c[1]}"/><rect y="66" width="200" height="24" fill="${c[1]}"/>`}
  else if(t.p==="dh"){s=`<rect width="200" height="210" fill="${c[1]}"/><polygon points="0,0 200,0 0,210" fill="${c[0]}"/>`}
  else if(t.p==="vc"){s=`<rect width="200" height="210" fill="${c[0]}"/><rect x="74" width="52" height="210" fill="${c[1]}"/>`+(c[2]?`<rect x="68" width="6" height="210" fill="${c[2]}"/><rect x="126" width="6" height="210" fill="${c[2]}"/>`:"")}
  else if(t.p==="vee"){s=`<rect width="200" height="210" fill="${c[0]}"/><polygon points="52,18 74,18 100,92 126,18 148,18 112,118 88,118" fill="${c[1]}"/>`}
  else if(t.p==="band"){s=`<rect width="200" height="210" fill="${c[0]}"/>`;const b=c.slice(1),h=20,y0=112-b.length*h/2;b.forEach((col,i)=>s+=`<rect x="0" y="${y0+i*h}" width="200" height="${h}" fill="${col}"/>`)}
  else s=`<rect width="200" height="210" fill="${c[0]}"/>`;
  if(t.sl)s+=`<polygon points="62,18 12,50 30,92 52,80" fill="${t.sl}"/><polygon points="138,18 188,50 170,92 148,80" fill="${t.sl}"/>`;
  return s;
}
// o: {id: id único do recorte (várias camisas na mesma tela), q: false = sem o "?" (camisa revelada)}
function jersey(t,o={}){
  const tr=t.p==="solid"?(t.c[1]||"#1d1a4f"):(t.c[1]||t.c[0]);
  const trim=tr.toLowerCase()===String(t.c[0]).toLowerCase()?"#1d1a4f":tr;
  const id=o.id||"jc",q=o.q!==false;
  return `<svg viewBox="0 0 200 210" role="img" aria-label="${q?"Camisa misteriosa":"Camisa do time "+esc(t.n)}"><defs><clipPath id="${id}"><path d="${JP}"/></clipPath></defs><g clip-path="url(#${id})">${jfill(t)}<path d="M12 50 L30 92 M188 50 L170 92" stroke="${trim}" stroke-width="12"/><path d="M52 198 H148" stroke="${trim}" stroke-width="10"/></g><path d="M84 10 Q100 30 116 10" fill="none" stroke="${trim}" stroke-width="9" stroke-linecap="round"/><path d="${JP}" fill="none" stroke="#1d1a4f" stroke-width="6" stroke-linejoin="round"/>${q?`<circle cx="100" cy="128" r="28" fill="#fff" stroke="#1d1a4f" stroke-width="5"/><text x="100" y="145" text-anchor="middle" font-family="Lilita One, Impact, sans-serif" font-size="44" fill="#1d1a4f">?</text>`:""}</svg>`;
}
function shield(t){return `<svg viewBox="0 0 200 240" role="img" aria-label="Escudo misterioso"><defs><clipPath id="sc"><path d="${SP}"/></clipPath></defs><g clip-path="url(#sc)">${fill(t)}</g><path d="${SP}" fill="none" stroke="#14213d" stroke-width="7" stroke-linejoin="round"/><circle cx="100" cy="112" r="38" fill="#fff" stroke="#14213d" stroke-width="5"/><text x="100" y="133" text-anchor="middle" font-family="Lilita One, Impact, sans-serif" font-size="60" fill="#14213d">?</text></svg>`}

function options(t){
  const g=L[t.l][2],ov=x=>x.c.filter(c=>t.c.includes(c)).length;
  const order=a=>{a=shuffle(a);if(cfg.lvl===2)a.sort((p,q)=>ov(q)-ov(p));return a};
  const o=T.filter(x=>x!==t);
  const same=o.filter(x=>x.l===t.l),grp=o.filter(x=>x.l!==t.l&&L[x.l][2]===g),rest=o.filter(x=>L[x.l][2]!==g);
  // fácil: as erradas são times conhecidos (nível 1 e 2); os menos conhecidos só entram se faltar time
  if(cfg.lvl===1){const k=a=>a.filter(x=>x.t<=2),d=a=>a.filter(x=>x.t>2);
    return shuffle([t,...[...order(k(same)),...order(k(grp)),...order(d(same)),...order(k(rest)),...order(d(grp)),...order(d(rest))].slice(0,4)])}
  return shuffle([t,...[...order(same),...order(grp),...order(rest)].slice(0,4)]);
}

const reduce=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
function confetti(n){if(reduce)return;const box=$("cf"),cols=["#ff4d6d","#3a86ff","#ffd23f","#06d6a0","#9b5de5","#f77f00"];let h="";for(let i=0;i<n;i++){h+=`<i style="left:${Math.random()*100}%;background:${cols[i%cols.length]};--dx:${(Math.random()*160-80)|0}px;--r:${(Math.random()*720)|0}deg;animation-delay:${(Math.random()*.4).toFixed(2)}s"></i>`}box.innerHTML=h;clearTimeout(confetti.t);confetti.t=setTimeout(()=>box.innerHTML="",2200)}
let Q=[],qi=0,res=[],done=false,cur=null,tick=null,t0=0,Ctx=null;
// contagem anônima da partida (vai para /api/stat no fim; sem nomes de jogadores)
let stJ={ac:[],er:[],aj:0,ex:0,ativo:false};
function novoJogoStat(){stJ={ac:[],er:[],aj:0,ex:0,ativo:true};if(rankOK)stat({e:"start",l:cfg.lvl})}
function saidaStat(){if(!stJ.ativo)return;stJ.ativo=false;if(rankOK)stat({e:"quit",q:Math.min(20,Math.floor(qi/Math.max(1,names.length))+1)})}
const cheers=["GOOOL!","Golaço!","Na rede!","Craque!","Muito bem!","Show de bola!"];
function beep(ok){
  if(!som)return;
  try{Ctx=Ctx||new (window.AudioContext||window.webkitAudioContext)();if(Ctx.state==="suspended")Ctx.resume();
    (ok?[523,659,784]:[330,220]).forEach((f,i)=>{const o=Ctx.createOscillator(),g=Ctx.createGain();o.type=ok?"triangle":"sawtooth";o.frequency.value=f;const s=Ctx.currentTime+i*.11;g.gain.setValueAtTime(.12,s);g.gain.exponentialRampToValueAtTime(.001,s+.18);o.connect(g).connect(Ctx.destination);o.start(s);o.stop(s+.2)})}catch(e){}
}
function start(){
  const p=pool(),np=names.length;let bag=[];
  Q=[];
  // rodízio: times que não aparecem há mais tempo vêm primeiro
  const seen=store.get("adt-seen",{}),gn=store.get("adt-seq",0)+1,need=cfg.per*np;
  let order=shuffle(p).sort((a,b)=>(seen[a.n]||0)-(seen[b.n]||0)),pick=[];
  while(pick.length<need){if(!order.length)order=shuffle(p);pick.push(order.shift())}
  pick=shuffle(pick);pick.forEach((t,k)=>{seen[t.n]=gn;Q.push({p:k%np,t})});
  store.set("adt-seen",seen);store.set("adt-seq",gn);
  res=names.map(n=>({name:n,hits:0,pts:0,time:0,helps:LV[cfg.lvl-1].h,n:0,miss:[]}));
  qi=0;store.set("adt-cfg2",cfg);novoJogoStat();nextTurn();
}
function nextTurn(){
  if(names.length>1){const q=Q[qi];$("turnName").textContent=names[q.p];$("turnInfo").textContent=`Pergunta ${res[q.p].n+1} de ${cfg.per} · ${res[q.p].pts} pontos`;show("s-turn");$("ready").focus()}
  else{show("s-game");render()}
}
$("ready").addEventListener("click",()=>{show("s-game");render()});

function pistaDe(t){
  const pick=a=>a[Math.floor(Math.random()*a.length)];
  const easy=[t.pl&&"Jogaram lá: "+t.pl,...t.tt].filter(Boolean),hard=[t.x,...t.tt].filter(Boolean);
  return cfg.lvl===1?(easy.length?pick(easy):t.x):pick(hard);
}
function render(){
  const q=Q[qi],r=res[q.p];cur=q.t;done=false;
  $("gWho").textContent=names[q.p];
  $("qn").textContent=`${r.n+1}/${cfg.per}`;
  $("pts").textContent=`${r.pts} pts`;
  $("prog").style.width=(qi/Q.length*100)+"%";
  const sh=$("shield");sh.innerHTML=jersey(cur);sh.classList.remove("pop","fog","go");void sh.offsetWidth;sh.classList.add("pop");
  // difícil: a camisa começa embaçada e vai aparecendo
  if(cfg.lvl===2){sh.classList.add("fog");void sh.offsetWidth;requestAnimationFrame(()=>requestAnimationFrame(()=>sh.classList.add("go")))}
  // sempre 3 dicas: país, cores e uma pista. No fácil, a pista preferida é de jogadores ou títulos; no difícil, estádio ou títulos
  const pick=a=>a[Math.floor(Math.random()*a.length)];
  const h=q.h||pistaDe(cur);
  const cl=[["País",cur.co],["Cores",cur.cor],["Pista",h]];
  $("clues").innerHTML=cl.map(([a,b])=>`<li><b>${a}</b>${esc(b)}</li>`).join("");
  // dicas extras (custam pontos): cidade, mascote ou apelido, outra pista
  const other=[cur.pl&&"Jogaram lá: "+cur.pl,...cur.tt,cur.x].filter(x=>x&&x!==h);
  exList=[["Cidade",cur.city]];
  if(cur.k&&!/^Pista:/.test(cur.k))exList.push(["Mascote ou apelido",bicho(cur.k)]);
  if(other.length)exList.push(["Outra pista",pick(other)]);
  exUsed=0;drawExtra();
  seen=new Set([h]);$("sabia").hidden=true;$("relQ").hidden=true;fecharResp();
  $("opts").innerHTML=(q.o||options(cur)).map((o,j)=>`<button class="o${j}" data-i="${o.i}"><span>${j+1}</span>${esc(o.n)}</button>`).join("");
  $("fb").textContent="";$("fb").className="big";$("next").hidden=true;
  $("help").hidden=false;$("help").textContent=`Ajuda: tirar 2 erradas (${r.helps})`;$("help").disabled=r.helps<1;
  clearInterval(tick);t0=performance.now();
  $("clockBox").hidden=!cfg.tm;
  if(cfg.tm){const lim=LV[cfg.lvl-1].s*1000;const up=()=>{const left=Math.max(0,lim-(performance.now()-t0));$("clockI").style.width=(left/lim*100)+"%";$("clock").classList.toggle("warn",left<4000);$("secs").textContent=Math.ceil(left/1000)+" s";if(!done)$("vale").textContent=valor(left,lim,exUsed);if(left<=0)answer(null,true)};up();tick=setInterval(up,100)}
}
let exList=[],exUsed=0,seen=new Set(),respTimer=0;
// quanto vale o acerto agora (mesma regra do servidor): tempo que sobra e dicas extras usadas
function valor(left,lim,ex){return Math.round(Math.max(50,100+Math.round(100*Math.max(0,left)/lim)-50*ex)*mult(cfg.lg))}
function drawVale(){const lim=LV[cfg.lvl-1].s*1000;$("vale").textContent=valor(lim-(performance.now()-t0),lim,exUsed)}
function fecharResp(){clearTimeout(respTimer);$("resp").hidden=true}
const BICHOS=[["Galo","🐓"],["Raposa","🦊"],["Porco-espinho","🦔"],["Porco","🐷"],["Leõ","🦁"],["Leã","🦁"],["Leão","🦁"],["Tigre","🐯"],["Tigrão","🐯"],["Águia","🦅"],["Urubu","🐦"],["Gaivota","🐦"],["Baleia","🐳"],["Loba","🐺"],["Lobo","🐺"],["Lobão","🐺"],["Touro","🐂"],["Dragão","🐉"],["Coelho","🐰"],["Macaca","🐒"],["Morcego","🦇"],["Puma","🐆"],["Pantera","🐆"],["Jacaré","🐊"],["Tubarão","🦈"],["Elefante","🐘"],["Veado","🦌"],["Bode","🐐"],["Buldogue","🐶"],["Canários","🐤"],["Canarinhos","🐤"],["Raposas","🦊"],["Corujas","🦉"],["Carneiros","🐏"],["Vespas","🐝"],["Cobra","🐍"],["Piratas","🏴‍☠️"]];
function bicho(k){for(const [w,e] of BICHOS)if(k.includes(w))return e+" "+k;return k}
function drawExtra(){const left=exList.length-exUsed;$("extra").hidden=done||!left;$("extra").textContent=`Dica extra −${Math.round(50*mult(cfg.lg))} pts (${left})`}
$("extra").addEventListener("click",()=>{
  if(done||exUsed>=exList.length)return;
  const [a,b]=exList[exUsed++];seen.add(b);
  $("clues").insertAdjacentHTML("beforeend",`<li class="ex"><b>${esc(a)} · −${Math.round(50*mult(cfg.lg))}</b>${esc(b)}</li>`);
  drawExtra();drawVale();
  const vb=$("valeBox");vb.classList.remove("cai");void vb.offsetWidth;vb.classList.add("cai");
});
function answer(btn,timeout){
  if(done)return;done=true;clearInterval(tick);
  const q=Q[qi],r=res[q.p],ok=!!btn&&+btn.dataset.i===cur.i;
  const lim=LV[cfg.lvl-1].s*1000,used=Math.min(performance.now()-t0,lim);
  r.time+=used;r.n++;
  const gain=ok?valor(lim-used,lim,exUsed):0;r.pts+=gain;
  const perdeu=ok&&exUsed?valor(lim-used,lim,0)-gain:0; // quanto as dicas extras tiraram
  $("extra").hidden=true;const sh=$("shield");sh.classList.remove("fog","go");
  for(const b of $("opts").children){b.disabled=true;if(+b.dataset.i===cur.i)b.classList.add("ok")}
  (ok?stJ.ac:stJ.er).push(cur.n);stJ.ex+=exUsed;
  if(ok){r.hits++;confetti(36);$("fb").innerHTML=`${cheers[Math.floor(Math.random()*cheers.length)]} +${gain}`+(perdeu?`<small class="fbEx">Dica extra: −${perdeu} pts</small>`:"");$("fb").className="big ok"}
  else{r.miss.push(cur);if(btn)btn.classList.add("bad");$("fb").textContent=timeout?`Acabou o tempo! É o ${cur.n}.`:`Quase! É o ${cur.n}.`;$("fb").className="big bad"}
  $("pts").textContent=`${r.pts} pts`;
  sh.innerHTML=jersey(cur,{q:false}); // revela a camisa (tira o "?")
  // "Você sabia?": um fato do time que ainda não apareceu como dica
  const nao=x=>x&&!seen.has(x),pk=a=>a[Math.floor(Math.random()*a.length)];
  let fs=[...cur.tt,cur.pl&&"Jogaram lá: "+cur.pl].filter(nao);
  if(!fs.length)fs=[cur.x,cur.k&&!/^Pista:/.test(cur.k)&&bicho(cur.k)].filter(nao);
  if(fs.length){$("sabia").innerHTML=`<b>💡 Você sabia?</b>${esc(pk(fs))}`;$("sabia").hidden=false}
  beep(ok);$("help").hidden=true;
  $("relQ").hidden=false;
  if(on)enviarJogada();
  $("next").textContent=qi===Q.length-1?"Ver resultado":(names.length>1?"Passar a vez":"Próxima");$("next").hidden=false;
  // janela da resposta: camisa revelada, nome e cores, curiosidade e o botão Próxima
  $("respJ").innerHTML=jersey(cur,{id:"jr",q:false});
  $("respT").innerHTML=`${esc(cur.n)}<small>${esc(cur.cor)}</small>`;
  clearTimeout(respTimer);
  respTimer=setTimeout(()=>{if(!done)return;$("resp").hidden=false;$("next").focus({preventScroll:true})},reduce?0:550);
}
$("opts").addEventListener("click",e=>{const b=e.target.closest("button");if(b&&!b.disabled)answer(b)});
$("help").addEventListener("click",()=>{
  const r=res[Q[qi].p];if(done||r.helps<1)return;
  shuffle([...$("opts").children].filter(b=>+b.dataset.i!==cur.i&&!b.classList.contains("gone"))).slice(0,2).forEach(b=>{b.classList.add("gone");b.disabled=true});stJ.aj++;
  r.helps--;$("help").textContent=`Ajuda: tirar 2 erradas (${r.helps})`;$("help").disabled=true;
});
$("next").addEventListener("click",()=>{fecharResp();if(qi<Q.length-1){qi++;nextTurn()}else finish()});
$("quit").addEventListener("click",()=>{clearInterval(tick);fecharResp();saidaStat();if(on){sairSala();return}drawOpts();show("s-opts")});
document.addEventListener("keydown",e=>{if(!$("s-game").hidden&&!done&&/^[1-5]$/.test(e.key)){const b=$("opts").children[e.key-1];if(b&&!b.disabled)answer(b)}});

/* ---------- resultado ---------- */
let shareTxt="";
function cfgLabel(){
  const all=cfg.lg.length===Object.keys(L).length;
  let lg=all?"Todos os campeonatos":"";
  if(!all){const gs=Object.keys(GROUPS).filter(g=>Object.keys(L).filter(k=>L[k][2]===g).every(k=>cfg.lg.includes(k)));
    const rest=cfg.lg.filter(k=>!gs.includes(L[k][2])).map(k=>L[k][0]);const parts=[...gs.map(g=>GROUPS[g]),...rest];
    lg=parts.length>3?parts.slice(0,3).join(", ")+` e mais ${parts.length-3}`:parts.join(", ")}
  return `${LV[cfg.lvl-1].n} · ${lg} · bônus ×${fmtM(mult(cfg.lg))}`;
}
function finish(){
  $("prog").style.width="100%";
  const multi=names.length>1;
  const rk=res.slice().sort((a,b)=>b.pts-a.pts||b.hits-a.hits);
  let pos=0;rk.forEach((r,i)=>{if(i===0||r.pts!==rk[i-1].pts||r.hits!==rk[i-1].hits)pos=i+1;r.pos=pos});
  rk.forEach(r=>{
    const key=r.name.toLowerCase(),s=stats[key]||{name:r.name,games:0,hits:0,qs:0,best:0,bestN:cfg.per,wins:0};
    s.name=r.name;s.games++;s.hits+=r.hits;s.qs+=cfg.per;
    if(r.hits/cfg.per>s.best/s.bestN||(s.games===1))(s.best=r.hits,s.bestN=cfg.per);
    s.bestPts=Math.max(s.bestPts||0,r.pts);
    if(multi&&r.pos===1)s.wins++;
    stats[key]=s;r.st=s;
  });
  store.set("adt-stats",stats);
  const top=rk[0],ratio=top.hits/cfg.per,st=ratio>=.9?3:ratio>=.65?2:ratio>=.4?1:0;
  $("stars").innerHTML=[0,1,2].map(j=>`<span class="${j<st?"":"off"}">★</span>`).join("");
  const ties=rk.filter(r=>r.pos===1).length;
  $("eTitle").textContent=multi?(ties>1?"Empate!":`${top.name} venceu!`):["Bora treinar mais!","Bom jogo!","Jogou muito!","Campeão!"][st];
  $("eSub").textContent=multi?"":`${top.name}, você fez ${top.pts} pontos e acertou ${top.hits} de ${cfg.per} times.`;
  $("eSub").hidden=multi;
  $("eCfg").textContent=cfgLabel();
  const sec=ms=>Math.round(ms/1000)+" s";
  $("rank").innerHTML=rk.map(r=>`<li class="${r.pos===1?"first":""}"><span class="pos">${r.pos}º</span><span class="nm">${esc(r.name)}<small>${r.hits}/${cfg.per} acertos · ${sec(r.time)} · recorde ${r.st.bestPts} pts${multi&&r.st.wins?` · ${r.st.wins} ${r.st.wins===1?"vitória":"vitórias"}`:""}</small></span><span class="sc">${r.pts}<small>pontos</small></span></li>`).join("");
  const med=["🥇","🥈","🥉"];
  shareTxt=multi
    ?`⚽ Adivinhe o Time\n${cfgLabel()}\n\n${rk.map(r=>`${med[r.pos-1]||r.pos+"º"} ${r.name}: ${r.pts} pontos (${r.hits}/${cfg.per})`).join("\n")}\n\n${ties>1?"Deu empate!":top.name+" venceu! 🏆"} Quem encara a próxima?\n\nJogue também: ${SITE}`
    :`⚽ Adivinhe o Time\n${top.name} fez ${top.pts} pontos e acertou ${top.hits} de ${cfg.per} ${"⭐".repeat(st)}\n${cfgLabel()}\nJá jogou ${top.st.games} ${top.st.games===1?"partida":"partidas"}, recorde de ${top.st.bestPts} pontos.\nDuvido você me vencer! 😎\n\nJogue também: ${SITE}`;
  $("wa").href="https://wa.me/?text="+encodeURIComponent(shareTxt);
  $("copied").textContent="";$("rkOpen2").hidden=!rankOK;$("rkSent").textContent="";
  stJ.ativo=false;
  if(rankOK){
    const tt=res.reduce((a,r)=>a+r.time,0),tn=res.reduce((a,r)=>a+r.n,0);
    stat({e:"game",n:names.length,l:cfg.lvl,p:cfg.per,on:on?1:0,lgs:cfg.lg,ac:stJ.ac,er:stJ.er,aj:stJ.aj,ex:stJ.ex,tm:tn?Math.round(tt/tn):0});
    if(cfg.rk)sendRank(rk);
  }
  // times errados, para aprender (camisa revelada + cores)
  const miss=rk.flatMap(r=>r.miss.map(t=>({t,who:r.name})));
  $("missT").textContent=multi?"Times errados nesta partida":"Times que você errou";
  $("missL").innerHTML=miss.map(({t,who},i)=>`<li>${jersey(t,{id:"jm"+i,q:false})}<span><b>${esc(t.n)}</b><small>${esc(t.cor)}${multi?" · "+esc(who):""}</small></span></li>`).join("");
  $("missBox").hidden=!miss.length;
  fimOnline();
  show("s-end");if(st>=1||multi)setTimeout(()=>confetti(80),250);
}
$("copy").addEventListener("click",async()=>{
  try{await navigator.clipboard.writeText(shareTxt);$("copied").textContent="Resultado copiado! É só colar no WhatsApp."}
  catch(e){$("copied").textContent="Não deu para copiar aqui. Use o botão do WhatsApp."}
});
$("again").addEventListener("click",()=>{if(on)voltarSala();else start()});
$("change").addEventListener("click",()=>{if(on){sairSala();return}drawNames();show("s-names")});

$("clr").addEventListener("click",()=>{$("clrAsk").hidden=false;$("clr").parentElement.hidden=true;$("clrNo").focus()});
$("clrNo").addEventListener("click",()=>{$("clrAsk").hidden=true;$("clr").parentElement.hidden=false});
$("clrYes").addEventListener("click",()=>{stats={};store.set("adt-stats",stats);store.set("adt-seen",{});store.set("adt-seq",0);$("clrAsk").hidden=true;$("clr").parentElement.hidden=false;drawNames()});
/* ---------- instalar no celular ---------- */
const ua=navigator.userAgent||"",ios=/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1),android=/Android/i.test(ua);
const inApp=/FBAN|FBAV|Instagram|Line\/|WhatsApp|TikTok/i.test(ua),iosOther=ios&&/CriOS|FxiOS|EdgiOS/i.test(ua);
const ipad=/iPad/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);
const sv=+((ua.match(/Version\/(\d+)/)||[])[1]||0),ios26=sv>=26;
const SHARE=ipad?"Toque em <b>Compartilhar</b> (o quadrado com a seta para cima), no canto de cima da tela."
  :ios26?"Toque nos <b>três pontinhos ⋯</b> na barra de baixo e depois em <b>Compartilhar</b>."
  :"Toque em <b>Compartilhar</b> (o quadrado com a seta para cima), na barra de baixo.";
const ADD=ios26?"Toque em <b>Adicionar à Tela de Início</b>. Se aparecer <b>Abrir como App Web</b>, deixe ligado.":"Role a lista e toque em <b>Adicionar à Tela de Início</b>.";
const ST={ios:inApp?["Toque nos <b>três pontinhos</b> e escolha <b>Abrir no Safari</b>.",SHARE,ADD,"Toque em <b>Adicionar</b>."]
  :iosOther?["Toque em <b>Compartilhar</b> (o quadrado com a seta), ao lado do endereço do site.","Toque em <b>Adicionar à Tela de Início</b>.","Toque em <b>Adicionar</b>. Se não aparecer essa opção, abra o site no <b>Safari</b>."]
  :[SHARE,ADD,`Toque em <b>Adicionar</b>. Pronto: o ícone do jogo aparece na tela do ${ipad?"iPad":"iPhone"}!`],
android:["Abra o jogo no <b>Chrome</b>.","Toque no menu <b>⋮</b> no canto de cima.","Escolha <b>Adicionar à tela inicial</b> ou <b>Instalar app</b> e confirme."]};
const steps=ios?ST.ios:android?ST.android:null;
$("instSteps").innerHTML=steps?steps.map(x=>`<li>${x}</li>`).join(""):`<li><b>iPhone:</b> no Safari, toque em Compartilhar e depois em Adicionar à Tela de Início.</li><li><b>Android:</b> no Chrome, toque no menu ⋮ e depois em Adicionar à tela inicial.</li>`;
const standalone=(window.matchMedia&&matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true;
let bip=null;
function setInstMode(){const can=!!bip;$("instNow").hidden=!can;$("instOk").hidden=can;$("instSteps").hidden=can;
  $("instTxt").textContent=can?"Instale o jogo no celular: ele ganha um ícone na tela, abre em tela cheia e funciona até sem internet.":"Coloque o jogo na tela de início para abrir com um toque, como um aplicativo:"}
const openInst=()=>{setInstMode();$("inst").hidden=false;const arrow=ios&&!inApp&&!iosOther;$("inst").classList.toggle("atop",arrow&&!ipad);$("inst").classList.toggle("down",arrow&&ipad);
  const ar=$("iosArrow");ar.className="arrow"+(ipad?" up":ios26?" right":"");$("arrowTxt").textContent=ipad?"Compartilhar fica aqui em cima":ios26?"Toque no ⋯ aqui embaixo":"Compartilhar fica aqui embaixo";ar.hidden=!arrow;store.set("adt-inst",Date.now());($("instNow").hidden?$("instOk"):$("instNow")).focus()};
const due=()=>!standalone&&!store.get("adt-installed",0)&&Date.now()-store.get("adt-inst",0)>3*864e5;
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();bip=e;$("instBtn").textContent="📲 Instalar o jogo no celular";if(due()){clearTimeout(instTimer);openInst()}else if(!$("inst").hidden)setInstMode()});
window.addEventListener("appinstalled",()=>{bip=null;store.set("adt-installed",1);$("iosArrow").hidden=true;$("inst").hidden=true;$("instBtn").hidden=true});
$("instNow").addEventListener("click",async()=>{if(!bip)return;try{bip.prompt();const r=await bip.userChoice;if(r&&r.outcome==="accepted")store.set("adt-installed",1)}catch(e){}bip=null;$("inst").hidden=true});
const closeInst=()=>{$("inst").hidden=true;$("iosArrow").hidden=true;store.set("adt-inst",Date.now())};
$("instBtn").addEventListener("click",openInst);
$("instOk").addEventListener("click",closeInst);
$("instNo").addEventListener("click",closeInst);
$("inst").addEventListener("click",e=>{if(e.target.id==="inst")closeInst()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("inst").hidden)closeInst()});
if(standalone){$("instBtn").hidden=true;store.set("adt-installed",1)}
var instTimer=(due()&&(ios||android))?setTimeout(openInst,android?2500:700):0;
if("serviceWorker" in navigator&&/^https?:$/.test(location.protocol)){try{navigator.serviceWorker.register("sw.js").catch(()=>{})}catch(e){}}
/* ---------- ranking geral (funciona no site do Netlify) ---------- */
var rankOK=false;let rkData=null,rkTab="best",rkMode=1,rkPer=10,rkFrom="s-names";
const API="/api/ranking";
// aparelho (só o tipo, para a contagem anônima): a = Android, i = iPhone/iPad, p = computador ou outro
function aparelho(){const u=navigator.userAgent||"";return /android/i.test(u)?"a":/iphone|ipad|ipod/i.test(u)||(/macintosh/i.test(u)&&navigator.maxTouchPoints>1)?"i":"p"}
window.addEventListener("pagehide",()=>saidaStat()); // fechou o jogo no meio da partida
function stat(b){try{fetch("/api/stat",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b),keepalive:true}).catch(()=>{})}catch(e){}}
function checkRank(){if(!/^https?:$/.test(location.protocol))return;fetch(API,{cache:"no-store"}).then(r=>r.ok?r.json():null).then(j=>{if(j&&j.by){rankOK=true;rkData=j;let seen=null;try{seen=sessionStorage.getItem("adt-open")}catch(e){}if(!seen){stat({e:"open",dv:aparelho(),app:standalone?1:0,noite:document.documentElement.getAttribute("data-tema")==="noite"?1:0,som:som?1:0});try{sessionStorage.setItem("adt-open","1")}catch(e){}}$("rkOpen1").hidden=false;if(!$("s-opts").hidden)drawOpts()}}).catch(()=>{})}
function sendRank(rk){
  const body={per:cfg.per,lvl:cfg.lvl,lg:cfgLabel(),lgs:cfg.lg,results:rk.map(r=>({name:r.name,hits:r.hits,time:Math.round(r.time),pts:r.pts}))};
  fetch(API,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}).then(r=>r.json()).then(j=>{$("rkSent").textContent=j&&j.ok?"Resultado enviado para o ranking geral!":""}).catch(()=>{});
}
const dt=iso=>{const d=new Date(iso);return d.toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"})+" "+d.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})};
const ptsOf=g=>g.s==null?g.h*100:g.s;
function drawRank(){
  for(const b of $("rkTab").children)b.setAttribute("aria-pressed",b.dataset.t===rkTab);
  for(const b of $("rkMode").children)b.setAttribute("aria-pressed",+b.dataset.m===rkMode);
  if(!rkData){$("rkList").innerHTML="";$("rkMsg").textContent="Carregando...";return}
  const m=rkData.by[rkMode]||{},sec=ms=>Math.round(ms/1000)+" s";
  let items=[];
  if(rkTab==="best")items=(m.best||[]).map((g,i)=>({p:i+1,n:g.n,s:`${g.h}/${g.p} acertos · bônus ×${fmtM(g.x||1)} · ${dt(g.d).split(" ")[0]}`,v:ptsOf(g),u:"pontos"}));
  else if(rkTab==="players")items=(m.players||[]).map((p,i)=>({p:i+1,n:p.n,s:`${p.games} ${p.games===1?"partida":"partidas"} · ${Math.round(p.hits/p.qs*100)}% de acerto · recorde ${p.best} pts`,v:p.pts,u:"pontos no total"}));
  else items=(m.recent||[]).map(g=>({p:"",n:g.n,s:`${dt(g.d)} · ${g.h}/${g.p} acertos · ×${fmtM(g.x||1)}${g.g?" · "+g.g.split(" · ")[1]:""}`,v:ptsOf(g),u:"pontos"}));
  $("rkInfo").textContent=`${m.total||0} ${m.total===1?"partida":"partidas"} e ${m.nplayers||0} ${m.nplayers===1?"jogador":"jogadores"} no modo ${rkMode===1?"fácil":"difícil"}`;
  $("rkList").innerHTML=items.map(x=>`<li class="${x.p===1?"first":""}">${x.p?`<span class="pos">${x.p}º</span>`:""}<span class="nm">${esc(x.n)}<small>${esc(x.s)}</small></span><span class="sc">${x.v}<small>${x.u}</small></span></li>`).join("");
  $("rkMsg").textContent=items.length?"":"Ninguém jogou neste modo ainda. Seja o primeiro!";
}
function openRank(from){rkFrom=from;rkMode=cfg.lvl;show("s-rank");drawRank();fetch(API,{cache:"no-store"}).then(r=>r.json()).then(j=>{if(j&&j.by){rkData=j;drawRank()}}).catch(()=>{if(!rkData)$("rkMsg").textContent="Sem internet agora. Tente de novo mais tarde."})}
$("rkOpen1").addEventListener("click",()=>openRank("s-names"));
$("rkOpen2").addEventListener("click",()=>openRank("s-end"));
$("rkBack").addEventListener("click",()=>{show(rkFrom);if(rkFrom==="s-names")drawNames()});
$("rkTab").addEventListener("click",e=>{const b=e.target.closest("button");if(b){rkTab=b.dataset.t;drawRank()}});
$("rkMode").addEventListener("click",e=>{const b=e.target.closest("button");if(b){rkMode=+b.dataset.m;drawRank()}});
/* ---------- modo noite e som (guardados no aparelho) ---------- */
const mqNoite=window.matchMedia?matchMedia("(prefers-color-scheme: dark)"):null;
function temaAtual(){const t=store.get("adt-tema",null);return t==="noite"||t==="dia"?t:(mqNoite&&mqNoite.matches?"noite":"dia")}
function aplicarTema(){
  const t=temaAtual(),b=$("temaBtn"),txt=t==="noite"?"Mudar para o modo dia":"Mudar para o modo noite";
  document.documentElement.setAttribute("data-tema",t);
  const m=document.querySelector('meta[name="theme-color"]');if(m)m.content=t==="noite"?"#070b29":"#1fb1ff";
  b.textContent=t==="noite"?"☀️":"🌙";b.setAttribute("aria-label",txt);b.title=txt;
}
$("temaBtn").addEventListener("click",()=>{store.set("adt-tema",temaAtual()==="noite"?"dia":"noite");aplicarTema()});
if(mqNoite){try{mqNoite.addEventListener("change",aplicarTema)}catch(e){}}
aplicarTema();
let som=store.get("adt-som",true)!==false;
function aplicarSom(){for(const id of ["somBtn","somG"]){const b=$(id),txt=som?"Som ligado (toque para desligar)":"Som desligado (toque para ligar)";b.textContent=som?"🔊":"🔇";b.setAttribute("aria-pressed",String(som));b.setAttribute("aria-label",txt);b.title=txt}}
for(const id of ["somBtn","somG"])$(id).addEventListener("click",()=>{som=!som;store.set("adt-som",som);aplicarSom()});
aplicarSom();
/* ---------- como jogar (os números vêm de LV, para ficarem sempre certos) ---------- */
function drawHow(){
  const f=LV[0],d=LV[1],vz=n=>n===1?"1 vez":n+" vezes";
  const it=[
    ["👕","Olhe a camisa","Ela tem as cores e o desenho do uniforme de um time."],
    ["🔎","Leia as 3 dicas","País, cores e uma pista."],
    ["👆","Escolha o time","São 5 opções e só uma está certa. Cada partida tem 20 perguntas."],
    ["⚡","Seja rápido","Acertou: ganha de 100 a 200 pontos. Quanto mais rápido, mais pontos. Errou: 0."],
    ["🆘","Ajuda","Tira 2 respostas erradas, de graça."],
    ["💡","Dica extra","Mostra a cidade, o mascote ou outra pista, mas o acerto vale 50 pontos a menos."],
    ["🙂",`Fácil: ${f.s} segundos`,`Times mais conhecidos. Pode usar a ajuda ${vz(f.h)}.`],
    ["😎",`Difícil: ${d.s} segundos`,`Todos os times e a camisa começa embaçada. Pode usar a ajuda ${vz(d.h)}.`],
    ["⭐","Bônus","Quanto mais campeonatos você escolhe, e mais difíceis, mais vale cada acerto. Só Brasil vale ×1."],
    ["👨‍👩‍👧","Com amigos","Até 6 jogadores no mesmo celular. Cada um responde 20 perguntas, passando o celular na sua vez."],
    ["🏆","Ranking geral","Se quiser, seu nome entra no ranking com todo mundo que jogou no site."]];
  $("howL").innerHTML=it.map(([e,a,b])=>`<li><span aria-hidden="true">${e}</span><div><b>${a}</b>${b}</div></li>`).join("");
}
function closeHow(){$("how").hidden=true;$("howOpen").focus()}
$("howOpen").addEventListener("click",()=>{drawHow();$("how").hidden=false;$("how").querySelector(".card").scrollTop=0;$("howOk").focus({preventScroll:true})});
$("howOk").addEventListener("click",closeHow);
$("how").addEventListener("click",e=>{if(e.target.id==="how")closeHow()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("how").hidden)closeHow()});
/* ---------- relatar um problema ----------
   O form "relato" é do Netlify Forms (precisa da detecção de formulários ligada no site);
   o Netlify manda cada relato por e-mail para o dono. Até 5 por dia em cada aparelho (adt-rel). */
let relDe=null;
const sep=el=>[...el.childNodes].map(n=>n.textContent.trim()).filter(Boolean).join(": ");
function relErr(t){$("relErr").textContent=t;$("relErr").hidden=false}
function openRel(t){
  relDe=t||null;
  $("relErr").hidden=true;$("relBody").hidden=false;$("relOk").hidden=true;
  $("relSend").disabled=false;$("relSend").textContent="Enviar";$("relMsg").value="";
  $("relSobre").hidden=!relDe;if(relDe)$("relSobre").textContent="Sobre a pergunta: "+relDe.n;
  $("relF").elements.tipo.value=relDe?"Dica ou time errado":"O jogo travou ou deu erro";
  $("rel").hidden=false;$("relF").scrollTop=0;
}
function closeRel(){$("rel").hidden=true}
$("relOpen").addEventListener("click",()=>openRel(null));
$("relQ").addEventListener("click",()=>openRel(cur));
$("relNo").addEventListener("click",closeRel);
$("relFim").addEventListener("click",closeRel);
$("rel").addEventListener("click",e=>{if(e.target.id==="rel")closeRel()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("rel").hidden)closeRel()});
$("relF").addEventListener("submit",async e=>{
  e.preventDefault();$("relErr").hidden=true;
  if($("relMsg").value.trim().length<3){relErr("Escreva um pouquinho o que aconteceu.");return}
  const hoje=new Date().toISOString().slice(0,10),lim=store.get("adt-rel",{}),n=lim.d===hoje?lim.n||0:0;
  if(n>=5){relErr("Você já mandou 5 recados hoje. Tente de novo amanhã!");return}
  const m=document.querySelector('meta[name="version"]');
  const info=[`Versão ${m?m.content:"?"}`];
  if(relDe){info.push(`Pergunta: ${relDe.n} (${L[relDe.l][0]}, nível ${relDe.t})`);
    info.push("Dicas na tela: "+[...$("clues").children].map(sep).join(" | "));
    if(!$("sabia").hidden)info.push(sep($("sabia")))}
  else info.push("Enviado da tela inicial");
  info.push(`Modo ${LV[cfg.lvl-1].n}`,`Tema ${document.documentElement.dataset.tema}`,navigator.userAgent.slice(0,160));
  $("relInfo").value=info.join(" · ");
  $("relSend").disabled=true;$("relSend").textContent="Enviando...";
  try{
    const r=await fetch("/",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams(new FormData($("relF"))).toString()});
    if(!r.ok)throw new Error(r.status);
    store.set("adt-rel",{d:hoje,n:n+1});if(rankOK)stat({e:"rel"});
    $("relBody").hidden=true;$("relOk").hidden=false;$("relFim").focus({preventScroll:true});
  }catch(x){relErr("Não deu para enviar agora. Confira a internet e tente de novo.");$("relSend").disabled=false;$("relSend").textContent="Enviar"}
});
/* ---------- salas online: até 10 amigos, cada um no seu celular, com as mesmas perguntas ----------
   Servidor: /api/sala (netlify/functions/sala.mjs). O celular pergunta o estado da sala de tempos em tempos.
   O dono da sala sorteia as 20 perguntas (time, 5 opções e pista) e todos começam juntos (contagem 3, 2, 1). */
const SAPI="/api/sala",VER=(document.querySelector('meta[name="version"]')||{}).content||"";
const TN=new Map(T.map(t=>[t.n,t]));
const espera=ms=>new Promise(r=>setTimeout(r,ms));
let on=null,optsSala=null,pollT=0,meuNome="";
async function salaPost(b){
  for(let i=0;i<3;i++){
    try{
      const r=await fetch(SAPI,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(Object.assign({ver:VER},b))});
      if(!/json/.test(r.headers.get("content-type")||""))return {ok:false,error:"O jogo online só funciona no site do jogo."};
      const j=await r.json();
      if(j.cod==="ocupada"&&i<2){await espera(400+Math.random()*700);continue}
      return j;
    }catch(e){if(i===2)return {ok:false,cod:"rede",error:"Sem internet agora. Confira a conexão e tente de novo."};await espera(800)}
  }
}
async function salaGet(c){try{const r=await fetch(SAPI+"?c="+c,{cache:"no-store"});return await r.json()}catch(e){return {ok:false,cod:"rede"}}}
function guardarSessao(){try{if(on)sessionStorage.setItem("adt-sala",JSON.stringify({c:on.c,id:on.id,tk:on.tk}));else sessionStorage.removeItem("adt-sala")}catch(e){}}
function atualizar(sala){if(on&&sala){on.sala=sala;on.off=sala.agora-Date.now()}}
const souDono=()=>!!(on&&on.sala&&on.sala.host===on.id);
const euNaSala=()=>on&&on.sala&&on.sala.p.find(p=>p.id===on.id);
function rotuloSala(s){const k={lvl:cfg.lvl,lg:cfg.lg};cfg.lvl=s.lvl;cfg.lg=s.lgs;const t=cfgLabel();cfg.lvl=k.lvl;cfg.lg=k.lg;return t}
function onErro(t){$("onErr").textContent=t;$("onErr").hidden=false}
function nomeOnline(){
  const n=$("onNome").value.trim().replace(/\s+/g," ");
  const w=n?nameProblem(n):"Digite seu nome para os amigos saberem quem é você.";
  if(w){onErro(w);$("onNome").focus();return null}
  return n;
}
function abrirOnline(cod){
  if(!$("onNome").value)$("onNome").value=(names.find(n=>n.trim())||"").trim();
  if(cod)$("onCod").value=cod;
  $("onErr").hidden=true;show("s-sala");
}
$("onOpen").addEventListener("click",()=>abrirOnline());
$("onVoltar").addEventListener("click",()=>{drawNames();show("s-names")});
$("onNome").addEventListener("input",()=>{$("onErr").hidden=true});
$("onCod").addEventListener("input",e=>{e.target.value=e.target.value.replace(/\D/g,"").slice(0,5);$("onErr").hidden=true});
$("onCod").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();entrarSala()}});
$("onCriar").addEventListener("click",()=>{const n=nomeOnline();if(!n)return;meuNome=n;optsSala="criar";drawOpts();show("s-opts")});
$("onEntrar").addEventListener("click",()=>entrarSala());
function entrouNaSala(j){
  const eu=j.sala.p.find(p=>p.id===j.id);
  on={c:j.sala.c,id:j.id,tk:j.tk,nome:eu?eu.n:meuNome,sala:j.sala,off:j.sala.agora-Date.now(),jogo:j.sala.st==="espera"?0:j.sala.jogo,fila:null,enviando:false,esperaFim:false};
  names=[on.nome];guardarSessao();abrirLobby();
}
async function criarSala(){
  if(!cfg.lg.length)return;
  store.set("adt-cfg2",cfg);
  $("go").disabled=true;$("go").textContent="Criando a sala...";
  const j=await salaPost({a:"criar",nome:meuNome,lvl:cfg.lvl,lgs:cfg.lg});
  $("go").disabled=false;optsSala=null;
  if(!j.ok){show("s-sala");onErro(j.error||"Não deu para criar a sala agora.");return}
  if(rankOK)stat({e:"sala"});
  entrouNaSala(j);
}
async function entrarSala(){
  const n=nomeOnline();if(!n)return;
  const c=$("onCod").value.replace(/\D/g,"");
  if(c.length!==5){onErro("O código da sala tem 5 números.");$("onCod").focus();return}
  meuNome=n;$("onEntrar").disabled=true;$("onEntrar").textContent="...";
  const j=await salaPost({a:"entrar",c,nome:n});
  $("onEntrar").disabled=false;$("onEntrar").textContent="Entrar";
  if(!j.ok){onErro(j.error||"Não deu para entrar agora.");return}
  entrouNaSala(j);
}
function abrirLobby(){show("s-lobby");desenharLobby();agendar(0)}
function desenharLobby(){
  const s=on.sala,dn=souDono(),host=s.p.find(p=>p.id===s.host);
  $("lbCod").textContent=s.c;
  on.conv=`⚽ Bora jogar Adivinhe o Time comigo? Entre na minha sala!\nCódigo da sala: ${s.c}\n${SITE}/?sala=${s.c}`;
  $("lbWa").href="https://wa.me/?text="+encodeURIComponent(on.conv);
  $("lbN").textContent=s.p.length;
  $("lbList").innerHTML=s.p.map(p=>`<li><span aria-hidden="true">${p.id===s.host?"👑":"⚽"}</span><span>${esc(p.n)}${p.id===on.id?" <small>(você)</small>":""}${p.id===s.host?" <small>· dono da sala</small>":""}</span>${dn&&p.id!==on.id&&s.st!=="jogo"?`<button data-tirar="${esc(p.id)}" aria-label="Tirar ${esc(p.n)} da sala">✕</button>`:""}</li>`).join("");
  $("lbCfg").textContent=rotuloSala(s);
  $("lbGo").hidden=!dn;$("lbOpts").hidden=!dn||s.st==="jogo";
  const poucos=s.p.length<2;
  $("lbGo").disabled=poucos||s.st==="jogo";
  $("lbGo").textContent=s.st==="jogo"?"Partida acontecendo...":poucos?"Esperando amigos entrarem...":`Começar (${s.p.length} jogadores)`;
  $("lbMsg").textContent=s.st==="jogo"?"Os outros ainda estão jogando. Espere a próxima partida.":dn?(poucos?"Mande o código para pelo menos um amigo.":""):`Esperando ${host?host.n:"o dono da sala"} começar a partida...`;
}
function agendar(ms){clearTimeout(pollT);pollT=setTimeout(puxar,ms)}
async function puxar(){
  if(!on)return;
  const noLobby=!$("s-lobby").hidden,noFim=!$("s-end").hidden&&on.esperaFim;
  if(!noLobby&&!noFim)return;
  if(document.hidden){agendar(3000);return}
  const j=await salaGet(on.c);
  if(!on)return;
  if(!j.ok){if(j.cod==="nao"){perdeuSala("A sala fechou.");return}agendar(4000);return}
  atualizar(j.sala);
  if(!euNaSala()){perdeuSala("Você saiu da sala.");return}
  const s=j.sala;
  if(s.st==="jogo"&&s.jogo!==on.jogo&&(noLobby||noFim)){comecarOnline();return}
  if(noLobby){desenharLobby();agendar(2500);return}
  desenharPlacar();
  if(s.st==="jogo"){agendar(2500);return}
  if(!on.fimEm)on.fimEm=Date.now();
  // depois do fim, continua perguntando por 5 min (mais devagar depois de 1min30) para entrar sozinho na próxima partida;
  // depois disso para (o botão "Voltar para a sala" continua funcionando)
  const passou=Date.now()-on.fimEm;
  if(passou<300e3)agendar(passou<90e3?3500:8000);
}
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&on)agendar(0)});
$("lbList").addEventListener("click",async e=>{
  const b=e.target.closest("[data-tirar]");if(!b||!on)return;
  b.disabled=true;
  const j=await salaPost({a:"tirar",c:on.c,id:on.id,tk:on.tk,alvo:b.dataset.tirar});
  if(j.ok){atualizar(j.sala);desenharLobby()}else{$("lbMsg").textContent=j.error;b.disabled=false}
});
$("lbCopy").addEventListener("click",async()=>{
  try{await navigator.clipboard.writeText(on.conv);$("lbCopied").textContent="Convite copiado! É só colar para o seu amigo."}
  catch(e){$("lbCopied").textContent="Não deu para copiar. Fale o código: "+on.c}
});
$("lbSair").addEventListener("click",()=>sairSala());
$("lbOpts").addEventListener("click",()=>{if(!souDono())return;cfg.lvl=on.sala.lvl;cfg.lg=on.sala.lgs.slice();optsSala="mudar";drawOpts();show("s-opts")});
async function mudarOpcoesSala(){
  if(!cfg.lg.length)return;
  $("go").disabled=true;
  const j=await salaPost({a:"opcoes",c:on.c,id:on.id,tk:on.tk,lvl:cfg.lvl,lgs:cfg.lg});
  $("go").disabled=false;optsSala=null;
  if(j.ok)atualizar(j.sala);
  abrirLobby();if(!j.ok)$("lbMsg").textContent=j.error;
}
// o dono sorteia as perguntas: mesmo rodízio do jogo, 20 times, 5 opções e a pista de cada um
function montarPerguntas(){
  const p=pool(),seen=store.get("adt-seen",{}),gn=store.get("adt-seq",0)+1;
  let order=shuffle(p).sort((a,b)=>(seen[a.n]||0)-(seen[b.n]||0)),pick=[];
  while(pick.length<cfg.per){if(!order.length)order=shuffle(p);pick.push(order.shift())}
  pick=shuffle(pick);pick.forEach(t=>{seen[t.n]=gn});
  store.set("adt-seen",seen);store.set("adt-seq",gn);
  return pick.map(t=>({n:t.n,o:options(t).map(o=>o.n),h:pistaDe(t)}));
}
$("lbGo").addEventListener("click",async()=>{
  if(!souDono())return;
  const s=on.sala;cfg.lvl=s.lvl;cfg.lg=s.lgs.slice();names=[on.nome];
  $("lbGo").disabled=true;$("lbGo").textContent="Começando...";
  const j=await salaPost({a:"comecar",c:on.c,id:on.id,tk:on.tk,lvl:s.lvl,lgs:s.lgs,Q:montarPerguntas()});
  if(!j.ok){desenharLobby();$("lbMsg").textContent=j.error;return}
  if(rankOK)stat({e:"salajogo",ns:j.sala.p.length});
  atualizar(j.sala);comecarOnline();
});
function comecarOnline(){
  const s=on.sala;
  const qs=s.Q.map(q=>({p:0,t:TN.get(q.n),o:q.o.map(n=>TN.get(n)),h:q.h}));
  if(qs.some(q=>!q.t||q.o.some(x=>!x))){perdeuSala("Seu jogo está desatualizado. Feche e abra o jogo de novo.");return}
  clearTimeout(pollT);
  on.jogo=s.jogo;on.esperaFim=false;on.fimEm=0;on.festa=false;on.fila=null;
  cfg.lvl=s.lvl;cfg.lg=s.lgs.slice();cfg.per=20;names=[on.nome];
  Q=qs;qi=0;res=[{name:on.nome,hits:0,pts:0,time:0,helps:LV[cfg.lvl-1].h,n:0,miss:[]}];novoJogoStat();
  // contagem até a hora marcada pelo servidor (todos começam juntos)
  const alvo=Math.min(s.t0-on.off,Date.now()+7000);
  $("cnt").hidden=false;
  const passo=()=>{
    if(!on){$("cnt").hidden=true;return}
    const falta=alvo-Date.now();
    if(falta<=0){$("cnt").hidden=true;show("s-game");render();return}
    $("cntN").textContent=Math.ceil(falta/1000);setTimeout(passo,150);
  };
  passo();
}
// cada resposta atualiza o placar da sala (só a mais recente importa)
function enviarJogada(){
  const r=res[0];
  on.fila={a:"jogada",c:on.c,id:on.id,tk:on.tk,jogo:on.jogo,q:r.n,h:r.hits,s:r.pts,t:Math.round(r.time),fim:r.n>=cfg.per};
  if(!on.enviando)despachar();
}
async function despachar(){
  if(!on||!on.fila)return;
  on.enviando=true;const b=on.fila;on.fila=null;
  const j=await salaPost(b);
  if(!on)return;
  on.enviando=false;
  if(j&&j.ok){atualizar(j.sala);if(on.esperaFim&&!$("s-end").hidden)desenharPlacar()}
  if(on.fila)despachar();
}
function fimOnline(){
  $("salaBox").hidden=!on;$("rank").hidden=!!on;
  $("again").disabled=false;
  $("again").textContent=on?(souDono()?"Nova partida na sala":"Voltar para a sala"):"Jogar de novo";
  $("change").textContent=on?"Sair da sala":"Mudar opções";
  if(!on)return;
  on.esperaFim=true;on.fimEm=0;desenharPlacar();agendar(1500);
}
function desenharPlacar(){
  const s=on.sala,fim=s.st!=="jogo";
  const ps=s.p.slice().sort((a,b)=>b.s-a.s||b.h-a.h);
  let pos=0;ps.forEach((p,i)=>{if(i===0||p.s!==ps[i-1].s||p.h!==ps[i-1].h)pos=i+1;p.pos=pos});
  $("salaT").textContent=`Placar da sala ${s.c}`;
  $("salaRank").innerHTML=ps.map(p=>`<li class="${p.pos===1&&fim?"first ":""}${p.id===on.id?"eu":""}"><span class="pos">${p.pos}º</span><span class="nm">${esc(p.n)}${p.id===on.id?" (você)":""}<small>${p.h}/${cfg.per} acertos · ${p.out?"saiu":p.fim?"terminou":`jogando (${p.q}/${cfg.per})`}</small></span><span class="sc">${p.s}<small>pontos</small></span></li>`).join("");
  const falta=s.p.filter(p=>!p.fim&&!p.out);
  if(souDono()){$("again").disabled=!fim;$("again").textContent=fim?"Nova partida na sala":"Esperando todos..."}
  if(!fim){$("salaMsg").textContent="Esperando terminar: "+falta.map(p=>p.n).join(", ");return}
  const tops=ps.filter(p=>p.pos===1),top=tops[0];
  $("salaMsg").textContent=s.st==="espera"&&!souDono()?"O dono abriu a sala para outra partida! Toque em Voltar para a sala.":tops.length>1?"Deu empate! 🤝":top.id===on.id?"🏆 Você venceu!":`🏆 ${top.n} venceu!`;
  if(on.festa)return;
  on.festa=true;
  $("eTitle").textContent=tops.length>1?"Empate!":top.id===on.id?"Você venceu!":`${top.n} venceu!`;
  const med=["🥇","🥈","🥉"];
  shareTxt=`⚽ Adivinhe o Time · sala online\n${rotuloSala(s)}\n\n${ps.map(p=>`${med[p.pos-1]||p.pos+"º"} ${p.n}: ${p.s} pontos (${p.h}/${cfg.per})`).join("\n")}\n\n${tops.length>1?"Deu empate!":top.n+" venceu! 🏆"}\n\nJogue também: ${SITE}`;
  $("wa").href="https://wa.me/?text="+encodeURIComponent(shareTxt);
  confetti(70);
}
async function voltarSala(){
  if(!on)return;
  if(souDono()&&on.sala.st!=="espera"){
    $("again").disabled=true;
    const j=await salaPost({a:"denovo",c:on.c,id:on.id,tk:on.tk});
    $("again").disabled=false;
    if(j.ok)atualizar(j.sala);else if(j.cod==="nao"){perdeuSala("A sala fechou.");return}
  }
  on.esperaFim=false;abrirLobby();
}
function limparOnline(){
  clearTimeout(pollT);on=null;guardarSessao();$("cnt").hidden=true;
  names=store.get("adt-names",[""]);
  const c2=store.get("adt-cfg2",{});
  if(Array.isArray(c2.lg))cfg.lg=c2.lg.filter(k=>L[k]);
  if(LV[c2.lvl-1])cfg.lvl=c2.lvl;
  $("salaBox").hidden=true;$("rank").hidden=false;
}
function sairSala(){const o=on;limparOnline();if(o)salaPost({a:"sair",c:o.c,id:o.id,tk:o.tk});drawNames();show("s-names")}
function perdeuSala(msg){limparOnline();show("s-sala");onErro(msg)}
// link de convite (?sala=12345) e volta para a sala se a página recarregar
(async()=>{
  if(!/^https?:$/.test(location.protocol))return;
  const conv=new URLSearchParams(location.search).get("sala");
  if(conv!==null)try{history.replaceState(null,"",location.pathname)}catch(e){}
  let ses=null;try{ses=JSON.parse(sessionStorage.getItem("adt-sala")||"null")}catch(e){}
  if(ses&&ses.c&&ses.id){
    const j=await salaPost({a:"entrar",c:ses.c,id:ses.id,tk:ses.tk});
    if(j.ok&&j.sala.st!=="jogo"){meuNome="";entrouNaSala(j);return}
    if(j.ok)salaPost({a:"sair",c:ses.c,id:ses.id,tk:ses.tk}); // a partida seguiu sem ele
    try{sessionStorage.removeItem("adt-sala")}catch(e){}
  }
  if(conv&&/^\d{5}$/.test(conv)&&$("s-names").hidden===false)abrirOnline(conv);
})();
checkRank();
drawNames();
}
