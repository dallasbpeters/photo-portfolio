import {
  AUDIO_REFUSAL,
  isAudioUploadType,
  SOUND_UPLOAD_PREFIX,
  uploadTypeOf,
} from "../../../config/uploads.js";
import { apiBase, authStorage } from "../../services/portfolioService";
import { sessionProblem, uploadFailure } from "../../services/uploadSession";

/**
 * A sound track for a brand kit, sent straight to blob storage under
 * brand-sounds/ (the only place the upload handler takes audio). Multipart,
 * as a clip is: a WAV runs to tens of megabytes.
 */
export const uploadSound = async (
  file: File,
  kitId: string,
  onProgress?: (percent: number) => void
): Promise<{ url: string }> => {
  const type = uploadTypeOf(file);
  if (!isAudioUploadType(type)) {
    throw new Error(`"${file.name}" isn't a sound track. ${AUDIO_REFUSAL}.`);
  }
  const token = authStorage.getToken();
  const problem = sessionProblem(token);
  if (problem) {
    throw new Error(problem);
  }
  const { upload } = await import("@vercel/blob/client");
  try {
    const blob = await upload(
      `${SOUND_UPLOAD_PREFIX}/${kitId}/${file.name || "track"}`,
      file,
      {
        access: "public",
        clientPayload: token ?? "",
        contentType: type,
        handleUploadUrl: `${apiBase()}/api/upload`,
        multipart: true,
        onUploadProgress: onProgress
          ? ({ percentage }) => onProgress(Math.round(percentage))
          : undefined,
      }
    );
    return { url: blob.url };
  } catch (err) {
    throw uploadFailure(err);
  }
};
