import { RENDERS_FOLDER } from "./trackLinks";

/** The audience videos, by the name each has in its public address. */
const AUDIENCES = {
  "academic-researchers": "AcademicResearchers",
  biostatisticians: "Biostatisticians",
  "clinical-sponsors": "ClinicalSponsors",
  "communications-agencies": "CommunicationsAgencies",
  "medical-writing": "MedicalWriting",
  "regulatory-teams": "RegulatoryTeams",
};

const SHAPES = ["16x9", "9x16"];

/**
 * Every public video file, and the composition it is a render of. Renders of
 * anything else stay private.
 */
export const AUDIENCE_FILES: ReadonlyMap<string, string> = new Map(
  Object.entries(AUDIENCES).flatMap(([name, composition]) =>
    SHAPES.map((shape): [string, string] => [
      `${name}-${shape}.mp4`,
      `${composition}${shape}`,
    ])
  )
);

interface StoredFile {
  pathname: string;
  uploadedAt: Date;
}

/** The newest render behind a public file name, or null when there is none. */
export const newestRender = <T extends StoredFile>(
  files: readonly T[],
  name: string
): T | null => {
  const composition = AUDIENCE_FILES.get(name);
  if (!composition) {
    return null;
  }
  const renders = files.filter(({ pathname }) => {
    const [folder, , file, ...rest] = pathname.split("/");
    return (
      `${folder}/` === RENDERS_FOLDER &&
      file === `${composition}.mp4` &&
      rest.length === 0
    );
  });
  return renders.reduce<T | null>(
    (newest, file) =>
      newest && newest.uploadedAt >= file.uploadedAt ? newest : file,
    null
  );
};
