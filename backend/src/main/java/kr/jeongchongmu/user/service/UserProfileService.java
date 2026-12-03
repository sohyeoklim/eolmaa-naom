package kr.jeongchongmu.user.service;

import java.util.*;
import kr.jeongchongmu.auth.service.AuthService;
import kr.jeongchongmu.global.security.ServiceAccess;
import kr.jeongchongmu.global.util.SafeImage;
import kr.jeongchongmu.legal.service.LegalService;
import kr.jeongchongmu.user.dto.ProfileRequest;
import kr.jeongchongmu.user.repository.UserRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserProfileService {
    private final JdbcTemplate jdbc;
    private final UserRepository users;
    private final ServiceAccess access;
    private final AuthService auth;
    private final LegalService legal;
    public UserProfileService(JdbcTemplate jdbc,UserRepository users,ServiceAccess access,AuthService auth,LegalService legal) { this.jdbc=jdbc;this.users=users;this.access=access;this.auth=auth;this.legal=legal; }
    public Map<String,Object> update(String authorization,ProfileRequest request) {
        var current=auth.me(authorization);
        if(!Objects.equals(current.get("birthDate"),request.birthDate()))legal.validateBirthDateAge(request.birthDate());
        String name=request.fullName()==null?(String)current.get("fullName"):request.fullName();
        if(!Objects.equals(current.get("fullName"),name))legal.validatePublicName(name);
        if(!Objects.equals(current.get("birthDate"),request.birthDate())||!Objects.equals(current.get("gender"),request.gender()))legal.validateOptionalProfile((String)current.get("id"),request.birthDate(),request.gender());
        return auth.updateProfile(authorization,request.fullName(),request.nickname(),request.birthDate(),request.gender());
    }
    public Map<String,Object> profile(String authorization) {
        String user=access.user(authorization);
        var result=new LinkedHashMap<>(access.profile(authorization));
        var image=users.profileImage(user);
        result.put("image",image.isEmpty()?null:"data:image/png;base64,"+Base64.getEncoder().encodeToString(image.getFirst()));
        result.put("admin",access.isAdmin(user));
        return result;
    }
    @Transactional public void image(String user,String encoded) {
        UserRepository.requireActive(jdbc,user);
        users.saveProfileImage(user,SafeImage.decode(encoded,512));
    }
    public void removeImage(String user) { users.removeProfileImage(user); }
}
