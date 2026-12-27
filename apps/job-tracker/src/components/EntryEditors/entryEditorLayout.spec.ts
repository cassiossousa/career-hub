import { fieldFixed, fieldFlex, fieldFlexWide } from './entryEditorShared';

describe('field layout constants', () => {
  it('claim a full row below sm and keep desktop sizing', () => {
    expect(fieldFlex).toMatchObject({
      flexBasis: { xs: '100%', sm: '0%' },
      minWidth: 160,
    });
    expect(fieldFlexWide).toMatchObject({
      flexBasis: { xs: '100%', sm: '0%' },
      minWidth: 180,
    });
    expect(fieldFixed).toMatchObject({
      flexBasis: { xs: '100%', sm: 'auto' },
      minWidth: 140,
    });
  });
});
