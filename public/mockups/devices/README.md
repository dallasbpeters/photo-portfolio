# Device models for the Mockup Studio

Put one GLB file per device here. The Mockup Studio uses it in place of the
shape it draws in code. A device with no file keeps the drawn shape.

| File          | Device  |
| ------------- | ------- |
| `phone.glb`   | Phone   |
| `tablet.glb`  | Tablet  |
| `laptop.glb`  | Laptop  |
| `monitor.glb` | Monitor |

Each model must:

1. Face the front (+Z, the glTF front), standing upright.
2. Have its screen as its own mesh. Name the mesh, or its material, with
   `screen` or `display` in the name. Its UVs must cover the screen from 0
   to 1. The picture goes there.
3. Be plain GLB, or GLB with Meshopt compression. Draco compression is not
   read.

Optional: a material named with `body`, `frame`, `case`, `housing`,
`chassis` or `shell` takes the Finish color (Black, Silver, Gold, White).

The screen shape the picture is fitted to is set per device in
`src/boards/studio/mockup/settings.ts` (`MOCKUP_KINDS`, `screen`).
