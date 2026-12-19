// Mutable-surface detection for the mutation gates: a file only belongs in
// a Stryker run when it has statements the mutators can touch. Pure re-export
// barrels (index.ts) emit runtime code but instrument 0 mutants - the diff
// gate must skip them or Stryker's dry run exits "No tests were executed".
import { readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

/** True when the module has at least one non-import/export statement. */
export function hasMutableStatements(source, fileName = 'module.ts') {
  const sf = ts.createSourceFile(
    fileName,
    source,
    ts.ScriptTarget.ESNext,
    true,
    fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  return sf.statements.some(
    (node) =>
      !ts.isImportDeclaration(node) &&
      !ts.isImportEqualsDeclaration(node) &&
      !ts.isExportDeclaration(node),
  );
}

/** File-level wrapper; unreadable files stay in scope (fail open). */
export function emitsMutableCode(workspaceRoot, rel) {
  let source;
  try {
    source = readFileSync(path.join(workspaceRoot, rel), 'utf8');
  } catch {
    return true;
  }
  return hasMutableStatements(source, rel);
}
