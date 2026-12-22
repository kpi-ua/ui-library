import type { Meta, StoryObj } from '@storybook/react-vite';

import { richTextTags } from './rich-text';

const meta = {
  title: 'Typography/RichText',
  parameters: { layout: 'padded' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

// richTextTags is the tag map for i18n rich-text helpers (e.g. next-intl `t.rich(key, richTextTags)`).
export const Default: Story = {
  render: () => (
    <>
      {richTextTags.h2('Contacts')}
      {richTextTags.p(
        <>
          Call us at {richTextTags.tel('+380441234567')} or write to {richTextTags.email('info@example.com')}.
          {richTextTags.br()}
          {richTextTags.b('Working hours:')} 9:00 - 18:00
        </>,
      )}
      {richTextTags.ul(
        <>
          {richTextTags.li('First item')}
          {richTextTags.li('Second item')}
        </>,
      )}
    </>
  ),
};
