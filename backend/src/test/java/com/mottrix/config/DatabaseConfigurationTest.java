package com.mottrix.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.core.env.PropertySource;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.core.io.ClassPathResource;

/** Verifies Render-style MYSQL* variables bind without a running database. */
class DatabaseConfigurationTest {

    @Test
    void assemblesTheProductionDatasourceFromRenderMysqlVariables() throws Exception {
        StandardEnvironment environment = environment(Map.of(
                "MYSQLHOST", "mysql.internal",
                "MYSQLPORT", "3306",
                "MYSQLDATABASE", "mottrix",
                "MYSQLUSER", "app-user",
                "MYSQLPASSWORD", "secret"
        ));

        assertThat(environment.getProperty("spring.datasource.url")).isEqualTo(
                "jdbc:mysql://mysql.internal:3306/mottrix"
                        + "?useUnicode=true&characterEncoding=utf8&serverTimezone=UTC&useSSL=true"
        );
        assertThat(environment.getProperty("spring.datasource.username")).isEqualTo("app-user");
        assertThat(environment.getProperty("spring.datasource.password")).isEqualTo("secret");
    }

    @Test
    void letsAnExplicitMottrixUrlOverrideTheAssembledOne() throws Exception {
        StandardEnvironment environment = environment(Map.of(
                "MYSQLHOST", "mysql.internal",
                "MYSQLPORT", "3306",
                "MYSQLDATABASE", "mottrix",
                "MYSQLUSER", "app-user",
                "MYSQLPASSWORD", "secret",
                "MOTTRIX_DB_URL", "jdbc:mysql://override:3306/custom?useSSL=false"
        ));

        assertThat(environment.getProperty("spring.datasource.url"))
                .isEqualTo("jdbc:mysql://override:3306/custom?useSSL=false");
    }

    private StandardEnvironment environment(Map<String, String> values) throws Exception {
        StandardEnvironment environment = new StandardEnvironment();
        environment.getPropertySources().addFirst(
                new org.springframework.core.env.MapPropertySource("render", new HashMap<>(values))
        );
        YamlPropertySourceLoader loader = new YamlPropertySourceLoader();
        // Profile-specific configuration has higher precedence than the base
        // file, mirroring Spring Boot; earlier property sources win.
        for (PropertySource<?> source : loader.load("application-prod", new ClassPathResource("application-prod.yml"))) {
            environment.getPropertySources().addLast(source);
        }
        for (PropertySource<?> source : loader.load("application", new ClassPathResource("application.yml"))) {
            environment.getPropertySources().addLast(source);
        }
        return environment;
    }
}
