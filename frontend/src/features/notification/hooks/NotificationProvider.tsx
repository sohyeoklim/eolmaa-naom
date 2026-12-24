import React,{createContext,useCallback,useContext,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {AppState} from 'react-native';
import {useAuth} from '../../user/hooks/AuthProvider';

type NotificationItem={id:string;kind:string;eventId?:string|null;title:string;body:string;read:boolean;createdAt:string};
type Notifications={items:NotificationItem[];unread:number;pushAvailable:boolean;pushEnabled:boolean};
type State={notifications:Notifications;notificationsLoaded:boolean;notificationError:string};
type Actions={
  refreshNotifications:()=>Promise<boolean>;
  markNotificationsRead:(id?:string|null)=>Promise<void>;
  configureDeviceNotifications:(enabled:boolean,token?:string)=>Promise<void>;
};
const StateContext=createContext<State|null>(null);
const ActionsContext=createContext<Actions|null>(null);
const emptyNotifications:Notifications={items:[],unread:0,pushAvailable:false,pushEnabled:false};

export function useNotificationActions(){
  const value=useContext(ActionsContext);
  if(!value)throw Error('NotificationProvider is required');
  return value;
}
export function useNotifications(){
  const state=useContext(StateContext);
  const actions=useNotificationActions();
  if(!state)throw Error('NotificationProvider is required');
  return {...state,...actions};
}

// The root remounts this provider with the account provider when the login token changes.
export default function NotificationProvider({children}:{children:ReactNode}){
  const {session,requestAccount}=useAuth();
  const token=session?.token;
  const request=useRef(requestAccount);request.current=requestAccount;
  const mounted=useRef(true),epoch=useRef(0);
  const [notifications,setNotifications]=useState(emptyNotifications);
  const [notificationsLoaded,setNotificationsLoaded]=useState(false);
  const [notificationError,setNotificationError]=useState('');
  const refreshNotifications=useCallback(async()=>{
    if(!token)return false;
    const run=++epoch.current;
    try{
      const next=await request.current('/api/notifications',null,token);
      if(mounted.current&&run===epoch.current){setNotifications(next);setNotificationsLoaded(true);setNotificationError('');}
      return true;
    }catch{
      if(mounted.current&&run===epoch.current)setNotificationError('알림을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
      return false;
    }
  },[token]);
  const markNotificationsRead=useCallback(async(id:string|null=null)=>{
    await request.current('/api/notifications/read',{id},token);
    await refreshNotifications();
  },[token,refreshNotifications]);
  const configureDeviceNotifications=useCallback(async(enabled:boolean,deviceToken?:string)=>{
    await request.current('/api/notifications/device',{enabled,token:deviceToken},token);
    await refreshNotifications();
  },[token,refreshNotifications]);
  useEffect(()=>{
    mounted.current=true;
    refreshNotifications();
    const listener=AppState.addEventListener('change',state=>{if(state==='active')refreshNotifications();});
    const poll=token?setInterval(()=>{if(AppState.currentState==='active')refreshNotifications();},60000):null;
    return()=>{mounted.current=false;++epoch.current;listener.remove();if(poll)clearInterval(poll);};
  },[token,refreshNotifications]);
  // Account workflows subscribe only to these stable actions, never notification state.
  const actions=useMemo(()=>({refreshNotifications,markNotificationsRead,configureDeviceNotifications}),[refreshNotifications,markNotificationsRead,configureDeviceNotifications]);
  const state=useMemo(()=>({notifications,notificationsLoaded,notificationError}),[notifications,notificationsLoaded,notificationError]);
  return <ActionsContext.Provider value={actions}><StateContext.Provider value={state}>{children}</StateContext.Provider></ActionsContext.Provider>;
}
