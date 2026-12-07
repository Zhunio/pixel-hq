# Connected sidebar — native Herdr review

`sidebar.png` is a crop of the real Herdr frame, showing the entire sidebar.
`comparison.png` places the supplied design beside that actual rendering.
`subway.png` is the station detail from the same frame. These are review
captures, not images used by the renderer.

## Preserved

- Office foreground, native animations, live options and local-time sky.
- Navigation row geometry, labels, hierarchy, callbacks and selected highlights.
- Independent workspace scrolling, Settings and Add Machine.
- Main application background `#011627`.

## Intentional differences and limits

- The approved panoramic office is retained, rather than restoring two windows.
- The wall now has full-width courses, including behind the office, header and
  footer, following the later visual feedback rather than the sparse reference.
- Station ivy was removed on request. Detail is concentrated on the engineer
  and the train. Native shading, perspective and silhouettes remain coarser
  than the reference.
- The train is parked. Four native opacity loops animate small eye, laptop,
  headlight and floor-reflection accents; the native loop API has no timed
  enter/hold/depart sequence.
- The station hides in collapsed rails and workspace panels below 300px high
  to prioritize navigation. Otherwise its height is capped at 30% of the panel.

## Validation

98 JavaScript tests and two reporter tests pass. Actual Herdr views were inspected
at 300px, 365px and 480px sidebar widths, with a collapsed rail and a constrained
scroll viewport. The sidebar is restored to 365px with its original footer size.
Interaction callbacks and layout ownership are covered by tests; no pointer
automation was performed on the user's desktop. No quantitative FPS benchmark
was taken.

Static scenery is mounted through retained native child views. This separates
its render work from live navigation refreshes after intermittent Herdr
`interrupted` render errors were observed in the combined view. Final captures
are clean; long-running render stability has not been benchmarked.

The train/tunnel refinement uses one continuous metal body with a straight
perspective roofline, ten inset windows, two door outlines and converging rails.
The ceiling stays dark with two parallel rows of four dim, steady lights, and only three
subdued horizontal sleepers are visible. The engineer remains byte-for-byte
unchanged from the approved connected-sidebar checkpoint.

Arches now use smaller elliptical stone bands with shaded inner rims and
keystones. Pillars retain their footprint but have beveled faces, capitals and
plinths. Hidden brickwork is omitted to offset the added detail: the station
uses 895 native elements, 25 more than the continuous-train checkpoint, with
the same four animated accents. The two parallel light rows are included;
the platform now fills the previously dark triangle up to the diagonal track
boundary. The yellow stripe is removed and replaced by the same floor paving.
