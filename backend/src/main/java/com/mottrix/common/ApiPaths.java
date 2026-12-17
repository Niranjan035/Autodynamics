package com.mottrix.common;

/**
 * Canonical REST paths. Controllers use these constants so the public contract
 * stays in one place.
 */
public final class ApiPaths {

    public static final String API = "/api/v1";
    public static final String VEHICLES = API + "/vehicles";
    public static final String SIMULATIONS = API + "/simulations";

    private ApiPaths() {
    }
}
