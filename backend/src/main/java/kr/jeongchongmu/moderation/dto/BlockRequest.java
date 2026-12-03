package kr.jeongchongmu.moderation.dto;

import java.util.*;

public record BlockRequest(String groupId,String memberId,String friendId,String targetId,Boolean remove) {}
