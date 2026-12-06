import React from 'react';
import {ScrollView,StyleSheet,Text,useWindowDimensions,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import ServiceHero from './ServiceHero';
import { Button } from '../../../shared/components/ui';
import BrandTitle from '../../../shared/components/ui/BrandTitle';
import {layout,spacing,textStyles} from '../../../shared/theme/tokens';


export default function WelcomeScreen({onSignup,onLogin}:{onSignup:()=>void;onLogin:()=>void}) {
  const wide=useWindowDimensions().width>=900;
  return <SafeAreaView style={s.safe} edges={['top','bottom','left','right']}>
    <ScrollView contentContainerStyle={[s.content,wide&&s.wide]} showsVerticalScrollIndicator={false}>
      <BrandTitle/>
      <ServiceHero/>
      <View style={s.intro}>
        <Text style={s.description}>{'일상의 소비부터 모임과 여행의 정산까지,\n복잡한 돈 관리는 정총무에게 맡기세요.'}</Text>
        <View style={s.actions}><Button onPress={onSignup}>간편가입하고 시작하기</Button><Button variant="ghost" onPress={onLogin}>이미 계정이 있나요? 로그인</Button></View>
      </View>
    </ScrollView>
    </SafeAreaView>;
}
const s=StyleSheet.create({
  safe:{flex:1,backgroundColor:'#F4F7FC'},content:{padding:spacing.xl,paddingBottom:spacing.xxl,gap:spacing.xl,width:'100%',maxWidth:layout.content,alignSelf:'center'},wide:{maxWidth:960},
  intro:{gap:spacing.xl},description:{...textStyles.secondary,textAlign:'center',lineHeight:24},actions:{gap:spacing.sm},
});
