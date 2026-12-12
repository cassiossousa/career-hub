// @regression-guard: engine dirs never import ui/ and ui/ never imports fill/
import path from 'node:path';
import {
  isInside,
  listSourceFiles,
  relativeImports,
  resolveSpecifier,
} from '@career-hub/ui/testkit';

const SRC_ROOT = __dirname;
const UI_ROOT = path.join(SRC_ROOT, 'ui');
const FILL_ROOT = path.join(SRC_ROOT, 'fill');
const ENGINE_ROOTS = ['api', 'boards', 'fill', 'messaging'].map((dir) =>
  path.join(SRC_ROOT, dir),
);

function importsInto(root: string, dirs: string[]): string[] {
  return dirs
    .flatMap((dir) => listSourceFiles(dir))
    .flatMap((file) =>
      relativeImports(file)
        .map((specifier) => resolveSpecifier(file, specifier))
        .filter((resolved) => isInside(root, resolved))
        .map((resolved) => `${file} -> ${resolved}`),
    );
}

describe('architecture boundaries', () => {
  it('engine modules never import the UI layer', () => {
    expect(importsInto(UI_ROOT, ENGINE_ROOTS)).toEqual([]);
  });

  it('UI surfaces never import the fill engine', () => {
    expect(importsInto(FILL_ROOT, [UI_ROOT])).toEqual([]);
  });
});
