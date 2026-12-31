const pitched = `Writing notes: a bar is exactly 16 items with spaces between, one for each step.
- 1 is the root of that bar's chord, then b2 2 b3 3 4 b5 5 b6 6 b7 7, and 8 is the root an octave up. The site moves your pattern to each chord for you, and 3 and 7 become major or minor to match it, so write plain 3 and 7 unless you want a clash.
- Add m to mute a note short, such as 1m. Use . to let the last note ring, and - to stop it.
- Example: "1 . 1m b3 . 1m 1 . 1m 4 . 1m b5 . 4 ." Count 16 before you send it.
Write 1 or 2 bars for each section, and make sections clearly different from each other.`;
export const GUIDES = {
  drums: `Writing drums: each lane is exactly 16 characters, one for each step. X accent, x normal, o ghost, . silent.
- Example bar: kick "X..x..X.X..x....", snare "....X.......X...", hat "x.x.x.x.x.x.x.x.".
- Low energy means fewer lanes. High energy means crash or open hats. A crash on step 1 marks a new section.
- Put kicks where the groove line has an x. Write 1 or 2 bars for each section, and make sections clearly different.
- Sounds: {{sounds}}.`,
  bass: pitched + `\n- technique is optional: vibrato suits long, singing notes, plain suits tight or cold sections.\n- Land most of your notes on the groove line.\n- Sounds: {{sounds}}.`,
  guitar: pitched + `\n- technique is optional: vibrato suits long, singing notes, plain suits tight or cold sections.\n- style "power" is for riffs, "strum" for full chords, "single" for a lead line. In quiet sections, rest or play very little.\n- When the bass or kick has a rhythm, lock your riff to it.\n- Sounds: {{sounds}}.`,
  keys: `Two layers, and either can be left out:
- chords: exactly 16 characters, x plays the section's chord on that step. "x..............." is a held chord, "..x...x...x...x." is bouncy.
- bars: an optional tune. ` + pitched + `\n- For a tune, write one bar for each chord (up to 4), with only 2 to 6 notes a bar. Make it singable: a short idea of 3 to 5 notes that comes back with a small change, mostly steps such as 3 2 1 or 5 6 5 with one leap, some notes between the beats, and a rest to breathe. Do not just climb 1 3 5 8. Example: "- . 5 . . 6 5 . 3 . . . . . 2 .", then "3 . . . . . - . . . 2 . 1 . . .". Give the tune to the chorus, and leave most other sections to chords.\n- sound is for the chords and tune is for the tune: pad, organ, piano, bell or lead.`,
};
