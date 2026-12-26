/**
 * Shared print-page surface styles for document viewers. `PdfViewer`
 * (and through it `ResumePdfViewer`) plus the portfolio's
 * `ResumeDocument` render the same "printed page" language - keep the
 * shared subset here so the surfaces cannot drift.
 */
export const resumePrintPageSx = {
  boxSizing: 'border-box',
  boxShadow: 1,
  fontFamily: 'system-ui, sans-serif',
  fontSize: 13,
  lineHeight: 1.5,
  '@media print': {
    width: '%',
    maxWidth: 'none',
    m: 0,
    border: 0,
    p: 'mm',
    boxShadow: 'none',
    WebkitBoxDecorationBreak: 'clone',
    boxDecorationBreak: 'clone',
  },
} as const;

/** Class marking the element that should be the only printed content. */
export const RESUME_PRINT_CLASS = 'resume-print-page';

/**
 * Print output must contain only the resume page: every element that is not
 * the page, an ancestor of it, or a descendant of it is removed from the
 * printed layout (`:has()` keeps the ancestor chain visible). Render via
 * `@emotion/react` `Global` on any surface that prints a resume document -
 * MUI `GlobalStyles` does not typecheck under React 19 types.
 */
export const resumePrintGlobalStyles = {
  '@media print': {
    // Ancestors of the print page must not contribute layout - app shells
    // commonly carry min-height:100vh, which would print as a blank page.
    [`body *:has(.${RESUME_PRINT_CLASS})`]: {
      display: 'contents',
    },
    // Chrome's parser drops the rule when `:not(:has(...))` leads the
    // selector list - keep it inside a single `:not(:is(...))` instead.
    [`body *:not(:is(.${RESUME_PRINT_CLASS}, .${RESUME_PRINT_CLASS} *, :has(.${RESUME_PRINT_CLASS})))`]:
      {
        display: 'none',
      },
    // Ancestor layout margins still apply to the page element even when
    // the ancestors are `display: contents` (e.g. Stack `spacing` emits a
    // `margin-top` that out-specifies the paper's own `m: 0`). `!important`
    // is required to beat those descendant selectors.
    [`.${RESUME_PRINT_CLASS}`]: {
      margin: ' !important',
    },
  },
} as const;
