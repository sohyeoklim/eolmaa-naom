FROM eclipse-temurin:21-jre-alpine
RUN addgroup -S app && adduser -S app -G app -u 10001
WORKDIR /app
COPY --chown=app:app build/libs/jeongchongmu-api-0.1.0.jar /app/app.jar
USER 10001
ENV SERVER_ADDRESS=0.0.0.0 SERVER_PORT=8080 JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=70 -XX:+ExitOnOutOfMemoryError -Djava.awt.headless=true -Duser.timezone=UTC"
EXPOSE 8080
ENTRYPOINT ["java","-jar","/app/app.jar"]
