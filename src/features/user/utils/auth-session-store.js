const SESSION_KEY = 'jeongchongmu_auth_session';

// Resolve browser storage lazily so importing this module also works on native/SSR.
function createSessionStore({ apiUrl, getStorage }) {
  const storage = () => {
    const value = getStorage();
    if (!value) throw Error('로그인 정보를 저장할 수 없어요. 브라우저의 저장소 설정을 확인해 주세요.');
    return value;
  };
  return {
    async save(token) {
      if (typeof token !== 'string' || !token.trim()) throw Error('로그인 정보를 확인해 주세요.');
      await storage().setItem(SESSION_KEY, JSON.stringify({ url: apiUrl, token }));
    },
    async load() {
      const value = await storage().getItem(SESSION_KEY);
      if (!value) return null;
      try {
        const session = JSON.parse(value);
        return session?.url === apiUrl && typeof session.token === 'string' && session.token.trim() ? session.token : null;
      } catch { return null; }
    },
    async clear() {
      await storage().removeItem(SESSION_KEY);
    },
  };
}

module.exports = { createSessionStore };
