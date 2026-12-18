// Emotion inserts rules via CSSOM, so `textContent` stays empty - read the
// rules back through `sheet.cssRules` instead.
function emotionCssText(): string {
  return [...document.querySelectorAll('style')]
    .map((style) => {
      if (!style.sheet) return '';
      try {
        return [...style.sheet.cssRules].map((rule) => rule.cssText).join('\n');
      } catch {
        return '';
      }
    })
    .join('\n');
}

function generatedClassOf(element: Element): string | undefined {
  return [...element.classList].find((name) => name.startsWith('css-'));
}

// Every CSSOM rule line that targets the element's generated Emotion class.
export function cssRulesFor(element: Element): string {
  const cls = generatedClassOf(element);
  if (!cls) return '';
  return emotionCssText()
    .split('\n')
    .filter((line) => line.includes(`.${cls}`))
    .join('\n');
}

// The `@media print` blocks targeting the element, unioned across rules -
// MUI may emit base resets and consumer overrides as separate print rules
// for the same class and the cascade merges them.
export function printCssFor(element: Element): string {
  return cssRulesFor(element)
    .split('@media print')
    .slice(1)
    .map((block) => block.split('@media')[0] ?? '')
    .join('\n');
}
