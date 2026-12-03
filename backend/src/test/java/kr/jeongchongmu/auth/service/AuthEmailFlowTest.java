package kr.jeongchongmu.auth.service;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import kr.jeongchongmu.auth.controller.AuthEmailController;
import kr.jeongchongmu.auth.dto.AuthMail;
import kr.jeongchongmu.auth.repository.AuthRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.aop.framework.ProxyFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.AnnotationTransactionAttributeSource;
import org.springframework.transaction.interceptor.TransactionInterceptor;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import tools.jackson.databind.ObjectMapper;

@EnabledIfEnvironmentVariable(named="JEONGCHONGMU_TEST_REDIS_PORT",matches="[0-9]+")
public class AuthEmailFlowTest extends RedisEmailTestSupport {
    private JdbcTemplate jdbc;
    private AuthService auth;
    private AuthEmailService service;
    private AuthEmailSender sender;
    private DataSourceTransactionManager transactions;
    private final List<AuthMail> mail=new ArrayList<>();
    private String userId,authorization,email="member@example.com";
    private final ObjectMapper mapper=new ObjectMapper();

    public static String dateFormat(java.sql.Date date,String format) { return date==null?null:date.toLocalDate().toString(); }
    @BeforeEach void setup() throws Exception {
        var ds=new DriverManagerDataSource("jdbc:h2:mem:"+UUID.randomUUID()+";MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","sa","");
        jdbc=new JdbcTemplate(ds);
        jdbc.execute("CREATE ALIAS DATE_FORMAT FOR 'kr.jeongchongmu.auth.service.AuthEmailFlowTest.dateFormat'");
        jdbc.execute("CREATE TABLE `user`(id CHAR(36) PRIMARY KEY,full_name VARCHAR(50),nickname VARCHAR(50),birth_date DATE,birth_year INT,gender VARCHAR(20),created_at DATETIME(6),updated_at DATETIME(6),deleted_at DATETIME(6))");
        jdbc.execute("CREATE TABLE local_account(user_id CHAR(36) PRIMARY KEY,email VARCHAR(254) UNIQUE,password_hash VARCHAR(100),created_at DATETIME(6),FOREIGN KEY(user_id) REFERENCES `user`(id))");
        jdbc.execute("CREATE TABLE auth_session(token_hash CHAR(64) PRIMARY KEY,user_id CHAR(36),created_at DATETIME(6),expires_at DATETIME(6),FOREIGN KEY(user_id) REFERENCES `user`(id))");
        String migration=Files.readString(Path.of("src/main/resources/db/migration/mysql/V14__email_verification.sql"));
        for(String sql:migration.split(";"))if(!sql.isBlank())jdbc.execute(sql);
        String next=Files.readString(Path.of("src/main/resources/db/migration/mysql/V15__move_email_challenges_to_redis.sql")).replaceAll("(?m)--.*$","");
        for(String sql:next.split(";"))if(!sql.isBlank())jdbc.execute(sql);
        transactions=new DataSourceTransactionManager(ds);
        auth=transactional(new AuthService(new AuthRepository(jdbc)),transactions);
        sender=mock(AuthEmailSender.class);
        var publisher=mock(ApplicationEventPublisher.class);
        doAnswer(invocation->{mail.add(invocation.getArgument(0));return null;}).when(publisher).publishEvent(any(AuthMail.class));
        service=transactional(new AuthEmailService(new AuthRepository(jdbc),auth,sender,publisher,challenges),transactions);
        var registered=auth.register(email,"oldpass123","홍길동","별명",null,null);
        userId=(String)((Map<?,?>)registered.get("user")).get("id");
        authorization="Bearer "+registered.get("accessToken");
    }
    @SuppressWarnings("unchecked") private static <T>T transactional(T target,DataSourceTransactionManager transactions) {
        var proxy=new ProxyFactory(target);proxy.setProxyTargetClass(true);
        proxy.addAdvice(new TransactionInterceptor(transactions,new AnnotationTransactionAttributeSource()));return (T)proxy.getProxy();
    }
    private String challenge(Map<String,Object> result) { return (String)result.get("challengeId"); }
    private String code() { return mail.getLast().code(); }
    private String proof() { String id=challenge(service.requestReset(email));return (String)service.verifyReset(id,code()).get("resetToken"); }
    private void permitResend(String purpose) { redis.delete(challenges.cooldownKey(AuthService.digest(email),purpose)); }
    private void bad(Runnable action) { assertEquals(HttpStatus.BAD_REQUEST,assertThrows(ResponseStatusException.class,action::run).getStatusCode()); }

    @Test void signupAndLoginWorkWithoutEmailVerification() {
        var me=auth.me(authorization);assertEquals(email,me.get("email"));assertEquals(false,me.get("emailVerified"));
        assertNotNull(auth.login(email,"oldpass123").get("accessToken"));assertTrue(mail.isEmpty());
    }
    @Test void authenticatedVerificationIsAccountBoundAndSingleUse() {
        String id=challenge(service.requestVerification(authorization)),code=code();
        var other=auth.register("other@example.com","oldpass123","다른 이름","다른 별명",null,null);
        bad(()->service.verifyEmail("Bearer "+other.get("accessToken"),id,code));
        assertEquals(false,auth.me(authorization).get("emailVerified"));
        service.verifyEmail(authorization,id,code);assertEquals(true,auth.me(authorization).get("emailVerified"));
        bad(()->service.verifyEmail(authorization,id,code));
        bad(()->service.resetPassword("x".repeat(43),"newpass123","newpass123"));
        assertEquals(HttpStatus.UNAUTHORIZED,assertThrows(ResponseStatusException.class,()->service.requestVerification(null)).getStatusCode());
    }
    @Test void resetRequiresFreshEmailProofThenRevokesAllSessions() {
        String secondToken=(String)auth.login(email,"oldpass123").get("accessToken");
        String proof=proof();assertEquals(true,auth.me(authorization).get("emailVerified"));
        bad(()->service.resetPassword(proof,"short","short"));
        bad(()->service.resetPassword(proof,"newpass123","different123"));
        service.resetPassword(proof,"newpass123","newpass123");
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM auth_session WHERE user_id=?",Integer.class,userId));
        assertThrows(ResponseStatusException.class,()->auth.me("Bearer "+secondToken));
        assertThrows(ResponseStatusException.class,()->auth.login(email,"oldpass123"));
        assertNotNull(auth.login(email,"newpass123").get("accessToken"));
        bad(()->service.resetPassword(proof,"another123","another123"));
    }
    @Test void wrongAttemptsAreCommittedAndLockTheCodeAfterFiveFailures() {
        String id=challenge(service.requestReset(email)),correct=code();
        String wrong=correct.equals("000000")?"111111":"000000";
        for(int i=0;i<5;i++)bad(()->service.verifyReset(id,wrong));
        assertNull(challenges.get(id));
        bad(()->service.verifyReset(id,correct));assertEquals(false,auth.me(authorization).get("emailVerified"));
    }
    @Test void expiredCodesAndExpiredProofsCannotChangePasswords() {
        String id=challenge(service.requestReset(email)),code=code();
        redis.expire(challenges.challengeKey(id),Duration.ZERO);
        bad(()->service.verifyReset(id,code));permitResend("reset");String proof=proof();
        redis.expire(challenges.proofKey(AuthService.digest(proof)),Duration.ZERO);
        bad(()->service.resetPassword(proof,"newpass123","newpass123"));assertNotNull(auth.login(email,"oldpass123"));
    }
    @Test void resendingInvalidatesOldCodesAndAlreadyIssuedResetProofs() {
        String id=challenge(service.requestReset(email)),old=code();permitResend("reset");
        String newer=challenge(service.requestReset(email));bad(()->service.verifyReset(id,old));
        String proof=(String)service.verifyReset(newer,code()).get("resetToken");permitResend("reset");
        service.requestReset(email);bad(()->service.resetPassword(proof,"newpass123","newpass123"));
    }
    @Test void verificationAndResetCodesAreNotInterchangeable() {
        String verifyId=challenge(service.requestVerification(authorization)),verifyCode=code();
        bad(()->service.verifyReset(verifyId,verifyCode));
        String resetId=challenge(service.requestReset(email)),resetCode=code();
        bad(()->service.verifyEmail(authorization,resetId,resetCode));
        service.verifyReset(resetId,resetCode);
    }
    @Test void unknownAddressesReceiveTheSameResponseWithoutSendingMail() {
        var known=service.requestReset(email);int sent=mail.size();
        var unknown=service.requestReset("unknown@example.com");assertEquals(known.keySet(),unknown.keySet());
        assertEquals(known.get("message"),unknown.get("message"));assertEquals(sent,mail.size());
        bad(()->service.verifyReset(challenge(unknown),"123456"));
        assertEquals(HttpStatus.TOO_MANY_REQUESTS,assertThrows(ResponseStatusException.class,()->service.requestReset("unknown@example.com")).getStatusCode());
    }
    @Test void resendAndHourlyLimitsApplyOnTheServer() {
        service.requestReset(email);
        assertEquals(HttpStatus.TOO_MANY_REQUESTS,assertThrows(ResponseStatusException.class,()->service.requestReset(email)).getStatusCode());
        for(int i=1;i<5;i++){permitResend("reset");service.requestReset(email);}
        permitResend("reset");assertEquals(HttpStatus.TOO_MANY_REQUESTS,assertThrows(ResponseStatusException.class,()->service.requestReset(email)).getStatusCode());
    }
    @Test void codesAndResetProofsAreNeverStoredAsPlaintext() {
        var response=service.requestReset(email);String id=challenge(response),code=code();
        assertFalse(response.containsKey("code"));String stored=(String)redis.opsForHash().get(challenges.challengeKey(id),"codeHash");
        assertNotEquals(code,stored);assertTrue(new BCryptPasswordEncoder().matches(code,stored));
        String proof=(String)service.verifyReset(id,code).get("resetToken");
        assertTrue(redis.hasKey(challenges.proofKey(AuthService.digest(proof))));
        assertFalse(redis.hasKey(challenges.proofKey(proof)));
    }
    @Test void simultaneousUseOfOneResetProofOnlySucceedsOnce() throws Exception {
        String proof=proof();
        Callable<Boolean> reset=()->{try{service.resetPassword(proof,"newpass123","newpass123");return true;}catch(ResponseStatusException error){assertEquals(HttpStatus.BAD_REQUEST,error.getStatusCode());return false;}};
        try(var executor=Executors.newFixedThreadPool(2)) {
            var results=executor.invokeAll(List.of(reset,reset));assertEquals(1,results.stream().filter(result->{try{return result.get();}catch(Exception error){throw new AssertionError(error);}}).count());
        }
    }
    @Test void controllerEnforcesProofEvenIfTheClientClaimsToBeVerified() throws Exception {
        MockMvc mvc=MockMvcBuilders.standaloneSetup(new AuthEmailController(service)).build();
        mvc.perform(post("/api/auth/password-reset/complete").contentType("application/json").content(mapper.writeValueAsString(Map.of("resetToken","x".repeat(43),"password","newpass123","passwordConfirmation","newpass123","emailVerified",true)))).andExpect(status().isBadRequest());
        mvc.perform(post("/api/auth/email-verification/request")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/password-reset/request").contentType("application/json").content("{\"email\":\"unknown@example.com\"}")).andExpect(status().isOk());
    }
    @Test void deletedAccountsCannotVerifyOrReset() {
        String id=challenge(service.requestReset(email)),code=code();
        jdbc.update("UPDATE `user` SET deleted_at=? WHERE id=?",AuthService.now(),userId);
        bad(()->service.verifyReset(id,code));permitResend("reset");int sent=mail.size();service.requestReset(email);assertEquals(sent,mail.size());
    }
    @Test void missingMailConfigurationDoesNotPretendToSendAnEmail() {
        doThrow(new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"unconfigured")).when(sender).requireConfigured();
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE,assertThrows(ResponseStatusException.class,()->service.requestReset(email)).getStatusCode());
        assertTrue(redis.keys(prefix+"*").isEmpty());
    }
    @Test void mysqlOnlyKeepsThePersistentVerificationState() {
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM information_schema.tables WHERE table_name IN ('email_challenge','email_challenge_gate')",Integer.class));
        String id=challenge(service.requestVerification(authorization));service.verifyEmail(authorization,id,code());
        assertNotNull(jdbc.queryForObject("SELECT email_verified_at FROM local_account WHERE user_id=?",LocalDateTime.class,userId));
    }
    @Test void sqlRollbackPreservesPasswordAndSessionsWithoutResurrectingTheRedisProof() {
        String proof=proof();
        var failing=spy(jdbc);
        doThrow(new org.springframework.dao.DataAccessResourceFailureException("test SQL failure"))
            .when(failing).update(eq("DELETE FROM auth_session WHERE user_id=?"),eq(userId));
        var broken=transactional(new AuthEmailService(new AuthRepository(failing),auth,sender,mock(ApplicationEventPublisher.class),challenges),transactions);
        assertThrows(org.springframework.dao.DataAccessException.class,()->broken.resetPassword(proof,"newpass123","newpass123"));
        assertNotNull(auth.me(authorization));assertNotNull(auth.login(email,"oldpass123"));
        assertNull(challenges.getProof(AuthService.digest(proof)));
        bad(()->service.resetPassword(proof,"newpass123","newpass123"));
    }
}
