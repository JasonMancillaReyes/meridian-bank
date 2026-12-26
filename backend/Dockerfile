FROM maven:3.9-eclipse-temurin-21-alpine AS builder
WORKDIR /build

COPY pom.xml .
RUN mvn -B -q dependency:go-offline

COPY src ./src
RUN mvn -B package -DskipTests \
    && cp /build/target/*.jar /build/app.jar \
    && java -Djarmode=tools -jar /build/app.jar extract --destination /build/extracted

FROM eclipse-temurin:21-jre-alpine AS runtime
WORKDIR /app

RUN addgroup -S appgroup && adduser -S appuser -G appgroup

COPY --from=builder /build/extracted/ /app/
RUN chown -R appuser:appgroup /app

USER appuser

ENV PORT=8080
ENV JAVA_OPTS="-Xmx300m -XX:+UseContainerSupport -XX:MaxMetaspaceSize=128m -XX:TieredStopAtLevel=1 -Dspring.jmx.enabled=false"

EXPOSE 8080

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -Dserver.port=${PORT} -jar /app/app.jar"]
