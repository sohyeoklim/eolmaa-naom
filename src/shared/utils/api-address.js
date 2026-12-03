/** HTTP is limited to loopback/emulators, plus private LANs in development. */
function isAllowedApiAddress(value,development=false){
  let url;
  try{url=new URL(value);}catch{return false;}
  if(url.protocol==='https:')return true;
  if(url.protocol!=='http:')return false;
  if(['localhost','127.0.0.1','10.0.2.2'].includes(url.hostname))return true;
  if(!development)return false;
  const parts=url.hostname.split('.').map(Number);
  if(parts.length!==4||parts.some(p=>!Number.isInteger(p)||p<0||p>255))return false;
  return parts[0]===10||(parts[0]===172&&parts[1]>=16&&parts[1]<=31)||(parts[0]===192&&parts[1]===168);
}
module.exports={isAllowedApiAddress};
