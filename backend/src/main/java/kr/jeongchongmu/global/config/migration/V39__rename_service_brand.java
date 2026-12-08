package kr.jeongchongmu.global.config.migration;

import java.sql.*;
import java.time.*;
import java.util.*;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;

/** A display-name-only revision; published originals and actual consent records stay intact. */
public class V39__rename_service_brand extends BaseJavaMigration {
    public static final String VERSION="2026-12-08.2";
    @Override public void migrate(Context context)throws Exception {
        var connection=context.getConnection();var now=Timestamp.valueOf(LocalDateTime.now(ZoneOffset.UTC));
        for(String type:List.of("terms","privacy","optional_profile")){
            try(var query=connection.prepareStatement("SELECT * FROM legal_document WHERE document_type=? AND published=TRUE AND effective_at<=? ORDER BY effective_at DESC,created_at DESC LIMIT 1")){
                query.setString(1,type);query.setTimestamp(2,now);
                try(var rows=query.executeQuery()){
                    if(!rows.next())continue;
                    String originalTitle=rows.getString("title"),originalBody=rows.getString("body");
                    if(!originalTitle.contains("정총무")&&!originalBody.contains("정총무"))continue;
                    String title=originalTitle.replace("정총무","얼마 나옴");
                    String body=originalBody.replace("정총무","얼마 나옴").replace("버전: "+rows.getString("version"),"버전: "+VERSION);
                    boolean required=rows.getBoolean("consent_required");
                    try(var existing=connection.prepareStatement("SELECT body,published FROM legal_document WHERE document_type=? AND version=?")){
                        existing.setString(1,type);existing.setString(2,VERSION);
                        try(var versions=existing.executeQuery()){
                            if(versions.next()){
                                if(!body.equals(versions.getString(1))||!versions.getBoolean(2))throw new IllegalStateException("Brand policy version already has different content");
                                continue;
                            }
                        }
                    }
                    try(var insert=connection.prepareStatement("INSERT INTO legal_document(id,document_type,version,title,body,effective_at,published,consent_required,reconfirm,created_at,updated_at) VALUES (?,?,?,?,?,?,TRUE,?,FALSE,?,?)")){
                        insert.setString(1,UUID.randomUUID().toString());insert.setString(2,type);insert.setString(3,VERSION);insert.setString(4,title);insert.setString(5,body);
                        insert.setTimestamp(6,now);insert.setBoolean(7,required);insert.setTimestamp(8,now);insert.setTimestamp(9,now);insert.executeUpdate();
                    }
                }
            }
        }
        // Only replace the Korean service name, preserving real addresses and all operator settings.
        try(var query=connection.prepareStatement("SELECT payload FROM service_configuration WHERE config_key='operator' FOR UPDATE");var rows=query.executeQuery()){
            if(rows.next()){
                String old=rows.getString(1),updated=old.replace("정총무","얼마 나옴");
                if(!old.equals(updated))try(var update=connection.prepareStatement("UPDATE service_configuration SET payload=?,updated_at=? WHERE config_key='operator'")){
                    update.setString(1,updated);update.setTimestamp(2,now);update.executeUpdate();
                }
            }
        }
    }
}
