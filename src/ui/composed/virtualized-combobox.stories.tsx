import type { Meta, StoryObj } from '@storybook/react-vite';
import * as React from 'react';
import { fn } from 'storybook/test';

import { VirtualizedCombobox } from './virtualized-combobox';

interface Item {
  id: number;
  name: string;
}

const items: Item[] = Array.from({ length: 10000 }, (_, index) => ({
  id: index + 1,
  name: `Item ${String(index + 1).padStart(4, '0')}`,
}));

const meta = {
  title: 'Composed/VirtualizedCombobox',
  component: VirtualizedCombobox<Item>,
  parameters: {
    docs: {
      description: {
        component: [
          'A single-select `Combobox` that renders only the visible options, so it stays fast with thousands of items.',
          '',
          'Pass the full `items` list together with `getItemId` and `getItemLabel`; filtering by label is done on the client. Use `renderItem` to customize an option, and `itemHeight` to match its height when it differs from the default.',
          '',
          'Built with `@tanstack/react-virtual`.',
        ].join('\n'),
      },
    },
  },
  args: {
    items,
    value: null,
    onValueChange: fn(),
    getItemId: (item) => item.id,
    getItemLabel: (item) => item.name,
    placeholder: 'Search 10,000 items',
  },
  argTypes: {
    items: { control: false },
    value: { control: false },
    placeholder: { control: 'text' },
    noResultsPlaceholder: { control: 'text' },
    itemHeight: { control: 'number' },
    showClear: { control: 'boolean' },
    disabled: { control: 'boolean' },
  },
  render: function Render(args) {
    const [value, setValue] = React.useState<Item | null>(args.value);

    return (
      <div className="w-72">
        <VirtualizedCombobox
          {...args}
          value={value}
          onValueChange={(next) => {
            setValue(next);
            args.onValueChange(next);
          }}
        />
      </div>
    );
  },
} satisfies Meta<typeof VirtualizedCombobox<Item>>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithClear: Story = {
  args: { showClear: true },
};

export const WithSelectedValue: Story = {
  args: { value: items[41] ?? null },
};

export const Disabled: Story = {
  args: { value: items[41] ?? null, disabled: true },
};
