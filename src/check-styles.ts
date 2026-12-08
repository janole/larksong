// The synth-pop style checks: song styles and forms have ids of their own; every style with a
// reference song lists four to six forms, each there with its melody rolled; and each reference
// song compiles in range and soundly, on every machine too, the same twice, reads back from its
// link, lasts two to four minutes and is levelled on its last chorus. That every style compiles
// over each of its forms in three keys is the arrangement check's (check-arrangement.ts).

import { instrumentProblems, outOfRange } from "./check.ts";
import { machines, onMachine } from "./machines/index.ts";
import { compileScore } from "./notation.ts";
import { compileSong, decodeSong, encodeSong, loudestSection } from "./song.ts";
import { referenceSongs, songBlocks } from "./songs/index.ts";

// Ids that appear more than once.
function repeated(ids: readonly string[]): string[]
{
    return [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
}

// Every style with a reference song lists four to six forms, each one there and rolled.
function formProblems(): string[]
{
    const found = [
        ...repeated(songBlocks.styles.map(style => style.id)).map(id => `two song styles are called ${id}`),
        ...repeated(songBlocks.forms.map(form => form.id)).map(id => `two song forms are called ${id}`),
    ];
    for (const recipe of referenceSongs)
    {
        const style = songBlocks.styles.find(entry => entry.id === recipe.style);
        if (!style)
        {
            found.push(`no song style ${recipe.style}`);
            continue;
        }
        if (style.forms.length < 4 || style.forms.length > 6) {found.push(`${style.id} lists ${String(style.forms.length)} forms, wants four to six`);}
        for (const id of style.forms)
        {
            const form = songBlocks.forms.find(entry => entry.id === id);
            if (!form) {found.push(`${style.id} lists no form ${id}`);}
            else if (form.sections.some(section => section.melody !== undefined)) {found.push(`${style.id}'s form ${id} writes a melody, wants it rolled`);}
        }
        if (!style.forms.includes(recipe.form)) {found.push(`${style.id}'s reference song is in ${recipe.form}, which it doesn't list`);}
    }
    return found;
}

// A reference song compiles in range and soundly on every machine, the same twice, from its link, for two to four minutes, levelled on its last chorus.
function referenceProblems(): { problems: string[]; minutes: string[] }
{
    const found: string[] = [];
    const minutes: string[] = [];
    for (const recipe of referenceSongs)
    {
        const link = encodeSong(recipe);
        try
        {
            const score = compileSong(recipe, songBlocks);
            const problems = [...outOfRange(score), ...instrumentProblems(score)];
            compileScore(score);
            if (JSON.stringify(compileSong(decodeSong(link), songBlocks)) !== JSON.stringify(score)) {problems.push("its link compiles to another song");}
            for (const machine of machines)
            {
                const played = onMachine(score, machine.id);
                compileScore(played);
                problems.push(...[...outOfRange(played), ...instrumentProblems(played)].map(problem => `on ${machine.id}: ${problem}`));
            }
            const seconds = score.bars * score.stepsPerBar * score.stepSeconds;
            minutes.push(`${String(Math.floor(seconds / 60))}:${String(Math.round(seconds % 60)).padStart(2, "0")}`);
            if (seconds < 120 || seconds > 240) {problems.push(`lasts ${seconds.toFixed(0)} s, wants two to four minutes`);}
            const loudest = score.sections?.[loudestSection(score)];
            const lastChorus = score.sections?.filter(section => section.name === "chorus").at(-1);
            if (!loudest || loudest !== lastChorus) {problems.push(`is levelled on its ${loudest?.name ?? "nothing"}, wants its last chorus`);}
            found.push(...problems.map(problem => `reference song ${link}: ${problem}`));
        }
        catch (error)
        {
            found.push(`reference song ${link} doesn't compile: ${String(error)}`);
        }
    }
    return { problems: found, minutes };
}

/** Every synth-pop style check: a line to print and the problems found. */
export function stylesCheck(): { line: string; problems: string[] }
{
    const references = referenceProblems();
    const styles = referenceSongs.map(recipe => songBlocks.styles.find(style => style.id === recipe.style));
    const forms = styles.reduce((sum, style) => sum + (style?.forms.length ?? 0), 0);
    return {
        line: `Synth-pop styles: ${String(styles.length)} styles with ${String(forms)} rolled forms between them; ${String(referenceSongs.length)} reference songs (${references.minutes.join(", ")}) compile in range on each of ${String(machines.length)} machines, the same from their links, levelled on their last chorus`,
        problems: [...formProblems(), ...references.problems].map(problem => `styles: ${problem}`),
    };
}
