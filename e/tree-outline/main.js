// Tree outline. The Unicode names list as a tree view that dives down a chain of its own cross-references,
// one layer at a time: each "x" note opens onto the character it points to. Everything sits on whole
// pixels and nothing fades: every change is a hard step, like a terminal on an old computer.
import '@fontsource/google-sans-code/400.css';
import { shell, fontsReady } from '../../src/shell.js';
import { exportable } from '../../src/export.js';
import { W as FW, H as REEL_H, POST, formatOf } from '../../src/frame.js';
import TREE from './unicode_deep.json';
import REFS_SRC from './refs.json';

const { thumb, panel, reduced } = shell('tree-outline', { viewer: true });

// Two frames: the reel, 9:16 (1080 x 1920), or with ?format=post a post, 3:4 (1080 x 1440). The tree
// is the same in both; the reel only shows more rows.
const FORMAT = formatOf();
const W = FW, H = FORMAT === 'post' ? POST.h : REEL_H, M = 12, FS = 48, GSC = 'Google Sans Code';
let FAM = GSC, FZ = FS;

// ── State ── the open choices, read from the URL (?motion=print&ground=black) and written back.
const MOTIONS = {
  'arrows-blocks': { name: 'Arrow keys and blocks', walk: true, print: 'bars' },
  print: { name: 'Print' },
  arrows: { name: 'Arrow keys', walk: true },
  teletype: { name: 'Teletype', print: 'type' },
  blocks: { name: 'Blocks', print: 'bars' },
  'arrows-teletype': { name: 'Arrow keys and teletype', walk: true, print: 'type' },
};
const DEFAULTS = { motion: 'arrows-blocks', ground: 'white' };
const CHOICES = { motion: Object.keys(MOTIONS), ground: ['white', 'black'] };
const query = new URLSearchParams(location.search);
const state = { ...DEFAULTS };
for (const [k, list] of Object.entries(CHOICES)) if (list.includes(query.get(k))) state[k] = query.get(k);
function remember() {
  const url = new URL(location.href);
  for (const k of Object.keys(DEFAULTS)) state[k] === DEFAULTS[k] ? url.searchParams.delete(k) : url.searchParams.set(k, state[k]);
  history.replaceState(null, '', url);
}
const variant = () => ({ fam: GSC, type: 20, chain: 0, seed: 5, px: 24, dark: state.ground === 'black', ...MOTIONS[state.motion] });

function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const clamp=x=>x<0?0:x>1?1:x;
const inCubic=x=>x*x*x;
const outBack=x=>{const c=1.7;return 1+(c+1)*(x-1)**3+c*(x-1)**2;};
function spring(tau,w,z){ if(tau<=0) return 0; const wd=w*Math.sqrt(1-z*z); return 1-Math.exp(-z*w*tau)*(Math.cos(wd*tau)+(z*w/wd)*Math.sin(wd*tau)); }

// ---------- tree: the range outline, plus characters reached by cross-reference, made when needed ----------
let NODES=[], REFS=null, BYCODE=new Map();
const XREF=/^x .*?\b([0-9A-F]{4,6})\)?$/;
const glyphOf=(code)=>{ const cp=parseInt(code,16); if(cp>0xFFFF) return ''; const g=String.fromCodePoint(cp); return /\p{M}|\p{C}/u.test(g)?'':g; };
// ---------- sentence case: the names list sets character names in capitals and block names in title case ----------
const KEEP=new Set(['APL','OCR','AC','UAE','NKO','XOR','CJK','ISO','IEC','II','III','IV','VI','VII','VIII','IX','XI','XII']);
const PROPER=new Set('LATIN GREEK CYRILLIC HEBREW ARABIC ROMAN BRAILLE TIBETAN GEORGIAN ARMENIAN COPTIC GLAGOLITIC DEVANAGARI THAI HANGUL KATAKANA HIRAGANA KELVIN ANGSTROM PLANCK EULER GERMAN FRENCH INDIAN TAMIL BENGALI LAO KHMER MONGOLIAN TURKISH NORDIC ARIES TAURUS GEMINI CANCER LEO VIRGO LIBRA SCORPIUS SAGITTARIUS CAPRICORN AQUARIUS PISCES MERCURY VENUS EARTH MARS JUPITER SATURN URANUS NEPTUNE PLUTO LORRAINE JERUSALEM MALTESE DAVID AESCULAPIUS HERMES FARSI ORTHODOX SYRIAC SHINTO JAPANESE CHINESE KOREAN CELTIC EURO UNICODE FAHRENHEIT CELSIUS CHIRON CERES PALLAS JUNO VESTA LILITH SEDNA ERIS HAUMEA MAKEMAKE GONGGONG QUAOAR ORCUS HYGIEA PHOLUS NESSUS ASTRAEA HEBE IRIS FLORA PROSERPINA TRANSPLUTO CUPIDO HADES ZEUS KRONOS APOLLON ADMETOS VULCANUS POSEIDON BAHAI JAIN SOGDIAN ADI SHAKTI KHANDA DHARMA YIN YANG ANKH CAUCASIAN PERSIAN VIETNAMESE GUJARATI ORIYA TELUGU KANNADA MALAYALAM SINHALA MYANMAR ETHIOPIC CHEROKEE RUNIC OGHAM GOTHIC SAMARITAN MANDAIC THAANA GURMUKHI BOPOMOFO TIFINAGH VAI BAMUM JAVANESE BALINESE PHOENICIAN ARAMAIC LISU CHAM NKO MANICHAEAN AVESTAN KHAROSHTHI BRAHMI ELBASAN LYDIAN LYCIAN CARIAN ADLAM OSAGE DESERET SHAVIAN UGARITIC'.split(' '));
function sentence(s){ const U=s.toUpperCase(), cap=/\bCAPITAL\b/.test(U);
  return U.split(' ').map((w,i)=>w.split('-').map((p,j)=>{
    if(KEEP.has(p)) return p;
    if(/^[A-Z]$/.test(p)) return (cap||j>0||(i===0&&j===0))?p:p.toLowerCase();
    const l=p.toLowerCase(); return (PROPER.has(p)||(i===0&&j===0))? l[0].toUpperCase()+l.slice(1) : l; }).join('-')).join(' '); }
function node(props,parent){ const n={id:NODES.length, parent, depth:parent?parent.depth+1:0, kids:[], branch:false, ...props}; NODES.push(n); return n; }
function noteNode(text,parent){ const m=text.match(XREF), ref=m&&REFS.chars[m[1]]?m[1]:null; return node({name:text, kind:'note', right:'', ref, branch:!!ref, lazy:!!ref},parent); }
function charNode(code,name,notes,parent){ const g=glyphOf(code); const n=node({name:sentence(name), kind:'char', code, right:'U+'+code+(g?' '+g:'')},parent);
  n.kids=notes.map(t=>noteNode(t,n)); n.branch=n.kids.length>0; return n; }
function kidsOf(n){ if(n.lazy){ n.lazy=false; const c=REFS.chars[n.ref]; n.kids=[charNode(n.ref,c.n,c.notes,n)]; } return n.kids; }
function build(src){
  (function walk(s,parent){
    if(s.k){ const n=charNode(s.k.slice(2), s.n, (s.c||[]).map(c=>c.n), parent); BYCODE.set(n.code,n); return n; }
    const n=node({name:parent&&s.r?sentence(s.n):s.n, kind:'group', right:s.r||''},parent);
    if(s.c){ n.kids=s.c.map(c=>walk(c,n)); n.branch=n.kids.length>0; } return n;
  })(src,null);
  for(const n of NODES.slice().reverse()) n.chars = n.kind==='char'?[n]:n.kind==='note'?[]:n.kids.flatMap(k=>k.chars);
  for(const n of NODES) if(n.kind==='group'&&!n.right&&n.parent) n.right=String(n.chars.length);
}

// ---------- one grid; one size; the camera does the rest ----------
// Everything sits on whole pixels at 24 px type: the drawing unit is half a pixel (type is drawn at 48 and
// shown at half size), so every measure here is an even number of units.
const G=(()=>{ const c=document.createElement('canvas').getContext('2d'); const per=new Map(); let cur=null;
  const font=()=>{ c.font=`${FZ}px "${FAM}", sans-serif`; c.textBaseline='alphabetic'; };
  const LW=4, B=28, U=48, RH=64, PH=56;   // 2 px strokes and dots; 14 px boxes; 24 px columns; 32 px rows; 28 px plate
  const o={U, B, LW, RH, PH, DOT:2*LW, CAP:0, PAD:0, CUR:24,
    // each view has its own typeface: its capital height, cursor width and text widths are measured once
    use(v){ const f=v.fam; FAM=f; FZ=(v.type||24)*2; const key=f+FZ; cur=per.get(key); if(!cur){ font(); const CAP=c.measureText('H').actualBoundingBoxAscent, a=c.measureText('0').width, mono=Math.abs(a-c.measureText('i').width)<.01;
        cur={adv:new Map(), ink:new Map(), CAP, PAD:(PH-CAP)/2, CUR:mono?Math.round(a/2)*2:24}; per.set(key,cur); }
      o.CAP=cur.CAP; o.PAD=cur.PAD; o.CUR=cur.CUR; },
    m:s=>{ let w=cur.adv.get(s); if(w===undefined){ font(); w=c.measureText(s).width; cur.adv.set(s,w);} return w; },
    ink:s=>{ let b=cur.ink.get(s); if(!b){ font(); const k=c.measureText(s); b={l:-k.actualBoundingBoxLeft, r:k.actualBoundingBoxRight}; cur.ink.set(s,b);} return b; }};
  return o;
})();
const iconL=G.U+G.U/2-G.B/2;                       // the checkbox column; a note's text starts here
const labelX=n=> n.kind==='note' ? iconL : iconL+G.U;   // a label starts one column after its checkbox
const rowRight=(n,x)=> x+labelX(n)+G.m(n.name)+(n.right? G.m(' ')+G.m(n.right) : 0);
const OX=G.U/2-G.B/2, OY=(G.RH-G.PH)/2;
const snap=v=>Math.round(v/2)*2;
// ---------- the script: down the chain, one layer at a time ----------
const BOOT=.3, LINE=.045, ZOOM=.16, ZSTEPS=4, WALK=.055, TYPE=.03, BARS=.13;   // clear screen; one printed line; the zoom's hard steps
function script(v){ G.use(v);
  const r=rng(v.seed*7331+3), open=new Set(), init=new Set(), acts=[]; let t=BOOT+.8;
  const chain=REFS.chains[v.chain], start=BYCODE.get(chain[0]);
  const path=[]; for(let n=start;n;n=n.parent) path.unshift(n);   // root … char
  for(let i=1;i<chain.length;i++){ const cur=path[path.length-1]; const note=kidsOf(cur).find(k=>k.ref===chain[i]); path.push(note, kidsOf(note)[0]); }
  // walkN: how many steps the plate takes down the rows to reach this node (arrow keys), at most ten
  const step=(n,k,next)=>{ const gap=Math.max(.4, .95-.014*k), rr=r(), r2=r();
    const a={n,to:1,tPress:t,tRelease:t+.16+.05*rr,walkN:0,idx:0}; open.add(n.id); acts.push(a);
    const kids=kidsOf(n), slow=v.print==='type'?.25:v.print==='bars'?BARS:0;
    t=a.tRelease+.1+Math.min(kids.length,14)*LINE+slow+gap*(.4+.55*r2**2)*(v.walk?.45:1);
    if(v.walk&&next){ const idx=kids.indexOf(next), nW=Math.min(idx+1,10); t=Math.max(t,a.tRelease+.1+(idx+1)*LINE+slow)+nW*WALK; return {idx,nW}; } };
  let pend=null;
  path.forEach((n,k)=>{ if(!n.branch) return; const a0=acts.length; const w=step(n,k,path[k+1]); if(pend){ acts[a0].walkN=pend.nW; acts[a0].idx=pend.idx; } pend=w; });
  const L=t+3.2;   // hold on the deepest layer, then the screen clears
  const ticked=new Set(); for(const n of NODES) if(n.kind==='char'&&r()<.14) ticked.add(n.code);
  return {acts,L,init,ticked};
}
function makeView(v){ G.use(v);
  const sc=script(v), ev=new Map(); for(const a of sc.acts) (ev.get(a.n.id)||ev.set(a.n.id,[]).get(a.n.id)).push(a);
  const triMemo=new Map(); const tri=n=>{ if(n.kind==='char') return sc.ticked.has(n.code)?1:0; let v=triMemo.get(n.id); if(v===undefined){ let on=0; for(const c of n.chars) if(sc.ticked.has(c.code)) on++; v=n.chars.length?on/n.chars.length:0; triMemo.set(n.id,v);} return v; };
  return {v, sc, ev, tri, ink:v.dark?'#fff':'#000', bg:v.dark?'#000':'#fff', dim:'#8a8a8a',
    plate:v.dark?'#1b1b1b':'#f2f2f2', plateLine:v.dark?'#3a3a3a':'#d6d6d6'};
}

// ---------- state at t: everything is on or off, nothing in between ----------
const opened=(S,n,t)=>{ for(const e of S.ev.get(n.id)||[]) if(t>=e.tRelease) return true; return S.sc.init.has(n.id); };
// a child prints once its line comes up
function printed(S,n,k,t){ for(const e of S.ev.get(n.id)||[]) if(t>=e.tRelease+.1+k*LINE) return 1; return S.sc.init.has(n.id)?1:0; }
// the zoom makes room before the lines print, in four hard steps from the press
function room(S,n,t){ for(const e of S.ev.get(n.id)||[]){ const u=clamp((t-e.tPress)/ZOOM); if(u>0) return Math.floor(u*ZSTEPS+1e-9)/ZSTEPS; } return S.sc.init.has(n.id)?1:0; }
const pressed=(S,n,t)=>{ for(const e of S.ev.get(n.id)||[]) if(t>=e.tPress&&t<e.tRelease+.05) return true; return false; };
const selected=(S,t)=>{ const A=S.sc.acts; let si=-1; for(let i=0;i<A.length;i++) if(A[i].tPress<=t) si=i; return si; };
// the block cursor: one character wide in the monospace, 12 px in the proportional face, and as tall as a capital
const extra=n=>G.m(' ')+G.CUR;
const fitExtra=n=>extra(n)+G.PAD+G.LW;   // cursor plus the plate's padding and stroke
function layout(S,t,sel){ G.use(S.v);
  const rows=[], lines=[], at=new Map(); let y=0, w=0;
  (function walk(n,x,age){
    const row={n,x,y,h:G.RH,age}; rows.push(row); at.set(n.id,row); y+=G.RH;
    if(!n.branch||!(S.ev.has(n.id)||S.sc.init.has(n.id))) return row; let last=null; const rc=room(S,n,t);
    const e0=(S.ev.get(n.id)||[])[0];
    kidsOf(n).forEach((k,i)=>{ if(printed(S,n,i,t)) last=walk(k,x+G.U,e0?t-(e0.tRelease+.1+i*LINE):1e9);
      else if(rc>0) w=Math.max(w,(rowRight(k,x+G.U)+(sel.has(k)?fitExtra(k):0))*rc); });
    if(last) lines.push({row,last}); return row;
  })(NODES[0],0,t-BOOT);
  for(const row of rows) w=Math.max(w, rowRight(row.n,row.x)+(sel.has(row.n)?fitExtra(row.n):0));
  return {rows,lines,at,w:w-OX,h:y};
}

// ---------- drawing ----------
function draw(ctx,S,t){
  G.use(S.v); const {ink,bg,dim}=S, {U,B,LW,RH,PH,CAP,PAD,CUR}=G; t=((t%S.sc.L)+S.sc.L)%S.sc.L; const K=ctx.__k;
  ctx.setTransform(K,0,0,K,0,0); ctx.fillStyle=bg; ctx.fillRect(0,0,W,H);
  if(t<BOOT) return;                                   // clear screen
  const A=S.sc.acts, si=selected(S,t), s=S.v.px/FS;
  // where the plate is: on the selected branch, or (arrow keys) walking down its rows to the next one
  let from=null, on=si>=0?A[si].n:null, hop=1;
  if(si>=0){ const nx=A[si+1];
    if(S.v.walk){ if(nx&&nx.walkN){ const t0=nx.tPress-nx.walkN*WALK; if(t>=t0){ const j=Math.min(nx.walkN,Math.floor((t-t0)/WALK+1e-9)+1), kids=kidsOf(A[si].n);
          on=kids[nx.walkN>1?Math.round((j-1)*nx.idx/(nx.walkN-1)):nx.idx]; } } }
    else if(si>0){ hop=Math.floor(clamp((t-A[si].tPress)/.12)*3+1e-9)/3; if(hop<1) from=A[si-1].n; } }
  const sel=new Set([on,from].filter(Boolean));
  const L=layout(S,t,sel); if(on&&!L.at.get(on.id)){ on=A[si].n; }
  const cyOf=row=>row.y+RH/2;
  // the plate: 28 px tall on a 32 px row, with the same padding from the ink on all four sides
  const rectOf=n=>{ const row=L.at.get(n.id); if(!row) return null; const x=row.x+labelX(n), k=G.ink(n.name);
    let r=G.m(n.name); if(n.right) r+=G.m(' ')+G.m(n.right); r+=extra(n);
    const x0=snap(x+k.l-PAD), cx=snap(x+r-CUR); return {x:x0, y:cyOf(row)-PH/2, w:snap(cx+CUR+PAD)-x0, h:PH, cx, row}; };
  let R=null;
  if(on){ const cur=rectOf(on), prev=from?rectOf(from):null;
    if(cur){ R={...cur}; if(prev) for(const key of ['x','y','w','cx']) R[key]=snap(prev[key]+(cur[key]-prev[key])*hop);
      const since= on===A[si].n ? t-A[si].tPress : 0; /* solid while it walks, blinking at rest */ R.on= !prev && Math.floor(since*2.6)%2===0; } }
  // scroll: whole rows at a time, keeping the plate's row near 45% of the height once the tree is taller than the post
  const top=M-OY*s; let ty=top;
  if(R){ const rs=RH*s, kMax=Math.max(0,Math.ceil((L.h*s+top+M-H)/rs)), k=Math.round((R.y*s+top+PH*s/2-H*.45)/rs); ty=top-Math.min(kMax,Math.max(0,k))*rs; }
  // sideways: once a line on screen passes the right margin, the view shifts left four columns at a time,
  // never so far that the plate's own row starts off the frame
  let tx=M-OX*s;
  if(R){ const row=R.row, step=4*U*s; let right=0;
    for(const r of L.rows){ const sy=r.y*s+ty; if(sy+RH*s>0&&sy<H) right=Math.max(right,rowRight(r.n,r.x)+(sel.has(r.n)?fitExtra(r.n):0)); }
    const over=right*s+tx-(W-M), keep=Math.floor(Math.max(0,row.x*s)/step)*step;
    if(over>0) tx-=Math.min(Math.ceil(over/step)*step,keep); S.__pan=M-OX*s-tx; }
  ctx.setTransform(K*s,0,0,K*s,K*tx,K*ty);
  const vis=row=>{ const sy=row.y*s+ty; return sy+RH*s>-4 && sy<H+4; };
  ctx.font=`${FZ}px "${FAM}", sans-serif`; ctx.textBaseline='alphabetic';

  if(R){ ctx.beginPath(); ctx.roundRect(R.x,R.y,R.w,R.h,8); ctx.fillStyle=S.plate; ctx.fill();
    ctx.beginPath(); ctx.roundRect(R.x+1,R.y+1,R.w-2,R.h-2,7); ctx.lineWidth=2; ctx.strokeStyle=S.plateLine; ctx.stroke(); }

  // dotted connectors: 2 px dots, 2 px apart, on one fixed lattice so the dots of a corner coincide
  ctx.strokeStyle=ink; ctx.lineWidth=LW; ctx.setLineDash([LW,LW]);
  const ph=a=>(((a-6)%8)+8)%8;
  const dotted=(x0,y0,x1,y1)=>{ if(x0===x1? y1<=y0 : x1<=x0) return; ctx.lineDashOffset= x0===x1 ? ph(y0) : ph(x0); ctx.beginPath(); ctx.moveTo(x0,y0); ctx.lineTo(x1,y1); ctx.stroke(); };
  const yLo=(-ty)/s-16, yHi=(H-ty)/s+16;
  for(const {row,last} of L.lines){ const x=row.x+U/2, y0=Math.max(cyOf(row)+B/2+4, Math.floor(yLo/8)*8+6), y1=Math.min(cyOf(last)+2,yHi); dotted(x,y0,x,y1); }
  for(const row of L.rows){ const n=row.n; if(!n.parent||!vis(row)) continue; const cy=cyOf(row);
    const x1= n.branch ? row.x+OX-4 : n.kind==='note' ? row.x+iconL-8 : row.x+iconL-4;
    dotted(row.x-U/2-2,cy,x1,cy); }
  ctx.setLineDash([]);

  // icons: 14 px squares with a 2 px line; the signs are built from the same 2 px cells as the dots
  const cell=(bx,by,c,r,col)=>{ ctx.fillStyle=col; ctx.fillRect(bx+4+c*4,by+4+r*4,4,4); };
  const square=(x,y,b,fill)=>{ ctx.fillStyle=ink; ctx.fillRect(x,y,b,b); ctx.fillStyle=fill; ctx.fillRect(x+LW,y+LW,b-2*LW,b-2*LW); };
  const base=CAP/2;
  for(const row of L.rows){ if(!vis(row)) continue; const n=row.n, cy=cyOf(row);
    if(n.branch){ const down=pressed(S,n,t), bx=row.x+OX, by=cy-B/2, fg=down?bg:ink;
      if(down){ ctx.fillStyle=bg; ctx.fillRect(bx,by,B,B); ctx.fillStyle=ink; ctx.fillRect(bx+2,by+2,B-4,B-4); } else square(bx,by,B,bg);
      for(const c of [1,2,3]) cell(bx,by,c,2,fg);
      if(!opened(S,n,t)){ cell(bx,by,2,1,fg); cell(bx,by,2,3,fg); } }
    if(n.kind!=='note'){ const bx=row.x+iconL, by=cy-B/2, v=S.tri(n); square(bx,by,B,bg);
      if(v>=1){ for(const [c,r] of [[0,2],[1,3],[2,2],[3,1],[4,0]]){ ctx.fillStyle=ink; ctx.fillRect(bx+4+c*4,by+6+r*4,4,4); } }
      else if(v>0){ ctx.fillStyle=ink; ctx.fillRect(bx+8,by+8,12,12); } }
    const x=row.x+labelX(n), col=n.kind==='note'?dim:ink, by=cy+base, mode=S.v.print;
    if(mode==='bars'&&row.age<BARS){        // solid blocks, one a word, the height of a capital
      const bar=(str,x0,c)=>{ ctx.fillStyle=c; let o=0; for(const w of str.split(' ')){ if(w) ctx.fillRect(snap(x0+o),snap(cy-CAP/2),Math.max(4,snap(G.m(w))),snap(CAP)); o+=G.m(w+' '); } };
      bar(n.name,x,col); if(n.right) bar(n.right,x+G.m(n.name)+G.m(' '),dim); continue; }
    let name=n.name, right=n.right;
    if(mode==='type'){ const shown=Math.floor(row.age/TYPE+1)*4; if(shown<name.length){ name=name.slice(0,shown); right=''; } }
    ctx.fillStyle=col; ctx.fillText(name,x,by);
    if(right){ ctx.fillStyle=dim; ctx.fillText(right,x+G.m(n.name)+G.m(' '),by); } }
  if(R&&R.on){ ctx.fillStyle=ink; ctx.fillRect(R.cx,snap(R.y+PH/2-CAP/2),CUR,snap(CAP)); }
}


// ── Page ──
const stage = document.getElementById('stage');
const canvas = document.createElement('canvas');
canvas.className = 'poster';
if (FORMAT === 'post') document.documentElement.dataset.format = 'post';
canvas.setAttribute('role', 'img');
canvas.setAttribute('aria-label', 'A tree view of the Unicode names list, opening one layer at a time down a chain of cross-references');
stage.append(canvas);
const ctx = canvas.getContext('2d');
function size() {
  const cw = canvas.clientWidth;
  if (!cw) return false;
  const dpr = Math.min(devicePixelRatio || 1, 2), px = Math.round(cw * dpr);
  if (canvas.width !== px) { canvas.width = px; canvas.height = Math.round((px * H) / W); }
  ctx.__k = px / W;
  return true;
}

await fontsReady(`400 40px "${GSC}"`);
REFS = REFS_SRC;
build(TREE);
let view = makeView(variant());
const grounds = () => panel.ground(state.ground === 'black' ? '#000000' : '#ffffff');
grounds();

let playing = !reduced && !thumb, clock = 0, last = performance.now();
const paint = () => size() && draw(ctx, view, clock);
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (playing) clock = (clock + dt) % view.sc.L;
  paint();
}
// At rest (the thumbnail, a still): a moment partway down, not the cleared screen at 0.
if (thumb || reduced) clock = 20;
paint();

// Exports: the loop ends on a hard cut to the cleared screen it starts from, so the piece at `loop` is the piece at 0.
exportable({
  get loop() { return view.sc.L; },
  fps: 30,
  render(t, size) {
    const c = Object.assign(document.createElement('canvas'), { width: size, height: Math.round((size * H) / W) });
    const x = c.getContext('2d');
    x.__k = size / W;
    draw(x, view, t);
    return c;
  },
});
if (thumb) document.documentElement.dataset.rendered = String(Date.now());
else requestAnimationFrame(loop);
new ResizeObserver(paint).observe(stage);

addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
  if (e.key === ' ') { e.preventDefault(); playing = !playing; controls.set?.('play', playing ? 'play' : 'pause'); }
});

panel.share({
  caption: () => [
    'An exploration of a tree view that keeps opening: the Unicode names list, followed down a chain of its own cross-references one layer at a time, drawn on whole pixels with no fades, like a terminal on an old computer.',
    '',
    'Type: Google Sans Code by @googlefonts',
    'Copy: The Unicode Standard 18.0.0, NamesList.txt',
  ].join('\n'),
});

const controls = panel.controls(
  [
    { key: 'motion', label: 'Motion', value: state.motion, options: Object.entries(MOTIONS).map(([value, m]) => ({ value, label: m.name })) },
    { key: 'ground', label: 'Ground', value: state.ground, options: [{ value: 'white', swatch: ['#ffffff', '#000000'] }, { value: 'black', swatch: ['#000000', '#ffffff'] }] },
    { key: 'format', label: 'Format', value: FORMAT, options: [{ value: 'reel', label: 'Reel 9:16' }, { value: 'post', label: 'Post 3:4' }] },
    { key: 'play', label: 'Play', value: playing ? 'play' : 'pause', options: ['play', 'pause'] },
  ],
  (key, value) => {
    if (key === 'format') {
      const url = new URL(location.href);
      value === 'post' ? url.searchParams.set('format', 'post') : url.searchParams.delete('format');
      location.replace(url);
      return;
    }
    if (key === 'play') { playing = value === 'play'; return; }
    state[key] = value;
    view = makeView(variant());
    clock = 0;
    grounds();
    remember();
    paint();
  },
);
panel.details([['Loop', `${view.sc.L.toFixed(1)} s`], ['Layers', String(view.sc.acts.length)]]);
