// Only known app routes can be used as a post-login destination.
function safeReturnTo(value) {
  if(typeof value!=='string'||value.length>2048||!value.startsWith('/')||value.startsWith('//')||/[\\\u0000-\u0020]/.test(value))return null;
  try {
    const url=new URL(value,'https://app.invalid');
    if(url.origin!=='https://app.invalid'||url.hash||/%(?:2f|5c|00)/i.test(url.pathname))return null;
    const path=url.pathname;
    if(!/^\/(?:groups|friends|ledger|spending|account|register|activity|notifications|feature-guide)?$/.test(path)
      &&!/^\/(?:group|friend|settle|expense|account|join)\/[^/]+$/.test(path)
      &&!/^\/ledger\/(?:day\/\d{4}-\d{2}-\d{2}|[^/]+)$/.test(path))return null;
    url.searchParams.delete('returnTo');
    return path+url.search;
  }catch{return null;}
}
function currentReturnTo(pathname,params={}) {
  if(!safeReturnTo(pathname))return null;
  const query=new URLSearchParams();
  // Path parameters are already in pathname; navigation metadata is not a query.
  for(const [key,value]of Object.entries(params)){
    if(['id','date','type','token','section','returnTo','screen','params'].includes(key)||key.startsWith('__'))continue;
    for(const item of Array.isArray(value)?value:[value])if(typeof item==='string')query.append(key,item);
  }
  return safeReturnTo(pathname+(query.size?'?'+query.toString():''));
}
module.exports={safeReturnTo,currentReturnTo};
