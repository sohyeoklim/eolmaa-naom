package kr.jeongchongmu.global.config;

import java.nio.file.*;
import java.util.*;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class BackendArchitectureTest {
    private static final Path ROOT=Path.of("src/main/java/kr/jeongchongmu");
    private static final Set<String> DOMAINS=Set.of("auth","user","group","friend","expense","settlement","ledger","notification","legal","support","moderation","admin","global");
    private List<Path> sources() throws Exception {
        try(var files=Files.walk(ROOT)) { return files.filter(p->p.toString().endsWith(".java")).toList(); }
    }

    @Test void sourcePackagesFollowDomainAndLayerAndOnlyApplicationLivesAtRoot() throws Exception {
        for(var file:sources()) {
            var relative=ROOT.relativize(file);
            if(relative.getNameCount()==1) { assertEquals("ApiApplication.java",relative.toString());continue; }
            assertTrue(DOMAINS.contains(relative.getName(0).toString()),file.toString());
            assertTrue(Set.of("controller","service","repository","entity","dto","config","exception","util","security").contains(relative.getName(1).toString()),file.toString());
            var expected="kr.jeongchongmu."+relative.getParent().toString().replace('\\','.').replace('/','.');
            assertTrue(Files.readString(file).contains("package "+expected+";"),file.toString());
        }
    }

    @Test void domainControllersDoNotPerformDatabaseWorkOrOwnTransactionBoundaries() throws Exception {
        for(var file:sources())if(file.toString().contains("controller")&&!file.startsWith(ROOT.resolve("global"))) {
            String source=Files.readString(file);
            assertFalse(source.contains("JdbcTemplate"),file.toString());
            assertFalse(source.contains("@Transactional"),file.toString());
        }
    }

    @Test void transportDtosDoNotDependOnServicesControllersOrSpring() throws Exception {
        for(var file:sources())if(file.getParent().getFileName().toString().equals("dto")) {
            var forbidden=Pattern.compile("import (?:kr\\.jeongchongmu\\.[^;]+\\.(?:service|controller|repository)\\.|org\\.springframework\\.)");
            assertFalse(forbidden.matcher(Files.readString(file)).find(),file.toString());
        }
    }

    @Test void repositoriesDoNotDependOnApplicationServicesOrControllers() throws Exception {
        for(var file:sources())if(file.getParent().getFileName().toString().equals("repository"))
            assertFalse(Pattern.compile("import kr\\.jeongchongmu\\.[^;]+\\.(?:service|controller)\\.").matcher(Files.readString(file)).find(),file.toString());
    }
}
