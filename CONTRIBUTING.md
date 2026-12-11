# Contributing to Larksong

## Documentation media

`pnpm run media` builds the page and captures the README media into `docs/media/`:

- `hero.png` - the LS-80 console with a song playing, at 2× device pixel ratio.
- `library.png`, `workshop.png`, `mixer.png` - the strip under Features, at 2×.
- `demo.mp4` - about 50 s with sound: three library tunes, then the workshop rolling new tunes
  and a song. Git ignores it; upload it to GitHub by hand (drag it into the README in the web
  editor and keep the link GitHub gives it).

Add `stills` or `demo` to capture one part. `pnpm run media tour` plays the demo's tour in a
visible window without recording, for a screen recorder of your own.

The stills run in a headless Chrome with the sound muted. The demo plays in real time in a
visible Chrome window that records its own tab, with the sound taken from the page's Web Audio
output, so no system audio driver is needed. Keep that window in front while it records, and
listen to the MP4 before you upload it.

It uses the installed Google Chrome (set `LARKSONG_CHROME=chromium` to use Playwright's own,
after `pnpm exec playwright install chromium`) and needs `ffmpeg` with `libx264` on the `PATH`.
It is run by hand and is not part of `pnpm run ok`.

After a change to the page's look, run it again. What each shot shows is a list of steps at the
top of `tools/capture-media.mjs`: open a link, press a key, wait, take the picture, with an
optional element to crop to (`#workshop` for the console). The steps use links and keys rather
than the page's markup, so a redesign usually only needs the crop selectors checked.
