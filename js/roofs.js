/* Roof silhouettes. One source of truth shared by two callers:
   - buildings.js paints the roof row by row from halfWidth();
   - layout.js uses surfaceRow() to stand each chimney on the slope instead of floating beside it.
   Rows are counted from the apex (row 0) down to the eaves (row roofHeight - 1). */
Town.roofs = (() => {
  const HANG = 5;            // the eaves overhang the walls by this many pixels
  const STAIR_STEPS = 4;     // steps on a stepped gable
  const CHIMNEY_STYLES = ['gable', 'hip', 'stepped'];   // cone and flat roofs have nowhere to put one

  /** Half the roof's width on a given row. `style` is 'gable' | 'hip' | 'cone' | 'stepped'. */
  function halfWidth(style, wallWidth, roofHeight, row) {
    const eave = wallWidth / 2 + HANG;
    const t = row / roofHeight;
    switch (style) {
      case 'hip': return Math.round(eave * (0.55 + 0.45 * t));
      case 'cone': return Math.round(eave * (0.05 + 0.95 * t));
      case 'stepped': return Math.round(eave * (0.3 + 0.7 * (Math.floor(t * STAIR_STEPS) + 1) / STAIR_STEPS));
      default: return Math.round(eave * (0.4 + 0.6 * t));
    }
  }

  /** The first row wide enough to reach `dx` pixels from the centre line: where the roof surface is at that x. */
  function surfaceRow(style, wallWidth, roofHeight, dx) {
    for (let row = 0; row < roofHeight; row++) {
      if (halfWidth(style, wallWidth, roofHeight, row) >= Math.abs(dx)) return row;
    }
    return roofHeight - 1;
  }

  const hasChimney = style => CHIMNEY_STYLES.includes(style);

  /** Screen y of a roof row. `wallTop` is the y of the top of the walls; the eaves tuck 3px below it. */
  const rowY = (wallTop, roofHeight, row) => wallTop - roofHeight + row + 3;

  return { HANG, halfWidth, surfaceRow, hasChimney, rowY };
})();
