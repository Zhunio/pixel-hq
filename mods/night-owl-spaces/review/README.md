# Desk nook — native Herdr review

`sidebar.png` shows the real, full sidebar. `desk-nook.png` shows the new
bottom artwork and original footer. `comparison.png` places the previous
previous wall color beside the terminal-matched backdrop. Captures are review artifacts,
not images used by the renderer.

## Reference adaptation

The latest supplied reference guides a shallower composition with a purple-capped,
headphone-wearing character, plain zip hoodie, smaller sloping laptop, articulated
lamp, mug, beige plant pot, fox portrait, shelf, neon sign and trailing ivy.
The arcade cube is removed; upright books and a small plant share the shelf.

The desk is 216px wide on a 365px reference canvas. Its wooden apron,
equally thick authored black underframe and four substantial black legs are distinct layers.
The front pair is seven points wide and the rear pair six points wide. A raised masonry
plinth behind the table hides the seated lower body and contrasts with its legs.
Depth relationships, contrast and proportions are protected by behavioral
geometry tests, not source hashes or exhaustive coordinate snapshots.
Viewport resizing uses one scale for both axes. The workstation's authored
vertical proportions are now 20% taller at the same width, anchored at its feet:
this changes the person, laptop, desk, lamp, mug and plant rather than adding
empty ceiling. Wall decorations retain their proportions; the portrait moves
up slightly to clear the taller lamp. The room remains 168px high at 365px.
The wood and black layers each occupy roughly 7–8 snapped native pixels.

The composition is implemented with native rectangles and merged letter runs.
Silhouettes, leaf shapes and lighting are deliberately simpler than the
reference; stepped translucent lamp light replaces continuous bloom/gradients.
The neon outline stays steady. Only laptop glow and mug steam animate.

## Preserved

- The upper panoramic office, moving clouds, blinking windows and live state.
- Full-width masonry now uses the terminal's `#011627` base behind the office,
  scene, header and footer; brick joints, neon and lamp light remain visible.
- Navigation labels, row geometry, folding, selection, callbacks and scrolling.
- Original Settings and Add Machine controls, outside the artwork.
- Retained native artwork views, independent of navigation refreshes.

## Validation

97 JavaScript tests pass. The replacement tests remove obsolete
train, tunnel, arch and platform checks in favor of desk composition, floor,
responsive geometry, fixed viewport aspect ratio, table-depth, foreground proportions,
added-ceiling and element-budget checks.
Test-only consolidation removes duplicate artwork assertions and source-code
hash locks. Server load, music notes, cooler motion and time-of-day output are
checked through rendered behavior. Six isolated regression probes were caught;
a harmless source-formatting change passed. Runtime artwork is unchanged.

Herdr's Spaces mod check passes. Actual captures were inspected at 300px,
365px and 480px, plus the collapsed 44px rail. The nook stays above the footer
and outside navigation scrolling, and hides when collapsed. The installed
layout was restored byte-for-byte after these checks. Callback behavior is
covered by tests; no desktop pointer automation was performed. The taller ceiling
was additionally checked in the live 365px view.
The terminal-matched ceiling pixel was verified as RGB `(1, 22, 39)`, exactly
`#011627`. The background update passed native checks for all three affected mods.

At 365px the nook uses 467 native elements and two opacity loops, compared
with the previous station's 895 elements and four loops. Counts range from
403 elements at 220px to 528 at 480px; a 550-element budget is enforced.
These counts are not an FPS or CPU benchmark.

Herdr still reports its existing reload warning about stranded asynchronous
tasks. Inspected final frames have no render-error overlay; long-running
stability has not been benchmarked.
