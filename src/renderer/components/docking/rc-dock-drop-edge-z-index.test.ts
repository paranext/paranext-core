import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/** The value of `property` in the first CSS/Less rule whose selector is exactly `selector`. */
function declaredIn(source: string, selector: string, property: string): string | undefined {
  const rule = source.split('}').find((block) => block.split('{')[0].trim() === selector);
  return rule?.match(new RegExp(`${property}\\s*:\\s*([^;]+);`))?.[1].trim();
}

describe("the center join target's z-index", () => {
  it("copies rc-dock's edge-split layer z-index, which the target must paint above", () => {
    const rcDockPanelLess = readFileSync(
      path.resolve(__dirname, '../../../../node_modules/rc-dock/style/panel.less'),
      'utf8',
    );
    const zoneScss = readFileSync(
      path.join(__dirname, 'tab-group-join-drop-zone.component.scss'),
      'utf8',
    );
    const rcDockValue = declaredIn(rcDockPanelLess, '.dock-drop-edge', 'z-index');
    const ourCopy = zoneScss.match(/\$rc-dock-drop-edge-z-index:\s*([^;]+);/)?.[1].trim();

    expect(rcDockValue).toBeDefined();
    // On a mismatch, update `$rc-dock-drop-edge-z-index` in tab-group-join-drop-zone.component.scss
    // (see the rc-dock upgrade checklist in this folder's README.md).
    expect({ $rcDockDropEdgeZIndex: ourCopy }).toEqual({ $rcDockDropEdgeZIndex: rcDockValue });
  });
});
