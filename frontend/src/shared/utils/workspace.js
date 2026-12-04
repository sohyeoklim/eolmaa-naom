import { Alert, Platform } from 'react-native';
export const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

export const today = () => new Date().toLocaleDateString('sv-SE');

export const won = n => `${Number(n || 0).toLocaleString('ko-KR')}원`;

export const validDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s;

export const confirm = (title, message, action) => Platform.OS === 'web' ? (globalThis.confirm(`${title}\n${message}`) && action()) : Alert.alert(title, message, [{text:'취소',style:'cancel'},{text:'확인',onPress:action}]);