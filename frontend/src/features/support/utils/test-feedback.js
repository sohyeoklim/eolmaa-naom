const TEST_FEEDBACK_PREFIX='[사용자 테스트]';
const TEST_FEEDBACK_LIMIT=5000;

function feedbackTicket(body,requestId){
  const content=typeof body==='string'?body.trim():'';
  if(!content)throw Error('의견을 입력해 주세요.');
  if(content.length>TEST_FEEDBACK_LIMIT)throw Error('의견은 5,000자 이내로 입력해 주세요.');
  const summary=content.split(/\r?\n/)[0].replace(/\s+/g,' ').slice(0,100);
  return {type:'improvement',title:`${TEST_FEEDBACK_PREFIX} ${summary}`,body:content,
    contact:null,images:[],appVersion:null,osName:null,requestId};
}

module.exports={TEST_FEEDBACK_PREFIX,TEST_FEEDBACK_LIMIT,feedbackTicket};
