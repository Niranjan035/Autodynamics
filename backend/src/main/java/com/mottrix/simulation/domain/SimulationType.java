package com.mottrix.simulation.domain;

/**
 * Simulation module recorded in a snapshot. These names are the exact
 * {@code meta.model} values produced by the TypeScript engine.
 */
public enum SimulationType {
    ENGINE_CURVE,
    GEARBOX,
    ACCELERATION,
    BRAKING,
    FUEL,
    ROAD,
    VEHICLE
}
