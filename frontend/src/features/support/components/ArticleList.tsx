import React from 'react';
import {Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {CompactCard,CompactLink,EmptyMessage,FilterChips,StatusBadge,compactStyles as s} from '../../../shared/components/ui/CompactList';
import {colors,layout,radius,spacing,textStyles} from '../../../shared/theme/tokens';
const {displayDate}=require('../../../shared/utils/display-date');
const categories=['','회원가입 및 로그인','모임 생성 및 참여','정산 방법','정산 금액 및 오류','계좌 정보','회원 탈퇴'];

export function FaqFilters({search,onSearchChange,onSearch,category,onCategory}:{search:string;onSearchChange:(value:string)=>void;onSearch:()=>void;category:string;onCategory:(value:string)=>void}) {
  return <>
    <View style={styles.search}>
      <Ionicons name="search-outline" size={layout.icon} color={colors.textSecondary}/>
      <TextInput accessibilityLabel="질문 검색" value={search} onChangeText={onSearchChange} onSubmitEditing={onSearch} returnKeyType="search" placeholder="궁금한 내용을 검색하세요" placeholderTextColor={colors.textSecondary} style={styles.input}/>
      <Pressable accessibilityRole="button" accessibilityLabel="질문 검색 실행" onPress={onSearch} style={styles.searchButton}><Text style={s.title}>검색</Text></Pressable>
    </View>
    <FilterChips options={categories.map(value=>({id:value,label:value||'전체'}))} value={category} onChange={onCategory}/>
  </>;
}
export default function ArticleList({items,faq=false,opened,onToggle}:{items:any[];faq?:boolean;opened:string;onToggle:(id:string)=>void}) {
  return <>
    {!items.length&&<EmptyMessage icon="help-circle-outline" title={faq?'해당 질문이 없어요. 문의하기를 이용해 주세요.':'등록된 공지사항이 없어요.'}/>}
    {items.map(item=><CompactCard key={item.id}>
      <CompactLink title={item.title} meta={[item.category,faq?'':displayDate(item.createdAt,{short:true})].filter(Boolean).join(' · ')} icon={faq?'help-circle-outline':'megaphone-outline'} expanded={opened===item.id} onPress={()=>onToggle(opened===item.id?'':item.id)} badge={item.pinned?<StatusBadge label="중요" tone="warning"/>:undefined}/>
      {opened===item.id&&<View style={s.divider}><Text selectable style={s.body}>{item.body}</Text>{item.updatedAt&&item.updatedAt!==item.createdAt&&<Text style={s.caption}>수정 {displayDate(item.updatedAt)}</Text>}</View>}
    </CompactCard>)}
  </>;
}
const styles=StyleSheet.create({search:{flexDirection:'row',alignItems:'center',gap:spacing.sm,paddingLeft:spacing.md,borderWidth:layout.border,borderColor:colors.border,borderRadius:radius.button,backgroundColor:colors.surface,marginBottom:spacing.sm},input:{...textStyles.body,flex:1,minWidth:0,minHeight:layout.touch},searchButton:{minHeight:layout.touch,minWidth:layout.touch,paddingHorizontal:spacing.sm,justifyContent:'center',alignItems:'center'}});
