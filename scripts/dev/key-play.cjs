// キーボードだけ（矢印・Z・X・Tab）で、本物の画面を最後まで遊べるかを確かめる。先に npm run build
// 使い方：node scripts/dev/key-play.cjs 幅x高さ 秒 種 [書き出したセーブ.json]   例：node scripts/dev/key-play.cjs 1280x720 58 1
// 矢印で行けないボタン・選んだ所がない画面・止まった所・エラーを出す（止まった時の写真は out/）
const {chromium}=require('playwright');const fs=require('fs');
const http=require('http'),path=require('path');const D=path.join(__dirname,'../../dist');const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2','.json':'application/json'};
const serve=()=>new Promise(ok=>{const s=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]).replace(/^\/roadkill-browser/,'');if(u==='/'||u==='')u='/index.html';fs.readFile(D+u,(e,x)=>{if(e){r.statusCode=404;return r.end()}r.setHeader('content-type',T[path.extname(u)]||'application/octet-stream');r.end(x)})}).listen(0,()=>ok({url:`http://localhost:${s.address().port}/roadkill-browser/`,close:()=>s.close()}))});

const [,,size='1280x720',secs='80',seed='1',save]=process.argv;
(async()=>{
const srv=await serve();const b=await chromium.launch();const [w,h]=size.split('x').map(Number);
const ctx=await b.newContext({viewport:{width:w,height:h}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push('C '+m.text().slice(0,120)));
await p.addInitScript(()=>{window.__sk=0;const r=performance.now.bind(performance);performance.now=()=>r()+window.__sk;
 localStorage.setItem('roadkill.settings.v1',JSON.stringify({bgm:0,sfx:0,fx:'weak',jump:'weak',shake:false,blink:false,fastText:true,dice:true}));});
if(save){await p.goto(srv.url);const raw=JSON.parse(fs.readFileSync(save));await p.evaluate(r=>new Promise((ok,ng)=>{const q=indexedDB.open('roadkill',1);q.onupgradeneeded=()=>q.result.createObjectStore('runs');q.onsuccess=()=>{const t=q.result.transaction('runs','readwrite');t.objectStore('runs').put(r,'current');t.oncomplete=()=>{q.result.close();ok()};t.onerror=ng}}),raw);}
await p.goto(srv.url);
let rs=Number(seed)*7919+13;const rnd=n=>{rs=(rs+0x6D2B79F5)|0;let t=Math.imul(rs^rs>>>15,1|rs);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)%n};
const key=async k=>{await p.evaluate(()=>{window.__sk+=700});await p.keyboard.press(k)};
const see=()=>p.evaluate(()=>{const vis=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
 const dlg=document.querySelector('dialog[open]');const tell=document.querySelector('.cb-tell:not([hidden])');const main=document.querySelector('main');const lg=document.querySelector('.cb-logfull:not([hidden])');const top=dlg||tell||lg||main||document.body;
 const a=document.activeElement;const bs=[...top.querySelectorAll('button')].filter(vis).map((e,i)=>{const r=e.getBoundingClientRect();return{i,t:(e.textContent||e.getAttribute('aria-label')||'').replace(/\s+/g,' ').trim().slice(0,50),c:e.className,d:e.disabled,x:r.x+r.width/2,y:r.y+r.height/2,f:e===a,tab:!!e.closest('.tabbar,.hud,.scene-card,.cb-head,.cb-status')}});
 return{kind:dlg?'dialog:'+dlg.className:tell?'tell':lg?'log':main?main.className.includes('game-screen')?'game:'+main.dataset.view+(main.classList.contains('searching')?':search':''):main.className:'boot',bs,focus:a&&a!==document.body?a.className||a.tagName:'',txt:(main||document.body).textContent.replace(/\s+/g,'').slice(0,4000),sy:scrollY,lab:document.querySelector('.scene-label')?.textContent||''}});
const log=[];const views={};const unreach={};let stuck=0,last='',moves=0,presses=0,nofocus=0;const t0=Date.now();let over=false;const lostFocus={};
// 目当てのボタンへ、矢印だけで動く
async function go(idx){
 const ks=await p.evaluate(idx=>{const vis=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';const main=document.querySelector('main');const top=document.querySelector('dialog[open]')||document.querySelector('.cb-tell:not([hidden])')||main;
  const bs=[...top.querySelectorAll('button')].filter(vis);const t=bs[idx];if(!t)return null;const st=document.activeElement;if(st===t)return [];
  const seen=new Map([[st,[]]]);const q=[st];const sy=scrollY;while(q.length){const e=q.shift();for(const k of ['ArrowDown','ArrowUp','ArrowRight','ArrowLeft']){if(e===document.body)document.activeElement.blur();else e.focus({preventScroll:true});(document.activeElement||document.body).dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true}));const n=document.activeElement;if(!t.isConnected)return null;if(!seen.has(n)){seen.set(n,[...seen.get(e),k]);if(n===t){st===document.body?n.blur():st.focus({preventScroll:true});return seen.get(n)}q.push(n)}}}
  st===document.body?document.activeElement.blur():st.focus({preventScroll:true});return null},idx);
 if(!ks)return false;for(const k of ks){await key(k);moves++}return (await see()).bs[idx]?.f}
const W=[[/車を直す|修理する/,60],[/脱出する|脱出へ|出発/,60],[/活路へ向かう|活路に|向かう/,30],[/探索する|探索/,18],[/地図/,0],[/休む/,2],[/応える/,1]];
while((Date.now()-t0)/1000<Number(secs)){
 const s=await see();views[s.kind]=(views[s.kind]||0)+1;
 if(s.kind.startsWith('game:result')){over=true;if(log[log.length-1]!=='result'){log.push('result');}
   const i=s.bs.findIndex(x=>/タイトルへ/.test(x.t));if(i>=0&&await go(i)){await key('z');await p.waitForTimeout(600);const s2=await see();log.push('→'+s2.kind);break}}
 const sig=s.kind+s.txt+s.bs.map(x=>x.t+x.d).join();if(sig===last)stuck++;else stuck=0;last=sig;
 if(stuck>12){log.push('止まった '+s.kind+' '+s.lab+' '+s.bs.map(x=>x.t).join('/').slice(0,300));fs.mkdirSync(path.join(__dirname,'../../out'),{recursive:true});await p.screenshot({path:path.join(__dirname,`../../out/stuck_${seed}.png`)});break}
 if(s.kind==='boot'||s.bs.length===0||/search/.test(s.kind)){await key('z');await p.waitForTimeout(120);continue}
 if(s.kind.startsWith('game')&&!s.focus){lostFocus[s.kind+' '+s.lab]=(lostFocus[s.kind+' '+s.lab]||0)+1}
 if(s.kind==='log'){await key('ArrowDown');await key('x');continue}
 if(s.kind==='tell'||/dice/.test(s.kind)&&!/ask/.test(s.kind)){await key('z');await p.waitForTimeout(60);continue}
 if(/ask/.test(s.kind)){const i=views['game:explore']?s.bs.length-1:0;await go(i);await key('z');continue}
 if(/title-screen/.test(s.kind)){const c=s.bs.findIndex(x=>save?/つづきから/.test(x.t):/はじめから/.test(x.t));if(c>=0){await go(c)}await key('z');await p.waitForTimeout(150);continue}
 if(/select-screen|pick/.test(s.kind)){for(let n=rnd(4);n>0;n--)await key('ArrowRight');if(rnd(2))await key('ArrowDown');await key('z');await p.waitForTimeout(300);continue}
 const view=s.kind.split(':')[1];const ok=s.bs.map((x,i)=>({...x,i})).filter(x=>!x.d&&!x.tab&&!/cbp-echo|text-next|cb-foe|q-chip/.test(x.c));
 let pick=null;
 if(view==='combat'){const at=ok.filter(x=>/^(攻撃|強攻撃)/.test(x.t));const grab=ok.find(x=>/^振りほどく/.test(x.t));const ex=ok.find(x=>/ターン実行/.test(x.t));pick=(grab&&!ex?grab:null)||at[0]||ex||ok[rnd(ok.length)];}
 else if(view==='map'&&rnd(4)===0&&!ok.some(x=>/向かう|移動/.test(x.t))){await key('x');continue}
 else if(view==='map'){const g=ok.filter(x=>/向かう|移動/.test(x.t)&&!/map-plan/.test(x.c));const nodes=ok.filter(x=>/cm-node/.test(x.c)&&!/locked|here/.test(x.c));const star=g.find(x=>/活路/.test(x.t));pick=star||(g.length&&rnd(3)===0?g[rnd(g.length)]:null)||nodes[rnd(nodes.length)]||ok[0]}
 else if(['equip','person','record','notebook','act'].includes(view)){if(view==='act'&&ok.length&&rnd(3)===0){pick=ok[rnd(ok.length)]}else if(view==='notebook'&&ok.length)pick=ok[rnd(ok.length)];else if(view!=='act'&&rnd(3)){pick=ok[rnd(Math.max(1,ok.length))]}else{await key('x');continue}}
 else{const ws=ok.map(x=>{const m=W.find(([r])=>r.test(x.t));return m?m[1]:/room-tab/.test(x.c)?(save?4:1):/quest-mark|read-btn/.test(x.c)?0:3});const sum=ws.reduce((a,b)=>a+b,0);
   if(rnd(save?9:7)===0&&s.bs.some(x=>/地図/.test(x.t)&&x.tab)){const i=s.bs.findIndex(x=>/^\s*地図/.test(x.t));/* 下のタブはTabキーで */for(let n=0;n<60;n++){const q=await see();if(q.bs[i]?.f)break;await p.keyboard.press('Tab');moves++}await p.keyboard.press('Enter');continue}
   let r=rnd(Math.max(1,sum));pick=ok[0];for(let i=0;i<ok.length;i++){if((r-=ws[i])<0){pick=ok[i];break}}}
 if(!pick){await key('z');continue}
 const got=await go(pick.i);if(!got){const k=view+' '+pick.t.slice(0,24);unreach[k]=(unreach[k]||0)+1;continue}
 await key('z');presses++;await p.waitForTimeout(40);
}
console.log(`[${size} 種${seed}${save?' 終盤':''}] ${((Date.now()-t0)/1000).toFixed(0)}秒 決定${presses} 移動${moves} 結末まで${over} 画面`,JSON.stringify(views));
if(Object.keys(unreach).length)console.log('  矢印で行けない',JSON.stringify(unreach));if(Object.keys(lostFocus).length)console.log('  選んだ所がない',JSON.stringify(lostFocus));
console.log('  記録',log.join(' | ').slice(0,500),errs.length?'エラー '+[...new Set(errs)].slice(0,4).join(' / '):'');
await b.close();srv.close()})().catch(e=>{console.log('NG',e.message.slice(0,300));process.exit(1)});
