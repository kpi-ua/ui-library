'use client';

import { LoaderCircleIcon } from 'lucide-react';
import * as React from 'react';

import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxItem,
  ComboboxList,
  ComboboxStatus,
  ComboboxValue,
  useComboboxAnchor,
} from '../primitives/combobox';

export interface AsyncMultiSelectProps<T> {
  value: T[];
  onValueChange: (value: T[]) => void;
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
  maxDisplayedItems?: number;
  disabled?: boolean;
  className?: string;
}

type SearchState = 'idle' | 'loading' | 'error';

export function AsyncMultiSelect<T>({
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
  maxDisplayedItems = 3,
  disabled = false,
  className,
}: AsyncMultiSelectProps<T>) {
  const anchor = useComboboxAnchor();

  const [results, setResults] = React.useState<T[]>([]);
  const [query, setQuery] = React.useState('');
  const [state, setState] = React.useState<SearchState>('idle');

  const abortRef = React.useRef<AbortController | null>(null);
  const timeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  // Selecting an item clears the input synchronously, before the new `value` prop is rendered.
  const valueRef = React.useRef(value);
  React.useEffect(() => {
    valueRef.current = value;
  }, [value]);

  const cancelPending = React.useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  React.useEffect(() => cancelPending, [cancelPending]);

  // Keep selected items in the list so their labels stay resolvable while new results load.
  const items = React.useMemo(() => {
    const missing = value.filter((selected) => !results.some((item) => getItemId(item) === getItemId(selected)));
    return missing.length > 0 ? [...results, ...missing] : results;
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
      return value.length > 0 ? null : startTypingPlaceholder;
    }
    if (results.length === 0) {
      return noResultsPlaceholder;
    }
    return null;
  };

  return (
    <Combobox
      multiple
      items={items}
      value={value}
      disabled={disabled}
      filter={null}
      itemToStringLabel={getItemLabel}
      isItemEqualToValue={(item, selected) => getItemId(item) === getItemId(selected)}
      onValueChange={(nextValue) => {
        valueRef.current = nextValue;
        onValueChange(nextValue);
        setQuery('');
      }}
      onOpenChangeComplete={(open) => {
        if (!open) {
          cancelPending();
          setState('idle');
          setResults(valueRef.current);
        }
      }}
      onInputValueChange={(nextQuery, { reason }) => {
        setQuery(nextQuery);

        if (nextQuery.trim() === '') {
          cancelPending();
          setResults(valueRef.current);
          setState('idle');
          return;
        }

        if (reason === 'item-press') {
          return;
        }

        runSearch(nextQuery);
      }}
    >
      <ComboboxChips className={className} ref={anchor} wrap={false} maxDisplayedItems={maxDisplayedItems}>
        <ComboboxValue>
          {(values: T[]) => (
            <>
              {values.map((item) => (
                <ComboboxChip key={getItemId(item)}>{getItemLabel(item)}</ComboboxChip>
              ))}
              <ComboboxChipsInput placeholder={placeholder} showClear />
            </>
          )}
        </ComboboxValue>
      </ComboboxChips>
      <ComboboxContent anchor={anchor} aria-busy={state === 'loading' || undefined}>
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
