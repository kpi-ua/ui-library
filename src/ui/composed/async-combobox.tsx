'use client';

import { LoaderCircleIcon } from 'lucide-react';
import * as React from 'react';

import {
  Combobox,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxStatus,
} from '../primitives/combobox';

export interface AsyncComboboxProps<T> {
  value: T | null;
  onValueChange: (value: T | null) => void;
  search: (query: string, signal: AbortSignal) => Promise<T[]>;
  getItemId: (item: T) => string | number;
  getItemLabel: (item: T) => string;
  renderItem?: (item: T) => React.ReactNode;
  placeholder?: string;
  startTypingPlaceholder?: string;
  searchingPlaceholder?: string;
  noResultsPlaceholder?: string;
  errorPlaceholder?: string;
  debounceMs?: number;
  showClear?: boolean;
  disabled?: boolean;
  className?: string;
}

type SearchState = 'idle' | 'loading' | 'error';

export function AsyncCombobox<T>({
  value,
  onValueChange,
  search,
  getItemId,
  getItemLabel,
  renderItem,
  placeholder = 'Search...',
  startTypingPlaceholder = 'Start typing to search...',
  searchingPlaceholder = 'Searching...',
  noResultsPlaceholder = 'No results found.',
  errorPlaceholder = 'Failed to load results. Please try again.',
  debounceMs = 300,
  showClear = true,
  disabled = false,
  className,
}: AsyncComboboxProps<T>) {
  const [results, setResults] = React.useState<T[]>([]);
  const [query, setQuery] = React.useState('');
  const [state, setState] = React.useState<SearchState>('idle');

  const abortRef = React.useRef<AbortController | null>(null);
  const timeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelPending = React.useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  React.useEffect(() => cancelPending, [cancelPending]);

  // Keep the selected item in the list so its label stays resolvable while new results load.
  const items = React.useMemo(() => {
    if (value === null || results.some((item) => getItemId(item) === getItemId(value))) {
      return results;
    }
    return [...results, value];
  }, [results, value, getItemId]);

  const runSearch = (nextQuery: string) => {
    cancelPending();

    const controller = new AbortController();
    abortRef.current = controller;
    setState('loading');

    timeoutRef.current = setTimeout(async () => {
      try {
        const nextResults = await search(nextQuery, controller.signal);
        if (controller.signal.aborted) {
          return;
        }
        setResults(nextResults);
        setState('idle');
      } catch {
        if (controller.signal.aborted) {
          return;
        }
        setResults([]);
        setState('error');
      }
    }, debounceMs);
  };

  const trimmedQuery = query.trim();

  const getStatus = () => {
    if (state === 'loading') {
      return (
        <>
          <LoaderCircleIcon className="size-4 animate-spin" aria-hidden />
          {searchingPlaceholder}
        </>
      );
    }
    if (state === 'error') {
      return errorPlaceholder;
    }
    if (trimmedQuery === '') {
      return value ? null : startTypingPlaceholder;
    }
    if (results.length === 0) {
      return noResultsPlaceholder;
    }
    return null;
  };

  return (
    <Combobox
      items={items}
      value={value}
      disabled={disabled}
      filter={null}
      itemToStringLabel={getItemLabel}
      isItemEqualToValue={(item, selected) => getItemId(item) === getItemId(selected)}
      onValueChange={(nextValue) => {
        onValueChange(nextValue);
        setQuery('');
      }}
      onOpenChangeComplete={(open) => {
        if (!open) {
          cancelPending();
          setState('idle');
          setResults(value ? [value] : []);
        }
      }}
      onInputValueChange={(nextQuery, { reason }) => {
        setQuery(nextQuery);

        if (nextQuery.trim() === '') {
          cancelPending();
          setResults([]);
          setState('idle');
          return;
        }

        // Picking an item sets the input to its label; that must not trigger a new search.
        if (reason === 'item-press') {
          return;
        }

        runSearch(nextQuery);
      }}
    >
      <ComboboxInput className={className} placeholder={placeholder} showClear={showClear} disabled={disabled} />
      <ComboboxContent aria-busy={state === 'loading' || undefined}>
        <ComboboxStatus>{getStatus()}</ComboboxStatus>
        <ComboboxList>
          {(item: T) => (
            <ComboboxItem key={getItemId(item)} value={item}>
              {renderItem ? renderItem(item) : getItemLabel(item)}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
