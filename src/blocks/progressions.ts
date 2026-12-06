import type { Progression } from "../recipe.ts";

const halves = (bars: number): Progression["sections"] => [{ name: "A", bars: bars / 2 }, { name: "B", bars: bars / 2 }];

/** Every progression, by id: the six lab tunes' first, then ten more. */
export const progressions: readonly Progression[] = [
    { id: "cloak-and-lantern", name: "Cloak & Lantern", mode: "minor", chords: "i VI III VII i VI VII V VI VII v i iv VII III V", sections: halves(16), mood: "adventurous" },
    { id: "over-the-log-bridge", name: "Over the Log Bridge", mode: "dorian", chords: "i VII i v i VII IV i III VII i v III IV v i", sections: halves(16), mood: "lilting" },
    { id: "mothlight", name: "Mothlight", mode: "minor", chords: "i VI III VII i VI VII v iv VII III i VI VII i i", sections: halves(16), mood: "wistful" },
    { id: "walled-town", name: "Walled Town", mode: "major", chords: "I V6 vi IV-V I V6 IV-V I IV I6 ii V IV I6 ii-V I", sections: halves(16), mood: "sunny" },
    { id: "the-aqueduct", name: "The Aqueduct", mode: "minor", chords: "i VI III VII i VI iv v VI VII i III VI VII i i", sections: halves(16), mood: "mysterious" },
    { id: "evening-walk", name: "Evening Walk", mode: "major", chords: "I vi IV V I vi IV-V I vi IV I V vi IV ii-V I", sections: halves(16), mood: "cosy" },
    { id: "four-chords", name: "Four chords", mode: "major", chords: "I V vi IV I V vi IV", sections: halves(8), mood: "hopeful" },
    { id: "doo-wop", name: "Doo-wop", mode: "major", chords: "I vi IV V I vi IV-V I", sections: halves(8), mood: "sweet" },
    { id: "canon", name: "Canon", mode: "major", chords: "I V6 vi iii6 IV I6 IV V I V6 vi iii6 IV I6 ii-V I", sections: halves(16), mood: "stately" },
    { id: "lament", name: "Lament", mode: "minor", chords: "i VII VI V i VII VI V", sections: halves(8), mood: "dramatic" },
    { id: "falling-leaves", name: "Falling leaves", mode: "minor", chords: "i VI III VII i iv V i", sections: halves(8), mood: "melancholy" },
    { id: "night-road", name: "Night road", mode: "minor", chords: "i iv VII III VI iv V i VI VII i iv VI VII V i", sections: halves(16), mood: "brooding" },
    { id: "dorian-vamp", name: "Dorian vamp", mode: "dorian", chords: "i IV i IV v IV VII i", sections: halves(8), mood: "easy" },
    { id: "reel", name: "Reel", mode: "dorian", chords: "i VII i VII i VII IV v III VII i VII III IV v-VII i", sections: halves(16), mood: "rustic" },
    { id: "open-road", name: "Open road", mode: "mixolydian", chords: "I VII IV I I VII IV I", sections: halves(8), mood: "bold" },
    { id: "sea-breeze", name: "Sea breeze", mode: "mixolydian", chords: "I I VII VII IV IV I I I v IV I VII IV I-VII I", sections: halves(16), mood: "breezy" },
];
