import React,{useState} from 'react';
import {Text,View} from 'react-native';
import { Body, Result, Row } from '../../shared/components/service-ui';
import { useService } from '../../features/user/hooks/useService';
import { s } from '../../shared/components/workspace-ui';
import licenses from '../../../assets/open-source-licenses.json';
function Licenses(){const [opened,setOpened]=useState('');return <><Body>얼마 나옴에 포함된 오픈소스 라이브러리와 폰트의 라이선스 및 저작권 고지입니다.</Body>{licenses.items.map(item=><View key={item.id} style={s.card}><Row title={item.name} detail={`${item.version} · ${item.license}`} onPress={()=>setOpened(opened===item.id?'':item.id)}/>{opened===item.id&&<><Text selectable style={s.muted}>{item.repository||''}</Text><Body>{item.text||'배포 패키지에 라이선스 본문이 포함되어 있지 않습니다. 출시 전 원 저장소 확인이 필요합니다.'}</Body></>}</View>)}</>;}
export function LegalPage({type,version}){if(type==='licenses')return <Licenses/>;return <Document type={type} version={version}/>;}
function Document({type,version}){const state=useService(`/api/service/legal/${encodeURIComponent(type)}${version?'?version='+encodeURIComponent(version):''}`,true);return <Result state={state}>{d=><View style={s.card}><Text style={s.section}>{d.title}</Text><Text selectable style={s.muted}>버전 {d.version} · {d.testDocument?'개발 테스트용 · 정식 정책 미확정':d.published?`시행 ${new Date(d.effectiveAt).toLocaleString('ko-KR')}`:'미시행 검토 초안'}</Text>{!d.published&&!d.testDocument&&<Text style={s.warning}>가입은 만 14세 이상을 지원하며, 운영자 정보·보유 기간·탈퇴 정책 및 최종 법률 검토는 미확정입니다. 이 문서는 시행 중인 최종 정책이 아닙니다.</Text>}<Body>{d.body}</Body></View>}</Result>;}
