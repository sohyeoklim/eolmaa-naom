import React from 'react';
import {ScrollView,StyleSheet,Text,useWindowDimensions,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import ServiceHero from './ServiceHero';
import ServiceGuideCard from './ServiceGuideCard';
import SettlementGuide from './SettlementGuide';
import {Button} from '../../../shared/components/ui';
import BrandTitle from '../../../shared/components/ui/BrandTitle';
import Ionicons from '@expo/vector-icons/Ionicons';
import {colors,layout,radius,spacing,textStyles} from '../../../shared/theme/tokens';
import {guideFeatures,welcomeBenefits} from '../utils/service-guide';

type Props = {mode?:'guest';onSignup:()=>void;onLogin:()=>void} | {mode:'member'};

export default function WelcomeScreen(props:Props) {
  const wide=useWindowDimensions().width>=900;
  const guest=props.mode!=='member';
  const actions=props.mode==='member'?null:<View style={s.actions}><Button onPress={props.onSignup}>가입하고 정산 시작하기</Button><Button variant="ghost" onPress={props.onLogin}>이미 계정이 있나요? 로그인</Button></View>;
  return <SafeAreaView style={s.safe} edges={guest?['top','bottom','left','right']:['bottom','left','right']}>
    <ScrollView contentContainerStyle={[s.content,wide&&s.wide]} showsVerticalScrollIndicator={false}>
      <BrandTitle/>
      <ServiceHero wide={wide} actions={actions}/>
      {guest?<View style={s.benefits}>
        <View style={s.sectionIntro}><Text accessibilityRole="header" style={s.sectionTitle}>계산이 복잡해지는 순간에도.</Text><Text style={s.description}>나눌 사람이 달라도, 지출이 바뀌어도 정리해 드려요.</Text></View>
        <View style={[s.benefitList,wide&&s.wideBenefits]}>{welcomeBenefits.map(benefit=><View key={benefit.id} style={[s.benefit,wide&&s.wideBenefit]}>
          <Ionicons name={benefit.icon} size={layout.icon} color={colors.positive}/>
          <View style={s.benefitCopy}><Text style={s.benefitTitle}>{benefit.title}</Text><Text style={s.description}>{benefit.description}</Text></View>
        </View>)}</View>
      </View>:<>
        <View style={s.sectionIntro}><Text style={s.eyebrow}>얼마 나옴으로 할 수 있는 일</Text><Text accessibilityRole="header" style={s.sectionTitle}>함께 나누고, 나를 위해 기록해요.</Text><Text style={s.description}>모임과 여행, 일상의 소비까지 다섯 가지 기능을 만나보세요.</Text></View>
        <View style={s.cards}>{guideFeatures.map(feature=><ServiceGuideCard key={feature.id} feature={feature} wide={wide}/>)}</View>
        <SettlementGuide wide={wide}/>
      </>}
      {props.mode!=='member'&&<View style={s.closing}><Text accessibilityRole="header" style={s.closingTitle}>{'다음 모임은,\n계산 부담을 덜어보세요.'}</Text><Text style={[s.description,s.centered]}>누가 결제했는지 기록하면 나눌 금액을 정리해 드려요.</Text><Button onPress={props.onSignup} style={s.closingButton}>가입하고 정산 시작하기</Button></View>}
    </ScrollView>
  </SafeAreaView>;
}
const s=StyleSheet.create({
  safe:{flex:1,backgroundColor:'#F6F8F6'},content:{padding:spacing.lg,paddingBottom:spacing.xxl,gap:spacing.xl,width:'100%',maxWidth:720,alignSelf:'center'},wide:{maxWidth:1040,padding:spacing.xxl,gap:spacing.xxl+spacing.lg},
  actions:{gap:spacing.xs,width:'100%',maxWidth:360},sectionIntro:{gap:spacing.sm,paddingTop:spacing.lg},eyebrow:{...textStyles.label,color:'#23775D'},sectionTitle:{...textStyles.title,fontSize:24,lineHeight:34},description:{...textStyles.secondary,lineHeight:24},cards:{gap:spacing.lg},closing:{alignItems:'center',gap:spacing.md,paddingVertical:spacing.xxl,paddingHorizontal:spacing.lg,borderRadius:24,backgroundColor:'#E5F4ED'},closingTitle:{...textStyles.title,textAlign:'center',lineHeight:34,color:'#153E31'},closingButton:{width:'100%',maxWidth:360,marginTop:spacing.sm},
  benefits:{gap:spacing.lg},benefitList:{gap:spacing.sm},wideBenefits:{flexDirection:'row'},benefit:{flexDirection:'row',alignItems:'flex-start',gap:spacing.md,padding:spacing.lg,backgroundColor:colors.background,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card},wideBenefit:{flex:1,minWidth:0},benefitCopy:{flex:1,minWidth:0,gap:spacing.xs},benefitTitle:{...textStyles.label,lineHeight:22},centered:{textAlign:'center'},
});
