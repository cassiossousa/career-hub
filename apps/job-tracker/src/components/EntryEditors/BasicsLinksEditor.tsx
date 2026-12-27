import { Typography } from '@mui/material';
import type { PortfolioLink } from '../../services/types/portfolio';
import {
  AddBasicsLinkButton,
  BasicsLinkRows,
  type BasicsLinksEditorProps,
} from './BasicsLinkFields';
import { useReorderControls } from './EntryReorder';
import {
  moveItemAt,
  patchItemAt,
  removeItemAt,
  useListKeys,
} from './entryEditorShared';

function useBasicsLinkOps(
  links: PortfolioLink[],
  onLinksChange: (links: PortfolioLink[]) => void,
  reorderLabel: string,
  disabled: boolean | undefined,
) {
  const updateLink = (index: number, patch: Partial<PortfolioLink>) => {
    onLinksChange(patchItemAt(links, index, patch));
  };
  const removeLink = (index: number) => {
    onLinksChange(removeItemAt(links, index));
  };
  const reorder = useReorderControls(
    links.length,
    (from, to) => {
      const next = moveItemAt(links, from, to);
      if (next !== null) onLinksChange(next);
    },
    reorderLabel,
    disabled,
  );
  return { updateLink, removeLink, reorder };
}

export function BasicsLinksEditor({
  links,
  onLinksChange,
  disabled,
  labels,
}: BasicsLinksEditorProps) {
  const keys = useListKeys(links.length);
  const { updateLink, removeLink, reorder } = useBasicsLinkOps(
    links,
    onLinksChange,
    labels.reorderLink,
    disabled,
  );

  return (
    <>
      <Typography variant="subtitle2">{labels.links}</Typography>
      <BasicsLinkRows
        links={links}
        keys={keys}
        labels={labels}
        disabled={disabled}
        controls={reorder}
        onUpdateLink={updateLink}
        onRemoveLink={removeLink}
      />
      <AddBasicsLinkButton
        labels={labels}
        disabled={disabled}
        onAdd={() => {
          onLinksChange([...links, { kind: 'website', url: '', label: null }]);
        }}
      />
    </>
  );
}
