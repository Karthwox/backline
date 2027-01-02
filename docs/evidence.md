# What has been checked

Last updated 2 January 2027. Each row says how to repeat it.

| Check | Result | Repeat it |
|---|---|---|
| The challenge's conformance check, live site | PASS on 1 January 2027, without an AI key. It asked before contacting a partner (P5) and the key went only to the model router (P6) | In a clone of [agentic-web](https://github.com/cognizant-ai-labs/agentic-web): `node conformance/check_site.mjs https://backline-band.pages.dev` |
| The same check on the home site and Mako, on a computer | PASS for both on 2 January 2027, with the check's scripted model | Run `node start.mjs`, then `node conformance/check_site.mjs http://127.0.0.1:8080 --local-site --scripted-only` |
| A new song on the live site, with a real AI model | On 2 January 2027 the live site was set to Google's gemini-3.5-flash-lite, on the visitor's own key. Asked for "Hip hop with a lazy piano and a fat kick", the band leader planned Lazy Afternoon and four musicians wrote their parts, each from its own website. The parts fit 96% together | Load [lazy-afternoon.json](lazy-afternoon.json) in Settings, under Your rooms, to hear it. It names the website each part came from |
| Automated tests | 60 of 60 pass | `npm test` |
| The "together" score | Real songs average 94. The same songs with every part copied from the groove get 80, one bar repeated gets 60, and parts shifted in time get 59 | `node tools/test-score.mjs` |
| A website outside Backline uses Mako | It reads what Mako shares, sends a song and a part it wrote itself, and has the part checked by Mako's site. A bad part is refused with a reason. No AI model is involved | Serve `examples/another-website` from any address and press the button |

## What the tests cover

- **Websites** (`test/sites.test.mjs`): all six publish an agent network, a manifest and the challenge's runtime, byte for byte. Only the score and the parts cross between sites as private data. No AI key is in any of Backline's own files.
- **Musicians** (`test/musicians.test.mjs`): each musician lets any website send a song and a part, checks it and hands it back as private data. A part that doesn't fit the song is refused. A musician who agrees to a change but sends the same notes gets the part back.
- **Limits** (`test/limits.test.mjs`): a musician set to never play fills gets the part back once. If the second try still has fills, the site takes them out. `test/never.test.mjs` writes thousands of random parts and checks that nothing on a "never" list is heard, including in the joins between sections.
- **Music** (`test/music.test.mjs`): the ready-made songs, the score, broken files and MIDI.
- **Tab** (`test/tab.test.mjs`): every fret for bass and guitar in the ready-made songs is the note the band plays, and every chord has a shape one hand can hold. On screen, all 2,018 notes in those songs matched too.
- **Server** (`test/server.test.mjs`): making, editing and deleting musicians, the private edit key, retired addresses and the hourly limit. Two people who pick the same name at the same moment each get their own musician.

These tests call the musicians' actions directly. The path through the browser's action bridge is checked by `examples/another-website` and by the conformance check.

The full output of the conformance check is in [conformance.txt](conformance.txt).

## Who has tried it

One learner so far, on 2 January 2027: a beginner guitarist who has played for about six weeks. He is a friend of the developer, so allow for that.

- He played along with a song on the live site, and said he didn't get stuck anywhere.
- Asked how it differs from how he practises now, he wrote: "you're just learning the instrument that you have play and don't pay any regards to what ever else is going on in the song".
- Asked if he would use it again that week, he wrote: "Yea definitely".

He used the version from before the guitar tab was corrected that evening. It showed one note of each chord, and the moving line ran slightly ahead. He didn't report either, so a beginner may not notice when a tab is wrong. That is why the tab now has tests of its own.

## Where the songs came from

Separate Claude Haiku agents planned and played five of the seven ready-made songs: Rain on the Last Train, Groove Shake Party, Iron Chorus, Holes You Can Dance Through and Low Hum Crawl. Each agent was given only its own site's instructions and tools, and nobody edited the notes. Those runs were recorded, so the songs and the "Watch a recording" session play without a key. The agents ran outside the live site. The other two, Iron Monsoon and Mango Season, were written by Claude while Backline was being built.

## Known limits

- The score measures how well parts fit in time. It can't tell if a song is good, and it is weak at one thing: bass and guitar borrowed from a different song still average 90.
- Strummed guitar chords are shown as a shape you can hold: the same chord over the same low note, though the recording may stack the upper notes in another order.
- Backline can't hear you play, so it doesn't judge your playing.
- A musician's likes and dislikes, written in the owner's words, guide the agent but aren't checked. Only the "never" list and how much they play are checked in code. Too many notes get trimmed. A musician who should play a lot is asked once for more, but the site can't invent notes. Backline's own five musicians don't have those two set.
- "Always allow" skips the question from then on. It is remembered by website address. Musicians that visitors make share one server, so "Always allow" for one of them covers the others.
- Opening a room, or the list of musicians to borrow, reads the public details of musicians other people made. Their agents still aren't called until you say yes.
- Small models cut corners. Lazy Afternoon came out with two sections when the band leader is told to write three or four, so the site now asks again if a plan has fewer than three.
- One new song takes about 18 AI requests, close to what a free plan allows in a minute, so it can pause and carry on.
