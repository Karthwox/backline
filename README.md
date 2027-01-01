# Backline

A band to play with when you don't have one. Every musician is a different website with its own agent, sound and terms. Pick your instrument and they leave your part to you.

**Try it now: https://backline-band.pages.dev**

Two tools built for this project work in any agent project: [Pacer](https://github.com/Karthwox/pacer-llm) runs several agents on a free AI plan, and [Understudy](https://github.com/Karthwox/understudy-llm) is a stand-in model for testing agents without a key.

## Run it yourself

You need Node 22 or later. On Windows, macOS or Linux:

    node start.mjs

Open http://127.0.0.1:8080. The seven ready-made songs, practice mode, the metronome, tone controls, writing your own part and MIDI download work without an AI key.

To have the band write something new, ask for a song. The first time, the page asks for an AI key. It recommends Google AI Studio, which has a free plan, and checks that the key works before the band starts. Other providers, such as Otari or a local model, are one press away. The key stays in your browser and goes only to the provider you picked.

No key yet? Press "Watch a recording of the band writing a song" on the home page. It plays back a real session: Claude Haiku agents wrote the song, one for each site, and it is labelled as a recording.

To see the agents work without a key, run `node start.mjs --understudy`. Press Band leader in a room, then Other providers, and set the router address to `http://localhost:11500/v1`, the model to `understudy` and the key to `understudy`. Then ask for something sad for a rainy night, something funky, angry metal, something heavy in drop B, something happy, something dark, "swap in Juniper", or "I'm learning bass, repeat the riff slowly". These replies are recorded. The rainy, funky, metal and drop B songs were planned and played by separate Claude Haiku agents, each given only its own site's instructions and tools.

The runtime gives each message 90 seconds. With a slow model the band leader stops after drums and bass, and the page sends a "Carry on" message for the rest by itself. If a provider refuses, a Carry on button picks up where the band stopped, with nothing lost.

One song takes about 18 AI requests, close to what a free plan allows in a minute. `node start.mjs` also runs Pacer, which spaces requests out and moves to another free model when one is busy. Online, the page does the same waiting and switching itself (`shared/pacer-link.js`). On your own computer the page uses it by itself for OpenRouter, Google AI Studio and Groq keys, so you only paste your key and press Save and start. The window it runs in shows each request.

## Rooms

The home page starts with a ten-second demo: the same song with the whole band, and with your part left out. Below it are your songs and your musicians. A room holds one song, with its band, tone settings and rehearsal, and is saved in your browser. Asking for another song in a room replaces the one there, and "Bring back" returns it. The band leader keeps a separate conversation for each room. Press play on a room's card to hear its song without opening it. Only one room plays at a time, even with several tabs open. The stage lights at the top follow the song: each musician's light comes up when they play. They stay still if your device asks for less motion. "Save this room" inside a room puts it in a file. Settings, behind the gear, saves or loads all your rooms, changes or removes your AI key, and can clear everything from your browser. Musicians stay on their own websites: the home page only keeps links to them, so one musician can be in several rooms, and in other people's bands. Mako, Rook, Cinder and Wren are there from the start.

To add another musician, press "Open in Backline" on their page. Backline asks before it adds them. You can also press "+ Borrow a musician" and paste a web address, or pick someone from the public list.

## Who it's for

People learning drums, bass, guitar or keys who practise alone. They can ask for a song in the mood they like, slow it down, repeat one section, read their part as tab, and ask the musician's own agent for an easier version. The app cannot hear them play and does not judge them.

## What you can change

- Metronome: clicks in time with the song, louder on the first beat of each bar. It also works with nothing playing.
- Volume: a knob next to each name on stage, for that song only. 5 is how the band mixed it. You can also ask the band leader.
- Tone: every musician on stage has five knobs (drive, bass, mids, treble, room). Drive runs from fully clean to very dirty, and turning a knob changes the tone without much change in loudness. Changes stay with that song and its share link. The musician's own site keeps its sound, and "Back to ...'s sound" returns to it.
- Look: the band leader picks a page colour, an accent and one of 20 title fonts for each song. The page works out its own text colours from them, so it stays readable.
- Name: "Rename song" under the title. The new name goes with the share link and the MIDI file.
- Tunings: standard, drop D, drop C and drop B. The tab follows the song's tuning.
- Create a musician: press "+ Invent a musician" on the home page and describe them in a sentence. The band leader suggests someone, and you can change any line before you press Create. Without an AI key, you can fill in the lines yourself. They get their own website straight away, and you get a private link for editing them later. On this computer their files go in `mine/` and no private link is needed.
- They stay themselves: you can set how much a musician plays and what they never play, such as fast runs or drum fills. Their own website counts the notes in every part. A part that isn't like them goes back to their agent once, with the reason, and if the second try still isn't, the site takes those notes out.
- A first piece: if you've added an AI key, a new musician writes a short solo piece as soon as you create them. It costs one or two AI requests. Without a key, press "Ask for a first piece" later. You can ask for a new one the same way.
- New showcase: on any musician's page, anyone with an AI key can ask for a new solo piece, with an idea if they have one. Only the owner can keep it.
- Their own colour: the band leader picks one from the description, or it's random. It stays clear of your other musicians' colours, and you can change it.
- Yours, marked *: musicians you made have an asterisk. They are always on your page until you delete them, which takes two presses. Musicians you didn't make can be removed, and added again later. To get them on another device, paste their private edit link under "+ Borrow a musician". Settings can copy all your edit links at once.

## How it works

| Site | Local address | Agent |
|---|---|---|
| Rehearsal room | 127.0.0.1:8080 | `band_leader`, `producer` |
| Mako, bass | localhost:8081 | `mako_bass` |
| Rook, drums | localhost:8082 | `rook_drums` |
| Juniper, jazz drums | localhost:8083 | `juniper_drums` |
| Cinder, guitar | localhost:8084 | `cinder_guitar` |
| Wren, keys | localhost:8085 | `wren_keys` |

The band leader plans the song and calls the musicians' sites. The score travels as private data beside the message, so no model has to copy notes from one agent to another. Each part is checked when it arrives. The page then turns the notes into sound in the browser, without recorded samples.

Each seat in the band is a link to a musician's website, using the runtime's link slots. On the home page a visitor can add or remove a musician by address. For a new song the band leader compares all of them, picks one for each instrument and says why. From then on the band in that room is fixed: the leader works with those four, and only the visitor changes who plays.

A song keeps its own copy of every part, so it still plays after one of its musicians is deleted. The seat then stays open, the part stays as it was, and the visitor chooses who takes over. Musicians are told apart by address, and a deleted one's address is never used again, so a new musician with the same name never gets the credit for an old song.

A musician's owner edits them on the musician's own page, and nobody else sees the form: name, style, likes, refusals, sound and terms. It is all in one file, `musician.json`. On this computer Save writes it for you (and keeps a copy in `saved/`). For a musician made in Backline, Save updates their website if you have the private edit link. The same page can delete them for good, and so can the home page. On a site you host yourself, add `#edit` to the address to open the form. Save downloads the file, and nothing changes until you put it on your site.

Musicians set their own terms. Mako and Cinder don't allow adverts, so the room refuses to publish an advert with them in it.

Each musician's owner sets what the musician likes and what it won't do. The band leader plans around those tastes, and the musician's own site enforces them. Musicians leave each other short notes with their parts.

"Rehearse the song" plays the finished song back to everyone. Each musician can answer the notes, change some sections, or keep their part. Every player has a card that says what they were asked and what they did. Open one to read the conversation and see each changed section before and after, with the changed notes in colour and buttons to hear both. A musician who says yes is held to it: if the notes they were asked about are still the same, their own site sends the part back once, and the card says so if nothing changes. You keep the version you like. In stand-in mode only one rehearsal is recorded: ask for "a swinging groove with holes", then rehearse it.

The "% together" score measures how players fit: kick and bass meeting, the others landing in that rhythm better than chance, nobody copying someone all song, and sections that differ. It does not judge whether a song is good. `node tools/test-score.mjs` checks it against deliberately bad bands.

## Hosting and the public list

Musicians people create are hosted by a small Cloudflare server in `server/`. It stores one file for each musician. The musician's page and agent still run in the visitor's browser. `server/README.md` has the setup and the limits.

A musician is private until its owner ticks "Public", when creating them or later, and asks for a place on the list. The request opens on GitHub, and the owner of this repository approves it. Private here means "not listed": anyone who has the address can still open it.

## Tools you can reuse

- `tools/understudy.mjs`: a stand-in AI model that follows a script. Use it to test any agentic website for free, with the same result every time. It has no dependencies. Also on its own at [understudy-llm](https://github.com/Karthwox/understudy-llm), with tests.
- `tools/pacer.mjs`: lets a multi-agent site run on a free AI plan by spacing and retrying requests. No dependencies. Also on its own at [pacer-llm](https://github.com/Karthwox/pacer-llm), with tests.
- `tools/serve.mjs`: serves a site folder locally with the headers it gets online.
- `tools/new-musician.mjs`: makes a complete website for a musician of your own.

      node tools/new-musician.mjs --name Tide --role bass --style "Slow reggae bass with lots of space" --likes "Songs under 90 bpm" --wont "Play slap" --no-adverts

- `shared/score.js`, `shared/engine.js`, `shared/tab.js`, `shared/midi.js`: a score format agents can write, a checker that measures how well parts fit, a browser band, tab, and MIDI export. They have no dependencies.

## Build and publish

`node build.mjs` writes six sites to `dist/`, for running on your own computer.

To put the band online on your own Cloudflare account, follow the first steps in `server/README.md`, then run `node tools/publish.mjs`. It makes an address for each site, builds them into `online/`, uploads them and checks that they answer. Run it again to update them. It writes the addresses to `origins.online.json`, where `"repo"` is the GitHub repository that takes requests for the public list.

For another web host, copy `origins.local.json`, put in your six https addresses, run `node build.mjs my-origins.json online`, and upload each folder in `online/` to its own address, except `online/musicians`, which `server/` uses.

## Credits

Built with AI help from Claude. Runs on the reference runtime from cognizant-ai-labs/agentic-web (Apache-2.0), kept in `kit/`. Licensed under Apache-2.0.
