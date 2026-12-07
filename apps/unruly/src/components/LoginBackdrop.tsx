"use client";
import { ChromaFlow, ImageTexture, Shader, SolidColor } from "shaders/react";

/**
 * "Gleaming Nimbus", from the Shaders editor (saved shader 4755949), as the
 * sign-in page's background: a dig site at golden hour, with a second
 * picture showing through where ChromaFlow moves. The pictures are the
 * app's own copies (public/shaders), not shaders.com's. In the editor the
 * pictures sit in a fixed 1924×1080 frame; here they cover the page at any
 * size, so a wide or tall window shows no bars.
 */

export function LoginBackdrop() {
  return (
    <Shader aria-hidden className="sign-in__backdrop">
      <ChromaFlow id="idmxdp89fhl6c3tv0gt" />
      <SolidColor color="#140f0f" />
      <ImageTexture objectFit="cover" url="/shaders/dpodG3pslLUj.jpg" />
      <ImageTexture
        maskSource="idmxdp89fhl6c3tv0gt"
        objectFit="cover"
        url="/shaders/knE0yAU-aWsZ.jpg"
      />
    </Shader>
  );
}
