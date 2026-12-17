const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const page = readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
// Exercise the production UI functions with an invented map; do not evaluate data or load tiles.
const body = page.slice(page.indexOf('function displayedLeg('), page.indexOf('function setMode('));
const clear = page.split('\n').find(line => line.startsWith("document.getElementById('none').onclick="));
assert.ok(body && clear);

function fixture() {
  const context = vm.createContext({});
  vm.runInContext(`
    const R={legs:{A_JAM:{kind:'walk',pieces:[{l:'walk',p:'fixture'}]},A_GUN:{kind:'sub',pieces:[]}}};
    const mk=(k,rank)=>({k,n:k,rank,color:'#333',j:20,g:21,b:22,s:23,li:24,lo:25,
      sum:5,max:4,raw:8,t:{jamsil:0,gunja:1,sangbong:2,sillim:3},
      pin:{addTo(){},remove(){},setIcon(){return this;},setZIndexOffset(){}}});
    const C=[mk('A',1),mk('B',2)];
    const byId={};
    const document={getElementById:id=>byId[id]??=( {appendChild(){}} ),
      createElement:()=>({addEventListener(){}})};
    let mode='home',fc=null;
    const vis=()=>C.filter(c=>!c.hide);
    const legOf=(c,dest)=>({key:c.k+'_'+dest});
    const LC={}, starCh={}, map={}, office={addTo(){},remove(){}}, destName={JAM:'잠실'};
    const legMin=(c,dest)=>c.j;
    const fmt=v=>String(v);
    const dec=()=>[[0,0],[1,1]];
    const lines={count:0,clearLayers(){this.count=0;}};
    const layer={addTo(group){group.count++;return this;},bindTooltip(){return this;}};
    const L={polyline:()=>layer,marker:()=>layer};
    const iconFor=()=>null;
  `, context);
  vm.runInContext(body + '\n' + clear, context);
  return code=>vm.runInContext(code, context);
}

test('turning off focus moves to the next selected route, and all off clears legend and lines',()=>{
  const evaluate=fixture();
  assert.equal(evaluate(`C.forEach(c=>c.on=true);fc=C[0];render();fc.k`),'A');
  assert.ok(evaluate(`lines.count`)>0);
  assert.equal(evaluate(`selectFromRow(C[0],{target:{tagName:'INPUT',checked:false}});fc.k`),'B');
  assert.match(evaluate(`byId.legend.innerHTML`),/2위 B/);
  assert.equal(evaluate(`byId.none.onclick();fc`),null);
  assert.equal(evaluate(`byId.legend.innerHTML`),'');
  assert.equal(evaluate(`lines.count`),0);
});

test('hidden or unchecked candidate cannot remain focused; label lets native input act',()=>{
  const evaluate=fixture();
  assert.equal(evaluate(`fc=C[0];fc.on=true;fc.hide=true;render();fc`),null);
  assert.equal(evaluate(`selectFromRow(C[1],{target:{tagName:'SPAN',closest:()=>({})}});fc`),null);
  assert.equal(evaluate(`selectFromRow(C[1],{target:{tagName:'INPUT',checked:true}});fc.k`),'B');
});

test('missing and empty geometry explicitly label cached minutes; available leg still renders',()=>{
  const evaluate=fixture();
  const legend=evaluate(`fc=C[0];fc.on=true;render();byId.legend.innerHTML`);
  assert.match(legend,/20분.*도보/);
  assert.match(legend,/저장된 21분.*경로 상세 없음/);
  assert.match(legend,/저장된 22분.*경로 상세 없음/);
  assert.match(legend,/4명 합계 이동시간 8분/);
  assert.equal(evaluate(`lines.count`),2);
});
