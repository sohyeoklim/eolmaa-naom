import type {ComponentType,ReactNode} from 'react';
export function useAccount(): any;
export function useAccountRefreshBlock(enabled?:boolean): void;
declare const AccountProvider: ComponentType<{children:ReactNode}>;
export default AccountProvider;
