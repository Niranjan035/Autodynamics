package com.mottrix.common;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.UUID;

/**
 * RFC 9562 UUIDv7 generator. The high 48 bits carry a millisecond timestamp so
 * database inserts stay roughly time-ordered; the remaining bits are random.
 */
public final class UuidV7 {

    private static final SecureRandom RANDOM = new SecureRandom();

    private UuidV7() {
    }

    public static UUID generate() {
        return generate(Instant.now());
    }

    public static UUID generate(Instant instant) {
        long timestamp = instant.toEpochMilli() & 0xFFFF_FFFF_FFFFL;
        long random = RANDOM.nextLong();

        long mostSignificant = (timestamp << 16)
                | 0x7000L
                | ((random >>> 52) & 0x0FFFL);

        long leastSignificant = (random & 0x3FFF_FFFF_FFFF_FFFFL) | 0x8000_0000_0000_0000L;
        return new UUID(mostSignificant, leastSignificant);
    }
}
