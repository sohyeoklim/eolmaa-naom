package kr.jeongchongmu.friend.service;

import kr.jeongchongmu.friend.repository.MemberFriendRepository;
import kr.jeongchongmu.global.util.ServiceValues;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class FriendRequestLimits {
    private final MemberFriendRepository friends;
    public FriendRequestLimits(MemberFriendRepository friends) { this.friends=friends; }
    // Failed lookups also consume quota. The database lock shares limits across devices/servers.
    @Transactional(propagation=Propagation.REQUIRES_NEW)
    public void consume(String user) {
        if(!friends.lockUser(user))throw ServiceValues.error(HttpStatus.UNAUTHORIZED,"다시 로그인해 주세요.");
        if(!friends.emailVerified(user))throw new FriendEmailVerificationRequired();
        var now=ServiceValues.now();
        friends.pruneAttempts(user,now.minusDays(1));
        if(friends.attempts(user,now.minusMinutes(1))>=5)
            throw ServiceValues.error(HttpStatus.TOO_MANY_REQUESTS,"친구 요청은 1분에 5회까지 시도할 수 있어요. 잠시 후 다시 시도해 주세요.");
        if(friends.attempts(user,now.minusDays(1))>=20)
            throw ServiceValues.error(HttpStatus.TOO_MANY_REQUESTS,"친구 요청은 24시간에 20회까지 시도할 수 있어요. 나중에 다시 시도해 주세요.");
        friends.attempt(ServiceValues.id(),user,now);
    }
}
