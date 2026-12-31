// This page's actions, loaded through agent-manifest.json. On this page everything plays on this page.
import { aboutMe, hear, play, keep, showcase } from "./part-action.js";
import { Page } from "./js/page.js";
export function registerActions(actions) { actions.register(aboutMe); actions.register(hear); actions.register({ ...keep(), effect: "write" }); actions.register({ ...play((part, song) => Page.current?.show(part, song)), effect: "write" }); actions.register(showcase((x, song) => Page.current?.showcase(x, song))); }
