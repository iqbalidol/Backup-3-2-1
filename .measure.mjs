import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
async function waitFor(fn,t=15000,l='x'){const s=Date.now();while(Date.now()-s<t){try{const v=await fn();if(v)return v;}catch{}await sleep(80);}throw new Error('timeout '+l);}
class CDP{constructor(u){this.id=0;this.p=new Map();this.ws=new WebSocket(u);this.ready=new Promise((r,j)=>{this.ws.addEventListener('open',r);this.ws.addEventListener('error',j);});this.ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&this.p.has(m.id)){const{resolve,reject}=this.p.get(m.id);this.p.delete(m.id);m.error?reject(new Error(m.error.message)):resolve(m.result);}});}send(m,p={},sid){const id=++this.id;const x={id,method:m,params:p};if(sid)x.sessionId=sid;return new Promise((res,rej)=>{this.p.set(id,{resolve:res,reject:rej});this.ws.send(JSON.stringify(x));});}close(){try{this.ws.close();}catch{}}}
const server=http.createServer((req,res)=>{let p=decodeURIComponent((req.url||'/').split('?')[0]);if(p==='/')p='/index.html';const f=path.join(process.cwd(),p);fs.readFile(f,(e,d)=>{if(e){res.writeHead(404);res.end();return;}const M={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png'};res.writeHead(200,{'Content-Type':M[path.extname(f)]||'application/octet-stream'});res.end(d);});});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const port=server.address().port;
const userDir=fs.mkdtempSync(path.join(os.tmpdir(),'vault-meas-'));
const edge='C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const proc=spawn(edge,['--headless=new','--disable-gpu','--no-first-run','--disable-extensions','--window-size=1440,900','--user-data-dir='+userDir,'--remote-debugging-port=0','about:blank'],{stdio:'ignore'});
const cdpPort=await waitFor(()=>{const f=path.join(userDir,'DevToolsActivePort');return fs.existsSync(f)?Number(fs.readFileSync(f,'utf8').split(/\r?\n/)[0]):null;},15000,'port');
const ver=await waitFor(async()=>(await fetch(`http://127.0.0.1:${cdpPort}/json/version`)).json(),10000,'cdp');
const cdp=new CDP(ver.webSocketDebuggerUrl);await cdp.ready;
const {targetId}=await cdp.send('Target.createTarget',{url:'about:blank'});
const {sessionId}=await cdp.send('Target.attachToTarget',{targetId,flatten:true});
const send=(m,p)=>cdp.send(m,p,sessionId);
await send('Runtime.enable');
await send('Page.enable');
const ev=async e=>(await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true})).result.value;
await send('Page.navigate',{url:`http://127.0.0.1:${port}/#/bookmarks`});
await waitFor(()=>ev(`document.readyState==='complete' && typeof save==='function'`),15000,'boot');
await sleep(300);
const m=await ev(`(() => {
  const el = document.querySelector('#view-bookmarks .panel');
  const main = document.querySelector('main.canvas');
  const app = document.querySelector('.app');
  const r = (x) => { if (!x) return null; const b = x.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; };
  return {
    innerWidth: window.innerWidth,
    app: r(app),
    main: r(main),
    panel: r(el),
    table: r(document.querySelector('#assetTableWrap table'))
  };
})()`);
cdp.close(); proc.kill(); server.close();
try{fs.rmSync(userDir,{recursive:true,force:true});}catch{}
console.log(JSON.stringify(m,null,2));
