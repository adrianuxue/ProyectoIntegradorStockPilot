# ---- Build stage: Maven + JDK 17 (matches pom.xml <java.version>17) ----
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app

# Cache dependencies: copy only the pom first so Docker can layer-cache
# the dependency download step separately from the source code.
COPY pom.xml .
RUN mvn -B dependency:go-offline

COPY src ./src
RUN mvn -B -DskipTests package

# ---- Runtime stage: JRE only, smaller image, no build tooling ----
FROM eclipse-temurin:17-jre-jammy
WORKDIR /app

# Non-root user
RUN groupadd -r spring && useradd -r -g spring spring

COPY --from=build /app/target/stockpilot-backend-0.0.1-SNAPSHOT.jar app.jar
RUN chown spring:spring app.jar

USER spring
EXPOSE 8080

# Memory limit is mandatory: shared 2 GB EC2 instance (3 projects x 2 envs).
ENV JAVA_OPTS="-Xmx256m -Xms128m" \
    TZ=America/Mexico_City

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
