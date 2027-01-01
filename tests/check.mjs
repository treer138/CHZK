import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
const base=fileURLToPath(new URL('../extension/',import.meta.url));
const read=n=>fs.readFileSync(base+n,'utf8');
const m=JSON.parse(read('manifest.json'));
assert.equal(m.version,'0.2.0');
assert.equal(m.name,'치직 라이트');
assert.equal(m.manifest_version,3);
assert.deepEqual(Object.keys(m).sort(),['action','content_scripts','description','icons','manifest_version','name','permissions','version','version_name']);
assert.equal(m.action.default_popup,'popup.html');
assert.doesNotMatch(read('popup.html'),/<(?:iframe|object|embed|form)\b|\son\w+\s*=|(?:src|href)\s*=\s*["'](?:https?:|\/\/|data:)/i);
assert.deepEqual([...read('popup.html').matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]),['settings.js','popup.js']);
assert.deepEqual(m.permissions,['storage']);
assert.deepEqual(m.content_scripts,[{matches:['https://chzzk.naver.com/*'],js:['settings.js','audio.js','kernels.js','webgpu.js','enhance.js'],run_at:'document_start'}]);
const scripts=[...m.content_scripts[0].js,'popup.js'];
const names=[...scripts,'icons','manifest.json','popup.html','LICENSE-FSR.txt'];
assert.deepEqual(fs.readdirSync(base).sort(),names.sort());
assert.deepEqual(fs.readdirSync(base+'icons').sort(),Object.values({...m.icons,...m.action.default_icon}).map(x=>x.slice(6)).sort());
for(const f of [...Object.values(m.icons),...Object.values(m.action.default_icon)])assert(fs.existsSync(base+f));
for(const f of scripts){
  const code=read(f);
  new vm.Script(code,{filename:f});
  assert.doesNotMatch(code,/\beval\s*\(|new Function\s*\(|\bimport\s*\(|\.innerHTML\s*=|document\.cookie|chrome\.(?:cookies|webRequest|scripting|downloads)|\.dataset\.cqStats|data-cq-stats/);
  assert.doesNotMatch(code,/\.click\s*\(|\.play\s*\(|\.currentTime\s*=|\.playbackRate\s*=|Array\.from\s*=|\.selected\s*=|fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|declarativeNetRequest|adsEnabled/);
}
assert.match(read('LICENSE-FSR.txt'),/Advanced Micro Devices/);
const renderer=read('enhance.js');
assert.match(renderer,/webplayer-internal-core-ad-ui/);
assert.match(renderer,/replay \? vodSelector : selector/);
assert.match(renderer,/v\.addEventListener\(event,resetPair\)/);
const pathRE=vm.runInNewContext(renderer.match(/const vodPath=(.*);/)[1]);
for(const path of ['/video/123','/embed/video/456/'])assert(pathRE.test(path));
for(const path of ['/clips/123','/video/','/video/123/extra','/live/channel'])assert(!pathRE.test(path));
const inputs=['upscale','interpolate','eco'].map(id=>({id}));
const nodes=new Map(inputs.map(x=>[x.id,x]));
const element=id=>{if(!nodes.has(id))nodes.set(id,{});return nodes.get(id)};
const values={};
const context=vm.createContext({
  chrome:{runtime:{getManifest:()=>m},storage:{local:{get:async d=>d,set:async patch=>Object.assign(values,patch)}},
    tabs:{query:async()=>[{id:1}],sendMessage:async()=>({width:2560,height:1440,stats:{backend:'WebGPU',input:60,draw:165,generated:120,hz:165,level:0,ageMs:9.5}})}},
  document:{getElementById:element,querySelector:element,querySelectorAll:()=>inputs},setInterval:()=>0
});
for(const f of ['settings.js','popup.js'])vm.runInContext(read(f),context);
await new Promise(r=>setImmediate(r));
assert.equal(element('version').textContent,'Beta 2');
assert.equal(element('output').textContent,165);
assert.equal(element('size').textContent,'2560 × 1440');
for(const x of inputs)assert(read('popup.html').includes('id="'+x.id+'"'));
assert.deepEqual(inputs.map(x=>x.checked),[true,true,false]);
inputs[2].checked=true;await inputs[2].onchange();assert.equal(values.eco,true);
inputs[0].checked=false;await inputs[0].onchange();assert(inputs[1].disabled && inputs[2].disabled);
context.chrome.tabs.sendMessage=async()=>({status:'영상 보정 꺼짐',stats:null});
await vm.runInContext('refresh()',context);
for(const id of ['output','backend','delay','size','time','drops']){
  assert.equal(element(id).textContent,id==='backend'?'':'–');
}
assert.equal(element('source').textContent,'영상 보정 꺼짐');
console.log('CHZK Beta 2: package, permissions, popup and preferences passed');
