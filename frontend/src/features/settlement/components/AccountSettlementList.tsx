import React,{useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import AmountText from '../../../shared/components/ui/AmountText';
import {CompactCard,EmptyMessage,FilterChips,StatusBadge,compactStyles as s} from '../../../shared/components/ui/CompactList';
import {spacing,typography} from '../../../shared/theme/tokens';
const {formatWonAmount:won}=require('../../../shared/utils/won');

function Amounts({receive,pay}:{receive:number|string;pay:number|string}) {
  return <View style={styles.amounts}>
    <View style={styles.column}><Text style={s.caption}>받을 돈</Text><AmountText value={0} formattedValue={won(receive)} tone={BigInt(receive||0)>0n?'positive':'neutral'} style={styles.amount}/></View>
    <View style={styles.column}><Text style={s.caption}>보낼 돈</Text><AmountText value={0} formattedValue={won(pay)} tone={BigInt(pay||0)>0n?'negative':'neutral'} style={styles.amount}/></View>
  </View>;
}
function ListMoney({label,value,tone}:{label:string;value:number|string;tone:'positive'|'negative'}) {
  const amount=won(value),long=amount.length>10;
  return <View style={[s.row,long&&styles.longMoney]}><Text style={s.caption}>{label}</Text><AmountText value={0} formattedValue={amount} tone={BigInt(value||0)>0n?tone:'neutral'} style={[styles.listAmount,long&&styles.longAmount,amount.length>16&&{fontSize:typography.size.caption}]}/></View>;
}
export default function AccountSettlementList({data,onOpen}:{data:any;onOpen:(id:string)=>void}) {
  const [filter,setFilter]=useState('all');
  const items=data.items.filter((item:any)=>filter==='all'||filter==='complete'&&item.completed||filter==='active'&&!item.completed);
  return <>
    <CompactCard><View style={[s.row,s.between]}><Text style={s.title}>남은 정산</Text><Text style={s.caption}>내 기준</Text></View><Amounts receive={data.receive} pay={data.pay}/><Text style={s.caption}>입금 확인 기록 기준 · 실제 금융 거래 조회 아님</Text></CompactCard>
    <FilterChips value={filter} onChange={setFilter} options={[{id:'all',label:'전체'},{id:'active',label:'진행 중'},{id:'complete',label:'완료'}]}/>
    {!items.length&&<EmptyMessage icon="wallet-outline" title={filter==='all'?'정산 내역이 없어요.':filter==='complete'?'완료된 정산이 없어요.':'진행 중인 정산이 없어요.'}/>}
    {items.map((item:any)=><Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${item.name}, ${item.completed?'완료':'진행 중'}, 정산 상세`} onPress={()=>onOpen(item.id)} style={({pressed})=>pressed&&s.pressed}>
      <CompactCard><View style={s.row}>
        <View style={s.copy}><Text numberOfLines={2} style={s.title}>{item.name}</Text><StatusBadge label={item.completed?'완료':'진행 중'} tone={item.completed?'positive':'neutral'}/></View>
        {item.valid?<View style={[styles.listAmounts,(won(item.receive).length>10||won(item.pay).length>10)&&styles.wideAmounts]}>
          <ListMoney label="받을 돈" value={item.receive} tone="positive"/>
          <ListMoney label="보낼 돈" value={item.pay} tone="negative"/>
        </View>:<Text style={[s.caption,styles.listAmounts]}>정산 기록 확인 필요</Text>}
      </View></CompactCard>
    </Pressable>)}
  </>;
}
const styles=StyleSheet.create({amounts:{flexDirection:'row',gap:spacing.md},column:{flex:1,minWidth:0,gap:spacing.xs},amount:{fontSize:typography.size.subtitle,lineHeight:typography.line.subtitle,maxWidth:'100%'},listAmounts:{width:'52%',minWidth:0,gap:spacing.xs},wideAmounts:{width:'60%'},listAmount:{flex:1,minWidth:0,textAlign:'right',fontSize:typography.size.label},longMoney:{flexDirection:'column',alignItems:'stretch',gap:0},longAmount:{flex:0,width:'100%'}});
