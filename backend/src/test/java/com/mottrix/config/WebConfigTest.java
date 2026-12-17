package com.mottrix.config;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class WebConfigTest {

    @Test
    void acceptsAnExplicitCommaSeparatedAllowlist() {
        assertThatCode(() -> new WebConfig("https://mottrix.vercel.app/, http://localhost:5173"))
                .doesNotThrowAnyException();
    }

    @Test
    void rejectsAWildcardOrigin() {
        assertThatThrownBy(() -> new WebConfig("*"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("wildcard");
    }

    @Test
    void rejectsAnEmptyOriginList() {
        assertThatThrownBy(() -> new WebConfig(" , "))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("at least one");
    }
}
