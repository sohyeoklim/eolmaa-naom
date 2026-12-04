const emptySharing=()=>({owned:[],joined:[],invitations:[]});
const canEditGroup=event=>!!event&&!event.readOnly&&event.sharing?.role!=='member'&&!String(event.id).startsWith('shared:');
function ownedData(data) {
  return {...data,events:data.events.filter(canEditGroup).map(({sharing,readOnly,...event})=>event)};
}
function accountView(data,sharing=emptySharing()) {
  const owned=new Map(sharing.owned.map(value=>[value.eventId,value]));
  return {...data,events:[...data.events.map(event=>({...event,...(owned.has(event.id)?{sharing:owned.get(event.id)}:{})})),
    ...sharing.joined.map(event=>({...event,id:`shared:${event.sharing.id}`,readOnly:true,sharing:{...event.sharing,role:'member'}}))]};
}
module.exports={emptySharing,canEditGroup,ownedData,accountView};
