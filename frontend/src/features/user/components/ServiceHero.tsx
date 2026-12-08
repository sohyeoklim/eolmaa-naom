import React from 'react';
import {Animated,Pressable,StyleSheet,Text,useWindowDimensions,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {Button} from '../../../shared/components/ui';
import {colors,layout,radius,spacing,textStyles,typography} from '../../../shared/theme/tokens';
import {useHeroCarousel} from '../hooks/useHeroCarousel';
import HeroIllustration from './HeroIllustration';

const slides=[
 {id:'ledger' as const,label:'개인 가계부',title:'내 돈 관리는\n똑똑하게!',description:'일상 지출은 직접 기록하고,\n모임에서 내가 부담한 금액은\n가계부에 자동으로 반영해요.',background:'#E8F2FF',ink:'#315B83',action:'가계부 열기'},
 {id:'group' as const,label:'모임 정산 관리',title:'놀 땐 놀고,\n정산은 간편하게!',description:'친구와의 모임부터 함께 떠난 여행까지,\n복잡한 정산을 쉽고 정확하게.',background:'#EFECFF',ink:'#65528C',action:'내 모임 보기'},
];
const loopSlides=[slides[slides.length-1],...slides,slides[0]];

export default function ServiceHero({onSelect}:{onSelect?:(feature:'ledger'|'group')=>void}){
 const windowWidth=useWindowDimensions().width;
 const carousel=useHeroCarousel(slides.length),slide=slides[carousel.index];
 const pageWidth=carousel.width||Math.max(0,windowWidth-spacing.xl*2),wide=pageWidth>=620;
 return <View style={s.hero}>
  <View style={s.viewport} onLayout={carousel.onLayout} {...carousel.panHandlers}>
   <Animated.View style={[s.track,{width:pageWidth*loopSlides.length,opacity:carousel.width?1:0,transform:[{translateX:carousel.offset}]}]}>
    {loopSlides.map((item,position)=>{
     const hidden=position!==carousel.index+1;
     return <View key={`${item.id}-${position}`} aria-hidden={hidden} accessibilityElementsHidden={hidden} importantForAccessibility={hidden?'no-hide-descendants':'auto'} style={[s.slide,{width:pageWidth,backgroundColor:item.background},wide&&s.wideSlide]}>
      <View style={[s.copy,wide&&s.wideCopy]}>
       <View style={s.badge}><Text style={[s.eyebrow,{color:item.ink}]}>{item.label}</Text></View>
       <Text accessibilityRole="header" style={[s.title,wide&&s.wideTitle]}>{item.title}</Text>
       <Text style={[s.description,{color:item.ink}]}>{item.description}</Text>
      </View>
      <View pointerEvents="none" style={[s.illustration,wide&&s.wideIllustration]}><HeroIllustration feature={item.id}/></View>
     </View>;
    })}
   </Animated.View>
  </View>
  <View style={s.controls}>
   {onSelect&&<Button variant="ghost" onPress={()=>onSelect(slide.id)} style={s.action}>{slide.action} →</Button>}
   <Pressable accessibilityRole="button" accessibilityLabel="이전 기능 소개" onPress={()=>carousel.select(carousel.index-1)} style={s.controlButton}><Ionicons name="chevron-back" size={layout.iconSmall} color={colors.textSecondary}/></Pressable>
   <View style={s.selectors} accessibilityRole="radiogroup" accessibilityLabel="서비스 소개 선택">
    {slides.map((item,index)=><Pressable key={item.id} accessibilityRole="radio" accessibilityLabel={`${item.label} 소개, ${index+1}/${slides.length}`} aria-checked={carousel.index===index} accessibilityState={{checked:carousel.index===index}} onPress={()=>carousel.select(index)} style={s.dotButton}><View style={[s.dot,carousel.index===index&&s.selectedDot]}/></Pressable>)}
   </View>
   <Pressable accessibilityRole="button" accessibilityLabel="다음 기능 소개" onPress={()=>carousel.select(carousel.index+1)} style={s.controlButton}><Ionicons name="chevron-forward" size={layout.iconSmall} color={colors.textSecondary}/></Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel={carousel.playing?'서비스 소개 자동 전환 일시정지':'서비스 소개 자동 전환 재생'} onPress={carousel.toggle} style={s.controlButton}>
    <Ionicons name={carousel.playing?'pause-outline':'play-outline'} size={layout.icon} color={colors.textSecondary}/>
   </Pressable>
  </View>
 </View>;
}
const s=StyleSheet.create({
 hero:{gap:spacing.xs},viewport:{overflow:'hidden',borderRadius:24},track:{flexDirection:'row',alignItems:'stretch'},
 slide:{padding:spacing.xl,paddingBottom:spacing.lg,gap:spacing.md,justifyContent:'space-between'},wideSlide:{flexDirection:'row',alignItems:'center',padding:spacing.xxl,gap:spacing.xl},
 copy:{gap:spacing.md,minWidth:0},wideCopy:{flex:1},badge:{alignSelf:'flex-start',backgroundColor:'#FFFFFFB8',paddingHorizontal:spacing.md,paddingVertical:spacing.xs,borderRadius:radius.full},eyebrow:{...textStyles.label,fontSize:typography.size.small},
 title:{...textStyles.title,fontSize:28,lineHeight:38,letterSpacing:typography.tracking.tight},wideTitle:{fontSize:34,lineHeight:46},description:{...textStyles.body,lineHeight:26},
 illustration:{width:240,height:164,maxWidth:'100%',alignSelf:'center'},wideIllustration:{width:280,height:200},
 action:{paddingHorizontal:0,marginRight:'auto'},controls:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'center',gap:spacing.xs},selectors:{flexDirection:'row'},
 dotButton:{minWidth:layout.touch,minHeight:layout.touch,justifyContent:'center',alignItems:'center'},dot:{height:7,width:7,borderRadius:radius.full,backgroundColor:'#CCD5E1'},selectedDot:{width:22,backgroundColor:colors.positive},controlButton:{minHeight:layout.touch,minWidth:layout.touch,justifyContent:'center',alignItems:'center'},
});
