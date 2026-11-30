package kr.jeongchongmu;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.ObjectMapper;

class BackupControllerValidationTest {
    private final ObjectMapper mapper = new ObjectMapper();
    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final TransactionTemplate transactions = mock(TransactionTemplate.class);
    private final String token = "testing-local-secret-1234567890";

    @Test
    void rejectsShortDevelopmentToken() {
        assertThrows(IllegalStateException.class,
            () -> new BackupController(jdbc, mapper, transactions, "short"));
    }

    @Test
    void rejectsUnauthorizedAndMalformedBackupsBeforeDatabaseAccess() {
        BackupController controller = new BackupController(jdbc, mapper, transactions, token);
        var validData = mapper.readTree("{\"friends\":[],\"groups\":[],\"events\":[]}");
        var unauthorized = assertThrows(BackupController.ApiFailure.class,
            () -> controller.save("Bearer wrong", new BackupController.BackupRequest(0L, validData)));
        assertEquals(HttpStatus.UNAUTHORIZED, unauthorized.status);

        var malformed = assertThrows(BackupController.ApiFailure.class,
            () -> controller.save("Bearer " + token,
                new BackupController.BackupRequest(0L, mapper.readTree("{}"))));
        assertEquals(HttpStatus.BAD_REQUEST, malformed.status);
        verifyNoInteractions(jdbc, transactions);
    }
}
