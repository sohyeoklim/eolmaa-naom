package kr.jeongchongmu.ledger.repository;

import java.time.LocalDate;
import java.util.List;
import kr.jeongchongmu.global.util.ServiceValues;
import kr.jeongchongmu.ledger.dto.LedgerEntry;
import kr.jeongchongmu.user.repository.UserRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

@Repository
public class LedgerRepository {
    private final JdbcTemplate jdbc;
    private static final RowMapper<LedgerEntry> ROW = (rs, n) -> new LedgerEntry(rs.getString("id"),
        rs.getLong("revision"), rs.getString("kind"), rs.getLong("amount"), rs.getString("category"),
        rs.getDate("entry_date").toLocalDate().toString(), rs.getString("title"), rs.getString("memo"));

    public LedgerRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    // Serialize writes with account deletion. Every query is scoped to the authenticated owner.
    public void lockUser(String user) { UserRepository.requireActive(jdbc, user); }

    public List<LedgerEntry> month(String user, LocalDate start, LocalDate end) {
        return jdbc.query("SELECT * FROM personal_ledger_entry WHERE user_id=? AND deleted_at IS NULL AND entry_date>=? AND entry_date<? ORDER BY entry_date DESC,created_at DESC,id DESC",
            ROW, user, start, end);
    }

    public List<LedgerEntry> spending(String user, LocalDate start, LocalDate end) {
        return jdbc.query("SELECT * FROM personal_ledger_entry WHERE user_id=? AND deleted_at IS NULL AND kind='expense' AND entry_date>=? AND entry_date<=? ORDER BY entry_date DESC,id DESC",
            ROW, user, start, end);
    }

    public LedgerEntry find(String user, String id) {
        var rows = jdbc.query("SELECT * FROM personal_ledger_entry WHERE user_id=? AND id=? AND deleted_at IS NULL", ROW, user, id);
        return rows.isEmpty() ? null : rows.getFirst();
    }

    public void insert(String user, LedgerEntry entry) {
        var now = ServiceValues.now();
        jdbc.update("INSERT INTO personal_ledger_entry(user_id,id,revision,kind,amount,category,entry_date,title,memo,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            user, entry.id(), entry.revision(), entry.kind(), entry.amount(), entry.category(), LocalDate.parse(entry.date()), entry.title(), entry.memo(), now, now);
    }

    public int update(String user, long expectedRevision, LedgerEntry entry) {
        return jdbc.update("UPDATE personal_ledger_entry SET revision=?,kind=?,amount=?,category=?,entry_date=?,title=?,memo=?,updated_at=? WHERE user_id=? AND id=? AND revision=? AND deleted_at IS NULL",
            entry.revision(), entry.kind(), entry.amount(), entry.category(), LocalDate.parse(entry.date()), entry.title(), entry.memo(), ServiceValues.now(), user, entry.id(), expectedRevision);
    }

    public int delete(String user, String id, long revision) {
        // Erase content; retain only a scrubbed marker so a delayed create retry cannot resurrect it.
        var now = ServiceValues.now();
        return jdbc.update("UPDATE personal_ledger_entry SET revision=revision+1,kind='expense',amount=1,category='other',entry_date='1900-01-01',title='',memo='',deleted_at=?,updated_at=? WHERE user_id=? AND id=? AND revision=? AND deleted_at IS NULL", now, now, user, id, revision);
    }
}
