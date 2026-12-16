import React from 'react';
import {StyleSheet,Text,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {colors,layout,radius,spacing,textStyles,typography} from '../../../shared/theme/tokens';
import {settlementStages} from '../utils/service-guide';

export default function SettlementGuide({wide}:{wide:boolean}) {
  return <View style={s.section}>
    <Text style={s.eyebrow}>모임부터 정산 완료까지</Text>
    <Text accessibilityRole="header" style={s.title}>모임 정산, 이렇게 진행돼요.</Text>
    <Text style={s.description}>모임 중에는 기록하고, 모임이 끝나면 돈을 정리해요. 여행도 같은 순서로 진행해요.</Text>
    <View style={[s.stages,wide&&s.wideStages]}>{settlementStages.map(stage=><View key={stage.number} style={[s.stage,wide&&s.wideStage]}>
      <View style={s.stageHeading}><Text style={s.number}>{stage.number}</Text><Text accessibilityRole="header" style={s.label}>{stage.title}</Text></View>
      {stage.steps.map(([title,description],index)=><View key={title} style={s.step}>
        <View style={s.track}><View style={s.dot}/>{index<stage.steps.length-1&&<View style={s.line}/>}</View>
        <View style={s.stepCopy}><Text style={s.label}>{title}</Text><Text style={s.description}>{description}</Text></View>
      </View>)}
    </View>)}</View>
    <View style={s.notice}><Ionicons name="information-circle-outline" size={layout.icon} color="#365B92"/><View style={s.noticeCopy}>
      <Text style={s.label}>정산하기와 정산 완료는 달라요.</Text>
      <Text style={s.description}>‘정산하기’를 누르면 지출 기록을 마치고 정산 내역으로 이동해요. 종료 후에는 지출과 멤버를 변경할 수 없어요.</Text>
      <Text style={s.description}>‘정산 완료’는 돈을 모두 주고받은 뒤 총무가 확정하는 단계예요. 확정 후에는 입금 확인을 취소할 수 없어요.</Text>
      <Text style={s.description}>송금은 직접 진행해 주세요. 입금 확인 버튼으로 돈이 송금되지는 않아요.</Text>
    </View></View>
  </View>;
}
const s=StyleSheet.create({
  section:{gap:spacing.md},eyebrow:{...textStyles.label,color:'#23775D'},title:{...textStyles.title,fontSize:24,lineHeight:34},description:{...textStyles.secondary,lineHeight:22},label:{...textStyles.label},stages:{gap:spacing.md,marginTop:spacing.sm},wideStages:{flexDirection:'row',alignItems:'stretch'},stage:{padding:spacing.lg,borderRadius:radius.card+4,backgroundColor:colors.background,borderWidth:layout.border,borderColor:colors.border},wideStage:{flex:1},stageHeading:{gap:spacing.sm,marginBottom:spacing.lg},number:{fontFamily:typography.bold,fontSize:22,color:'#23775D'},step:{flexDirection:'row',gap:spacing.md},track:{width:12,alignItems:'center'},dot:{width:8,height:8,borderRadius:radius.full,backgroundColor:colors.primary,marginTop:7},line:{width:1,flex:1,backgroundColor:'#D4E8DF',marginTop:spacing.xs},stepCopy:{flex:1,gap:spacing.xs,paddingBottom:spacing.lg},notice:{flexDirection:'row',gap:spacing.sm,padding:spacing.lg,borderRadius:radius.card,backgroundColor:'#EEF4FF'},noticeCopy:{flex:1,gap:spacing.sm},
});
