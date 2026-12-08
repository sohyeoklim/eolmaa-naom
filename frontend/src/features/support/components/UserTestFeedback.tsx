import React,{useState} from 'react';
import {ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {useRouter,useSegments} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useAuth} from '../../user/hooks/AuthProvider';
import {useTestFeedback} from '../hooks/useTestFeedback';
import {TEST_FEEDBACK_LIMIT} from '../utils/test-feedback';
import Button from '../../../shared/components/ui/Button';
import Sheet from '../../../shared/components/ui/Sheet';
import {useToast} from '../../../shared/components/ui/ToastProvider';
import {colors,layout,radius,spacing,textStyles} from '../../../shared/theme/tokens';

type Props={token?:string;restoring:boolean;requestAccount:Parameters<typeof useTestFeedback>[0]};

function FeedbackControl({token,restoring,requestAccount}:Props){
  const [open,setOpen]=useState(false),form=useTestFeedback(requestAccount,token);
  const insets=useSafeAreaInsets(),segments=useSegments(),router=useRouter(),toast=useToast();
  const tabbed=segments[0]==='(tabs)';
  const close=()=>{if(!form.busy)setOpen(false);};
  async function send(){if(await form.submit()){setOpen(false);toast('의견을 남겨주셔서 감사합니다!');}}
  return <>
    <View pointerEvents="box-none" style={[s.launcher,{left:insets.left+spacing.md,bottom:insets.bottom+spacing.md+(tabbed?layout.tabBar:0)}]}>
      <Button style={s.trigger} accessibilityLabel="사용자 테스트 의견 남기기" onPress={()=>setOpen(true)}>의견 남기기</Button>
    </View>
    <Sheet visible={open} title="의견 남기기" onClose={close}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.form}>
        <Text style={textStyles.body}>불편했던 점, 좋았던 점, 바라는 기능을 자유롭게 알려주세요.</Text>
        {restoring?<Text style={textStyles.secondary}>로그인 상태를 확인하고 있어요.</Text>:!token?<>
          <Text style={textStyles.body}>의견을 보내려면 로그인해 주세요.</Text>
          <Button onPress={()=>{setOpen(false);router.push({pathname:'/sign-in',params:{mode:'login'}});}}>로그인하기</Button>
        </>:<>
          <Text style={textStyles.label}>의견</Text>
          <TextInput accessibilityLabel="사용자 테스트 의견" multiline maxLength={TEST_FEEDBACK_LIMIT}
            placeholder="어떤 경험을 하셨나요?" placeholderTextColor={colors.textSecondary}
            style={s.input} value={form.body} onChangeText={form.changeBody} editable={!form.busy}/>
          <Text style={textStyles.secondary}>{form.body.length.toLocaleString()} / 5,000자</Text>
          <Text style={textStyles.secondary}>남겨주신 의견은 운영자가 확인해요. 비밀번호나 인증 코드는 적지 말아주세요.</Text>
          {!!form.error&&<Text accessibilityRole="alert" style={s.error}>{form.error}</Text>}
          <Button busy={form.busy} onPress={send}>의견 보내기</Button>
          <Text style={textStyles.secondary}>보낸 의견과 답변은 마이페이지 → 문의하기에서 확인할 수 있어요.</Text>
        </>}
      </ScrollView>
    </Sheet>
  </>;
}

export default function UserTestFeedback(){
  const {session,restoring,requestAccount}=useAuth();
  if(process.env.EXPO_PUBLIC_USER_TEST_FEEDBACK==='false')return null;
  return <FeedbackControl key={session?.token??'guest'} token={session?.token} restoring={restoring} requestAccount={requestAccount}/>;
}

const s=StyleSheet.create({
  launcher:{position:'absolute',zIndex:50,elevation:8},
  trigger:{minHeight:layout.touch,paddingHorizontal:spacing.md,paddingVertical:spacing.sm,borderRadius:radius.full,
    backgroundColor:colors.primarySoft,borderWidth:1,borderColor:colors.primary},
  form:{gap:spacing.md,paddingBottom:spacing.sm},
  input:{...textStyles.body,minHeight:160,borderWidth:1,borderColor:colors.border,borderRadius:radius.button,
    backgroundColor:colors.surface,padding:spacing.md,textAlignVertical:'top'},
  error:{...textStyles.body,color:colors.error},
});
