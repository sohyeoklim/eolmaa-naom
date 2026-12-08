import {useEffect,useRef,useState} from 'react';
import {sendTestFeedback} from '../api/test-feedback';
import {feedbackTicket} from '../utils/test-feedback';

type Request=Parameters<typeof sendTestFeedback>[0];

// The owning component is remounted on session changes, keeping drafts account-local.
export function useTestFeedback(requestAccount:Request,token:string|undefined) {
  const [body,setBody]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const lock=useRef(false),epoch=useRef(0);
  const attempt=useRef<{body:string;id:string}|null>(null);
  useEffect(()=>()=>{++epoch.current;},[]);

  function changeBody(value:string){if(lock.current)return;setBody(value);setError('');}
  async function submit(){
    if(lock.current)return false;
    if(!token){setError('의견을 보내려면 로그인해 주세요.');return false;}
    let content:string;
    try{content=feedbackTicket(body,'validation').body;}
    catch(failure){setError(failure instanceof Error?failure.message:'의견을 확인해 주세요.');return false;}
    if(attempt.current?.body!==content)attempt.current={body:content,id:`test-feedback-${Date.now()}-${Math.random().toString(36).slice(2)}`};
    const current=epoch.current;
    lock.current=true;setBusy(true);setError('');
    try{
      await sendTestFeedback(requestAccount,token,content,attempt.current.id);
      if(epoch.current!==current)return false;
      setBody('');attempt.current=null;return true;
    }catch(failure){
      if(epoch.current===current)setError(failure instanceof Error?failure.message:'의견을 보내지 못했어요. 다시 시도해 주세요.');
      return false;
    }finally{lock.current=false;if(epoch.current===current)setBusy(false);}
  }
  return {body,busy,error,changeBody,submit};
}
