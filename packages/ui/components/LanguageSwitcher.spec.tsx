import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createLanguageOptions, LanguageSwitcher } from './LanguageSwitcher';

const LOCALE_EN = 'en';
const LOCALE_PT_BR = 'pt-BR';
const ENGLISH = 'English';
const PORTUGUESE = 'Português';
const BUTTON = 'button';
const ARIA_PRESSED = 'aria-pressed';

const OPTIONS = createLanguageOptions([
  { value: LOCALE_EN, ariaLabel: ENGLISH, flag: 'us' },
  { value: LOCALE_PT_BR, ariaLabel: PORTUGUESE },
] as const);

function renderSwitcher(locale: 'en' | 'pt-BR' = LOCALE_EN) {
  return render(
    <LanguageSwitcher
      locale={locale}
      options={OPTIONS}
      onLocaleChange={() => {}}
    />,
  );
}

describe('createLanguageOptions', () => {
  it('derives short labels and passes flags through', () => {
    expect(OPTIONS).toEqual([
      { value: LOCALE_EN, label: 'EN', ariaLabel: ENGLISH, flag: 'us' },
      { value: LOCALE_PT_BR, label: 'PT', ariaLabel: PORTUGUESE },
    ]);
  });
});

describe('LanguageSwitcher pressed state', () => {
  it('renders one button per option and marks the active locale', () => {
    renderSwitcher();
    expect(screen.getByRole(BUTTON, { name: ENGLISH })).toHaveAttribute(
      ARIA_PRESSED,
      'true',
    );
    expect(screen.getByRole(BUTTON, { name: PORTUGUESE })).toHaveAttribute(
      ARIA_PRESSED,
      'false',
    );
  });

  it('highlights the text label when the active locale has no flag', () => {
    renderSwitcher(LOCALE_PT_BR);

    expect(screen.getByRole(BUTTON, { name: PORTUGUESE })).toHaveAttribute(
      ARIA_PRESSED,
      'true',
    );
  });
});

describe('LanguageSwitcher actions', () => {
  it('requests a locale change when another option is clicked', async () => {
    const user = userEvent.setup();
    const onLocaleChange = jest.fn();
    render(
      <LanguageSwitcher
        locale={LOCALE_EN}
        options={OPTIONS}
        onLocaleChange={onLocaleChange}
      />,
    );

    await user.click(screen.getByRole(BUTTON, { name: PORTUGUESE }));
    expect(onLocaleChange).toHaveBeenCalledWith(LOCALE_PT_BR);
  });

  it('shows flag icons for flagged options and text labels otherwise', () => {
    renderSwitcher();
    expect(screen.getAllByRole('img')).toHaveLength(1);
    expect(screen.getByText('PT')).toBeInTheDocument();
  });
});
