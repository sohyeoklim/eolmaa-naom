import React from 'react';
import Svg,{Circle,Ellipse,G,Line,Path,Rect} from 'react-native-svg';

/** Small bundled vector drawings; visible on phones as well as wider screens. */
export default function HeroIllustration({feature}:{feature:'ledger'|'group'}){
 return <Svg width="100%" height="100%" viewBox="0 0 280 190" accessible={false}>
  <Ellipse cx="140" cy="172" rx="100" ry="10" fill={feature==='ledger'?'#C9DDF1':'#D9D6F4'}/>
  {feature==='ledger'?<>
   <Circle cx="137" cy="91" r="78" fill="#D8E9FB"/>
   <G rotation={-8} origin="128,95">
    <Rect x="65" y="23" width="125" height="147" rx="17" fill="#287A67"/>
    <Rect x="75" y="18" width="125" height="147" rx="15" fill="#FFFFFF"/>
    <Rect x="75" y="18" width="17" height="147" rx="8" fill="#3DBE9B"/>
    <Rect x="110" y="40" width="54" height="8" rx="4" fill="#C9DDF1"/>
    <Rect x="110" y="56" width="70" height="5" rx="2.5" fill="#E8F0F8"/>
    <Rect x="110" y="104" width="14" height="36" rx="4" fill="#A9DED0"/>
    <Rect x="133" y="88" width="14" height="52" rx="4" fill="#63C4A6"/>
    <Rect x="156" y="76" width="14" height="64" rx="4" fill="#287A67"/>
   </G>
   <G rotation={12} origin="209,128">
    <Rect x="183" y="89" width="54" height="72" rx="10" fill="#FFFFFF" stroke="#CEE0F1" strokeWidth="2"/>
    <Circle cx="210" cy="111" r="10" fill="#FFF0D7"/>
    <Path d="M206 111l3 3 5-6" stroke="#CC8A27" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
    <Line x1="195" y1="135" x2="224" y2="135" stroke="#D0DEE9" strokeWidth="4" strokeLinecap="round"/>
    <Line x1="195" y1="146" x2="215" y2="146" stroke="#D0DEE9" strokeWidth="4" strokeLinecap="round"/>
   </G>
   <Circle cx="52" cy="124" r="18" fill="#FFC76D"/>
   <Circle cx="52" cy="124" r="12" fill="none" stroke="#E8A948" strokeWidth="2"/>
   <Path d="M43 47l3-7 3 7 7 3-7 3-3 7-3-7-7-3z" fill="#6FA6CF"/>
   <Circle cx="224" cy="50" r="5" fill="#8BCEBB"/>
  </>:<>
   <Circle cx="145" cy="95" r="79" fill="#E1DEFA"/>
   <Path d="M58 109c16-52 142-59 164-1" fill="none" stroke="#ADA5E1" strokeWidth="2.5" strokeDasharray="5 7" strokeLinecap="round"/>
   <Circle cx="59" cy="94" r="18" fill="#F1C8A8"/>
   <Path d="M41 91c0-27 37-27 37 1-11-1-17-6-20-13-2 7-8 11-17 12z" fill="#384F71"/>
   <Path d="M29 152v-20c0-21 60-21 60 0v20z" fill="#76B8D7"/>
   <Circle cx="221" cy="94" r="18" fill="#F1C8A8"/>
   <Path d="M202 97V86c0-24 38-24 38 0v17l-10-5-2-16c-7 8-14 12-26 15z" fill="#584A72"/>
   <Path d="M191 152v-20c0-21 60-21 60 0v20z" fill="#BAA4DF"/>
   <Rect x="102" y="37" width="76" height="119" rx="14" fill="#FFFFFF"/>
   <Rect x="116" y="54" width="48" height="6" rx="3" fill="#DAD6F2"/>
   <Line x1="116" y1="77" x2="146" y2="77" stroke="#C2BCE6" strokeWidth="4" strokeLinecap="round"/>
   <Line x1="116" y1="91" x2="160" y2="91" stroke="#E5E1F5" strokeWidth="4" strokeLinecap="round"/>
   <Line x1="116" y1="105" x2="150" y2="105" stroke="#E5E1F5" strokeWidth="4" strokeLinecap="round"/>
   <Circle cx="151" cy="143" r="25" fill="#3DBE9B"/>
   <Path d="M139 143l8 8 16-18" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
   <Path d="M87 32l3-7 3 7 7 3-7 3-3 7-3-7-7-3z" fill="#A69CD8"/>
   <Circle cx="213" cy="40" r="6" fill="#FFC76D"/>
  </>}
 </Svg>;
}
