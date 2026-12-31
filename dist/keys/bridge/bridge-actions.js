// What other sites may use: hearing a song and getting this musician's part for it. Both only read:
// they work on the song the calling site sent and change nothing here, so every site may call them.
import { aboutMe, hear, play, keep } from "../part-action.js";
const shared = { effect: "read", availability: "bridge", callerOrigins: ["*"] };
export function registerActions(actions) { actions.register({ ...aboutMe, ...shared }); actions.register({ ...hear, ...shared }); actions.register({ ...play(), ...shared }); actions.register({ ...keep(), ...shared }); }
