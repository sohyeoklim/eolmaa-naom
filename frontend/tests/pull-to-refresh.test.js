const test=require('node:test'),assert=require('node:assert/strict');
const {attachPullToRefresh,PULL_THRESHOLD}=require('../src/shared/utils/pull-to-refresh');
function target(){const handlers=new Map();return {style:{},scrollTop:0,addEventListener(type,handler){handlers.set(type,handler);},removeEventListener(type){handlers.delete(type);},emit(type,extra={}){const e={cancelable:true,preventDefault(){this.prevented=true;},stopPropagation(){this.stopped=true;},...extra};handlers.get(type)?.(e);return e;},handlers};}
function setup(){const node=target();node.ownerDocument=target();const distances=[];let enabled=true,refreshes=0;const dispose=attachPullToRefresh(node,{canRefresh:()=>enabled,onDistance:n=>distances.push(n),onRefresh:()=>{refreshes++;enabled=false;}});return {node,distances,dispose,get refreshes(){return refreshes;},set enabled(value){enabled=value;}};}
const touch=(x,y)=>({touches:[{clientX:x,clientY:y}]});
const tick=()=>new Promise(resolve=>setImmediate(resolve));

test('모바일 웹은 목록 맨 위에서 충분히 당긴 뒤 놓을 때 한 번 갱신하며 짧은 이동은 취소한다',async()=>{
 const state=setup(),n=state.node;n.emit('touchstart',touch(0,10));n.emit('touchmove',touch(0,50));n.emit('touchend');await tick();assert.equal(state.refreshes,0);
 n.emit('touchstart',touch(0,0));const move=n.emit('touchmove',touch(0,PULL_THRESHOLD*2+10));assert.equal(move.prevented,true);n.emit('touchend');n.emit('touchend');await tick();assert.equal(state.refreshes,1);assert.equal(state.distances.at(-1),0);
 n.emit('touchstart',touch(0,0));n.emit('touchmove',touch(0,200));n.emit('touchend');await tick();assert.equal(state.refreshes,1);state.dispose();
});
test('중간 스크롤·가로 스와이프·취소·멀티터치는 새로고침하지 않는다',async()=>{
 const state=setup(),n=state.node;n.scrollTop=100;n.emit('touchstart',touch(0,0));n.emit('touchmove',touch(0,200));n.emit('touchend');
 n.scrollTop=0;n.emit('touchstart',touch(0,0));n.emit('touchmove',touch(200,20));n.emit('touchend');
 n.emit('touchstart',touch(0,0));n.emit('touchmove',touch(0,200));n.emit('touchcancel');n.emit('touchend');
 n.emit('touchstart',touch(0,0));n.emit('touchmove',{touches:[{},{}]});n.emit('touchend');await tick();assert.equal(state.refreshes,0);state.dispose();
});
test('데스크톱 마우스로 당겨도 갱신하며 드래그 직후 카드 클릭은 실행하지 않고 핸들러를 정리한다',async()=>{
 const state=setup(),n=state.node;const d=n.ownerDocument;
 n.emit('pointerdown',{pointerType:'mouse',button:0,clientX:0,clientY:0});d.emit('pointermove',{pointerType:'mouse',buttons:1,clientX:0,clientY:160});d.emit('pointerup',{pointerType:'mouse'});
 const click=n.emit('click');assert.equal(click.prevented,true);assert.equal(click.stopped,true);await tick();assert.equal(state.refreshes,1);state.dispose();assert.equal(n.handlers.size,0);assert.equal(d.handlers.size,0);
});
