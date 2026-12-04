const PULL_THRESHOLD=64;

// Web ScrollViews have no native RefreshControl. Keep touch/mouse drags on the list itself.
function attachPullToRefresh(node,{canRefresh,onDistance,onRefresh}){
  let start=null,distance=0,dragged=false,suppressClick=false,timer;
  const doc=node.ownerDocument;
  const previousOverscroll=node.style.overscrollBehaviorY;
  node.style.overscrollBehaviorY='contain';
  const reset=()=>{start=null;distance=0;dragged=false;onDistance(0);};
  const begin=(x,y)=>{if(canRefresh()&&node.scrollTop<=0){start={x,y};distance=0;dragged=false;}};
  const move=(x,y,event)=>{
    if(!start)return;
    if(!canRefresh()||node.scrollTop>0){reset();return;}
    const dx=x-start.x,dy=y-start.y;
    if(!dragged&&(Math.abs(dx)>Math.abs(dy)||dy<0)){reset();return;}
    if(dy<8)return;
    dragged=true;distance=Math.min(96,Math.max(0,dy/2));
    if(event.cancelable)event.preventDefault();
    onDistance(distance);
  };
  const end=()=>{
    const refresh=dragged&&distance>=PULL_THRESHOLD&&canRefresh();
    if(dragged){suppressClick=true;clearTimeout(timer);timer=setTimeout(()=>{suppressClick=false;},0);}
    reset();if(refresh)void Promise.resolve().then(onRefresh).catch(()=>{});
  };
  const touchStart=e=>{if(e.touches.length===1)begin(e.touches[0].clientX,e.touches[0].clientY);else reset();};
  const touchMove=e=>{if(e.touches.length===1)move(e.touches[0].clientX,e.touches[0].clientY,e);else reset();};
  const pointerStart=e=>{if(e.pointerType==='mouse'&&e.button===0)begin(e.clientX,e.clientY);};
  const pointerMove=e=>{if(e.pointerType==='mouse'&&e.buttons===1)move(e.clientX,e.clientY,e);};
  const pointerEnd=e=>{if(e.pointerType==='mouse')end();};
  const click=e=>{if(suppressClick){e.preventDefault();e.stopPropagation();suppressClick=false;}};
  const listeners=[[node,'touchstart',touchStart],[node,'touchmove',touchMove],[node,'touchend',end],[node,'touchcancel',reset],
    [node,'pointerdown',pointerStart],[doc,'pointermove',pointerMove],[doc,'pointerup',pointerEnd],[doc,'pointercancel',reset]];
  for(const [target,type,handler]of listeners)target.addEventListener(type,handler,{passive:false});
  node.addEventListener('click',click,true);
  return ()=>{for(const [target,type,handler]of listeners)target.removeEventListener(type,handler);node.removeEventListener('click',click,true);clearTimeout(timer);node.style.overscrollBehaviorY=previousOverscroll;};
}
module.exports={attachPullToRefresh,PULL_THRESHOLD};
