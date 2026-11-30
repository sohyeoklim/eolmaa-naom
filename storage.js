import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';

const key = 'jeong-chongmu-v1';
const file = Platform.OS === 'web' ? null : new File(Paths.document, 'jeong-chongmu-v1.json');
export async function load() {
  if (Platform.OS === 'web') return JSON.parse(globalThis.localStorage.getItem(key) || 'null');
  if (!file.exists) return null;
  return JSON.parse(await file.text());
}
export async function save(data) {
  const text = JSON.stringify(data);
  if (Platform.OS === 'web') globalThis.localStorage.setItem(key, text);
  else file.write(text);
}
// Preserve a local copy before an explicit server restore.
export async function archiveBeforeRestore(data) {
  const text = JSON.stringify(data);
  if (Platform.OS === 'web') globalThis.localStorage.setItem(`${key}-before-restore`, text);
  else new File(Paths.document, 'jeong-chongmu-before-restore.json').write(text);
}
