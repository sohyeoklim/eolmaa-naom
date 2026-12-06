package kr.jeongchongmu.ledger.service;

import java.time.*;
import java.util.*;
import kr.jeongchongmu.global.util.ServiceValues;
import kr.jeongchongmu.ledger.dto.*;
import kr.jeongchongmu.ledger.repository.LedgerRepository;
import kr.jeongchongmu.expense.service.ExpenseCategoryService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LedgerService {
    private final LedgerRepository entries;
    private final ExpenseCategoryService categories;
    public LedgerService(LedgerRepository entries,ExpenseCategoryService categories) { this.entries = entries;this.categories=categories; }

    public List<LedgerEntry> month(String user, String month) {
        try {
            if (month == null || !month.matches("\\d{4}-\\d{2}")) throw new IllegalArgumentException();
            var period = YearMonth.parse(month);
            if (period.getYear() < 1900 || period.getYear() > 9998) throw new IllegalArgumentException();
            return entries.month(user, period.atDay(1), period.plusMonths(1).atDay(1));
        } catch (DateTimeException | IllegalArgumentException error) {
            throw ServiceValues.error(HttpStatus.BAD_REQUEST, "조회할 월을 확인해 주세요.");
        }
    }

    public List<LedgerEntry> spending(String user, String start, String end) {
        try {
            if (end == null || !end.matches("\\d{4}-\\d{2}-\\d{2}")
                || start != null && !start.matches("\\d{4}-\\d{2}-\\d{2}")) throw new IllegalArgumentException();
            var first = start == null ? LocalDate.of(1900, 1, 1) : LocalDate.parse(start);
            var last = LocalDate.parse(end);
            if (first.getYear() < 1900 || first.isAfter(last) || last.isAfter(LocalDate.now(ZoneId.of("Asia/Seoul"))))
                throw new IllegalArgumentException();
            return entries.spending(user, first, last);
        } catch (DateTimeException | IllegalArgumentException error) {
            throw ServiceValues.error(HttpStatus.BAD_REQUEST, "오늘까지의 소비 조회 기간을 확인해 주세요.");
        }
    }

    public LedgerEntry get(String user, String id) {
        var entry = entries.find(user, id);
        if (entry == null) throw ServiceValues.error(HttpStatus.NOT_FOUND, "가계부 내역을 찾을 수 없어요.");
        return entry;
    }

    @Transactional
    public LedgerEntry create(String user, LedgerEntryRequest request) {
        entries.lockUser(user);
        var existing = request==null?null:entries.find(user,request.id());
        var next = validate(user,request,existing==null?null:existing.category());
        if (request.expectedRevision() != 0) throw conflict();
        // A retry after a lost response returns the same entry rather than adding it twice.
        if (existing != null) {
            if (existing.equals(next)) return existing;
            throw conflict();
        }
        entries.insert(user, next);
        return next;
    }

    @Transactional
    public LedgerEntry update(String user, String id, LedgerEntryRequest request) {
        entries.lockUser(user);
        var existing=get(user, id);
        var next = validate(user,request,existing.category());
        if (!id.equals(next.id()) || request.expectedRevision() < 1) throw conflict();
        if (entries.update(user, request.expectedRevision(), next) != 1) throw conflict();
        return next;
    }

    @Transactional
    public void delete(String user, String id, LedgerDeleteRequest request) {
        if (request == null || request.expectedRevision() == null || request.expectedRevision() < 1) throw conflict();
        entries.lockUser(user);
        get(user, id);
        if (entries.delete(user, id, request.expectedRevision()) != 1) throw conflict();
    }

    private LedgerEntry validate(String user,LedgerEntryRequest request,String previousCategory) {
        if (request == null || request.id() == null || !request.id().matches("[A-Za-z0-9_-]{1,64}")
            || request.expectedRevision() == null || request.expectedRevision() < 0 || request.expectedRevision() == Long.MAX_VALUE)
            throw ServiceValues.error(HttpStatus.BAD_REQUEST, "기록 정보를 확인해 주세요.");
        if (!Set.of("expense", "income").contains(request.kind() == null ? "" : request.kind()))
            throw ServiceValues.error(HttpStatus.BAD_REQUEST, "수입 또는 지출을 선택해 주세요.");
        var amount = request.amount();
        if (amount == null || !amount.isIntegralNumber() || !amount.canConvertToLong() || amount.longValue() < 1 || amount.longValue() > 9_007_199_254_740_991L)
            throw ServiceValues.error(HttpStatus.BAD_REQUEST, "금액은 1원 이상의 정수로 입력해 주세요.");
        categories.requireAllowed(user,request.kind(),request.category(),previousCategory);
        try {
            if (request.date() == null || !request.date().matches("\\d{4}-\\d{2}-\\d{2}")) throw new IllegalArgumentException();
            var date = LocalDate.parse(request.date());
            if (date.getYear() < 1900 || date.isAfter(LocalDate.now(ZoneId.of("Asia/Seoul")))) throw new IllegalArgumentException();
        } catch (DateTimeException | IllegalArgumentException error) {
            throw ServiceValues.error(HttpStatus.BAD_REQUEST, "날짜는 1900년부터 오늘까지 선택해 주세요.");
        }
        String title = ServiceValues.text(request.title(), 100, "내역 이름");
        String memo = request.memo() == null ? "" : request.memo().trim();
        if (memo.length() > 500) throw ServiceValues.error(HttpStatus.BAD_REQUEST, "메모는 500자까지 입력할 수 있어요.");
        return new LedgerEntry(request.id(), request.expectedRevision() + 1, request.kind(), amount.longValue(), request.category(), request.date(), title, memo);
    }

    private org.springframework.web.server.ResponseStatusException conflict() {
        return ServiceValues.error(HttpStatus.CONFLICT, "다른 기기에서 기록이 바뀌었어요. 최신 내역을 확인한 뒤 다시 시도해 주세요.");
    }
}
