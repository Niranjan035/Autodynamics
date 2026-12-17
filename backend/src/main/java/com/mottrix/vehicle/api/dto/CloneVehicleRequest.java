package com.mottrix.vehicle.api.dto;

import jakarta.validation.constraints.Size;

/**
 * Optional display name for a cloned vehicle. All other fields are copied from
 * the source aggregate and get new identifiers.
 */
public record CloneVehicleRequest(@Size(max = 80) String name) {
}
