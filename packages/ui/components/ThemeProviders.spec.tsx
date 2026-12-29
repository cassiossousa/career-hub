import '@testing-library/jest-dom';
import { useTheme } from '@mui/material/styles';
import { render, screen } from '@testing-library/react';
import { createBrandedTheme } from '../theme';
import { ThemeProviders } from './ThemeProviders';

function ModeProbe() {
  return <div data-testid="mode">{useTheme().palette.mode}</div>;
}

describe('ThemeProviders', () => {
  it('provides the theme to descendants and renders children', () => {
    render(
      <ThemeProviders theme={createBrandedTheme('dark')}>
        <ModeProbe />
      </ThemeProviders>,
    );

    expect(screen.getByTestId('mode')).toHaveTextContent('dark');
  });

  it('applies CssBaseline global styles', () => {
    render(
      <ThemeProviders theme={createBrandedTheme('light')}>
        <span>child</span>
      </ThemeProviders>,
    );

    const css = Array.from(document.querySelectorAll('style'))
      .flatMap((el) => Array.from(el.sheet?.cssRules ?? []))
      .map((rule) => rule.cssText)
      .join('');
    expect(css).toContain('box-sizing');
  });
});
