package kr.jeongchongmu;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import kr.jeongchongmu.auth.AuthService;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockServletContext;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.support.AnnotationConfigWebApplicationContext;
import org.springframework.web.servlet.config.annotation.EnableWebMvc;
import tools.jackson.databind.ObjectMapper;

class RemovedBackupApiTest {
    @Configuration
    @EnableWebMvc
    @ComponentScan(basePackageClasses=ApiApplication.class,useDefaultFilters=false,
        includeFilters=@ComponentScan.Filter(type=FilterType.ANNOTATION,classes=RestController.class))
    static class Controllers {
        @Bean AuthService auth() { return mock(AuthService.class); }
        @Bean JdbcTemplate jdbc() { return mock(JdbcTemplate.class); }
        @Bean SharedGroupService sharing() { return mock(SharedGroupService.class); }
        @Bean MemberFriendService friends() { return mock(MemberFriendService.class); }
        @Bean GroupNotifications notifications() { return mock(GroupNotifications.class); }
        @Bean NotificationPush push() { return mock(NotificationPush.class); }
        @Bean ObjectMapper mapper() { return new ObjectMapper(); }
    }
    @Test void removedBackupRoutesAreNotRegisteredEvenForSignedInClients() throws Exception {
        // Discover all real controllers so accidentally reintroducing a backup controller fails this test.
        try(var context=new AnnotationConfigWebApplicationContext()) {
            context.setServletContext(new MockServletContext());context.register(Controllers.class);context.refresh();
            var mvc=MockMvcBuilders.webAppContextSetup(context).build();
            clearInvocations(context.getBean(AuthService.class),context.getBean(JdbcTemplate.class));
            for(String path:new String[]{"/api/account-backups","/api/backup"}) {
                mvc.perform(get(path)).andExpect(status().isNotFound());
                mvc.perform(get(path).header("Authorization","Bearer test-session")).andExpect(status().isNotFound());
                mvc.perform(post(path).header("Authorization","Bearer test-session").contentType("application/json").content("{\"expectedRevision\":0}")).andExpect(status().isNotFound());
            }
            verifyNoInteractions(context.getBean(AuthService.class),context.getBean(JdbcTemplate.class));
        }
    }
}
