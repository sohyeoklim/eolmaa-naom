package kr.jeongchongmu.global.config.migration;

import java.sql.*;
import java.time.*;
import java.util.zip.CRC32;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

/** Install formal document content for review without overwriting published versions or certifying facts. */
public class V36__formal_registration_documents extends BaseJavaMigration {
    private static final String RESOURCE="/legal/registration-2026-12-08.json";
    private byte[] resource() throws Exception {
        try(var stream=getClass().getResourceAsStream(RESOURCE)) {
            if(stream==null)throw new IllegalStateException("Missing immutable legal resource: "+RESOURCE);
            return stream.readAllBytes();
        }
    }
    @Override public Integer getChecksum() {
        try { var checksum=new CRC32();checksum.update(resource());return (int)checksum.getValue(); }
        catch(Exception error){throw new IllegalStateException("Cannot checksum legal resource",error);}
    }
    @Override public void migrate(Context context)throws Exception {
        var mapper=new ObjectMapper();var content=mapper.readTree(resource());var connection=context.getConnection();
        var now=Timestamp.valueOf(LocalDateTime.now(ZoneOffset.UTC));
        for(var document:content.path("documents")) {
            boolean exists;
            try(var query=connection.prepareStatement("SELECT id FROM legal_document WHERE document_type=? AND version=?")) {
                query.setString(1,document.path("type").asText());query.setString(2,document.path("version").asText());
                try(var rows=query.executeQuery()){exists=rows.next();}
            }
            if(exists)continue;
            try(var insert=connection.prepareStatement("INSERT INTO legal_document(id,document_type,version,title,body,effective_at,published,consent_required,reconfirm,created_at,updated_at) VALUES (?,?,?,?,?,?,FALSE,TRUE,TRUE,?,?)")) {
                insert.setString(1,document.path("id").asText());insert.setString(2,document.path("type").asText());
                insert.setString(3,document.path("version").asText());insert.setString(4,document.path("title").asText());
                insert.setString(5,document.path("body").asText());
                insert.setTimestamp(6,Timestamp.valueOf(OffsetDateTime.parse(document.path("effectiveAt").asText()).withOffsetSameInstant(ZoneOffset.UTC).toLocalDateTime()));
                insert.setTimestamp(7,now);insert.setTimestamp(8,now);insert.executeUpdate();
            }
        }
        String existing=null;
        try(var query=connection.prepareStatement("SELECT payload FROM service_configuration WHERE config_key='operator' FOR UPDATE");var rows=query.executeQuery()) {
            if(rows.next())existing=rows.getString(1);
        }
        var parsed=existing==null?mapper.createObjectNode():mapper.readTree(existing);
        if(!(parsed instanceof ObjectNode operator))throw new IllegalStateException("Invalid operator configuration");
        boolean changed=false;
        var fields=content.path("operatorFields");
        for(String key:new String[]{"thirdParties","processors","overseasTransfers","retentionDetails"}) {
            var old=operator.get(key);String value=old==null||old.isNull()?"":old.asText().trim();
            if(value.isBlank()||value.equals("미정")||value.equals("{{"+key+"}}")) {
                operator.put(key,fields.path(key).asText());changed=true;
            }
        }
        if(changed) {
            operator.put("legalReviewed",false);
            try(var update=connection.prepareStatement(existing==null?
                "INSERT INTO service_configuration(config_key,payload,updated_at) VALUES ('operator',?,?)":
                "UPDATE service_configuration SET payload=?,updated_at=? WHERE config_key='operator'")) {
                update.setString(1,mapper.writeValueAsString(operator));update.setTimestamp(2,now);update.executeUpdate();
            }
        }
        // Formal registration must never fall back to prior test participation acknowledgements.
        try(var query=connection.prepareStatement("SELECT config_key FROM service_configuration WHERE config_key='registration_policy_mode'");var rows=query.executeQuery()) {
            if(!rows.next())try(var insert=connection.prepareStatement("INSERT INTO service_configuration(config_key,payload,updated_at) VALUES ('registration_policy_mode',?,?)")) {
                insert.setString(1,"{\"formalOnly\":true}");insert.setTimestamp(2,now);insert.executeUpdate();
            }
        }
    }
}
