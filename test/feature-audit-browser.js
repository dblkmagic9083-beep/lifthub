'use strict';
const {spawn,spawnSync}=require('node:child_process');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const root=path.resolve(__dirname,'..'), temp=fs.mkdtempSync(path.join(os.tmpdir(),'lifthub-audit-'));
const server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});
(async()=>{
 try {
  let ready=false;
  for(let i=0;i<40;i++){try{const r=await fetch('http://127.0.0.1:8765/index.html');if(r.ok){ready=true;break;}}catch(_){}await new Promise(r=>setTimeout(r,100));}
  if(!ready)throw Error('Test server failed to start');
  const chrome=process.env.CHROME_BIN||['google-chrome','chromium','chromium-browser'].find(c=>spawnSync('which',[c]).status===0);
  if(!chrome)throw Error('Chrome not available: browser checks NOT run');
  const r=spawnSync(chrome,['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--user-data-dir='+path.join(temp,'profile'),'--dump-dom','--virtual-time-budget=90000','http://127.0.0.1:8765/test/feature-audit-browser.html'],{encoding:'utf8',timeout:150000,maxBuffer:8*1024*1024});
  fs.writeFileSync('feature-audit-browser-dom.html',r.stdout||'');
  const m=(r.stdout||'').match(/<pre id="result"[^>]*>([\s\S]*?)<\/pre>/);
  if(r.status!==0||!m)throw Error('Browser harness did not produce results: '+String(r.error||r.stderr).slice(-1000));
  const text=m[1].replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&');
  let rows;try{rows=JSON.parse(text);}catch(_){throw Error('Browser incomplete: '+text.slice(-2000));}
  fs.writeFileSync('feature-audit-browser-results.json',JSON.stringify(rows,null,2));
  for(const row of rows)console.log('::notice title=Browser audit::'+(row.name+': '+row.status+(row.detail?' | '+row.detail:'')).replace(/%/g,'%25').replace(/\n/g,'%0A').replace(/\r/g,'%0D'));
  console.log(JSON.stringify({passed:rows.filter(x=>x.status==='PASS').length,failed:rows.filter(x=>x.status!=='PASS').length}));
  if(rows.some(x=>x.status!=='PASS'))process.exitCode=1;
 }catch(e){console.error('::error::'+e.message);process.exitCode=1;}
 finally{server.kill();fs.rmSync(temp,{recursive:true,force:true});}
})();
