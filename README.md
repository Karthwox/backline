# Backline

**A band to play with when you don't have one. Every musician is a separate website with its own AI agent.**

[![Tests](https://github.com/Karthwox/backline/actions/workflows/test.yml/badge.svg)](https://github.com/Karthwox/backline/actions/workflows/test.yml)

Live: **https://backline-band.pages.dev** (no AI key or sign-up needed to try it)

![The Backline home page: pick your instrument on a stage](docs/images/home.png)

## The problem

Plenty of people learning drums, bass, guitar or keys have nobody to play with. In [Fender's 2018 survey](https://www.fender.com/newsroom/271667-guitar-isn-t-dead-research-shows-learning-to-play-helps-us-live-better-lives/) of 500 beginning and aspiring guitar players, 46% wanted to make music with others. A backing track usually can't give you a song in the mood you want, or an easier part when you ask.

With Backline you describe a mood, four musicians write a song, and the one who plays your instrument leaves that part to you, with the tab on screen. You can slow it down, repeat a section, or ask that musician for an easier version.

## Why it's a set of websites

Real musicians are separate people with their own taste, and they belong to nobody's app. So each one here is a complete agentic website at its own address, with its own agent, page, sound and terms. Backline's agent has to ask you before calling them, work around what they won't do, and accept a no. Anyone can describe a new musician and get a website for them, or borrow one that somebody else made.

## How it uses the Open Agentic Web

```mermaid
flowchart LR
  you([You]) -->|a mood| leader[Band leader<br>backline-band.pages.dev]
  leader -->|asks first| you
  leader -->|score, as private data| mako[Mako, bass<br>backline-mako.pages.dev]
  leader --> rook[Rook, drums<br>backline-rook.pages.dev]
  leader --> cinder[Cinder, guitar<br>backline-cinder.pages.dev]
  leader --> wren[Wren, keys<br>backline-wren.pages.dev]
  mako -->|checked part, as private data| leader
  rook --> leader
  cinder --> leader
  wren --> leader
```

| What it does | Where to look |
|---|---|
| Six agentic websites, each with its own manifest, agent network and the challenge's runtime, unchanged | `dist/*/agent-manifest.json`, `dist/*/*.network.json`, `kit/runtime/` |
| The band has four seats, and each seat is a **link slot**. Any website that plays Backline's part format can be linked into one | `link_slots` in `template/room/network.hocon`, `dist/room/links.json` |
| The song travels as **`sly_data`**: `score` goes out, and only that musician's part comes back. No model has to copy notes from one agent to another | `allow` in `template/room/network.hocon` and `template/musician/network.hocon` |
| **Consent**: the visitor is asked before the band leader calls a musician's website | the runtime's own consent card |
| **Callable by any site**: each musician shares four read-only actions through its **action bridge** | `template/musician/bridge/bridge-actions.js` |
| **Checked twice in code**, for format and fit with the song: by the musician's site when the part is written, and by Backline's when it arrives | `makePart` and `readPart` in `shared/score.js`, `addParts` in `template/room/js/room.js` |
| **Agents are checked on what they say**: if a musician agrees to a change in rehearsal and nothing in the part changed, their site sends it back once | `held` in `template/musician/part-action.js` |
| **Owners set limits that code enforces**: what a musician never plays, and the most it plays in a bar. Backline also refuses to publish a song as an advert if someone in it doesn't allow adverts | `shared/manner.js`, `checkPublish` in `template/room/js/room.js` |

Musicians that visitors make are agentic websites too. They share one server and each has its own path on it (`server/`).

## Try it in two minutes, without a key

1. Open https://backline-band.pages.dev and press an instrument.
2. Open **Iron Chorus**, which the agents wrote, and press Play. Your part is silent and its tab is on screen.
3. Back on the home page, press **Watch a recording of the band writing a song**. It replays a session recorded during development: separate agents planned and wrote one song, each with only its own site's instructions. They ran outside the live site.
4. Under Your musicians, press **Invent a musician** and fill in the lines yourself. They get a website straight away.

To have the band write something new, ask for a song and add an AI key. Google AI Studio has a free plan, and most providers with an OpenAI-style API work. Easier parts, rehearsals and musicians designed for you need a key too. The key stays in your browser.

![Playing bass along with Iron Monsoon, with the tab on screen](docs/images/play-along.png)

![A rehearsal: what the musicians asked each other, and which notes changed](docs/images/rehearsal.png)

## What has been checked

- Every website's files, runtime, permissions and bridge, the song checks and the hosting server have automated tests. Run them with `npm test`.
- The challenge's conformance check passes, including on the live site.
- The live site has written a new song with a real AI model, on a visitor's own key. You can load and play it.
- A beginner guitarist has played along with it. When he practises a song now, he wrote, he doesn't "pay any regards to what ever else is going on in the song".
- The "together" score, which measures timing and not quality, puts the ready-made songs above the same songs with copied, repeated or shifted parts.

Results, commands and known limits are in [docs/evidence.md](docs/evidence.md).

## Use a musician on your own website

No AI key is needed for this, because your page brings the notes and Mako's website checks them:

```js
const MAKO = "https://backline-mako.pages.dev/";
const { ActionBridgeClient } = await import(MAKO + "runtime/action-transport.js");
const mako = new ActionBridgeClient(MAKO + "bridge/action-bridge.html");
await mako.connect();
const me = await mako.request("execute", { name: "about_me", args: {}, slyData: {}, requestId: crypto.randomUUID() });
```

[examples/another-website](examples/another-website/index.html) is a complete page that also sends Mako a song and a part. To have Mako's agent write the part, add `https://backline-mako.pages.dev/mako_bass` to your agent's tools and allow `score` downstream and `bass_part` back, as `template/room/network.hocon` does.

## Tools anyone can reuse

- [**Pacer**](https://github.com/Karthwox/pacer-llm) lets a site with several agents run on a free AI plan, by spacing requests out and retrying the ones that are refused. For anyone whose agents hit "too many requests".
- [**Understudy**](https://github.com/Karthwox/understudy-llm) is a stand-in AI model that follows a script. For anyone who wants to test agents for free and get the same result every time.
- `tools/new-musician.mjs` makes a complete website for a musician of your own, to host anywhere.

Pacer and Understudy work with any agents that use an OpenAI-style chat API. None of the three has dependencies.

## Run it yourself

You need Node 22 or later.

    node start.mjs                  # the six sites, at http://127.0.0.1:8080
    node start.mjs --understudy     # the same, with a stand-in model, so no key is needed
    npm test                        # the tests
    node build.mjs                  # rebuild dist/

`dist/` is the build for your own computer, so its links point to localhost. `tools/publish.mjs` builds the online version with the real addresses. The [guide](docs/guide.md) covers every feature, hosting and publishing.

## Credits

Made by [Karthwox](https://github.com/Karthwox), who plays bass in a six-piece band, with AI help from Claude. It runs on the reference runtime from [cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web) (Apache-2.0), kept in `kit/`. Licensed under Apache-2.0.
