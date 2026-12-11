import { render, screen } from '@testing-library/react';
import { dictionary as en } from '../../i18n/locales/en';
import type { WorkRole } from '../../services/portfolio/siteMappers';
import { WorkExperienceList } from './WorkExperienceList';

const baseRole: WorkRole = {
  company: 'Acme',
  title: 'Engineer',
  period: 'Jan 2020 - Present',
  bullets: [],
};

describe('WorkExperienceList', () => {
  it('renders each role and tolerates a missing start date', () => {
    render(
      <WorkExperienceList
        t={en}
        roles={[
          { ...baseRole, company: 'Undated Co', period: 'undated period' },
          { ...baseRole, company: 'Dated Co', start: '2020-01' },
        ]}
      />,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Work Experience' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Undated Co' }),
    ).toHaveTextContent('Undated Co');
    expect(
      screen.getByRole('heading', { level: 2, name: 'Dated Co' }),
    ).toHaveTextContent('Dated Co');
    expect(screen.getByText('undated period')).toBeInTheDocument();
  });

  it('renders role bullets without requiring the card to expand', () => {
    render(
      <WorkExperienceList
        t={en}
        roles={[
          {
            ...baseRole,
            bullets: [
              {
                line: 'Delivered measurable platform improvements',
                skills: [],
              },
            ],
          },
        ]}
      />,
    );

    expect(screen.getByRole('listitem')).toHaveTextContent(
      'Delivered measurable platform improvements',
    );
  });
});
