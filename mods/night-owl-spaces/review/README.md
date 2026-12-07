# Desk nook — native Herdr review

`sidebar.png` shows the real, full sidebar. `desk-nook.png` shows the new
bottom artwork and original footer. `comparison.png` places the previous
subway sidebar beside the new desk nook. Captures are review artifacts,
not images used by the renderer.

## Reference adaptation

The new supplied reference replaces the subway with a seated headphone-wearing
character, laptop, mug, books, plant, fox portrait, shelf, neon PIXEL HQ sign and
trailing ivy. The follow-up close-up guides the black hair, purple headphones
and hoodie, articulated desk lamp, larger sloping laptop, compact wooden
desk, broad plant fronds and warm arcade cube. The train survives only as a
small sign/laptop/hoodie motif. The scene now uses a single aspect-preserving
scale, with a roughly 220px centered desk instead of a sidebar-wide counter.
The books move to the shelf so the desk objects fit without squeezing the figure.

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

98 JavaScript tests pass. The replacement tests remove obsolete
train, tunnel, arch and platform checks in favor of desk composition, floor,
responsive geometry, fixed aspect ratio and element-budget checks.

Herdr's Spaces mod check passes. Actual captures were inspected at 300px,
365px and 480px, plus the collapsed 44px rail. The nook stays above the footer
and outside navigation scrolling, and hides when collapsed. The installed
layout was restored byte-for-byte after these checks. Callback behavior is
covered by tests; no desktop pointer automation was performed.

At 365px the nook uses 515 native elements and two opacity loops, compared
with the previous station's 895 elements and four loops. Counts range from
447 elements at 220px to 565 at 480px; a 600-element budget is enforced.
These counts are not an FPS or CPU benchmark.

Herdr still reports its existing reload warning about stranded asynchronous
tasks. Inspected final frames have no render-error overlay; long-running
stability has not been benchmarked.
