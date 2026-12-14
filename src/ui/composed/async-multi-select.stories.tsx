import type { Meta, StoryObj } from '@storybook/react-vite';
import * as React from 'react';
import { fn } from 'storybook/test';

import { AsyncMultiSelect } from './async-multi-select';

interface Person {
  id: string;
  name: string;
  email: string;
  title: string;
}

const people: Person[] = [
  { id: 'leslie', name: 'Leslie Alexander', email: 'leslie.alexander@example.com', title: 'Product Manager' },
  { id: 'kathryn', name: 'Kathryn Murphy', email: 'kathryn.murphy@example.com', title: 'Marketing Lead' },
  { id: 'courtney', name: 'Courtney Henry', email: 'courtney.henry@example.com', title: 'Design Systems' },
  { id: 'michael', name: 'Michael Foster', email: 'michael.foster@example.com', title: 'Engineering Manager' },
  { id: 'lindsay', name: 'Lindsay Walton', email: 'lindsay.walton@example.com', title: 'Product Designer' },
  { id: 'tom', name: 'Tom Cook', email: 'tom.cook@example.com', title: 'Frontend Engineer' },
  { id: 'whitney', name: 'Whitney Francis', email: 'whitney.francis@example.com', title: 'Customer Success' },
  { id: 'jacob', name: 'Jacob Jones', email: 'jacob.jones@example.com', title: 'Security Engineer' },
];

const pick = (...ids: string[]) => people.filter((person) => ids.includes(person.id));

const delay = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(timeout);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });

const searchPeople = async (query: string, signal: AbortSignal) => {
  await delay(500, signal);
  const normalized = query.toLowerCase();
  return people.filter(
    (person) =>
      person.name.toLowerCase().includes(normalized) ||
      person.email.toLowerCase().includes(normalized) ||
      person.title.toLowerCase().includes(normalized),
  );
};

const failingSearch = async (_query: string, signal: AbortSignal): Promise<Person[]> => {
  await delay(500, signal);
  throw new Error('Request failed');
};

const meta = {
  title: 'Composed/AsyncMultiSelect',
  component: AsyncMultiSelect<Person>,
  parameters: {
    docs: {
      description: {
        component: [
          'A multi-select counterpart of `AsyncCombobox`: items are loaded from a remote source while the user types, and selected items are shown as chips.',
          '',
          'Provide a `search` callback that returns the matching items; it receives an `AbortSignal` that is aborted when a newer query supersedes it. Requests are debounced by `debounceMs`.',
          '',
          'Selected items are kept in the list, so their labels stay available while new results load. Use `maxDisplayedItems` to limit how many chips are shown before the rest are collapsed.',
        ].join('\n'),
      },
    },
  },
  args: {
    value: [],
    onValueChange: fn(),
    search: searchPeople,
    getItemId: (person) => person.id,
    getItemLabel: (person) => person.name,
    placeholder: 'e.g. Michael',
  },
  argTypes: {
    placeholder: { control: 'text' },
    startTypingPlaceholder: { control: 'text' },
    searchingPlaceholder: { control: 'text' },
    noResultsPlaceholder: { control: 'text' },
    errorPlaceholder: { control: 'text' },
    debounceMs: { control: 'number' },
    maxDisplayedItems: { control: 'number' },
    disabled: { control: 'boolean' },
  },
  render: function Render(args) {
    const [value, setValue] = React.useState<Person[]>(args.value);

    return (
      <div className="w-96">
        <AsyncMultiSelect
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
} satisfies Meta<typeof AsyncMultiSelect<Person>>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithSelectedValues: Story = {
  args: { value: pick('leslie', 'michael') },
};

export const MaxDisplayedItems: Story = {
  args: { value: people.slice(0, 5), maxDisplayedItems: 2 },
};

export const CustomItem: Story = {
  args: {
    renderItem: (person) => (
      <span className="flex flex-col">
        <span className="font-medium">{person.name}</span>
        <span className="text-xs text-muted-foreground">
          {person.email} · {person.title}
        </span>
      </span>
    ),
  },
};

export const RequestError: Story = {
  args: { search: failingSearch },
};

export const Disabled: Story = {
  args: { value: pick('leslie', 'michael'), disabled: true },
};
