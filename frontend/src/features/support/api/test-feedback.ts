import { feedbackTicket } from '../utils/test-feedback';

type RequestAccount=(path:string,body:ReturnType<typeof feedbackTicket>,token:string)=>Promise<{id:string}>;

export function sendTestFeedback(requestAccount:RequestAccount,token:string,body:string,requestId:string) {
  return requestAccount('/api/service/tickets',feedbackTicket(body,requestId),token);
}
