import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { QueryLike } from '../../components/AsyncStatus/QueryStatus';
import { renderWithProviders } from '../../test/TestUtils';
import {
  AddItemButton,
  HubCrudSection,
  HubItemSection,
  joinedMeta,
  MetaText,
} from './HubItemUi';
import {
  FieldRow,
  FormActions,
  HubTextField,
  MutationFormActions,
  PanelGate,
  QueryErrorState,
  useDraftFields,
} from './HubUi';

describe('HubUi helpers', () => {
  it('joinedMeta joins non-empty parts with a pipe', () => {
    expect(joinedMeta(['a', null, 'b', '', undefined, 'c'])).toBe('a | b | c');
    expect(joinedMeta([null, undefined, ''])).toBe('');
  });
});

describe('HubUi components', () => {
  it('FieldRow renders its children', () => {
    const { container } = renderWithProviders(
      <FieldRow>
        <span>field content</span>
      </FieldRow>,
    );
    expect(screen.getByText('field content')).toBeInTheDocument();
    expect(container.textContent).toBe('field content');
  });

  it('MetaText renders the metadata string', () => {
    const { container } = renderWithProviders(
      <MetaText text="Round 2 | 45 min" />,
    );
    expect(screen.getByText('Round 2 | 45 min')).toBeInTheDocument();
    expect(container.textContent).toBe('Round 2 | 45 min');
  });

  it('AddItemButton fires onClick with its label', async () => {
    const user = userEvent.setup();
    const onClick = jest.fn();
    renderWithProviders(
      <AddItemButton
        label="Add interview"
        onClick={onClick}
        data-agent-id="add-item-button-add-interview"
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Add interview' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe('HubTextField', () => {
  it('renders the label and reports the raw input value', () => {
    const onChange = jest.fn();
    const { container } = renderWithProviders(
      <HubTextField
        label="Subject"
        value=""
        onChange={onChange}
        data-agent-id="hub-text"
      />,
    );

    const input = screen.getByLabelText('Subject');
    fireEvent.change(input, { target: { value: 'Hello' } });
    expect(onChange).toHaveBeenCalledWith('Hello');
    expect(
      container.querySelector('[data-agent-id="hub-text"]'),
    ).not.toBeNull();
  });

  it('renders a multiline textarea with minRows and maxLength', () => {
    const { container } = renderWithProviders(
      <HubTextField
        label="Body"
        value="text"
        onChange={jest.fn()}
        multiline
        minRows={10}
        maxLength={2000}
      />,
    );

    const field = screen.getByLabelText('Body');
    expect(field.tagName).toBe('TEXTAREA');
    expect(field).toHaveAttribute('maxlength', '2000');
    expect(container.querySelector('.MuiInputBase-multiline')).not.toBeNull();
  });

  it('shows error state with helper text', () => {
    renderWithProviders(
      <HubTextField
        label="Body"
        value=""
        onChange={jest.fn()}
        error
        helperText="Body is required"
      />,
    );

    expect(screen.getByText('Body is required')).toBeInTheDocument();
    expect(
      screen.getByLabelText('Body').closest('.MuiFormControl-root'),
    ).not.toBeNull();
  });
});

function DraftHarness({ initial }: { initial: { name: string; qty: number } }) {
  const { draft, update, field } = useDraftFields(initial);
  return (
    <div>
      <span data-testid="draft">{JSON.stringify(draft)}</span>
      <button
        type="button"
        onClick={() => {
          update({ qty: 5 });
        }}
      >
        patch
      </button>
      <button
        type="button"
        onClick={() => {
          field('name')('widget');
        }}
      >
        field
      </button>
    </div>
  );
}

describe('useDraftFields', () => {
  it('seeds the draft, merges patches, and sets single fields', async () => {
    const user = userEvent.setup();
    renderWithProviders(<DraftHarness initial={{ name: 'a', qty: 1 }} />);

    expect(screen.getByTestId('draft')).toHaveTextContent(
      '{"name":"a","qty":1}',
    );

    await user.click(screen.getByRole('button', { name: 'patch' }));
    expect(screen.getByTestId('draft')).toHaveTextContent(
      '{"name":"a","qty":5}',
    );

    await user.click(screen.getByRole('button', { name: 'field' }));
    expect(screen.getByTestId('draft')).toHaveTextContent(
      '{"name":"widget","qty":5}',
    );
  });
});

describe('FormActions', () => {
  const baseProps = {
    submitLabel: 'Create',
    pending: false,
    onSubmit: jest.fn(),
    onCancel: jest.fn(),
  };

  beforeEach(() => {
    baseProps.onSubmit.mockClear();
    baseProps.onCancel.mockClear();
  });

  it('fires submit and cancel callbacks', async () => {
    const user = userEvent.setup();
    renderWithProviders(<FormActions {...baseProps} />);

    await user.click(screen.getByRole('button', { name: 'Create' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(baseProps.onSubmit).toHaveBeenCalledTimes(1);
    expect(baseProps.onCancel).toHaveBeenCalledTimes(1);
  });

  it('disables submit while pending and shows the error alert', () => {
    renderWithProviders(<FormActions {...baseProps} pending disabled error />);

    expect(screen.getByRole('button', { name: 'Create' })).toHaveAttribute(
      'disabled',
    );
    expect(screen.getByRole('alert')).toHaveTextContent('An error occurred.');
  });
});

describe('MutationFormActions', () => {
  it('maps mutation pending/error onto FormActions', () => {
    renderWithProviders(
      <MutationFormActions
        mutation={{ isPending: true, isError: true }}
        submitLabel="Save"
        onSubmit={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute(
      'disabled',
    );
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
});

function fakeQuery<T>(data: T): QueryLike<T> {
  return {
    data,
    isLoading: false,
    isError: false,
    error: null,
    refetch: jest.fn(),
  };
}

describe('PanelGate', () => {
  it('renders loading state while the query loads', () => {
    renderWithProviders(
      <PanelGate
        query={{
          data: undefined,
          isLoading: true,
          isError: false,
          error: null,
          refetch: jest.fn(),
        }}
      >
        {() => <div>child</div>}
      </PanelGate>,
    );

    expect(screen.queryByText('child')).not.toBeInTheDocument();
    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });

  it('renders the error alert with a working retry', async () => {
    const user = userEvent.setup();
    const refetch = jest.fn();
    renderWithProviders(
      <PanelGate
        query={{
          data: undefined,
          isLoading: false,
          isError: true,
          error: new Error('boom'),
          refetch,
        }}
        subject="Contacts"
      >
        {() => <div>child</div>}
      </PanelGate>,
    );

    expect(screen.queryByText('child')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('passes null data through to children', () => {
    renderWithProviders(
      <PanelGate query={fakeQuery<string | null>(null)}>
        {(data) => <div>got-{String(data)}</div>}
      </PanelGate>,
    );

    expect(screen.getByText('got-null')).toBeInTheDocument();
  });
});

describe('QueryErrorState', () => {
  it('retries the failed query', async () => {
    const user = userEvent.setup();
    const refetch = jest.fn();
    renderWithProviders(
      <QueryErrorState
        query={{ error: new Error('x'), refetch }}
        subject="Offers"
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});

describe('HubItemSection', () => {
  const baseProps = {
    isEmpty: false,
    emptyText: 'No items yet',
    addLabel: 'Add item',
    showForm: false,
    onShowForm: jest.fn(),
    form: <div>the form</div>,
    children: <div>row one</div>,
  };

  beforeEach(() => {
    baseProps.onShowForm.mockClear();
  });

  it('shows the empty state only when empty and not editing', () => {
    const { rerender } = renderWithProviders(
      <HubItemSection {...baseProps} isEmpty />,
    );
    expect(screen.getByText('No items yet')).toBeInTheDocument();

    rerender(<HubItemSection {...baseProps} isEmpty showForm />);
    expect(screen.queryByText('No items yet')).not.toBeInTheDocument();
  });

  it('toggles between the add button and the form', async () => {
    const user = userEvent.setup();
    const { rerender } = renderWithProviders(<HubItemSection {...baseProps} />);

    expect(screen.getByText('row one')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add item' }));
    expect(baseProps.onShowForm).toHaveBeenCalledTimes(1);

    rerender(<HubItemSection {...baseProps} showForm />);
    expect(screen.getByText('the form')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Add item' }),
    ).not.toBeInTheDocument();
  });
});

describe('HubCrudSection', () => {
  interface Page {
    items: string[];
  }

  const renderSection = (page: Page) =>
    renderWithProviders(
      <HubCrudSection<string, Page>
        query={fakeQuery(page)}
        subject="Items"
        selectItems={(p) => p.items}
        emptyText="Nothing here"
        addLabel="Add thing"
        renderForm={(onDone) => (
          <button type="button" onClick={onDone} data-agent-id="crud-form-done">
            close form
          </button>
        )}
        renderRow={(item) => <div key={item}>row-{item}</div>}
      />,
    );

  it('renders rows and toggles the form via onDone', async () => {
    const user = userEvent.setup();
    renderSection({ items: ['alpha', 'beta'] });

    expect(screen.getByText('row-alpha')).toBeInTheDocument();
    expect(screen.getByText('row-beta')).toBeInTheDocument();
    expect(screen.queryByText('Nothing here')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Add thing' }));
    await user.click(screen.getByRole('button', { name: 'close form' }));
    expect(
      screen.getByRole('button', { name: 'Add thing' }),
    ).toBeInTheDocument();
  });

  it('shows the empty state for an empty page', () => {
    renderSection({ items: [] });
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
  });
});
