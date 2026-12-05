import { Stage } from "../render/stage";
import { $ } from "./utils";

export const glass = $("glass"), layer = $("layer"), fx = $("fx"), hud = $("hud");
export const starsEl = $("stars"), lvNum = $("lvNum"), banner = $("banner");
export const startScreen = $("startScreen"), endScreen = $("endScreen");
export const muteBtn = $("mute"), flora = $("flora");
export const stage = new Stage($("stage") as HTMLCanvasElement);
