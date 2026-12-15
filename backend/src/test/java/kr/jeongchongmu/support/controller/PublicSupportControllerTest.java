package kr.jeongchongmu.support.controller;

import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

class PublicSupportControllerTest {
    @Test void supportIsAccessibleWithoutLoginAndProvidesContactAndDeletionLinks() throws Exception {
        var mvc=MockMvcBuilders.standaloneSetup(new PublicSupportController()).build();
        var response=mvc.perform(get("/public/support")).andReturn().getResponse();
        assertEquals(200,response.getStatus());
        assertTrue(response.getContentType().contains("text/html"));
        assertEquals("no-store",response.getHeader("Cache-Control"));
        assertTrue(response.getHeader("Content-Security-Policy").contains("default-src 'none'"));
        var body=response.getContentAsString(StandardCharsets.UTF_8);
        assertTrue(body.contains("mailto:jeongchongmu00@gmail.com"));
        assertTrue(body.contains("href=\"/public/delete-account\""));
        assertTrue(body.contains("href=\"/public/privacy\""));
    }
    @Test void deletionPageDisclosesDelayedBackupPurgeAndOffersHelpWithoutTheApp() throws Exception {
        var body=new ClassPathResource("public-account-deletion.html").getContentAsString(StandardCharsets.UTF_8);
        assertTrue(body.contains("즉시 삭제되지 않아요"));
        assertTrue(body.contains("생성 후 7일"));
        assertTrue(body.contains("생성 후 30일"));
        assertTrue(body.contains("탈퇴 완료일부터 1년"));
        assertTrue(body.contains("mailto:jeongchongmu00@gmail.com"));
        assertFalse(body.contains("개인 친구 목록·백업·문의"));
    }
}
