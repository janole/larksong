// The listener's verdicts on tunes: keep, maybe or drop, each with an optional one-line remark,
// kept in localStorage where the browser allows it, and written to and read from plain text with
// one line per tune, so an agent can read them and a listener can carry them between browsers.

/** What the listener thinks of a tune. */
export type Verdict = "keep" | "maybe" | "drop";

/** The verdicts in the order the page offers them. */
export const verdicts: readonly Verdict[] = ["keep", "maybe", "drop"];

/** A verdict and its remark ("" for none). */
export interface Rating
{
    verdict: Verdict;
    remark: string;
}

/** Ratings by tune reference: a library tune's id, or a rolled recipe's link. A reference never holds whitespace. */
export type Ratings = Map<string, Rating>;

const storageKey = "larksong.verdicts";

function isVerdict(value: unknown): value is Verdict
{
    return typeof value === "string" && (verdicts as readonly string[]).includes(value);
}

/** A remark as one trimmed line. */
export function oneLine(text: string): string
{
    return text.replaceAll(/\s+/g, " ").trim();
}

/** The ratings stored in this browser, or none; `stored` is false when the browser keeps nothing. */
export function loadRatings(): { ratings: Ratings; stored: boolean }
{
    const ratings: Ratings = new Map();
    try
    {
        const data: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
        if (typeof data === "object" && data !== null)
        {
            for (const [ref, value] of Object.entries(data))
            {
                if (typeof value !== "object" || value === null) {continue;}
                const { verdict, remark } = value as { verdict?: unknown; remark?: unknown };
                if (isVerdict(verdict)) {ratings.set(ref, { verdict, remark: typeof remark === "string" ? oneLine(remark) : "" });}
            }
        }
        return { ratings, stored: true };
    }
    catch
    {
        return { ratings, stored: false };
    }
}

/** Stores the ratings; false when the browser refuses, so they last only the visit. */
export function saveRatings(ratings: Ratings): boolean
{
    try
    {
        localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(ratings)));
        return true;
    }
    catch
    {
        return false;
    }
}

/** The ratings as text: a header saying how to read it, then `<verdict> <ref> <remark>` per line, in `order` and then the rest by reference. */
export function formatRatings(ratings: Ratings, order: readonly string[], date: string): string
{
    const refs = [...order.filter(ref => ratings.has(ref)), ...[...ratings.keys()].filter(ref => !order.includes(ref)).sort()];
    const counts = verdicts.map(verdict => `${String([...ratings.values()].filter(rating => rating.verdict === verdict).length)} ${verdict}`);
    const unrated = order.filter(ref => !ratings.has(ref)).length;
    const width = Math.max(0, ...refs.map(ref => ref.length));
    const lines = refs.map(ref =>
    {
        const { verdict, remark } = ratings.get(ref) ?? { verdict: "maybe", remark: "" };
        return `${verdict.padEnd(5)} ${ref.padEnd(width)} ${remark}`.trimEnd();
    });
    return [
        `# Larksong verdicts, ${date}: ${counts.join(", ")}; ${String(unrated)} of ${String(order.length)} library tunes unrated.`,
        "# One line per tune: the verdict (keep, maybe or drop), the tune's id or recipe link, then the listener's remark, if any.",
        ...lines,
        "",
    ].join("\n");
}

/** Reads text in the export format: blank lines and `#` lines are skipped, any other line that doesn't parse is returned in `rejected`. */
export function parseRatings(text: string): { ratings: Ratings; rejected: string[] }
{
    const ratings: Ratings = new Map();
    const rejected: string[] = [];
    for (const raw of text.split(/\r?\n/))
    {
        const line = raw.trim();
        if (!line || line.startsWith("#")) {continue;}
        const match = /^(\S+)\s+(\S+)(?:\s+(.*))?$/.exec(line);
        const verdict = match?.[1]?.toLowerCase();
        const ref = match?.[2];
        if (!isVerdict(verdict) || ref === undefined)
        {
            rejected.push(line);
            continue;
        }
        ratings.set(ref, { verdict, remark: oneLine(match?.[3] ?? "") });
    }
    return { ratings, rejected };
}
