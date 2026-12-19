# ---------- 1. aşama: derleme ----------
FROM eclipse-temurin:17-jdk AS build
WORKDIR /app

# Önce sadece bağımlılıklar: kod değişse bile bu katman önbellekten gelir
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw -B dependency:go-offline

COPY src src
# Testler burada çalışmaz (Testcontainers Docker ister); testler GitHub Actions'ta her push'ta koşuyor
RUN ./mvnw -B package -DskipTests

# ---------- 2. aşama: çalıştırma ----------
# Sadece JRE: derleme araçları son imaja girmez, imaj küçük kalır
FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar

EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "app.jar"]