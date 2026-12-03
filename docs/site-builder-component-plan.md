# Site builder component plan

Fix placement and Framer loading first. Then deliver one complete authoring workflow for native canvas components. A designer should be able to drop an accordion onto a page, open its main component, select the header in Closed, and set Click → Open. Selecting Close in Open should take that instance back to Closed. A second accordion on the page should keep its own state.

## What the merges delivered

Reviewed local main at `9eafe24` and the seven newer commits available on `origin/main`, through PR #64 at `06c0d74`. The live GitHub head could not be independently verified.

| Merge | What landed | Consequence for this work |
| --- | --- | --- |
| #36–37 | Page-native site components, linked instances, overrides, stateful groups and page interactions | Reuse their side-by-side variant view and inspector conventions. Their children are page elements with page IDs. |
| #39 | Pasted Framer modules render in an iframe and report property controls | Tests check generated markup and simulate a message. A passing test can coexist with a module that never mounts. |
| #40–42 | Hover variants, per-variant canvas property edits, nested navbar links, and motion states for canvas components | The page edits properties on a placed copy. The canvas master stores pose changes by stable layer ID. The transition has no field identifying the child that triggers it. |
| #43 | Releasing a move or resize outside the original handle ends the gesture | This handles movement after placement. Dragging a tile from Insert uses a separate HTML drop handler. |
| #46 | Placed canvas copies pick up the kit component’s current motion and play it | The refresh copies motion only. Newly added master layers and changed artwork need an explicit merge with instance overrides. |
| #61, #63, #64 | In-place text editing, breakpoint-specific sizes and stacks, and a same-origin browser preview | Regression tests should exercise the active breakpoint and the current preview. The preview URL requests HTML from the originating editor tab. |

## 1. Fix disappearing placements and stuck gestures

**Reproduced in the save path.** A valid-sized text layer with an omitted `thumbUrl` passes `cleanComponentLayers` in the kit API. On insertion, `cleanPageDesign` retains the canvas element and its box but drops the component snapshot. The frame save preserves that empty layer, and the renderer returns nothing. The same input with `thumbUrl: null` retains the artwork through both cleaners. This proves one way to get an invisible layer. The affected kit item from the reported drag has yet to be identified.

1. Share layer normalization between kit reads/writes and page snapshots. Normalize missing nullable fields on older data, retain bounds on dimensions and payload size, and reject an unusable insertion before selecting or saving it. Give an already-empty layer a visible recovery action to choose its source again.
2. Track four observations in a Chromium regression test using a canvas tile from the kit list. Did the sheet accept the drop? Does the element retain its artwork? Is its rendered box visible under the pointer? Does the same ID and artwork survive save and reopen? The current scaled-drop test uses a styled Button. The canvas test clicks a tile with a fully populated fixture.
3. Fix placement against the active layout. The drop handler calculates coordinates on the displayed sheet, while `usePageCanvas.add` computes and stores the base desktop box. Store a corresponding tablet/phone override when placing there. Only show an accepted drop over a usable sheet. Exercise zoom, scroll and a grid cell as well as free placement.
4. Reproduce “stuck” separately on an already-placed component. Free layout has move/resize handles and pointer-release cleanup. Grid layout renders a selection button and has no equivalent stage move handler. Expose grid repositioning by cell, and verify a free drag ends after release outside, capture loss, cancellation or window blur. The next pointer move must leave the component in place.

**First PR acceptance:** Drop a canvas tile at desktop and phone widths, release, move it again, save and reopen. The artwork remains visible, the position matches the intended point or grid cell, and only one instance exists. Include the omitted-field fixture and the reported component when available.

Code: `api/_lib/brandComponents.ts`, `config/reviewCanvasComponent.ts`, `src/boards/pages/pageLibraryDrag.ts`, `usePageCanvas.ts` and `PageCanvasStage.tsx` under `src/boards/pages/`.

## 2. Make Woodblock Accordion the Framer loading test

The parser accepts the supplied URL, preserves its pinned revision and identifies the component as WoodblockAccordion. The iframe imports the module, React, and React DOM at runtime. Its import map also points to an unpinned build of unframer. It posts controls before React has successfully rendered. An import failure shows a generic iframe message, while the inspector can keep waiting. The remote module body and its first failing dependency could not be verified in this environment. [Woodblock Accordion module](https://framer.com/m/WoodblockAccordion-oHDo8nQvW04i.js@H1xYD9knMUuN2xrbLXoB)

1. Run that exact revision in the builder iframe. Record its redirect, response type, first failed import or missing export, and any React render error. Distinguish an import failure from a successful mount with zero layout size.
2. Fix the first observed failure and pin the verified runtime combination. Keep the iframe isolated. Have each frame report loading, mounted or failed to its owning layer, including a retry action and the failed stage. Treat the controls message and a successful mount as separate events.
3. Add a deterministic browser fixture that actually imports, mounts, advertises a control and responds to a click. Exercise failure and retry as well. Use the real Woodblock revision for an integration check in the builder, browser preview and exported HTML. Acceptance requires seeing the accordion open and close.

The supplied hosted preview reached its shell, then displayed “The page builder didn't answer.” PR #64 uses a same-origin BroadcastChannel and an ID belonging to the open builder. A fresh browser session with only the preview link cannot reconstruct the page. Test Woodblock from the original editor session or from an exported HTML fixture. This timeout happens before any component loads.

Code: `config/framerComponent.ts`, `src/components/review/FramerFrame.tsx`, `src/boards/pages/PageFramerFields.tsx`, `PageBrowserPreview.tsx` and `public/page-preview.html`.

## 3. Edit the canvas master from the page

Double-click and **Edit main component** should resolve the placed canvas component’s kit ID and component ID, load the current master, and open the existing canvas component editor. Today the page’s opener recognizes stateful page groups or editable text. The canvas inspector writes text, color and image changes into the page copy.

Keep placement and exposed property overrides on the instance. On master save, refresh the component definition and reapply overrides by stable layer/property ID. Preserve legacy page copies when the kit is unavailable and keep published output self-contained. Return to the same page, breakpoint and selection. Verify that Cancel leaves both copies intact, and that adding a master layer updates two instances while preserving different labels.

Code: `PageCanvasEditor.tsx`, `PageCanvasMenu.tsx`, `PageCanvasPropFields.tsx` and `liveComponentMotion.ts` under `src/boards/pages/`, plus `src/boards/components/ComponentEditorHost.tsx`. The host currently looks up the master in a component store, so opening from a cold page must hydrate that store or pass the resolved definition.

## 4. Wire a child layer to another variant

Extend the native canvas component’s existing states and stable layer IDs. The current editor edits transition zero, the renderer plays transition zero, and pointer events for click/hover motion are directed to the instance host. Adding more state names alone cannot produce the accordion.

- **Authoring.** Show named variants with an initial variant. Select a child on the artboard or in Layers. In its Interactions section, the source is already selected. Choose Click and a destination variant by name. Support multiple outgoing rules from different children in the same variant, editing and removing each rule, and a whole-component trigger when desired.
- **Storage.** Persist source variant ID, optional source layer ID, event and destination variant ID alongside timing/easing. Preserve existing whole-component click toggles, hover, load, in-view and loop playback when reading older motion. Clean dangling rules after a layer or variant is removed. Retain existing shared layers and pose overrides. Add variant-specific visibility so hidden actions cannot intercept a click or take keyboard focus.
- **Playback.** Resolve a rule within the active instance and variant. Give actionable child layers semantic keyboard and pointer activation. Apply the destination state before handling the next event. Use the same transition logic for component preview, board instances, page preview and static site output. Reduced motion should still change the state.
- **Acceptance.** Place two accordions. In the first, click its header to open it, then its close control to collapse it. Clicking the background does nothing and the second instance stays closed. Repeat by keyboard, after save/reopen and in exported HTML. Add a third variant reached by a different child to prove the implementation can branch. Keep a legacy looping component in the fixture to catch playback regressions.

Code: `config/componentMotion.ts`, `src/boards/creative/components/useMotionStates.ts`, `MotionStatesBar.tsx`, `src/boards/components/InstanceView.tsx`, `instanceMotion.ts` and `src/sites/siteDocument.ts`. Existing page-group triggers and page-wide rules use different IDs and scopes. Reuse their interaction vocabulary and UI patterns while keeping canvas rules on their shared component definition. [Framer’s component interaction model](https://www.framer.com/academy/lessons/framer-animations-component-interactions)

## Verification from this review

Fourteen existing model and frame-markup assertions passed under Node on the local checkout. Direct model checks reproduced the blank canvas snapshot and first-transition playback. The Chromium test runner could not bind its local server in this environment. Browser gesture behavior and a successful Woodblock mount remain acceptance checks for implementation.
