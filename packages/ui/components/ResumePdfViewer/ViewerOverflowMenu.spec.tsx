import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { RESUME_MARGIN_SPEC_LABELS } from '../../testkit/ResumePdfViewerFixture';
import { ViewerOverflowMenu } from './ViewerOverflowMenu';

function renderMenu(disabled = false, onReset = jest.fn()) {
  const utils = render(
    <ViewerOverflowMenu
      labels={RESUME_MARGIN_SPEC_LABELS}
      disabled={disabled}
      onReset={onReset}
    />,
  );
  return { ...utils, onReset };
}

function menuButton() {
  // The open modal aria-hides the rest of the document, so the button is
  // only reachable by its stable agent id while the menu is open.
  return document.querySelector(
    '[data-agent-id="viewer-overflow-menu"]',
  ) as HTMLElement;
}

function openMenu() {
  fireEvent.click(menuButton());
  return screen.getByRole('menuitem', { name: 'Reset margins' });
}

describe('ViewerOverflowMenu', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders a closed menu button with the overflow glyph', () => {
    const { container } = renderMenu();

    expect(menuButton()).toHaveAttribute('aria-haspopup', 'menu');
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
    expect(container.querySelector('svg')).not.toBeNull();
    expect(screen.queryByRole('menuitem')).toBeNull();
  });

  it('opens the menu and reports expansion state', () => {
    renderMenu();

    const item = openMenu();

    expect(item).toBeInTheDocument();
    expect(menuButton()).toHaveAttribute('aria-expanded', 'true');
  });

  it('resets margins and closes the menu on item click', () => {
    const { onReset } = renderMenu();
    const item = openMenu();

    fireEvent.click(item);

    expect(onReset).toHaveBeenCalledTimes(1);
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('menuitem')).toBeNull();
  });

  it('marks the reset item disabled without calling onReset', () => {
    const { onReset } = renderMenu(true);
    const item = openMenu();

    expect(item).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(item);
    expect(onReset).not.toHaveBeenCalled();
  });

  it('anchors the menu below the button, right-aligned', () => {
    // jsdom reports zero layout; give the anchor a real rect and the
    // paper a real size so Popover's anchorOrigin/transformOrigin math
    // produces observable coordinates.
    jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      top: 100,
      right: 140,
      bottom: 120,
      width: 40,
      height: 20,
      x: 100,
      y: 100,
      toJSON: () => ({}),
    });
    jest
      .spyOn(HTMLElement.prototype, 'offsetWidth', 'get')
      .mockReturnValue(40);
    jest
      .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
      .mockReturnValue(20);
    renderMenu();
    openMenu();

    const paper = document.querySelector(
      '.MuiPopover-paper',
    ) as HTMLElement;
    const style = paper.getAttribute('style') ?? '';
    // Anchor bottom-right (140,120); paper's top-right corner maps to it,
    // so the 40px-wide paper lands at left 100 and keeps a 40px/0px origin.
    expect(style).toContain('top: 120px');
    expect(style).toContain('left: 100px');
    expect(style).toContain('transform-origin: 40px 0px');
  });
});
