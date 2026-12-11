import React,{useRef,useState} from 'react';
import {Text,View} from 'react-native';
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { useAuth } from '../../features/user/hooks/AuthProvider';
import {useAccount} from '../../features/account/hooks/AccountProvider';
import { s } from '../../shared/components/workspace-ui';
import { confirm } from '../../shared/utils/workspace';
import {useToast} from '../../shared/components/ui/ToastProvider';
import { ProfileAvatar, Result, Row } from '../../shared/components/service-ui';
import { useService } from '../../features/user/hooks/useService';
import UserTestFeedback from '../../features/support/components/UserTestFeedback';
export const appVersion=()=>Application.nativeApplicationVersion||Constants.expoConfig?.version||'버전 정보 없음';
export default function AccountScreen(){
 const profile=useService('/api/service/profile');const {session,endSession}=useAuth();const {pendingSaves}=useAccount();const toast=useToast();const lock=useRef(false),[busy,setBusy]=useState(false);
 async function logout(){if(lock.current)return;if(pendingSaves){toast('기록 저장이 끝난 뒤 로그아웃해 주세요.','error');return;}lock.current=true;setBusy(true);try{await endSession(session.token);}catch(e){toast(e.message,'error');}finally{lock.current=false;setBusy(false);}}
 const section=(title,rows)=><View style={s.card}><Text style={s.section}>{title}</Text>{rows}</View>;
 return <>
  <View style={s.card}><Result state={profile}>{p=><><View style={[s.row,{justifyContent:'flex-start',gap:16}]}><ProfileAvatar name={p.nickname}/><View style={{flex:1}}><Text style={s.eyebrow}>얼마 나옴 회원</Text><Text style={s.section}>{p.nickname}</Text><Text style={s.muted}>{p.email}</Text></View></View><Row title="프로필 수정" route="/account/profile"/></>}</Result></View>
  {section('서비스 설정',<><Row title="로그인 및 보안" detail={session?.user.emailVerified?'이메일 인증 완료':'이메일 인증 가능'} route="/account/security"/><Row title="알림 설정" route="/account/notifications"/><Row title="내 정산 내역" route="/account/settlements"/><Row title="내 모임 관리" route="/account/groups"/><Row title="약관 동의 관리" route="/account/consents"/><Row title="차단한 사용자 · 내 신고" route="/account/blocks"/></>)}
  {section('고객지원',<><Row title="공지사항" route="/account/notices"/><Row title="자주 묻는 질문" route="/account/faq"/><Row title="문의하기" route="/account/support"/><Row title="오류 및 개선사항 제보" route="/account/feedback"/><UserTestFeedback/></>)}
  {section('서비스 정보',<><Row title="기능 설명" detail="서비스 사용법 다시 보기" route="/feature-guide"/><Row title="서비스 이용약관" route="/legal/terms"/><Row title="개인정보 처리방침" route="/legal/privacy"/><Row title="오픈소스 라이선스" route="/legal/licenses"/><Row title="앱 버전" detail={appVersion()} route="/account/version"/></>)}
  {profile.data?.admin&&section('서비스 운영',<Row title="관리자" route="/account/admin"/>)}
  <View style={s.card}><Row title={busy?'로그아웃 중…':'로그아웃'} onPress={()=>{if(!busy)confirm('로그아웃','이 기기의 로그인 정보를 지우고 서버 세션을 종료해요.',logout);}}/><Row title="회원 탈퇴" danger route="/account/deletion"/></View>
 </>;
}
