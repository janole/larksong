// The one source of randomness: a seeded stream (mulberry32), so every render of a score gives the
// same samples on every machine.

/** A repeatable stream of values from 0 (inclusive) to 1 (exclusive) for a seed. */
export function sequence(seed: number): () => number
{
    let state = seed;
    return () =>
    {
        state = state + 0x6D_2B_79_F5 | 0;
        let t = Math.imul(state ^ state >>> 15, 1 | state);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4_294_967_296;
    };
}
