package kr.jeongchongmu.global.config.migration;

import java.sql.*;
import java.time.*;
import java.util.zip.CRC32;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

/** Publish the operator-approved release. This records publication approval, not a legal opinion. */
public class V38__publish_registration_policy extends BaseJavaMigration {
    private static final String RESOURCE="/legal/publication-2026-12-08.1.json";
    private byte[] resource() throws Exception {
        try(var stream=getClass().getResourceAsStream(RESOURCE)){
            if(stream==null)throw new IllegalStateException("Missing legal release resource");
            return stream.readAllBytes();
        }
    }
    @Override public Integer getChecksum(){
        try{var checksum=new CRC32();checksum.update(resource());return (int)checksum.getValue();}
        catch(Exception error){throw new IllegalStateException("Cannot checksum legal release",error);}
    }
    @Override public void migrate(Context context)throws Exception {
        var connection=context.getConnection();var mapper=new ObjectMapper();var content=mapper.readTree(resource());
        var now=Timestamp.valueOf(LocalDateTime.now(ZoneOffset.UTC));
        for(var document:content.path("documents")){
            if(document.path("body").asText().contains("{{"))throw new IllegalStateException("Unresolved legal release content");
            try(var query=connection.prepareStatement("SELECT body,published FROM legal_document WHERE document_type=? AND version=?")){
                query.setString(1,document.path("type").asText());query.setString(2,document.path("version").asText());
                try(var rows=query.executeQuery()){
                    if(rows.next()){
                        if(!rows.getString(1).equals(document.path("body").asText())||!rows.getBoolean(2))throw new IllegalStateException("Legal release version already exists with different publication content");
                        continue;
                    }
                }
            }
            try(var insert=connection.prepareStatement("INSERT INTO legal_document(id,document_type,version,title,body,effective_at,published,consent_required,reconfirm,created_at,updated_at) VALUES (?,?,?,?,?,?,TRUE,TRUE,TRUE,?,?)")){
                insert.setString(1,document.path("id").asText());insert.setString(2,document.path("type").asText());
                insert.setString(3,document.path("version").asText());insert.setString(4,document.path("title").asText());insert.setString(5,document.path("body").asText());
                insert.setTimestamp(6,Timestamp.valueOf(OffsetDateTime.parse(document.path("effectiveAt").asText()).withOffsetSameInstant(ZoneOffset.UTC).toLocalDateTime()));
                insert.setTimestamp(7,now);insert.setTimestamp(8,now);insert.executeUpdate();
            }
        }
        String existing=null;
        try(var query=connection.prepareStatement("SELECT payload FROM service_configuration WHERE config_key='operator' FOR UPDATE");var rows=query.executeQuery()){if(rows.next())existing=rows.getString(1);}
        var operator=existing==null?mapper.createObjectNode():(ObjectNode)mapper.readTree(existing);
        for(String key:new String[]{"thirdParties","processors","overseasTransfers","retentionDetails"})operator.put(key,content.path("operatorFields").path(key).asText());
        if(operator.path("name").asText().isBlank())operator.put("name","임소혁");
        if(operator.path("contactEmail").asText().isBlank())operator.put("contactEmail","jeongchongmu00@gmail.com");
        if(operator.path("privacyOfficer").asText().isBlank())operator.put("privacyOfficer","임소혁");
        if(operator.path("operatorType").asText().isBlank())operator.put("operatorType","개인");
        operator.put("minimumAge",14);operator.put("publicationApproved",true);
        // Never mark an unperformed professional review complete.
        operator.put("legalReviewed",false);
        try(var update=connection.prepareStatement(existing==null?"INSERT INTO service_configuration(config_key,payload,updated_at) VALUES ('operator',?,?)":"UPDATE service_configuration SET payload=?,updated_at=? WHERE config_key='operator'")){
            update.setString(1,mapper.writeValueAsString(operator));update.setTimestamp(2,now);update.executeUpdate();
        }
    }
}
