import { uid } from '../../../shared/utils/workspace';
export const blankItem = () => ({ id: uid(), name: '', amount: '', mode: 'equal', people: [], shares: {} });