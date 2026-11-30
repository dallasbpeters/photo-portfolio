import { sessionProblem, uploadFailure } from "./uploadSession";

/**
 * An SVG's text put straight into the blob store, for its address. Saving an
 * edit sends only that address to the board: posted in the body, an SVG over
 * a few MB was refused before the handler saw it, so this is what lets a
 * drawing be any size.
 *
 * The token and the upload address come from the caller: importing them from
 * portfolioService made an import loop, and a test that mocks portfolioService
 * with its original module then waited on itself forever.
 */
export const uploadSvgText = async (
  svg: string,
  token: string | null,
  handleUploadUrl: string
): Promise<string> => {
  const problem = sessionProblem(token);
  if (problem) {
    throw new Error(problem);
  }
  const { upload } = await import("@vercel/blob/client");
  try {
    const blob = await upload(
      "boards/svg/edit.svg",
      new Blob([svg], { type: "image/svg+xml" }),
      {
        access: "public",
        clientPayload: token ?? "",
        contentType: "image/svg+xml",
        handleUploadUrl,
      }
    );
    return blob.url;
  } catch (err) {
    throw uploadFailure(err);
  }
};
