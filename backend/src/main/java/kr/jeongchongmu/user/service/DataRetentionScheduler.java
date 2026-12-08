package kr.jeongchongmu.user.service;

import java.time.*;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

@Service
public class DataRetentionScheduler {
    private final DataRetentionService service;
    public DataRetentionScheduler(DataRetentionService service){this.service=service;}
    // Run after every restart as well, so a missed daily run is retried without manual intervention.
    @Scheduled(initialDelayString="${jeongchongmu.retention.initial-delay-ms:30000}",fixedDelayString="${jeongchongmu.retention.interval-ms:86400000}")
    public void purge(){
        var now=LocalDateTime.now(ZoneOffset.UTC);int total=0;
        try{
            for(int batch=0;batch<100&&!Thread.currentThread().isInterrupted();batch++){
                int count=service.purgeBatch(now).total();total+=count;if(count==0)break;
            }
            LoggerFactory.getLogger(getClass()).info("Retention completed; deleted records={}",total);
        }catch(RuntimeException error){
            // Do not put record contents, SQL parameters, mail addresses or attachments in logs.
            LoggerFactory.getLogger(getClass()).error("Retention failed; committed deletions={}, errorType={}; retry on next run",total,error.getClass().getSimpleName());
        }
    }
}
