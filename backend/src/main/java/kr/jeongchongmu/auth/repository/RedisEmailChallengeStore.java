package kr.jeongchongmu.auth.repository;

import java.util.List;
import java.util.Map;
import java.util.function.Supplier;
import kr.jeongchongmu.auth.dto.EmailChallenge;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Repository;
import org.springframework.web.server.ResponseStatusException;

/** Only temporary proofs and rate limits live here. All keys have bounded TTLs. */
@Repository
public class RedisEmailChallengeStore {
    public static final String PREFIX="jeongchongmu:{auth-email}:";
    private final StringRedisTemplate redis;
    private final String prefix;

    @Autowired
    public RedisEmailChallengeStore(StringRedisTemplate redis) { this(redis,PREFIX); }
    public RedisEmailChallengeStore(StringRedisTemplate redis,String prefix) { this.redis=redis;this.prefix=prefix; }

    // The shared hash tag keeps every script's keys in the same Redis Cluster slot.
    private static final DefaultRedisScript<Long> ISSUE=new DefaultRedisScript<>("""
        if redis.call('EXISTS',KEYS[3])==1 or tonumber(redis.call('GET',KEYS[4]) or '0')>=5 then return 0 end
        local count=redis.call('INCR',KEYS[4])
        if count==1 then redis.call('EXPIRE',KEYS[4],3600) end
        redis.call('SET',KEYS[3],'1','EX',60)
        redis.call('HSET',KEYS[1],'id',ARGV[1],'emailHash',ARGV[2],'userId',ARGV[3],
          'purpose',ARGV[4],'codeHash',ARGV[5],'attempts','0','status','code')
        redis.call('EXPIRE',KEYS[1],600)
        redis.call('SET',KEYS[2],ARGV[1],'EX',600)
        return 1
        """,Long.class);
    private static final DefaultRedisScript<Long> CONFIRM=new DefaultRedisScript<>("""
        if redis.call('GET',KEYS[2])~=ARGV[1] or redis.call('HGET',KEYS[1],'status')~='code'
          or redis.call('HGET',KEYS[1],'userId')~=ARGV[2] or redis.call('HGET',KEYS[1],'purpose')~=ARGV[3]
          or redis.call('HGET',KEYS[1],'codeHash')~=ARGV[4] then return 0 end
        if tonumber(redis.call('HGET',KEYS[1],'attempts') or '5')>=5 then return 0 end
        local attempts=redis.call('HINCRBY',KEYS[1],'attempts',1)
        if ARGV[5]~='1' then
          if attempts>=5 then redis.call('DEL',KEYS[1],KEYS[2]) end
          return 0
        end
        if ARGV[3]=='reset' then
          redis.call('HSET',KEYS[1],'status','proof')
          redis.call('HDEL',KEYS[1],'codeHash')
          redis.call('EXPIRE',KEYS[1],600)
          redis.call('SET',KEYS[3],ARGV[1],'EX',600)
          redis.call('EXPIRE',KEYS[2],600)
        else redis.call('DEL',KEYS[1],KEYS[2]) end
        return 1
        """,Long.class);
    private static final DefaultRedisScript<Long> CONSUME_PROOF=new DefaultRedisScript<>("""
        if redis.call('GET',KEYS[1])~=ARGV[1] or redis.call('GET',KEYS[3])~=ARGV[1]
          or redis.call('HGET',KEYS[2],'status')~='proof' or redis.call('HGET',KEYS[2],'purpose')~='reset'
          or redis.call('HGET',KEYS[2],'userId')~=ARGV[2] then return 0 end
        redis.call('DEL',KEYS[1],KEYS[2],KEYS[3],KEYS[4])
        return 1
        """,Long.class);

    public String challengeKey(String id) { return prefix+"challenge:"+id; }
    public String currentKey(String emailHash,String purpose) { return prefix+"current:"+emailHash+":"+purpose; }
    public String cooldownKey(String emailHash,String purpose) { return prefix+"cooldown:"+emailHash+":"+purpose; }
    public String rateKey(String emailHash,String purpose) { return prefix+"rate:"+emailHash+":"+purpose; }
    public String proofKey(String hash) { return prefix+"proof:"+hash; }
    private <T>T available(Supplier<T> action) {
        try{return action.get();}
        catch(DataAccessException error){throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"메일 인증을 잠시 사용할 수 없어요. 잠시 후 다시 시도해 주세요.");}
    }
    public void issue(EmailChallenge value) {
        Long result=available(()->redis.execute(ISSUE,List.of(challengeKey(value.id()),currentKey(value.emailHash(),value.purpose()),
            cooldownKey(value.emailHash(),value.purpose()),rateKey(value.emailHash(),value.purpose())),
            value.id(),value.emailHash(),value.userId()==null?"":value.userId(),value.purpose(),value.codeHash()));
        if(!Long.valueOf(1).equals(result))throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,"인증 메일은 1분 간격으로, 한 시간에 5번까지 요청할 수 있어요.");
    }
    public EmailChallenge get(String id) {
        Map<Object,Object> values=available(()->redis.opsForHash().entries(challengeKey(id)));
        if(values.isEmpty())return null;
        return new EmailChallenge(id,(String)values.get("emailHash"),(String)values.get("userId"),(String)values.get("purpose"),(String)values.get("codeHash"));
    }
    public boolean confirm(EmailChallenge value,boolean matches,String proofHash) {
        return Long.valueOf(1).equals(available(()->redis.execute(CONFIRM,
            List.of(challengeKey(value.id()),currentKey(value.emailHash(),value.purpose()),proofKey(proofHash==null?"unused":proofHash)),
            value.id(),value.userId(),value.purpose(),value.codeHash(),matches?"1":"0")));
    }
    public EmailChallenge getProof(String hash) {
        String id=available(()->redis.opsForValue().get(proofKey(hash)));
        return id==null?null:get(id);
    }
    public boolean consumeProof(EmailChallenge value,String hash) {
        return Long.valueOf(1).equals(available(()->redis.execute(CONSUME_PROOF,
            List.of(proofKey(hash),challengeKey(value.id()),currentKey(value.emailHash(),"reset"),currentKey(value.emailHash(),"verify")),value.id(),value.userId())));
    }
}
