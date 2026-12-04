import React,{useEffect,useState} from 'react';
import {AppState,Linking,Platform,Text,View} from 'react-native';
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import {callAuthApi} from '../../../shared/api/client';
import { Button, s } from '../../../shared/components/workspace-ui';
export default function AppVersionNotice(){const [policy,setPolicy]=useState(null),[dismissed,setDismissed]=useState(false),[error,setError]=useState('');useEffect(()=>{if(Platform.OS==='web')return;let active=true;const check=()=>{const version=Application.nativeApplicationVersion||Constants.expoConfig?.version;if(!version)return;callAuthApi(`/api/service/version?platform=${Platform.OS}&current=${encodeURIComponent(version)}`,null).then(v=>{if(active)setPolicy(v);},()=>{});};check();const listener=AppState.addEventListener('change',state=>{if(state==='active')check();});return()=>{active=false;listener.remove();};},[]);
 if(!policy?.configured||!policy.available||dismissed&&!policy.required)return null;
 return <View style={[s.card,{margin:12}]}><Text style={s.section}>{policy.required?'지원이 종료된 버전이에요. 업데이트가 필요해요.':'새 버전이 있어요.'}</Text>{!!policy.message&&<Text style={s.muted}>{policy.message}</Text>}{policy.storeUrl&&<Button onPress={()=>Linking.openURL(policy.storeUrl).catch(()=>setError('스토어를 열지 못했어요. 다시 시도해 주세요.'))}>업데이트</Button>}{!policy.required&&<Button secondary onPress={()=>setDismissed(true)}>나중에</Button>}{!!error&&<Text style={s.warning}>{error}</Text>}</View>;
}

