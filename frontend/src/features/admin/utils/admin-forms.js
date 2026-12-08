const statusLabels={received:'접수',processing:'처리 중',answered:'답변 완료',resolved:'처리 완료',completed:'삭제 완료',published:'공개',draft:'비공개·초안'};
const documentLabels={terms:'서비스 이용약관',privacy:'개인정보 처리방침',optional_profile:'선택 프로필 정보 수집 동의'};
const operatorFields={name:'운영자명',operatorType:'운영 형태 (개인/사업자)',contactEmail:'공개 문의 이메일',privacyOfficer:'개인정보 담당자',retentionDetails:'항목별 보유 기간·파기 절차',processors:'처리 위탁 (업체·업무·처리 국가, 없으면 없음)',overseasTransfers:'국외 이전 (국가·받는 자·항목·목적·시기·방법·기간·근거·거부 방법, 없으면 없음)',thirdParties:'제3자 제공 (제공받는 자·목적·항목·기간·근거, 없으면 없음)',optionalProfilePurpose:'선택 생년월일·성별의 이용 목적'};
function operatorDraft(value={}) {
  const {deletionMode,deletionPolicyReviewed,deletionPolicyVersion,...current}=value;
  const result={...current,minimumAge:14,legalReviewed:!!value.legalReviewed,publicationApproved:!!value.publicationApproved};
  for(const key of Object.keys(operatorFields))result[key]=typeof value[key]==='string'?value[key]:'';
  return result;
}
function validateOperator(value) {
  if(!value.name.trim()||!value.contactEmail.trim()||!value.privacyOfficer.trim())return '운영자명·공개 문의 이메일·개인정보 담당자를 입력해 주세요.';
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.contactEmail))return '공개 문의 이메일을 확인해 주세요.';
  if((value.legalReviewed||value.publicationApproved)&&['retentionDetails','processors','overseasTransfers','thirdParties'].some(key=>!value[key].trim()||value[key].trim()==='미정'||value[key].includes('{{')))return '검토 완료로 저장하려면 보유·파기, 위탁, 국외 이전, 제3자 제공을 먼저 작성해 주세요.';
  return '';
}
function blockedWords(text) {
  const words=[...new Set(text.split(/\r?\n/).map(word=>word.trim()).filter(Boolean))];
  if(words.length>200||words.some(word=>word.length>50))throw Error('금지 표현은 하나당 50자, 전체 200개까지 입력해 주세요.');
  return words;
}
function fillLegalTemplate(body,operator,effectiveAt) {
  const date=effectiveAt?new Date(effectiveAt):null;
  const fields={...operator,effectiveDate:date&&Number.isFinite(date.getTime())?date.toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'}):''};
  return body.replace(/\{\{([A-Za-z]+)\}\}/g,(token,key)=>typeof fields[key]==='string'&&fields[key].trim()?fields[key].trim():token);
}
function unresolvedLegalFields(body) { return [...new Set(body.match(/\{\{[^}]+\}\}/g)||[])]; }
module.exports={statusLabels,documentLabels,operatorFields,operatorDraft,validateOperator,blockedWords,fillLegalTemplate,unresolvedLegalFields};
