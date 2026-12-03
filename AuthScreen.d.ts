import type { ReactNode } from 'react';

export type User = { id: string; fullName?: string | null; nickname: string; email: string; emailVerified?: boolean; birthDate?: string | null; gender?: string | null };
export type Session = { token: string; user: User };
export type AuthState = {
  session: Session | null;
  restoring: boolean;
  acceptSession: (result: {accessToken: string; user: User}) => Promise<void>;
  endSession: (expectedToken?:string, options?:{accountDeleted?:boolean}) => Promise<void>;
  updateProfile: (fullName: string, nickname: string, birthDate: string, gender: string) => Promise<void>;
  requestAccount: (path: string, body?: unknown, expectedToken?: string) => Promise<any>;
  confirmEmailVerification: (challengeId:string,code:string) => Promise<void>;
  refreshUser: (expectedToken?:string) => Promise<void>;
};
export function useAuth(): AuthState;
export function AuthProvider(props: {children: ReactNode}): React.JSX.Element;
export default function AuthScreen(props: {onLoginComplete?: () => void; disabled?: boolean; initialMode?: 'login'|'signup';profileOnly?:boolean}): React.JSX.Element;
