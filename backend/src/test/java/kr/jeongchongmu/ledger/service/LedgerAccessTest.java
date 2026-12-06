package kr.jeongchongmu.ledger.service;

import java.nio.file.*;
import java.util.*;
import kr.jeongchongmu.auth.service.AuthService;
import kr.jeongchongmu.global.exception.ServiceApiErrors;
import kr.jeongchongmu.ledger.controller.LedgerController;
import kr.jeongchongmu.ledger.controller.LedgerSpendingController;
import kr.jeongchongmu.ledger.repository.LedgerRepository;
import kr.jeongchongmu.expense.repository.ExpenseCategoryRepository;
import kr.jeongchongmu.expense.service.ExpenseCategoryService;
import kr.jeongchongmu.expense.controller.ExpenseCategoryController;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.aop.framework.ProxyFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.*;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.AnnotationTransactionAttributeSource;
import org.springframework.transaction.interceptor.TransactionInterceptor;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class LedgerAccessTest {
    JdbcTemplate jdbc;
    MockMvc mvc;
    ObjectMapper mapper = new ObjectMapper();
    static final String ROOT = "/api/ledger/entries";

    @BeforeEach void setup() throws Exception {
        var ds = new DriverManagerDataSource("jdbc:h2:mem:"+UUID.randomUUID()+";MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","sa","");
        jdbc = new JdbcTemplate(ds);
        jdbc.execute("CREATE TABLE `user`(id CHAR(36) PRIMARY KEY,deleted_at DATETIME(6))");
        jdbc.update("INSERT INTO `user`(id) VALUES ('alice'),('bob')");
        String sql = Files.readString(Path.of("src/main/resources/db/migration/mysql/V32__personal_ledger.sql")).replaceAll("(?m)--.*$", "");
        jdbc.execute(sql);
        jdbc.execute(Files.readString(Path.of("src/main/resources/db/migration/mysql/V33__user_expense_categories.sql")));
        var categoryTarget=new ExpenseCategoryService(new ExpenseCategoryRepository(jdbc));
        var categoryProxy=new ProxyFactory(categoryTarget);categoryProxy.setProxyTargetClass(true);
        categoryProxy.addAdvice(new TransactionInterceptor(new DataSourceTransactionManager(ds),new AnnotationTransactionAttributeSource()));
        var categories=(ExpenseCategoryService)categoryProxy.getProxy();
        var service = new LedgerService(new LedgerRepository(jdbc),categories);
        var proxy = new ProxyFactory(service); proxy.setProxyTargetClass(true);
        proxy.addAdvice(new TransactionInterceptor(new DataSourceTransactionManager(ds),new AnnotationTransactionAttributeSource()));
        var auth = mock(AuthService.class);
        when(auth.me(any())).thenAnswer(invocation->{
            String header = invocation.getArgument(0);
            if ("Bearer alice".equals(header)) return Map.of("id","alice");
            if ("Bearer bob".equals(header)) return Map.of("id","bob");
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        });
        mvc = MockMvcBuilders.standaloneSetup(new LedgerController(auth,(LedgerService)proxy.getProxy()),new LedgerSpendingController(auth,(LedgerService)proxy.getProxy()),new ExpenseCategoryController(auth,categories)).setControllerAdvice(new ServiceApiErrors()).build();
    }

    Map<String,Object> entry(String id) {
        return new HashMap<>(Map.of("id",id,"expectedRevision",0,"kind","expense","amount",12000,"category","meal","date","2026-01-01","title","점심","memo","나만 보는 메모"));
    }
    ResultActions postAs(String user,String path,Object body) throws Exception {
        return mvc.perform(post(path).header("Authorization","Bearer "+user).contentType("application/json").content(mapper.writeValueAsString(body)));
    }
    JsonNode json(ResultActions result) throws Exception {return mapper.readTree(result.andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8));}

    @Test void spendingRangeIncludesOnlyOwnedExpensesWithinInclusiveDatesAndReflectsChanges() throws Exception {
        postAs("alice",ROOT,entry("first")).andExpect(status().isOk());
        postAs("bob",ROOT,entry("private")).andExpect(status().isOk());
        var last=entry("last");last.put("date","2026-02-01");postAs("alice",ROOT,last).andExpect(status().isOk());
        var income=entry("salary");income.put("kind","income");income.put("category","salary");postAs("alice",ROOT,income).andExpect(status().isOk());
        var deleted=entry("deleted");postAs("alice",ROOT,deleted).andExpect(status().isOk());
        postAs("alice",ROOT+"/deleted/delete",Map.of("expectedRevision",1)).andExpect(status().isOk());
        String path="/api/ledger/spending?start=2026-01-01&end=2026-02-01";
        mvc.perform(get(path)).andExpect(status().isUnauthorized());
        var items=json(mvc.perform(get(path).header("Authorization","Bearer alice")).andExpect(status().isOk())).path("items");
        assertEquals(2,items.size());assertEquals("last",items.get(0).path("id").asText());assertEquals("first",items.get(1).path("id").asText());
        assertEquals(1,json(mvc.perform(get("/api/ledger/spending?end=2026-01-31").header("Authorization","Bearer alice")).andExpect(status().isOk())).path("items").size());
        last.put("expectedRevision",1);last.put("date","2026-03-01");postAs("alice",ROOT+"/last",last).andExpect(status().isOk());
        assertEquals(1,json(mvc.perform(get(path).header("Authorization","Bearer alice")).andExpect(status().isOk())).path("items").size());
        postAs("alice",ROOT+"/first/delete",Map.of("expectedRevision",1)).andExpect(status().isOk());
        assertEquals(0,json(mvc.perform(get(path).header("Authorization","Bearer alice")).andExpect(status().isOk())).path("items").size());
        assertEquals("private",json(mvc.perform(get(path).header("Authorization","Bearer bob")).andExpect(status().isOk())).path("items").get(0).path("id").asText());
    }

    @Test void spendingRejectsMalformedReversedAndFutureRanges() throws Exception {
        for(String query:List.of("end=2026-02-30","end=9999-01-01","start=1899-12-31&end=2026-01-01","start=2026-02-01&end=2026-01-01","start=&end=2026-01-01","start=2026-1-01&end=2026-01-01"))
            mvc.perform(get("/api/ledger/spending?"+query).header("Authorization","Bearer alice")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/ledger/spending").header("Authorization","Bearer alice")).andExpect(status().isBadRequest());
    }

    @Test void ownerCanCreateReadEditMoveMonthAndDeleteWithoutAffectingOtherOwners() throws Exception {
        postAs("alice",ROOT,entry("one")).andExpect(status().isOk());
        postAs("bob",ROOT,entry("one")).andExpect(status().isOk());
        var update=entry("one");update.put("expectedRevision",1);update.put("date","2026-02-02");update.put("amount",15000);
        postAs("alice",ROOT+"/one",update).andExpect(status().isOk());
        assertEquals(0,json(mvc.perform(get(ROOT+"?month=2026-01").header("Authorization","Bearer alice")).andExpect(status().isOk())).path("items").size());
        var items=json(mvc.perform(get(ROOT+"?month=2026-02").header("Authorization","Bearer alice")).andExpect(status().isOk())).path("items");
        assertEquals(15000,items.get(0).path("amount").asLong());
        assertEquals(2,items.get(0).path("revision").asInt());
        postAs("alice",ROOT+"/one/delete",Map.of("expectedRevision",2)).andExpect(status().isOk());
        postAs("alice",ROOT,entry("one")).andExpect(status().isConflict());
        assertEquals("",jdbc.queryForObject("SELECT memo FROM personal_ledger_entry WHERE user_id='alice' AND id='one'",String.class));
        mvc.perform(get(ROOT+"/one").header("Authorization","Bearer alice")).andExpect(status().isNotFound());
        assertEquals(12000,json(mvc.perform(get(ROOT+"/one").header("Authorization","Bearer bob")).andExpect(status().isOk())).path("amount").asLong());
    }

    @Test void otherUsersAndUnauthenticatedCallersCannotReadOrChangePrivateEntries() throws Exception {
        postAs("alice",ROOT,entry("private")).andExpect(status().isOk());
        mvc.perform(get(ROOT+"?month=2026-01")).andExpect(status().isUnauthorized());
        mvc.perform(post(ROOT).contentType("application/json").content(mapper.writeValueAsString(entry("unauth")))).andExpect(status().isUnauthorized());
        assertEquals(0,json(mvc.perform(get(ROOT+"?month=2026-01").header("Authorization","Bearer bob")).andExpect(status().isOk())).path("items").size());
        mvc.perform(get(ROOT+"/private").header("Authorization","Bearer bob")).andExpect(status().isNotFound());
        var update=entry("private");update.put("expectedRevision",1);
        postAs("bob",ROOT+"/private",update).andExpect(status().isNotFound());
        postAs("bob",ROOT+"/private/delete",Map.of("expectedRevision",1)).andExpect(status().isNotFound());
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM personal_ledger_entry",Integer.class));
    }

    @Test void retriesAreIdempotentAndStaleEditsAndDeletesCannotOverwriteConfirmedData() throws Exception {
        var original=entry("retry");
        postAs("alice",ROOT,original).andExpect(status().isOk());
        postAs("alice",ROOT,original).andExpect(status().isOk());
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM personal_ledger_entry",Integer.class));
        var update=entry("retry");update.put("expectedRevision",1);update.put("amount",1000);
        postAs("alice",ROOT+"/retry",update).andExpect(status().isOk());
        postAs("alice",ROOT+"/retry",update).andExpect(status().isConflict());
        postAs("alice",ROOT,original).andExpect(status().isConflict());
        postAs("alice",ROOT+"/retry/delete",Map.of("expectedRevision",1)).andExpect(status().isConflict());
        assertEquals(1000,jdbc.queryForObject("SELECT amount FROM personal_ledger_entry",Long.class));
    }

    @Test void malformedAmountsDatesKindsAndCategoriesNeverWrite() throws Exception {
        var invalid=List.<Map.Entry<String,Object>>of(Map.entry("amount",0),Map.entry("amount",-1),Map.entry("amount",1.5),Map.entry("amount","12000"),Map.entry("amount",9_007_199_254_740_992L),Map.entry("date","2026-02-30"),Map.entry("date","9999-01-01"),Map.entry("kind","transfer"),Map.entry("category","salary"),Map.entry("title"," "),Map.entry("memo","x".repeat(501)));
        for(var change:invalid) {
            var data=entry("invalid");data.put(change.getKey(),change.getValue());
            postAs("alice",ROOT,data).andExpect(status().isBadRequest());
        }
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM personal_ledger_entry",Integer.class));
        for(String month:List.of("2026-13","2026-1","1899-12"))mvc.perform(get(ROOT+"?month="+month).header("Authorization","Bearer alice")).andExpect(status().isBadRequest());
    }
    @Test void customCategoriesArePrivateAndRenamingAndHidingPreserveRecordedTransactions()throws Exception{
        var category=new HashMap<String,Object>(Map.of("id","c_pets","kind","expense","label","반려동물","expectedRevision",0,"archived",false));
        postAs("alice","/api/expense-categories",category).andExpect(status().isOk());
        postAs("alice","/api/expense-categories",category).andExpect(status().isOk());
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM expense_category",Integer.class));
        assertEquals(0,json(mvc.perform(get("/api/expense-categories").header("Authorization","Bearer bob")).andExpect(status().isOk())).path("items").size());
        var privateExpense=entry("pet-food");privateExpense.put("category","c_pets");
        postAs("bob",ROOT,privateExpense).andExpect(status().isBadRequest());
        postAs("alice",ROOT,privateExpense).andExpect(status().isOk());
        category.put("expectedRevision",1);category.put("label","반려동물 생활");
        postAs("bob","/api/expense-categories/c_pets",category).andExpect(status().isNotFound());
        postAs("alice","/api/expense-categories/c_pets",category).andExpect(status().isOk());
        postAs("alice","/api/expense-categories/c_pets",category).andExpect(status().isConflict());
        category.put("expectedRevision",2);category.put("archived",true);
        postAs("alice","/api/expense-categories/c_pets",category).andExpect(status().isOk());
        privateExpense.put("id","new-pet");postAs("alice",ROOT,privateExpense).andExpect(status().isBadRequest());
        privateExpense.put("id","pet-food");privateExpense.put("expectedRevision",1);privateExpense.put("memo","숨긴 분류의 기존 기록 수정");
        postAs("alice",ROOT+"/pet-food",privateExpense).andExpect(status().isOk());
        assertEquals("c_pets",jdbc.queryForObject("SELECT category FROM personal_ledger_entry WHERE id='pet-food'",String.class));
        assertEquals(12000,jdbc.queryForObject("SELECT amount FROM personal_ledger_entry WHERE id='pet-food'",Long.class));
        category.put("expectedRevision",3);category.put("archived",false);postAs("alice","/api/expense-categories/c_pets",category).andExpect(status().isOk());
    }
    @Test void duplicateLabelsAndWrongKindAreRejectedAndUnauthenticatedCategoriesStayPrivate()throws Exception{
        mvc.perform(get("/api/expense-categories")).andExpect(status().isUnauthorized());
        var category=new HashMap<String,Object>(Map.of("id","c_salary","kind","income","label","프로젝트 수입","expectedRevision",0));
        postAs("alice","/api/expense-categories",category).andExpect(status().isOk());
        category.put("id","c_duplicate");postAs("alice","/api/expense-categories",category).andExpect(status().isConflict());
        category.put("label","카페");postAs("alice","/api/expense-categories",category).andExpect(status().isConflict());
        category.put("label","x".repeat(25));postAs("alice","/api/expense-categories",category).andExpect(status().isBadRequest());
        var income=entry("income");income.put("category","c_salary");postAs("alice",ROOT,income).andExpect(status().isBadRequest());
        income.put("kind","income");postAs("alice",ROOT,income).andExpect(status().isOk());
    }
}
