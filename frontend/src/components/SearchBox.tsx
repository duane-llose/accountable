import { Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

type Props = {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
  delay?: number;
};

/** A search field that reports changes about 200 ms after the last key (R5). */
export function SearchBox({ value, onChange, label, placeholder, delay = 200 }: Props) {
  const [text, setText] = useState(value);
  const [outsideValue, setOutsideValue] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef(onChange);

  useEffect(() => {
    latest.current = onChange;
  }, [onChange]);

  // Follow outside changes, such as Back in the browser.
  if (value !== outsideValue) {
    setOutsideValue(value);
    setText(value);
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  function change(next: string, immediately = false) {
    setText(next);
    clearTimeout(timer.current);
    if (immediately) latest.current(next);
    else timer.current = setTimeout(() => latest.current(next), delay);
  }

  return (
    <div className="search-box">
      <Search size={16} strokeWidth={1.75} aria-hidden="true" className="search-box-icon" />
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder ?? label}
        value={text}
        onChange={(e) => change(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') change(text, true);
        }}
      />
      {text ? (
        <button
          type="button"
          className="search-box-clear"
          aria-label="Clear search"
          onClick={() => change('', true)}
        >
          <X size={14} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
