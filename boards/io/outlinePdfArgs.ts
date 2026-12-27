/**
 * Outline the final, shaped glyphs. CMYK conversion shares the same pass.
 *
 * RGB, not LeaveColorUnchanged: left unchanged, Ghostscript wrote each
 * picture's colour profile (Chromium tags every PNG and JPEG with one) as
 * an empty stream, and Preview and print shops drew nothing there. Pictures
 * stay lossless (Flate): by default they were re-saved as JPEG.
 */
export const outlinePdfArgs = (cmyk: boolean): string[] => [
  "-q",
  "-dNOPAUSE",
  "-dBATCH",
  "-dSAFER",
  "-sDEVICE=pdfwrite",
  ...(cmyk
    ? [
        "-dPDFSETTINGS=/prepress",
        "-sColorConversionStrategy=CMYK",
        "-sProcessColorModel=DeviceCMYK",
      ]
    : ["-sColorConversionStrategy=RGB"]),
  "-dAutoFilterColorImages=false",
  "-sColorImageFilter=FlateEncode",
  "-dAutoFilterGrayImages=false",
  "-sGrayImageFilter=FlateEncode",
  "-dNoOutputFonts",
  "-dAutoRotatePages=/None",
  "-sOutputFile=out.pdf",
  "in.pdf",
];
