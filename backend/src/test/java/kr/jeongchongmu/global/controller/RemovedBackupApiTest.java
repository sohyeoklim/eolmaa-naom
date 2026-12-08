package kr.jeongchongmu.global.controller;

import kr.jeongchongmu.ApiApplication;
import kr.jeongchongmu.admin.service.ReleaseAdminService;
import kr.jeongchongmu.admin.service.ReleaseReadiness;
import kr.jeongchongmu.auth.service.AuthEmailService;
import kr.jeongchongmu.auth.service.AuthRegistrationService;
import kr.jeongchongmu.auth.service.AuthService;
import kr.jeongchongmu.friend.service.MemberFriendService;
import kr.jeongchongmu.global.security.ServiceAccess;
import kr.jeongchongmu.group.service.GroupMembershipService;
import kr.jeongchongmu.group.service.GroupChangeStream;
import kr.jeongchongmu.group.service.GroupDisconnectService;
import kr.jeongchongmu.group.service.SharedGroupService;
import kr.jeongchongmu.legal.service.LegalService;
import kr.jeongchongmu.ledger.service.LedgerService;
import kr.jeongchongmu.ledger.service.LedgerGoalService;
import kr.jeongchongmu.expense.service.ExpenseCategoryService;
import kr.jeongchongmu.moderation.service.ModerationService;
import kr.jeongchongmu.notification.service.GroupNotifications;
import kr.jeongchongmu.notification.service.NotificationPush;
import kr.jeongchongmu.notification.service.NotificationSettings;
import kr.jeongchongmu.settlement.service.PersonalSettlementService;
import kr.jeongchongmu.support.service.SupportService;
import kr.jeongchongmu.user.service.AccountDataService;
import kr.jeongchongmu.user.service.AccountLifecycleService;
import kr.jeongchongmu.user.service.UserProfileService;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockServletContext;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.support.AnnotationConfigWebApplicationContext;
import org.springframework.web.servlet.config.annotation.EnableWebMvc;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import tools.jackson.databind.ObjectMapper;

class RemovedBackupApiTest {
    @Configuration
    @EnableWebMvc
    @ComponentScan(basePackageClasses=ApiApplication.class,useDefaultFilters=false,
        includeFilters=@ComponentScan.Filter(type=FilterType.ANNOTATION,classes=RestController.class))
    static class Controllers {
        @Bean AccountDataService accountData() { return mock(AccountDataService.class); }
        @Bean UserProfileService profiles() { return mock(UserProfileService.class); }
        @Bean AuthRegistrationService registration() { return mock(AuthRegistrationService.class); }
        @Bean AuthService auth() { return mock(AuthService.class); }
        @Bean AuthEmailService authEmail() { return mock(AuthEmailService.class); }
        @Bean JdbcTemplate jdbc() { return mock(JdbcTemplate.class); }
        @Bean SharedGroupService sharing() { return mock(SharedGroupService.class); }
        @Bean GroupChangeStream groupChanges() { return mock(GroupChangeStream.class); }
        @Bean GroupDisconnectService disconnectRequests() { return mock(GroupDisconnectService.class); }
        @Bean MemberFriendService friends() { return mock(MemberFriendService.class); }
        @Bean GroupNotifications notifications() { return mock(GroupNotifications.class); }
        @Bean NotificationPush push() { return mock(NotificationPush.class); }
        @Bean ObjectMapper mapper() { return new ObjectMapper(); }
        @Bean LegalService legal() { return mock(LegalService.class); }
        @Bean LedgerService ledger() { return mock(LedgerService.class); }
        @Bean LedgerGoalService ledgerGoals() { return mock(LedgerGoalService.class); }
        @Bean ExpenseCategoryService categories() { return mock(ExpenseCategoryService.class); }
        @Bean ServiceAccess access() { return mock(ServiceAccess.class); }
        @Bean SupportService support() { return mock(SupportService.class); }
        @Bean NotificationSettings settings() { return mock(NotificationSettings.class); }
        @Bean ReleaseAdminService admin() { return mock(ReleaseAdminService.class); }
        @Bean ModerationService moderation() { return mock(ModerationService.class); }
        @Bean AccountLifecycleService lifecycle() { return mock(AccountLifecycleService.class); }
        @Bean GroupMembershipService groups() { return mock(GroupMembershipService.class); }
        @Bean PersonalSettlementService settlements() { return mock(PersonalSettlementService.class); }
        @Bean ReleaseReadiness readiness() { return mock(ReleaseReadiness.class); }
        @Bean org.springframework.data.redis.core.StringRedisTemplate redis() { return mock(org.springframework.data.redis.core.StringRedisTemplate.class); }
    }
    @Test void removedBackupAndProfileImageRoutesAreNotRegisteredEvenForSignedInClients() throws Exception {
        // Discover all real controllers so accidentally reintroducing a backup controller fails this test.
        try(var context=new AnnotationConfigWebApplicationContext()) {
            context.setServletContext(new MockServletContext());context.register(Controllers.class);context.refresh();
            var mvc=MockMvcBuilders.webAppContextSetup(context).build();
            clearInvocations(context.getBean(AuthService.class),context.getBean(JdbcTemplate.class));
            for(String path:new String[]{"/api/account-backups","/api/backup","/api/service/profile/image"}) {
                mvc.perform(get(path)).andExpect(status().isNotFound());
                mvc.perform(get(path).header("Authorization","Bearer test-session")).andExpect(status().isNotFound());
                mvc.perform(post(path).header("Authorization","Bearer test-session").contentType("application/json").content("{\"expectedRevision\":0}")).andExpect(status().isNotFound());
            }
            verifyNoInteractions(context.getBean(AuthService.class),context.getBean(JdbcTemplate.class));
        }
    }
}
