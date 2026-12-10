import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { COUNTRIES, countryByName, searchCountries, type Country } from "@/lib/countries";

type Props = {
  id?: string;
  value: string;
  onChange: (name: string) => void;
};

/**
 * A country picker: type to search, arrow keys to move, Enter to choose.
 * A saved value that is not a country name (old free text) still shows as text.
 */
export function CountrySelect({ id, value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(() => countryByName(value), [value]);
  const results = useMemo(() => searchCountries(query), [query]);

  function close() {
    setOpen(false);
  }

  function choose(country: Country) {
    onChange(country.name);
    close();
  }

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActive(0);
    const timer = window.setTimeout(() => searchRef.current?.focus(), 0);
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, [open]);

  function onSearchKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      close();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => Math.min(index + 1, results.length - 1));
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const country = results[active];
      if (country) choose(country);
    }
  }

  return (
    <div className="country-select" ref={rootRef}>
      <button
        type="button"
        id={id}
        className="form-field country-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((isOpen) => !isOpen)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        {selected ? (
          <>
            <img className="country-flag" src={selected.flag} alt="" width={22} height={16} />
            <span>{selected.name}</span>
          </>
        ) : value ? (
          <span>{value}</span>
        ) : (
          <span className="country-placeholder">Choose your country</span>
        )}
        <ChevronDown size={16} className="country-caret" />
      </button>

      {open && (
        <div className="country-panel">
          <div className="country-search">
            <Search size={14} />
            <input
              ref={searchRef}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={onSearchKeyDown}
              placeholder="Search your country"
              aria-label="Search your country"
            />
          </div>
          <div className="country-list" role="listbox" aria-label="Country">
            {results.map((country, index) => (
              <button
                type="button"
                key={country.code}
                role="option"
                aria-selected={country.name === value}
                className={`country-option ${index === active ? "active" : ""}`}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(country)}
              >
                <img
                  className="country-flag"
                  src={country.flag}
                  alt=""
                  width={22}
                  height={16}
                  loading="lazy"
                  onError={(event) => {
                    event.currentTarget.style.visibility = "hidden";
                  }}
                />
                <span>{country.name}</span>
                {country.name === value && <Check size={15} className="country-check" />}
              </button>
            ))}
            {!results.length && <div className="country-empty">No country found. Try another spelling.</div>}
          </div>
        </div>
      )}
    </div>
  );
}

export const COUNTRY_COUNT = COUNTRIES.length;
