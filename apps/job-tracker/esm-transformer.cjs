const ts = require('typescript');

const IMPORT_META_URL = 'require("node:url").pathToFileURL(__filename).href';

function process(sourceText, sourcePath) {
  const { outputText } = ts.transpileModule(
    sourceText.replaceAll('import.meta.url', IMPORT_META_URL),
    {
      fileName: sourcePath.replace(/\.mjs$/, '.js'),
      compilerOptions: {
        allowJs: true,
        esModuleInterop: true,
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ESNext,
      },
    },
  );

  return { code: outputText };
}

module.exports = { process };
