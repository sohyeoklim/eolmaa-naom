import type {AuthState} from '../../user/types/auth';
import type {CategoryInput,UserCategory} from '../types/categories';
export function categoriesApi(request:AuthState['requestAccount'],token:string){
  return {
    list:():Promise<{items:UserCategory[]}>=>request('/api/expense-categories',null,token),
    save:(value:CategoryInput):Promise<UserCategory>=>request(value.expectedRevision?`/api/expense-categories/${encodeURIComponent(value.id)}`:'/api/expense-categories',value,token),
  };
}
