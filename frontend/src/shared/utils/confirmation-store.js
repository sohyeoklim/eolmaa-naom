function createConfirmationStore() {
  let current=null,snapshot=null,sequence=0;
  const listeners=new Set();
  const publish=()=>{snapshot=current?{id:current.id,title:current.title,message:current.message,pending:current.pending,error:current.error}:null;for(const listener of listeners)listener(snapshot);};
  const cancel=()=>{if(!current||current.pending)return;const request=current;current=null;publish();request.resolve(false);};
  const reset=()=>{if(!current)return;const request=current;current=null;publish();request.resolve(false);};
  return {
    subscribe(listener){listeners.add(listener);listener(snapshot);return ()=>listeners.delete(listener);},
    request(title,message,action){
      if(current)return Promise.resolve(false);
      return new Promise(resolve=>{current={id:++sequence,title,message,action,resolve,pending:false,error:null};publish();});
    },
    async accept(){
      const request=current;if(!request||request.pending||request.error)return;
      request.pending=true;publish();
      try { await request.action?.();if(current===request){current=null;publish();request.resolve(true);} }
      catch(error){if(current===request){request.pending=false;request.error=error?.message||'처리하지 못했어요. 잠시 후 다시 시도해 주세요.';publish();request.resolve(false);}}
    },
    cancel,reset,
  };
}
const confirmationStore=createConfirmationStore();
module.exports={createConfirmationStore,confirmationStore};
