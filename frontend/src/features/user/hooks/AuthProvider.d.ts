import type { ReactNode } from 'react';
import type { AuthState } from '../types/auth';
export function useAuth(): AuthState;
export function AuthProvider(props: {children: ReactNode}): React.JSX.Element;
