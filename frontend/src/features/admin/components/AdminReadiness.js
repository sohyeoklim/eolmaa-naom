import React from 'react';
import {Text,View} from 'react-native';
import {Button,s} from '../../../shared/components/workspace-ui';
import {Body,Result} from '../../../shared/components/service-ui';
import {useService} from '../../user/hooks/useService';
const labels={termsPublished:'시행 이용약관',privacyPublished:'시행 개인정보 처리방침',agePolicyFourteen:'만 14세 이상 정책',operatorInformation:'운영자·공개 연락처',retentionReviewed:'보유·파기 절차 검토',smtpConfigured:'이메일 발송 설정',pushConfigured:'푸시 발송 설정',publicHttpsConfigured:'공개 HTTPS 주소',actualAccountDeletionImplemented:'계정 삭제 기능'};
export default function AdminReadiness(){const state=useService('/api/service/admin/readiness');return <Result state={state}>{value=><View style={s.card}>
 <Text style={s.section}>{value.configurationReady?'자동 설정 점검 통과':'자동 설정 점검에서 확인할 항목이 있어요'}</Text><Body>{value.notice}</Body>
 {Object.entries(labels).map(([key,label])=><Text key={key} style={s.body}>{value.checks[key]?'✓':'확인 필요 ·'} {label}</Text>)}
 <Text style={s.section}>별도로 직접 확인할 사항</Text>{(value.manualChecks||[]).map(item=><Body key={item}>· {item}</Body>)}
 <Button secondary onPress={state.reload}>다시 점검</Button>
 </View>}</Result>;}
