# Multi-stage build for Render (or any container host).
# Build context MUST be backend/ (Render: dockerContext: ./backend), because
# every COPY path below is relative to the Spring Boot project root.
# Stage 1 compiles the executable Spring Boot JAR with the pinned Maven Wrapper.
FROM eclipse-temurin:21-jdk AS build

WORKDIR /workspace

COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
COPY src/ src/

RUN chmod +x mvnw \
    && ./mvnw -B -DskipTests package

# Stage 2 runs the JAR as an unprivileged user.
FROM eclipse-temurin:21-jre

WORKDIR /app

RUN useradd --system --uid 10001 --create-home mottrix

COPY --from=build /workspace/target/mottrix-api-*.jar /app/app.jar

USER mottrix

EXPOSE 8080

ENV JAVA_OPTS=""

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
