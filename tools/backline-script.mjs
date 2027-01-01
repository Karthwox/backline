// What Understudy says when it stands in for the band. "dark" and "happy" were written ahead by one AI model. Rain, funk and metal replay what separate agents really sent.
import { readFileSync } from "node:fs"; import { LIVE } from "../shared/live.js"; import { PLAYERS } from "../shared/players.js";
const { dark, happy, easy } = JSON.parse(readFileSync(new URL("./songs.json", import.meta.url), "utf8"));
const lead = /You lead a band/, jam = (s, done) => [{ plan_song: { ...s.plan, seats: [{ plays: "drums", who: "Rook", why: "the big backbeat" }] } }, { drums_seat: { request: "Set the pulse for this one." }, bass_seat: { request: "Sit right on the groove." } }, { add_parts: {} }, { guitar_seat: { request: "Give it some character." }, keys_seat: { request: "Carry the chorus." } }, { add_parts: {} }, done];
const [rain, funk, rage, holes, crawl] = LIVE, ask = (s, roles) => Object.fromEntries(Object.keys(s.parts).filter((k) => roles.includes(PLAYERS[k].role)).map((k) => [PLAYERS[k].role + "_seat", { request: s.requests[k] }]));
const redo = Object.fromEntries(Object.entries(holes.rehearsal.requests).map(([k, request]) => [k, request])), again = (ks) => Object.fromEntries(ks.map((k) => [PLAYERS[k].role + "_seat", { request: redo[k] }]));
const drummer = (s) => (s.parts.juniper && !s.parts.rook ? "Juniper" : "Rook"), replay = (when, s, done) => ({ agent: lead, when, song: s, turns: [{ plan_song: { ...s.plan, seats: [{ plays: "drums", who: drummer(s), why: "the way they hit" }] } }, ask(s, ["drums", "bass"]), { add_parts: {} }, ask(s, ["guitar", "keys"]), { add_parts: {} }, done] });
const scenes = [
  { agent: lead, when: /rehearse/i, get turns() { return song === holes ? [{ start_rehearsal: {} }, again(["juniper", "mako"]), { add_parts: {} }, again(["cinder", "wren"]), { add_parts: {} }, "Juniper thinned the end of the Hum, and Cinder cleared space for Mako in Big. Wren kept everything. Compare before and after on the page."] : ["I only have a recorded rehearsal for one song. Ask for a swinging groove first, then rehearse it."]; } },
  { agent: lead, when: /juniper/i, turns: [{ set_seat: { plays: "drums", who: "Juniper" } }, { read_song: {} }, { drums_seat: { request: "Swing it, please." } }, { add_parts: {} }, "Juniper is in."] },
  ...["drums", "bass", "guitar", "keys"].map((r) => ({ agent: lead, when: new RegExp(`now plays ${r}`), turns: [{ read_song: {} }, { [r + "_seat"]: { request: "Join in, and make it yours." } }, { add_parts: {} }, `The new part on ${r} is in.`] })),
  { agent: lead, when: /easier/i, turns: [{ read_song: {} }, { bass_seat: { request: "An easier part for a learner: fewer notes, mostly 1 and 5." } }, { add_parts: {} }, "Mako wrote you an easier part."] },
  { agent: lead, when: /new musician/i, turns: [{ draft_musician: { name: "Dread", role: "bass", line: "Slow hands, big water.", style: "You are a reggae bass player. Play long, round notes and leave the first beat empty more often than not. Sit a little behind the drums. In loud sections add one extra note at the end of the bar, never more.", colour: "#2f9e6e", busy: 2, never: ["fast"], likes: "Slow tempos and empty first beats", wont: "Play slap", sound: "finger" } }, "I've filled in the form for Dread. Check it, change what you like, then press Create."] },
  { agent: lead, when: /learning|practi[sc]e|slowly|slow it/i, turns: [{ practise: { instrument: "bass", speed: 60, loop: "Riff" } }, "The riff is repeating at 60% of its tempo. Your tab is on the bass line."] },
  { agent: lead, when: /tight|weak/i, turns: [{ producer: { request: "How tight is the band?" } }, "That is the producer's verdict."] },
  { agent: lead, when: /advert/i, turns: [{ publish_song: { use: "advert" } }, "See the page for the answer."] },
  { agent: lead, when: /link|share/i, turns: [{ publish_song: { use: "sharing" } }, "The link is on the page."] },
  replay(/swing(ing)? groove|holes/i, holes, "The band wrote Holes You Can Dance Through. Wren left the Whisper to the bass."),
  replay(/rain|sad|smoky/i, rain, "The band wrote Rain on the Last Train. Wren sat out Smoke so the bass could talk."),
  replay(/funk|dance/i, funk, "The band wrote Groove Shake Party. Cinder stops dead before the drop."),
  replay(/angry|metal/i, rage, "The band wrote Iron Chorus. Rook saves the tom fill for the end of the verse."),
  replay(/drop b|hard-hitting/i, crawl, "The band wrote Low Hum Crawl in drop B. Wren sits out the Slam so the crash can land."),
  { agent: lead, when: /happy|fast|summer|bright/i, turns: jam(happy, "The band wrote Mango Season. Cinder left the distortion off.") },
  { agent: lead, turns: jam(dark, "The band wrote Iron Monsoon. Wren kept the tune to four notes.") },
  { agent: /band's producer/, turns: [{ check_groove: {} }, "I measured it. Read the number on the page."] },
];
// A musician hears the song first. Which part they send depends on the song they heard, so the script keeps one scene per role and Understudy tries the part for the last song planned.
export let song = dark; const plan = (s) => { song = s; return s.plan; };
for (const s of scenes) for (const t of s.turns || []) if (t.plan_song) { const drums = t.plan_song.seats, which = s.song || (t.plan_song.title === happy.plan.title ? happy : dark); Object.defineProperty(t, "plan_song", { enumerable: true, get: () => ({ ...plan(which), seats: drums }) }); }
const shows = JSON.parse(readFileSync(new URL("./showcase-args.json", import.meta.url), "utf8"));
for (const k in shows) scenes.push({ agent: new RegExp(`You are a musician who plays ${PLAYERS[k].role} `), when: /first thing anyone will hear|write a different one/i, turns: [{ make_showcase: shows[k] }, shows[k].say] });
for (const k in shows) scenes.push({ agent: new RegExp(`This is ${PLAYERS[k].name}.s website`), when: /showcase/i, turns: [{ about_me: {} }, { make_showcase: shows[k] }, shows[k].say] });
for (const k in redo) { const { keep, ...a } = holes.rehearsal.parts[k]; scenes.push({ agent: new RegExp(`This is ${PLAYERS[k].name}.s website`), when: new RegExp(redo[k].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), turns: [{ hear_song: {} }, keep ? { keep_part: a } : { play_part: a }, a.say] }); }
for (const [name, key] of [["Mako", "mako"], ["Rook", "rook"], ["Juniper", "juniper"], ["Cinder", "cinder"], ["Wren", "wren"]]) { if (key === "mako") scenes.push({ agent: /This is Mako.s website/, when: /easier/i, turns: [{ hear_song: {} }, { play_part: { notes: [], ...easy } }, "Easier part sent."] }); scenes.push({ agent: new RegExp(`This is ${name}.s website`), turns: [{ hear_song: {} }, { get play_part() { return { notes: [], ...(song.parts[key] || (key === "rook" && song.parts.juniper)) }; } }, "Part sent."] }); }
// A musician the script has never met gets the part written for that instrument, so linking can be tested.
for (const [role, key] of [["bass", "mako"], ["drums", "rook"], ["guitar", "cinder"], ["keys", "wren"]]) scenes.push({ agent: new RegExp(`musician who plays ${role} `), turns: [{ hear_song: {} }, { get play_part() { return { notes: [], ...(song.parts[key] || Object.values(song.parts).find((p) => p.sections[0].bars?.[0]?.kick)) }; } }, "Part sent."] });
export default scenes;
