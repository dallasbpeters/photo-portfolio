/**
 * The Rive player, loaded from its CDN the first time a page shows a Rive
 * file, so the pages without one never download it. The same version plays
 * the files on the viaskai site.
 */

const VERSION = "2.61.0";
const SCRIPT = `https://cdn.jsdelivr.net/npm/@rive-app/canvas@${VERSION}/rive.js`;

interface RiveColor {
  rgba: (r: number, g: number, b: number, a: number) => void;
}

export interface RivePlayer {
  cleanup: () => void;
  contents?: {
    artboards?: { name: string; stateMachines?: { name: string }[] }[];
  };
  pause: () => void;
  play: () => void;
  resizeDrawingSurfaceToCanvas: () => void;
  viewModelInstance?: {
    color: (path: string) => RiveColor | null;
  } | null;
}

interface RiveOptions {
  artboard?: string;
  autoBind?: boolean;
  autoplay: boolean;
  buffer: ArrayBuffer;
  canvas: HTMLCanvasElement;
  layout?: unknown;
  onLoad?: () => void;
  onLoadError?: () => void;
  stateMachine?: string;
}

export interface RiveRuntime {
  Alignment: { Center: unknown };
  Fit: { Contain: unknown };
  Layout: new (options: { alignment: unknown; fit: unknown }) => unknown;
  Rive: new (options: RiveOptions) => RivePlayer;
}

const loaded = () => (window as unknown as { rive?: RiveRuntime }).rive;

let runtime: Promise<RiveRuntime> | null = null;

export const loadRive = (): Promise<RiveRuntime> => {
  const ready = loaded();
  if (ready) {
    return Promise.resolve(ready);
  }
  runtime ??= new Promise<RiveRuntime>((resolve, reject) => {
    const tag = document.createElement("script");
    tag.src = SCRIPT;
    tag.async = true;
    tag.onload = () => {
      const rive = loaded();
      if (rive) {
        resolve(rive);
      } else {
        reject(new Error("The Rive player didn't start."));
      }
    };
    tag.onerror = () => {
      // The next file on the page may try again.
      runtime = null;
      tag.remove();
      reject(new Error("The Rive player didn't load."));
    };
    document.head.append(tag);
  });
  return runtime;
};

const files = new Map<string, Promise<ArrayBuffer>>();

/** Each file is fetched once; every player that shows it shares the bytes. */
export const loadRiveFile = (url: string): Promise<ArrayBuffer> => {
  const had = files.get(url);
  if (had) {
    return had;
  }
  const file = fetch(url).then((response) => {
    if (!response.ok) {
      throw new Error("The Rive file didn't load.");
    }
    return response.arrayBuffer();
  });
  files.set(url, file);
  file.catch(() => files.delete(url));
  return file;
};

/** The state machine to run: the one asked for, "Main", or the first. */
export const stateMachineOf = (
  contents: RivePlayer["contents"],
  artboard: string,
  wanted = ""
): string | null => {
  const board = contents?.artboards?.find((a) => a.name === artboard);
  if (!board) {
    return null;
  }
  const names = (board.stateMachines ?? []).map((m) => m.name);
  return (
    [wanted, "Main"].find((name) => names.includes(name)) ?? names[0] ?? ""
  );
};

const HEX_PAIR = /[0-9a-f]{2}/gi;

/** Writes a color into the file, where it has a property of that name. */
export const setRiveColor = (
  player: RivePlayer,
  names: string[],
  hex: string
) => {
  const [r = 0, g = 0, b = 0] = (hex.match(HEX_PAIR) ?? []).map((pair) =>
    Number.parseInt(pair, 16)
  );
  for (const path of names.flatMap((name) => [name, `theme/${name}`])) {
    try {
      player.viewModelInstance?.color(path)?.rgba(r, g, b, 255);
    } catch {
      // The file has no such property, and plays in its own color.
    }
  }
};
