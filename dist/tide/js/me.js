// This musician. What the owner can edit is in ../musician.json, read each time.
import { cleanCard } from "./card.js";
export const ME = {"name":"Tide","role":"bass","site":"http://localhost:8086/"};
let edited = null, kept = null;
export const preview = (c) => (edited = c);
export const card = async () => edited || (kept ||= cleanCard(await (await fetch(new URL("../musician.json", import.meta.url), { cache: "no-store" })).json()));
