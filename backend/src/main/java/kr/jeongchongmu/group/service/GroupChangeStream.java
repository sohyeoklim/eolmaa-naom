package kr.jeongchongmu.group.service;

import jakarta.annotation.PreDestroy;
import java.io.IOException;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import kr.jeongchongmu.auth.service.AuthService;
import kr.jeongchongmu.group.dto.GroupChangeSnapshot;
import kr.jeongchongmu.user.dto.AccountDataChanged;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@Service
public class GroupChangeStream {
    private final AuthService auth;
    private final SharedGroupService groups;
    private final Set<Connection> connections=ConcurrentHashMap.newKeySet();

    public GroupChangeStream(AuthService auth,SharedGroupService groups) { this.auth=auth;this.groups=groups; }

    public SseEmitter open(String authorization,String groupId) {
        String user=(String)auth.me(authorization).get("id");
        var snapshot=groups.changeSnapshot(user,groupId);
        var connection=new Connection(authorization,user,snapshot,new SseEmitter(120_000L));
        synchronized(connections) {
            if(connections.size()>=2000||connections.stream().filter(c->c.user.equals(user)).count()>=8)
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,"열려 있는 모임 화면이 많아요. 잠시 후 다시 연결해 주세요.");
            connections.add(connection);
        }
        connection.emitter.onCompletion(()->connections.remove(connection));
        connection.emitter.onTimeout(()->close(connection));
        connection.emitter.onError(error->connections.remove(connection));
        // Re-read after registration: a commit between authorization and subscription cannot be missed.
        check(connection,true);
        return connection.emitter;
    }

    @Async
    @TransactionalEventListener
    public void saved(AccountDataChanged event) {
        for(var connection:connections) if(connection.owner.equals(event.userId()))check(connection,false);
    }

    // Also catches writes on another API instance, membership removal, and expired sessions.
    @Scheduled(fixedDelay=15000)
    public void heartbeat() { for(var connection:connections)check(connection,true); }

    private void check(Connection connection,boolean heartbeat) {
        synchronized(connection) {
            if(!connections.contains(connection))return;
            try {
                if(!connection.user.equals(auth.me(connection.authorization).get("id")))throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
                var snapshot=groups.changeSnapshot(connection.user,connection.groupId);
                connection.owner=snapshot.ownerUserId();
                if(heartbeat||!snapshot.version().equals(connection.version)) {
                    connection.emitter.send(SseEmitter.event().name("group-version").id(snapshot.version())
                        .data(Map.of("groupId",snapshot.groupId(),"version",snapshot.version())));
                    connection.version=snapshot.version();
                }
            } catch(ResponseStatusException error) {
                if(error.getStatusCode().value()==401||error.getStatusCode().value()==403||error.getStatusCode().value()==404) {
                    try { connection.emitter.send(SseEmitter.event().name("access-revoked").data(Map.of("groupId",connection.groupId))); }
                    catch(IOException|IllegalStateException ignored) {}
                }
                close(connection);
            } catch(IOException|RuntimeException error) {
                // No session token, group contents, or raw transport errors are logged.
                close(connection);
            }
        }
    }

    private void close(Connection connection) {
        if(connections.remove(connection))try { connection.emitter.complete(); } catch(IllegalStateException ignored) {}
    }
    @PreDestroy public void stop() { for(var connection:connections)close(connection); }

    private static final class Connection {
        final String authorization,user,groupId;
        final SseEmitter emitter;
        volatile String owner;
        String version;
        Connection(String authorization,String user,GroupChangeSnapshot snapshot,SseEmitter emitter) {
            this.authorization=authorization;this.user=user;groupId=snapshot.groupId();owner=snapshot.ownerUserId();this.emitter=emitter;
        }
    }
}
