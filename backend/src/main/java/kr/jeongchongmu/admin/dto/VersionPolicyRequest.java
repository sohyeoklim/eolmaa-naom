package kr.jeongchongmu.admin.dto;

import java.time.*;
import java.util.*;

public record VersionPolicyRequest(String latest,String minimum,String storeUrl,String message) {}
