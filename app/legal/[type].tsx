import React from 'react';
import {Stack,useLocalSearchParams} from 'expo-router';
import {LegalPage} from '../../src/pages/legal/LegalPage';
import { ServicePage } from '../../src/shared/components/service-ui';
export default function Route(){const {type,version}=useLocalSearchParams<{type:string;version?:string}>();return <><Stack.Screen options={{title:type==='terms'?'서비스 이용약관':type==='licenses'?'오픈소스 라이선스':'개인정보 및 동의 안내'}}/><ServicePage><LegalPage type={type} version={version}/></ServicePage></>;}
