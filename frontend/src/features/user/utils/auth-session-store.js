const SESSION_KEY = 'jeongchongmu_auth_session';

// Resolve browser storage lazily so importing this module also works on native/SSR.
function createSessionStore({ apiUrl, getStorage, getLegacyStorage }) {
  const storage = () => {
    const value = getStorage();
    if (!value) throw Error('로그인 정보를 저장할 수 없어요. 브라우저의 저장소 설정을 확인해 주세요.');
    return value;
  };
  const read=value=>{
    try { const session=JSON.parse(value);return session?.url===apiUrl&&typeof session.token==='string'&&session.token.trim()?session.token:null; }
    catch { return null; }
  };
  const legacy=()=>{try{return getLegacyStorage?.();}catch{return null;}};
  async function save(token) {
    if(typeof token!=='string'||!token.trim())throw Error('로그인 정보를 확인해 주세요.');
    await storage().setItem(SESSION_KEY,JSON.stringify({url:apiUrl,token}));
    const previous=legacy();if(previous&&read(await previous.getItem(SESSION_KEY)))await previous.removeItem(SESSION_KEY);
  }
  return {
    save,
    async load() {
      const value = await storage().getItem(SESSION_KEY);
      if (value) return read(value);
      const previous=legacy(),token=previous?read(await previous.getItem(SESSION_KEY)):null;
      if(token){await save(token);return token;}
      return null;
    },
    async clear(expectedToken) {
      const target=storage(),token=read(await target.getItem(SESSION_KEY));
      if(expectedToken===undefined||token===expectedToken)await target.removeItem(SESSION_KEY);
      const previous=legacy();
      if(previous){const old=read(await previous.getItem(SESSION_KEY));if(expectedToken===undefined||old===expectedToken)await previous.removeItem(SESSION_KEY);}
    },
  };
}

module.exports = { createSessionStore, SESSION_KEY };
