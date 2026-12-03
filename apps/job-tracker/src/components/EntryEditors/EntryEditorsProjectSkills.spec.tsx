import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/TestUtils';
import {
  commitSkill,
  lastCall,
  makeHarness,
  projectEntry,
  renderSkillGroupsEditor,
  skillGroup,
} from './EntryEditorsFixture';
import { ProjectEditor } from './ProjectEditor';
import { SkillGroupsEditor } from './SkillGroupsEditor';

describe('ProjectEditor', () => {
  it('adds entries', async () => {
    const user = userEvent.setup();
    const { Harness, calls } = makeHarness([projectEntry], ProjectEditor);
    renderWithProviders(<Harness />);

    await user.click(screen.getByRole('button', { name: /add project/i }));
    expect(lastCall(calls)).toHaveLength(2);
    expect(screen.getAllByLabelText(/slug/i)).toHaveLength(2);
  });

  it('edits urls and string lists', () => {
    const { Harness, calls } = makeHarness([projectEntry], ProjectEditor);
    renderWithProviders(<Harness />);

    fireEvent.change(screen.getByLabelText('Repository URL'), {
      target: { value: 'https://github.com/x/y' },
    });
    expect(lastCall(calls)[0]?.repoUrl).toBe('https://github.com/x/y');

    const highlightInput = screen.getByLabelText('Highlights 1');
    fireEvent.change(highlightInput, { target: { value: 'SSR' } });
    expect(lastCall(calls)[0]?.highlights).toEqual(['SSR']);
    fireEvent.click(screen.getByRole('button', { name: /add highlight/i }));
    fireEvent.change(screen.getByLabelText('Highlights 2'), {
      target: { value: 'CSR' },
    });
    expect(lastCall(calls)[0]?.highlights).toEqual(['SSR', 'CSR']);

    const technologiesInput = screen.getByLabelText('Add item');
    fireEvent.change(technologiesInput, { target: { value: 'Rust' } });
    fireEvent.keyDown(technologiesInput, { key: 'Enter' });
    expect(lastCall(calls)[0]?.technologies).toContain('Rust');
  });

  it('reorders highlights by dragging the handle onto another row', () => {
    const { Harness, calls } = makeHarness(
      [{ ...projectEntry, highlights: ['React', 'TypeScript'] }],
      ProjectEditor,
    );
    renderWithProviders(<Harness />);

    const rows = screen.getAllByRole('listitem');
    const handles = screen.getAllByRole('button', {
      name: /reorder highlight/i,
    });
    const firstRow = rows[0];
    const secondHandle = handles[1];
    if (!firstRow || !secondHandle) {
      throw new Error('expected highlight rows and handles');
    }
    fireEvent.dragStart(secondHandle);
    fireEvent.dragOver(firstRow);
    fireEvent.drop(firstRow);

    expect(lastCall(calls)[0]?.highlights).toEqual(['TypeScript', 'React']);
  });
});

describe('SkillGroupsEditor', () => {
  it('adds groups and renders existing items', async () => {
    const user = userEvent.setup();
    const { Harness, calls } = makeHarness([skillGroup], SkillGroupsEditor);
    renderWithProviders(<Harness />);

    expect(screen.getByText('React')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /add skill group/i }));
    expect(lastCall(calls)).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Delete' })).toHaveLength(2);
  });

  it('adds items to a skill group', () => {
    const { calls, itemsInput } = renderSkillGroupsEditor();
    commitSkill(itemsInput, 'Python');
    expect(lastCall(calls)[0]?.items).toEqual([
      'React',
      'TypeScript',
      'Python',
    ]);
  });

  it('rejects skills that are not in the catalog', async () => {
    const { user, calls, itemsInput } = renderSkillGroupsEditor();

    // Wait for the catalog so the restriction is active.
    await user.type(itemsInput, 'Pyth');
    await screen.findByRole('option', { name: 'Python' });
    fireEvent.change(itemsInput, { target: { value: 'Vue' } });
    fireEvent.keyDown(itemsInput, { key: 'Enter' });

    expect(calls).toHaveLength(0);
    commitSkill(itemsInput, 'Python');
    expect(lastCall(calls)[0]?.items).toEqual([
      'React',
      'TypeScript',
      'Python',
    ]);
  });

  it('suggests catalog skills and commits the picked option', async () => {
    const { user, calls, itemsInput } = renderSkillGroupsEditor();

    await user.type(itemsInput, 'jav');
    const option = await screen.findByRole('option', { name: 'Java' });
    await user.click(option);

    expect(lastCall(calls)[0]?.items).toEqual(['React', 'TypeScript', 'Java']);
  });

  it('maps free-typed skill text to the canonical catalog name', async () => {
    const { calls, itemsInput } = renderSkillGroupsEditor();
    fireEvent.change(itemsInput, { target: { value: 'jAvAsCrIpT' } });
    // Wait for the catalog query so canonicalization is active.
    await screen.findByRole('option', { name: 'JavaScript' });
    fireEvent.keyDown(itemsInput, { key: 'Enter' });

    const items = lastCall(calls)[0]?.items;
    expect(items).toContain('JavaScript');
    expect(items).not.toContain('jAvAsCrIpT');
  });
});
