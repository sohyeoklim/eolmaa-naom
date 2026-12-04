import React from 'react';
import {FlatList,Image,StyleSheet,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AmountText, AvatarStack, Button } from '../../../shared/components/ui';
import {colors,layout,radius,spacing,textStyles,typography} from '../../../shared/theme/tokens';

type Feature={id:string;icon:React.ComponentProps<typeof Ionicons>['name'];title:string;message:string};
const features:Feature[]=[
  {id:'split',icon:'receipt-outline',title:'함께 쓴 돈, 공평하게',message:'균등하게 나누거나 멤버별 부담액을 직접 정해요.'},
  {id:'round',icon:'layers-outline',title:'차수마다 다른 멤버로',message:'저녁부터 카페까지, 함께한 사람끼리 나눠요.'},
  {id:'share',icon:'people-outline',title:'총무가 기록하고, 함께 확인',message:'초대받은 멤버도 모임의 지출과 정산 내역을 볼 수 있어요.'},
];
const examplePeople=[{id:'example-jiyun',name:'지연'},{id:'example-minsu',name:'민수'},{id:'example-sujin',name:'수진'}];

export default function WelcomeScreen({onSignup,onLogin}:{onSignup:()=>void;onLogin:()=>void}) {
  return <SafeAreaView style={s.safe} edges={['top','bottom','left','right']}>
    <FlatList data={features} keyExtractor={item=>item.id} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}
      ListHeaderComponent={<View style={s.intro}>
        <View style={s.brand}><Image source={require('../../../../assets/jeongchongmu-logo.png')} style={s.logo} accessibilityIgnoresInvertColors accessible={false}/><Text style={s.brandName}>정총무</Text></View>
        <Text accessibilityRole="header" style={s.hero}>{'놀 땐 놀고,\n정산은 정총무에게!'}</Text>
        <Text style={s.description}>함께 쓴 돈을 기록하고,{ '\n' }각자 부담할 금액을 깔끔하게 나눠요.</Text>
        <View style={s.actions}><Button onPress={onSignup}>간편가입하고 시작하기</Button><Button variant="ghost" onPress={onLogin}>이미 계정이 있나요? 로그인</Button></View>
        <Text accessibilityRole="header" style={s.section}>모임 정산을 한곳에서</Text>
      </View>}
      renderItem={({item})=><View style={s.feature}><View style={s.featureIcon}><Ionicons name={item.icon} size={layout.iconLarge} color={colors.positive}/></View><View style={s.grow}><Text style={s.label}>{item.title}</Text><Text style={s.caption}>{item.message}</Text></View></View>}
      ListFooterComponent={<View style={s.footer}>
        <View style={s.preview}>
          <Text style={s.exampleLabel}>예시 화면 · 실제 모임 데이터가 아니에요</Text>
          <View style={s.row}><View style={s.grow}><Text style={s.previewTitle}>친구들과 저녁</Text><Text style={s.caption}>3명이 함께한 정산 예시</Text></View><AvatarStack people={examplePeople}/></View>
          <View style={s.expense}><View style={s.grow}><Text style={s.label}>저녁 식사</Text><Text style={s.caption}>식사 · 3명이 함께</Text></View><AmountText value={90000} tone="neutral"/></View>
          <View style={s.expense}><View style={s.grow}><Text style={s.label}>카페</Text><Text style={s.caption}>카페 · 지연, 민수</Text></View><AmountText value={30000} tone="neutral"/></View>
          <View style={s.row}><Text style={s.caption}>지연이 결제한 총액</Text><AmountText value={120000} tone="neutral"/></View>
          <View style={s.balance}><Text style={s.label}>민수가 보낼 돈</Text><AmountText value={-45000} large/><Text style={s.caption}>저녁 30,000원 + 카페 15,000원</Text></View>
        </View>
        <Text style={s.footnote}>간편가입 후 나만의 모임·지출·정산을 시작하세요.</Text>
      </View>}/>
    </SafeAreaView>;
}
const s=StyleSheet.create({
  safe:{flex:1,backgroundColor:colors.background},content:{padding:spacing.xl,paddingBottom:spacing.xxl,width:'100%',maxWidth:layout.content,alignSelf:'center'},
  intro:{gap:spacing.xl,marginBottom:spacing.lg},brand:{flexDirection:'row',alignItems:'center',gap:spacing.md},logo:{width:layout.avatar,height:layout.avatar,borderRadius:radius.card},brandName:{...textStyles.title},
  hero:{...textStyles.title,fontSize:typography.size.hero,lineHeight:typography.line.hero,letterSpacing:typography.tracking.tight},description:{...textStyles.body,color:colors.textSecondary},actions:{gap:spacing.sm},section:{...textStyles.label},
  feature:{flexDirection:'row',gap:spacing.md,alignItems:'center',paddingVertical:spacing.lg,borderBottomWidth:layout.border,borderBottomColor:colors.border},featureIcon:{width:layout.avatar,minHeight:layout.avatar,borderRadius:radius.full,backgroundColor:colors.primarySoft,alignItems:'center',justifyContent:'center'},grow:{flex:1,minWidth:0,gap:spacing.xs},label:{...textStyles.label},caption:{...textStyles.secondary},
  footer:{gap:spacing.xl,marginTop:spacing.xxl},preview:{padding:spacing.lg,gap:spacing.lg,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.card,backgroundColor:colors.background},exampleLabel:{...textStyles.secondary,color:colors.positive},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:spacing.md},previewTitle:{...textStyles.label,fontSize:typography.size.subtitle},expense:{flexDirection:'row',alignItems:'center',gap:spacing.md,paddingBottom:spacing.lg,borderBottomWidth:layout.border,borderBottomColor:colors.border},balance:{gap:spacing.sm,padding:spacing.lg,borderRadius:radius.card,backgroundColor:colors.surface},footnote:{...textStyles.secondary,textAlign:'center'},
});
