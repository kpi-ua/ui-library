'use client';

import { Combobox as ComboboxPrimitive } from '@base-ui/react';
import { useVirtualizer, type Virtualizer } from '@tanstack/react-virtual';
import * as React from 'react';

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from '../primitives/combobox';

export interface VirtualizedComboboxProps<T> {
  items: T[];
  value: T | null;
  onValueChange: (value: T | null) => void;
  getItemId: (item: T) => string | number;
  getItemLabel: (item: T) => string;
  renderItem?: (item: T) => React.ReactNode;
  placeholder?: string;
  noResultsPlaceholder?: string;
  itemHeight?: number;
  showClear?: boolean;
  disabled?: boolean;
  className?: string;
}

type ItemVirtualizer = Virtualizer<HTMLDivElement, Element>;

const LIST_PADDING = 4;

interface VirtualizedListProps<T> {
  open: boolean;
  itemHeight: number;
  virtualizerRef: React.RefObject<ItemVirtualizer | null>;
  getItemId: (item: T) => string | number;
  getItemLabel: (item: T) => string;
  renderItem?: (item: T) => React.ReactNode;
}

function VirtualizedList<T>({
  open,
  itemHeight,
  virtualizerRef,
  getItemId,
  getItemLabel,
  renderItem,
}: VirtualizedListProps<T>) {
  const filteredItems = ComboboxPrimitive.useFilteredItems<T>();
  const scrollElementRef = React.useRef<HTMLDivElement | null>(null);

  // oxlint-disable-next-line react/incompatible-library -- TanStack Virtual's API is not memoizable; nothing here depends on it.
  const virtualizer = useVirtualizer({
    enabled: open,
    count: filteredItems.length,
    getScrollElement: () => scrollElementRef.current,
    estimateSize: () => itemHeight,
    overscan: 20,
    paddingStart: LIST_PADDING,
    paddingEnd: LIST_PADDING,
    scrollPaddingStart: LIST_PADDING,
    scrollPaddingEnd: LIST_PADDING,
  });

  React.useImperativeHandle(virtualizerRef, () => virtualizer);

  const handleScrollElementRef = React.useCallback(
    (element: HTMLDivElement | null) => {
      scrollElementRef.current = element;
      if (element) {
        virtualizer.measure();
      }
    },
    [virtualizer],
  );

  const totalSize = virtualizer.getTotalSize();

  if (filteredItems.length === 0) {
    return null;
  }

  return (
    <div
      role="presentation"
      ref={handleScrollElementRef}
      className="h-[min(20rem,var(--total-size))] max-h-(--available-height) scroll-py-1 overflow-auto overscroll-contain"
      style={{ '--total-size': `${totalSize}px` } as React.CSSProperties}
    >
      <div role="presentation" className="relative w-full" style={{ height: totalSize }}>
        {virtualizer.getVirtualItems().map((virtualItem) => {
          const item = filteredItems[virtualItem.index];
          if (item === undefined) {
            return null;
          }

          return (
            <ComboboxItem
              key={getItemId(item)}
              index={virtualItem.index}
              data-index={virtualItem.index}
              ref={virtualizer.measureElement}
              value={item}
              aria-setsize={filteredItems.length}
              aria-posinset={virtualItem.index + 1}
              className="absolute top-0 left-0"
              style={{ transform: `translateY(${virtualItem.start}px)` }}
            >
              {renderItem ? renderItem(item) : getItemLabel(item)}
            </ComboboxItem>
          );
        })}
      </div>
    </div>
  );
}

export function VirtualizedCombobox<T>({
  items,
  value,
  onValueChange,
  getItemId,
  getItemLabel,
  renderItem,
  placeholder = 'Search...',
  noResultsPlaceholder = 'No results found.',
  itemHeight = 32,
  showClear = false,
  disabled = false,
  className,
}: VirtualizedComboboxProps<T>) {
  const [open, setOpen] = React.useState(false);
  const virtualizerRef = React.useRef<ItemVirtualizer | null>(null);

  return (
    <Combobox
      virtualized
      items={items}
      value={value}
      onValueChange={onValueChange}
      open={open}
      onOpenChange={setOpen}
      disabled={disabled}
      itemToStringLabel={getItemLabel}
      isItemEqualToValue={(item, selected) => getItemId(item) === getItemId(selected)}
      onItemHighlighted={(item, { reason, index }) => {
        const virtualizer = virtualizerRef.current;

        if (!item || !virtualizer) {
          return;
        }

        const isStart = index === 0;
        const isEnd = index === virtualizer.options.count - 1;
        const shouldScroll = reason === 'none' || (reason === 'keyboard' && (isStart || isEnd));

        if (shouldScroll) {
          queueMicrotask(() => {
            virtualizer.scrollToIndex(index, { align: isEnd ? 'start' : 'end' });
          });
        }
      }}
    >
      <ComboboxInput className={className} placeholder={placeholder} showClear={showClear} disabled={disabled} />
      <ComboboxContent>
        <ComboboxEmpty>{noResultsPlaceholder}</ComboboxEmpty>
        <ComboboxList className="max-h-none overflow-visible p-0">
          <VirtualizedList<T>
            open={open}
            itemHeight={itemHeight}
            virtualizerRef={virtualizerRef}
            getItemId={getItemId}
            getItemLabel={getItemLabel}
            renderItem={renderItem}
          />
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
