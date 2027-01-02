# Hosting for musicians

When someone creates a musician in Backline, this server gives them a working website at `/name/`. It runs on Cloudflare Workers' free plan. Only each musician's card is stored. The rest is the same for everyone.

## Setting it up

You need a Cloudflare account and Node 22. In this folder:

1. `npx wrangler login` and approve it in the browser.
2. `npx wrangler kv namespace create MUSICIANS`, then paste the id it prints into `wrangler.toml`.

In the folder above:

3. `node tools/publish.mjs`. It puts this server and the six sites online. The first time, Cloudflare may ask you to pick a name for your `workers.dev` address.

Back in this folder:

4. `npx wrangler secret put ADMIN_KEY`, and make up a long password. It is for deleting musicians at `/admin`.

## Rules

- Making a musician returns a private edit link. The server keeps only a scrambled copy of its key, so a lost link can't be recovered.
- One visitor can make about 6 musicians an hour and 15 a day, and about 150 can be made a day in all, which stays inside the free plan. Requests that arrive at the same moment can slip past the count.
- A musician's address is their name and three random characters, so two people who pick the same name never share one.
- Musicians can only be made from the room in `ROOM`.
- `/admin` lists every musician and can delete them, with the admin key.
- The owner of a musician can delete them from Backline's home page or the musician's own page, with the private edit link.
- A deleted musician leaves a note with their name. Their address answers "deleted" from then on and is never given to anyone else, so old songs don't credit someone new.
- If the server is down, Backline offers the website as a download instead.

## The public list

`musicians.json` at the top of this repository holds the approved addresses. The owner of a musician ticks "Public", saves, and opens a request on GitHub. Add the label `approved` to the request (make the label once, under Issues, Labels) and `.github/workflows/list-musician.yml` does the rest. A musician whose owner unticks "Public" disappears from the list straight away.
