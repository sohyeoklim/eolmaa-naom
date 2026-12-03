const emptyData = () => ({ friends: [], groups: [], events: [] });
const copy = value => JSON.parse(JSON.stringify(value));
function validData(data) {
  if(!data || !['friends','groups','events'].every(key=>Array.isArray(data[key]))) throw Error('계정 기록을 읽을 수 없어요.');
  return data;
}

// Each instance belongs to one verified login session. Disposal prevents late callbacks and writes.
function createAccountStore({ request, onData, onError, onSaving }) {
  let active=true, loaded=false, data=emptyData(), revision=0, failure=null, queue=Promise.resolve(), pending=0, committing=false;
  let generation=0, refreshing=null, loading=null;
  const guard=()=>{if(!active)throw Error('종료된 로그인 세션입니다.');};
  const load=()=>{
    guard();
    if(loading)return loading;
    generation++;
    loading=(async()=>{
      await queue;guard();
      const result=await request(null);guard();
      data=copy(validData(result.data));revision=result.revision;failure=null;loaded=true;
      onData(data);onError(null);
    })().finally(()=>{loading=null;});
    return loading;
  };
  const update=next=>{
    if(!active||!loaded||committing||loading)return false;
    generation++;
    const snapshot=copy(validData(next));data=snapshot;onData(data);
    pending++;onSaving(pending);
    queue=queue.then(async()=>{
      if(!active||failure)return;
      const result=await request({expectedRevision:revision,data:snapshot});
      if(active)revision=result.revision;
    }).catch(error=>{if(active){failure=error;onError(error);}})
      .finally(()=>{pending--;if(active)onSaving(pending);});
    return true;
  };
  const commit = async change => {
    guard();
    if (!loaded || committing || loading) throw Error('이전 요청을 처리하고 있어요.');
    generation++;
    committing = true;
    pending++;
    onSaving(pending);
    const confirmed = queue.then(async () => {
      guard();
      if (failure) throw failure;
      const next = copy(validData(change(copy(data))));
      const result = await request({ expectedRevision: revision, data: next });
      guard();
      revision = result.revision;
      data = next;
      onData(data);
    });
    queue = confirmed.catch(() => {});
    try { await confirmed; }
    finally { committing = false; pending--; if (active) onSaving(pending); }
  };
  const canRefresh=()=>active&&loaded&&pending===0&&!committing&&!loading&&!failure;
  const refresh=(canApply=()=>true)=>{
    if(!canRefresh()||!canApply())return Promise.resolve(false);
    if(refreshing)return refreshing;
    const started=generation;
    refreshing=(async()=>{
      const result=await request(null);guard();
      // A read started before a write or a form opening must never replace that work.
      if(started!==generation||!canRefresh()||!canApply()||result.revision<revision)return false;
      if(result.revision!==revision){
        data=copy(validData(result.data));revision=result.revision;onData(data);
      }
      return true;
    })().finally(()=>{refreshing=null;});
    return refreshing;
  };
  return {
    load, update, commit, refresh, canRefresh,
    async flush(){await queue;guard();if(failure)throw failure;if(!loaded)throw Error('계정 기록을 불러오는 중이에요.');return copy(data);},
    async retry(){await queue;guard();if(failure?.status===409)throw failure;failure=null;onError(null);update(data);await queue;guard();if(failure)throw failure;},
    dispose(){generation++;active=false;loaded=false;data=emptyData();failure=null;},
  };
}
module.exports={ createAccountStore, emptyData };
