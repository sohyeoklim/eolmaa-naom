package kr.jeongchongmu.global.config;

import java.lang.annotation.*;

/** Service API controllers use camelCase responses and common error handling. */
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
public @interface ServiceApi {}
