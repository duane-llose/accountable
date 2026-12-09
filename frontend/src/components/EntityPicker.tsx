import { Check, ChevronsUpDown, Search } from 'lucide-react';
import { Popover } from 'radix-ui';
import { useEffect, useId, useRef, useState } from 'react';

export type PickerOption = { id: number; name: string; detail?: string | null };

type Props = {
  id?: string;
  value: PickerOption | null;
  onChange: (value: PickerOption | null) => void;
  /** Loads the options for the typed text. Called on every render. */
  useOptions: (q: string, open: boolean) => { data?: PickerOption[]; isFetching: boolean };
  placeholder: string;
  /** Shown as the first option to clear the choice, if the field is optional. */
  noneLabel?: string;
  invalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
};

/** A searchable picker on `/search-options`, for choosing an organization,
 * contact or deal in a form. */
export function EntityPicker({
  id,
  value,
  onChange,
  useOptions,
  placeholder,
  noneLabel,
  invalid,
  describedBy,
  disabled,
}: Props) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const [activeFor, setActiveFor] = useState({ q, open });
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => setQ(text), 150);
    return () => clearTimeout(timer);
  }, [text]);

  const { data = [], isFetching } = useOptions(q, open);
  const options: (PickerOption | null)[] = noneLabel ? [null, ...data] : data;

  // A new search, or opening again, starts at the first option.
  if (activeFor.q !== q || activeFor.open !== open) {
    setActiveFor({ q, open });
    setActive(0);
  }

  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  function choose(option: PickerOption | null) {
    onChange(option);
    setOpen(false);
    setText('');
    setQ('');
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={['input', 'picker-trigger', value ? '' : 'is-empty'].join(' ')}
          disabled={disabled}
        >
          <span className="picker-value">{value ? value.name : placeholder}</span>
          <ChevronsUpDown size={14} aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="picker" align="start" sideOffset={4}>
          <div className="picker-search">
            <Search size={14} aria-hidden="true" />
            <input
              aria-label="Search"
              aria-controls={listId}
              aria-activedescendant={options.length ? `${listId}-${active}` : undefined}
              placeholder="Type to search"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setActive((i) => Math.min(i + 1, options.length - 1));
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setActive((i) => Math.max(i - 1, 0));
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  if (options.length) choose(options[active] ?? null);
                }
              }}
            />
          </div>
          <ul
            className="picker-list"
            role="listbox"
            id={listId}
            ref={listRef}
            aria-busy={isFetching}
          >
            {options.map((option, index) => {
              const selected = option ? value?.id === option.id : value === null;
              return (
                <li
                  key={option ? option.id : 'none'}
                  id={`${listId}-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={selected}
                  className={[
                    'picker-option',
                    index === active ? 'is-active' : '',
                    option ? '' : 'is-none',
                  ].join(' ')}
                  onMouseEnter={() => setActive(index)}
                  // On mouse down, so focus stays in the search box; the keys
                  // are handled there too, through aria-activedescendant.
                  onMouseDown={(e) => {
                    e.preventDefault();
                    choose(option);
                  }}
                >
                  <span className="picker-option-text">
                    <span>{option ? option.name : noneLabel}</span>
                    {option?.detail ? (
                      <span className="picker-option-detail">{option.detail}</span>
                    ) : null}
                  </span>
                  {selected ? <Check size={14} aria-hidden="true" /> : null}
                </li>
              );
            })}
            {!isFetching && data.length === 0 ? <li className="picker-empty">No matches</li> : null}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
