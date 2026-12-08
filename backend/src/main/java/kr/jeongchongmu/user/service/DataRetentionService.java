package kr.jeongchongmu.user.service;

import java.time.*;
import kr.jeongchongmu.user.repository.DataRetentionRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DataRetentionService {
    private final DataRetentionRepository records;
    private final int auditYears;
    public record Result(int tickets,int reports,int archives,int audit){
        public int total(){return tickets+reports+archives+audit;}
    }
    public DataRetentionService(DataRetentionRepository records,@Value("${jeongchongmu.retention.audit-years:1}") int auditYears){
        if(auditYears!=1&&auditYears!=2)throw new IllegalArgumentException("Audit retention must be one or two years");
        this.records=records;this.auditYears=auditYears;
    }
    @Transactional
    public Result purgeBatch(LocalDateTime now){
        var cutoff=now.minusYears(1);
        var result=new Result(records.deleteTickets(cutoff,200),records.deleteReports(cutoff,200),records.deleteArchives(cutoff,200),records.deleteAudit(now.minusYears(auditYears),200));
        records.record(now,result.tickets(),result.reports(),result.archives(),result.audit());
        return result;
    }
}
