import { Typography } from '@mui/material';
import type { PortfolioLink } from '../../services/types/portfolio';
import {
  AddBasicsLinkButton,
  BasicsLinkRows,
  type BasicsLinksEditorProps,
} from './BasicsLinkFields';
import { useReorderControls } from './EntryReorder';
import { useListKeys } from './entryEditorShared';

function useBasicsLinkOps(
  links: PortfolioLink[],
  onLinksChange: (links: PortfolioLink[]) => void,
  reorderLabel: string,
  disabled: boolean | undefined,
) {
  const updateLink = (index: number, patch: Partial<PortfolioLink>) => {
    onLinksChange(
      links.map((link, i) => (i === index ? { ...link, ...patch } : link)),
    );
  };
  const removeLink = (index: number) => {
    onLinksChange(links.filter((_, i) => i !== index));
  };
  const moveLink = (from: number, to: number) => {
    const item = links[from];
    if (item === undefined || from === to) return;
    const next = [...links];
    next.splice(from, 1);
    next.splice(to, 0, item);
    onLinksChange(next);
  };
  const reorder = useReorderControls(
    links.length,
    moveLink,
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
