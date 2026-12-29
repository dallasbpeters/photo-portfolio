// The 3D scenes for the audience videos. Each draws itself at `at` seconds and keeps nothing between frames,
// so a render can jump to any frame.
import * as checking from "./checking.mjs";
import * as study from "./study.mjs";
import * as team from "./team.mjs";
export const SCENES = { ...study, ...checking, ...team };
