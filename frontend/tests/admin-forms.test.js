const test=require('node:test'),assert=require('node:assert/strict');
const {operatorDraft,validateOperator,blockedWords,fillLegalTemplate,unresolvedLegalFields}=require('../src/features/admin/utils/admin-forms');
test('문서 채워넣기는 확정한 항목만 바꾸고 시행일을 한국 날짜로 표시한다',()=>{
 const body='{{name}} / {{contactEmail}} / {{retentionDetails}} / {{effectiveDate}}';
 const fields={name:'임소혁',contactEmail:'jeongchongmu00@gmail.com'};
 const result=fillLegalTemplate(body,fields,'2026-12-03T15:00:00Z');
 assert.equal(result,'임소혁 / jeongchongmu00@gmail.com / {{retentionDetails}} / 2026-12-04');
 assert.deepEqual(unresolvedLegalFields(result),['{{retentionDetails}}']);
 assert.ok(fillLegalTemplate(body,fields,'').includes('{{effectiveDate}}'));
 assert.equal(fields.effectiveDate,undefined);
});
test('운영 정보 편집은 폐기된 탈퇴 설정을 제거하고 미정 기간을 검토 완료로 저장하지 않는다',()=>{
 const draft=operatorDraft({name:'임소혁',contactEmail:'jeongchongmu00@gmail.com',privacyOfficer:'임소혁',deletionMode:'transfer',deletionPolicyReviewed:true,deletionPolicyVersion:'old'});
 assert.equal(validateOperator(draft),'');assert.equal(draft.deletionMode,undefined);assert.equal(draft.deletionPolicyReviewed,undefined);assert.equal(draft.deletionPolicyVersion,undefined);assert.equal(draft.legalReviewed,false);
 assert.match(validateOperator({...draft,legalReviewed:true}),/보유/);
 assert.match(validateOperator({...draft,contactEmail:'bad'}),/이메일/);
 assert.equal(validateOperator({...draft,legalReviewed:true,retentionDetails:'기간',processors:'없음',overseasTransfers:'없음',thirdParties:'없음'}),'');
});
test('표현 필터는 중복과 빈 줄을 정리하고 한도 초과를 거부한다',()=>{
 assert.deepEqual(blockedWords(' 금지어\r\n\n금지어\n 다른표현 '),['금지어','다른표현']);
 assert.deepEqual(blockedWords('  \n'),[]);
 assert.throws(()=>blockedWords('a'.repeat(51)),/50자/);
 assert.throws(()=>blockedWords(Array.from({length:201},(_,index)=>String(index)).join('\n')),/200개/);
});
test('운영자의 게시 승인은 전문 법률 검토와 구분하고 미정 항목 게시를 막는다',()=>{
 const draft=operatorDraft({name:'운영자',contactEmail:'service@example.test',privacyOfficer:'담당자',publicationApproved:true});
 assert.equal(draft.publicationApproved,true);assert.equal(draft.legalReviewed,false);assert.match(validateOperator(draft),/보유/);
 assert.equal(validateOperator({...draft,retentionDetails:'1년',processors:'업체·업무',overseasTransfers:'일본 등 안내',thirdParties:'모임 참여자'}),'');
});
