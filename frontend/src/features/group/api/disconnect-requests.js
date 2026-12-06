export function groupDisconnectApi(requestAccount, groupId, token) {
  const path=`/api/shared-groups/${encodeURIComponent(groupId)}/disconnect-requests`;
  return {
    list:()=>requestAccount(path,null,token),
    request:()=>requestAccount(path,{},token),
    decide:(id,approve)=>requestAccount(`${path}/${encodeURIComponent(id)}/decision`,{approve},token),
  };
}
