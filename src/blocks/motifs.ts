import type { Motif } from "../recipe.ts";

// Hand-written motifs for the generator to begin a tune with and develop. Each is one or two bars
// of scale degrees with lengths in sixteenths, written as over the tonic chord: strong beats on 1,
// 3 or 5, other notes reached and left by step, a leap of a fourth or more turned back by step, so
// the generator's rules keep them as written over the tonic. A second bar meets whatever chord the
// progression has there, and the rules bend it to fit. An id is in every link that names it, so a
// motif's notes, once rolled and rated, stay as they are: write a new motif rather than change one.

/** Every motif, by id: fourteen in 4/4, eight in 3/4 and eight in 6/8, each with a clear character. */
export const motifs: readonly Motif[] = [
    // 4/4: sixteen steps a bar, strong on steps 0 and 8.
    { id: "fanfare", name: "Fanfare", meter: "4/4", mood: "bold", character: "a repeated note, a leap up a fifth, stepping down", line: "1:2 1:2 5:6 4:2 3:4" },
    { id: "climbing-turn", name: "Climbing turn", meter: "4/4", mood: "bright", character: "a climb to the fifth and a turn, answered by a falling bar", line: "1:4 2:2 3:2 5:4 4:2 3:2 | 1:4 7,:2 1:2 3:8" },
    { id: "octave-call", name: "Octave call", meter: "4/4", mood: "bold", character: "a leap up an octave, held, then down the scale", line: "1:4 1':6 7:2 6:2 5:2" },
    { id: "skipping-thirds", name: "Skipping thirds", meter: "4/4", mood: "playful", character: "a skip down a third, then a climb to the fifth", line: "3:2 1:2 2:2 3:2 5:4 3:4" },
    { id: "sighing-descent", name: "Sighing descent", meter: "4/4", mood: "tender", character: "a long note sighing down the scale to the tonic", line: "5:6 4:2 3:4 2:2 1:2" },
    { id: "pushed-beat", name: "Pushed beat", meter: "4/4", mood: "playful", character: "a note pushed across the beat", line: "1:2 3:4 5:2 3:4 2:2 1:2" },
    { id: "neighbour-wobble", name: "Neighbour wobble", meter: "4/4", mood: "mysterious", character: "the fifth circled by its neighbours above and below", line: "5:2 6:2 5:2 4:2 5:4 3:4" },
    { id: "running-start", name: "Running start", meter: "4/4", mood: "bright", character: "four quick notes running up to the fifth", line: "1:1 2:1 3:1 4:1 5:4 3:2 4:2 5:4" },
    { id: "drop-and-climb", name: "Drop and climb", meter: "4/4", mood: "wistful", character: "a drop of a fifth and a climb back, answered by a long third", line: "5:4 1:2 2:2 3:4 4:2 5:2 | 3:6 2:2 1:8" },
    { id: "arpeggio-to-the-top", name: "Arpeggio to the top", meter: "4/4", mood: "bold", character: "up the chord to the octave, stepping back", line: "1:2 3:2 5:2 1':6 7:2 6:2" },
    { id: "dotted-march", name: "Dotted march", meter: "4/4", mood: "stately", character: "dotted pairs of repeated notes, up the chord", line: "1:3 1:1 3:3 3:1 5:6 5:2" },
    { id: "sighing-pairs", name: "Sighing pairs", meter: "4/4", mood: "tender", character: "two dotted sighs, each a step down", line: "5:3 4:1 3:4 3:3 2:1 1:4" },
    { id: "comes-in-late", name: "Comes in late", meter: "4/4", mood: "tender", character: "a rest on the downbeat, then a lazy rise and a turn", line: "_:2 3:2 5:2 6:2 5:4 3:4" },
    { id: "repeated-climb", name: "Repeated climb", meter: "4/4", mood: "playful", character: "repeated notes, climbing a step at a time", line: "3:2 3:2 3:2 4:2 5:2 5:2 5:2 3:2" },

    // 3/4: twelve steps a bar, strong on step 0.
    { id: "lilt-up", name: "Lilt up", meter: "3/4", mood: "tender", character: "a long first beat lifting up the chord", line: "1:8 3:2 5:2" },
    { id: "waltz-turn", name: "Waltz turn", meter: "3/4", mood: "bright", character: "a turn around the third, answered by a long fifth", line: "3:4 4:2 3:2 2:2 3:2 | 5:8 3:4" },
    { id: "sixth-and-sigh", name: "Sixth and sigh", meter: "3/4", mood: "wistful", character: "a leap of a sixth, held, and a sigh down to the tonic", line: "5,:4 3:4 2:2 1:2" },
    { id: "chime", name: "Chime", meter: "3/4", mood: "playful", character: "a struck note twice, then down the chord", line: "5:4 5:4 3:2 1:2" },
    { id: "dotted-climb", name: "Dotted climb", meter: "3/4", mood: "bold", character: "a dotted first beat climbing to the fifth", line: "1:6 2:2 3:2 5:2" },
    { id: "falling-chord", name: "Falling chord", meter: "3/4", mood: "wistful", character: "a long fifth falling through the chord", line: "5:8 3:2 1:2" },
    { id: "circling-fifth", name: "Circling fifth", meter: "3/4", mood: "mysterious", character: "the fifth circled, then a step down to the third", line: "5:2 6:2 5:2 4:2 3:4" },
    { id: "rising-waltz", name: "Rising waltz", meter: "3/4", mood: "tender", character: "a plain climb in quarters, answered by a long fifth stepping down", line: "1:4 2:4 3:4 | 5:8 4:2 3:2" },

    // 6/8: twelve steps a bar, strong on steps 0 and 6.
    { id: "jig-run", name: "Jig run", meter: "6/8", mood: "playful", character: "running eighths up to a long fifth", line: "1:2 2:2 3:2 5:4 3:2" },
    { id: "leap-to-the-octave", name: "Leap to the octave", meter: "6/8", mood: "bold", character: "a climb that leaps to the octave and steps back", line: "3:2 4:2 5:2 1':4 7:2" },
    { id: "long-short-swing", name: "Long-short swing", meter: "6/8", mood: "tender", character: "the jig's long-short lilt down to the tonic", line: "3:4 2:2 1:4 3:2" },
    { id: "dotted-dance", name: "Dotted dance", meter: "6/8", mood: "stately", character: "a dotted step down, then a skip", line: "5:3 4:1 3:2 1:4 3:2" },
    { id: "repeated-jig", name: "Repeated jig", meter: "6/8", mood: "playful", character: "three repeated eighths, twice, a third apart", line: "5:2 5:2 5:2 3:2 3:2 3:2" },
    { id: "neighbour-jig", name: "Neighbour jig", meter: "6/8", mood: "mysterious", character: "each beat's note turned by its neighbour", line: "1:2 7,:2 1:2 3:2 2:2 3:2" },
    { id: "folk-question", name: "Folk question", meter: "6/8", mood: "wistful", character: "a fall down the chord, answered by a rise", line: "5:4 3:2 1:6 | 2:4 3:2 5:6" },
    { id: "reel-climb", name: "Reel climb", meter: "6/8", mood: "bright", character: "up the chord twice to the octave, then back down", line: "1:2 3:2 5:2 3:2 5:2 1':2 | 7:2 5:2 3:2 5:6" },
];
