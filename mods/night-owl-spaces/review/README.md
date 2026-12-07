# Desk nook — native Herdr review

`sidebar.png` shows the real, full sidebar. `desk-nook.png` shows the new
bottom artwork and original footer. `comparison.png` places the previous
lower-ceiling desk beside the taller room. Captures are review artifacts,
not images used by the renderer.

## Reference adaptation

The latest supplied reference guides a shallower composition with a purple-capped,
headphone-wearing character, plain zip hoodie, smaller sloping laptop, articulated
lamp, mug, beige plant pot, fox portrait, shelf, neon sign and trailing ivy.
The arcade cube is removed; upright books and a small plant share the shelf.

The desk is 216px wide on a 365px reference canvas. Its six-point wooden apron,
equally thick black underframe and four substantial black legs are distinct layers.
The front pair is seven points wide and the rear pair six points wide. A raised masonry
plinth behind the table hides the seated lower body and contrasts with its legs.
These positions and colors are protected by behavioral geometry tests.
The composition uses one scale for both axes. At 365px the room is now 168px
high instead of 131px: the extra space is ceiling masonry above the scene,
not vertical or horizontal stretching of the furniture and character.

The composition is implemented with native rectangles and merged letter runs.
Silhouettes, leaf shapes and lighting are deliberately simpler than the
reference; stepped translucent lamp light replaces continuous bloom/gradients.
The neon outline stays steady. Only laptop glow and mug steam animate.

## Preserved

- The upper panoramic office, moving clouds, blinking windows and live state.
- Full-width masonry and the main application background `#011627`.
- Navigation labels, row geometry, folding, selection, callbacks and scrolling.
- Original Settings and Add Machine controls, outside the artwork.
- Retained native artwork views, independent of navigation refreshes.

## Validation

100 JavaScript tests pass. The replacement tests remove obsolete
train, tunnel, arch and platform checks in favor of desk composition, floor,
responsive geometry, fixed aspect ratio, table-depth, added-ceiling and element-budget checks.

Herdr's Spaces mod check passes. Actual captures were inspected at 300px,
365px and 480px, plus the collapsed 44px rail. The nook stays above the footer
and outside navigation scrolling, and hides when collapsed. The installed
layout was restored byte-for-byte after these checks. Callback behavior is
covered by tests; no desktop pointer automation was performed. The taller ceiling
was additionally checked in the live 365px view.

At 365px the nook uses 467 native elements and two opacity loops, compared
with the previous station's 895 elements and four loops. Counts range from
403 elements at 220px to 528 at 480px; a 550-element budget is enforced.
These counts are not an FPS or CPU benchmark.

Herdr still reports its existing reload warning about stranded asynchronous
tasks. Inspected final frames have no render-error overlay; long-running
stability has not been benchmarked.
