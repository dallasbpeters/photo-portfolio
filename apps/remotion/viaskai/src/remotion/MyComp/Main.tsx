import {  loadFont } from "@remotion/google-fonts/Inter";
import {
  AbsoluteFill,
} from "remotion";
import { Film } from "./Film";

loadFont("normal", {
  subsets: ["latin"],
  weights: ["400", "700"],
});
export const Main = () => {



  return (
    <AbsoluteFill className="bg-white">
      <Film />
    </AbsoluteFill>
  );
};
