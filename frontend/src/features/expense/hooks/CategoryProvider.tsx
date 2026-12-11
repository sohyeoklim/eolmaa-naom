import React,{createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {AppState} from 'react-native';
import {useAuth} from '../../user/hooks/AuthProvider';
import {categoriesApi} from '../api/categories';
import type {CategoryInput,UserCategory} from '../types/categories';
import {useAccount} from '../../account/hooks/AccountProvider';
const {expenseFavoriteIds,toggleExpenseFavorite}=require('../utils/expense-categories');
type State={items:UserCategory[];loading:boolean;error:string;busy:boolean;reload:()=>Promise<void>;save:(value:CategoryInput)=>Promise<UserCategory>;favorites:string[];favoriteBusy:boolean;favoritesReady:boolean;toggleFavorite:(id:string)=>Promise<void>};
const Context=createContext<State|null>(null);
export function useCategories(){const value=useContext(Context);if(!value)throw Error('CategoryProvider is required');return value;}
export default function CategoryProvider({children}:{children:ReactNode}){
 const {session,requestAccount}=useAuth();const token=session?.token;
 const {db,ready,commitAccount}=useAccount();
 const [favoriteBusy,setFavoriteBusy]=useState(false),favoriteLock=useRef(false);
 const request=useRef(requestAccount);request.current=requestAccount;
 const [items,setItems]=useState<UserCategory[]>([]),[loading,setLoading]=useState(!!token),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const active=useRef(true),epoch=useRef(0),lock=useRef(false);
 const reload=useCallback(async()=>{
  if(!token||lock.current)return;const run=++epoch.current;setLoading(true);
  try{const next=await categoriesApi(request.current,token).list();if(active.current&&run===epoch.current){setItems(next.items);setError('');}}
  catch(error){if(active.current&&run===epoch.current)setError(error instanceof Error?error.message:'카테고리를 불러오지 못했어요.');}
  finally{if(active.current&&run===epoch.current)setLoading(false);}
 },[token]);
 useEffect(()=>{active.current=true;reload();const listener=AppState.addEventListener('change',state=>{if(state==='active')reload();});return()=>{active.current=false;++epoch.current;listener.remove();};},[reload]);
 const save=useCallback(async(value:CategoryInput)=>{
  if(!token)throw Error('다시 로그인해 주세요.');if(lock.current)throw Error('카테고리를 저장하고 있어요. 잠시 기다려 주세요.');
  lock.current=true;++epoch.current;setBusy(true);setLoading(false);
  try{const next=await categoriesApi(request.current,token).save(value);if(active.current){setItems(current=>[...current.filter(item=>item.id!==next.id),next]);setError('');}return next;}
  finally{lock.current=false;if(active.current)setBusy(false);}
 },[token]);
 const favorites=expenseFavoriteIds(db.favoriteExpenseCategoryIds,items);
 async function toggleFavorite(id:string){
  if(!token||!ready)throw Error('계정 기록을 불러온 뒤 다시 시도해 주세요.');
  if(error)throw Error('카테고리 목록을 불러온 뒤 다시 시도해 주세요.');
  if(favoriteLock.current)return;
  favoriteLock.current=true;setFavoriteBusy(true);
  try{await commitAccount((current:any)=>({...current,favoriteExpenseCategoryIds:toggleExpenseFavorite(current.favoriteExpenseCategoryIds,id,items)}));}
  finally{favoriteLock.current=false;if(active.current)setFavoriteBusy(false);}
 }
 return <Context.Provider value={{items,loading,error,busy,reload,save,favorites,favoriteBusy,favoritesReady:ready&&!loading&&!error,toggleFavorite}}>{children}</Context.Provider>;
}
