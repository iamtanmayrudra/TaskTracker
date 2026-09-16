'use client';

import { Children, isValidElement, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Avatar } from '@/components/user-identity';

// Keeps the native select as the form control; the button and listbox provide the presentation.
export default function Select({ children, value, defaultValue, onChange, searchable = false, searchPlaceholder = 'Search options…', className = '', disabled = false, required = false, id, name, 'aria-label': label = 'Choose an option', ...props }) {
  const options = Children.toArray(children).filter(isValidElement).map((child) => ({
    value: String(child.props.value ?? child.props.children ?? ''),
    label: String(child.props.children ?? ''),
    disabled: Boolean(child.props.disabled),
    searchText: String(child.props['data-search'] || child.props.children || ''),
    subtitle: child.props['data-subtitle'],
    person: child.props['data-person-name'] ? { name: child.props['data-person-name'], avatar: child.props['data-avatar'] } : null,
  }));
  const initialValue = String(defaultValue ?? options.find((option) => !option.disabled)?.value ?? '');
  const [internalValue, setInternalValue] = useState(initialValue);
  const selectedValue = String(value !== undefined ? value : internalValue);
  const selected = options.find((option) => option.value === selectedValue) || options.find((option) => !option.disabled);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const searchInputRef = useRef(null);
  const matches = (option) => !searchable || option.searchText.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
  const visibleOptions = options.map((option, index) => ({ ...option, index })).filter(matches);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [invalid, setInvalid] = useState(false);
  const [portalTarget, setPortalTarget] = useState(null);
  const [position, setPosition] = useState({ top: 0, left: 0, width: 220, maxHeight: 280 });
  const [above, setAbove] = useState(false);
  const generatedId = useId();
  const buttonId = id || `select-${generatedId}`;
  const listId = `${buttonId}-options`;
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const nativeRef = useRef(null);
  const menuRef = useRef(null);
  const searchRef = useRef({ value: '', at: 0 });
  const unavailable = disabled || !options.some((option) => !option.disabled);

  function openMenu(direction = 1) {
    if (unavailable) return;
    setQuery('');
    const current = options.findIndex((option) => option.value === selectedValue && !option.disabled);
    setActiveIndex(current >= 0 ? current : direction > 0 ? options.findIndex((option) => !option.disabled) : options.findLastIndex((option) => !option.disabled));
    setOpen(true);
  }

  function choose(index) {
    const option = options[index];
    if (!option || option.disabled) return;
    if (value === undefined) setInternalValue(option.value);
    setInvalid(false);
    setOpen(false);
    // Dispatch a real change event so existing handlers receive their normal select event.
    nativeRef.current.value = option.value;
    nativeRef.current.dispatchEvent(new Event('change', { bubbles: true }));
    triggerRef.current?.focus();
  }

  function onKeyDown(event) {
    const searching = event.target === searchInputRef.current;
    if (event.key === 'Escape' && open) { event.preventDefault(); event.stopPropagation(); setOpen(false); triggerRef.current?.focus(); return; }
    if (event.key === 'Tab') { if (searching) triggerRef.current?.focus(); setOpen(false); return; }
    if (event.key === 'Enter' || (event.key === ' ' && !searching)) {
      event.preventDefault();
      if (open) choose(activeIndex); else openMenu();
      return;
    }
    if (['ArrowDown', 'ArrowUp', ...(!searching ? ['Home', 'End'] : [])].includes(event.key)) {
      event.preventDefault();
      const enabled = visibleOptions.filter((option) => !option.disabled).map((option) => option.index);
      if (!enabled.length) return;
      if (event.key === 'Home' || event.key === 'End') { setOpen(true); setActiveIndex(event.key === 'Home' ? enabled[0] : enabled.at(-1)); return; }
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      if (!open) { openMenu(direction); return; }
      const current = enabled.indexOf(activeIndex);
      setActiveIndex(enabled[(current + direction + enabled.length) % enabled.length]);
      return;
    }
    if (!searching && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      const previous = Date.now() - searchRef.current.at < 700 ? searchRef.current.value : '';
      const search = previous + event.key.toLocaleLowerCase();
      searchRef.current = { value: search, at: Date.now() };
      const term = [...search].every((letter) => letter === search[0]) ? search[0] : search;
      const start = term.length === 1 ? (open ? activeIndex : options.findIndex((option) => option.value === selectedValue)) + 1 : 0;
      for (let offset = 0; offset < options.length; offset++) {
        const index = (start + offset) % options.length;
        if (!options[index].disabled && options[index].label.toLocaleLowerCase().startsWith(term)) {
          if (open) setActiveIndex(index); else choose(index);
          break;
        }
      }
    }
  }

  useLayoutEffect(() => {
    if (!open) return;
    // A dialog's popup must stay in that dialog's top layer to remain interactive.
    setPortalTarget(triggerRef.current.closest('dialog') || document.body);
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !portalTarget) return;
    function place(event) {
      if (event?.type === 'scroll' && menuRef.current?.contains(event.target)) return;
      const rect = triggerRef.current.getBoundingClientRect();
      const desiredHeight = Math.min(menuRef.current?.scrollHeight || 280, 280);
      const below = window.innerHeight - rect.bottom - 20;
      const upper = rect.top - 20;
      const opensAbove = below < desiredHeight && upper > below;
      const maxHeight = Math.max(0, Math.min(280, opensAbove ? upper : below));
      const height = Math.min(desiredHeight, maxHeight);
      const width = Math.min(Math.max(rect.width, 220), window.innerWidth - 24);
      setAbove(opensAbove);
      setPosition({ width, maxHeight, left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)), top: opensAbove ? rect.top - height - 8 : rect.bottom + 8 });
    }
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [open, portalTarget, options.length, query]);

  useEffect(() => {
    if (open && searchable && portalTarget) searchInputRef.current?.focus();
  }, [open, searchable, portalTarget]);

  useEffect(() => {
    if (!open) return;
    function closeOutside(event) {
      if (!rootRef.current?.contains(event.target) && !menuRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    return () => { document.removeEventListener('pointerdown', closeOutside); document.removeEventListener('focusin', closeOutside); };
  }, [open]);

  useEffect(() => {
    if (open) document.getElementById(`${listId}-${activeIndex}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex, listId, portalTarget]);

  useEffect(() => { if (unavailable) setOpen(false); }, [unavailable]);
  useEffect(() => {
    const form = nativeRef.current?.form;
    function reset() { if (value === undefined) setInternalValue(initialValue); setInvalid(false); setOpen(false); }
    form?.addEventListener('reset', reset);
    return () => form?.removeEventListener('reset', reset);
  }, [initialValue, value]);

  return (
    <span ref={rootRef} className="relative block min-w-0">
      <button ref={triggerRef} id={buttonId} type="button" role="combobox" aria-label={label} aria-expanded={open} aria-haspopup="listbox" aria-controls={open ? listId : undefined} aria-activedescendant={open && options[activeIndex] ? `${listId}-${activeIndex}` : undefined} aria-required={required || undefined} aria-invalid={invalid || undefined} aria-describedby={invalid ? `${buttonId}-error` : undefined} disabled={unavailable} onKeyDown={onKeyDown} onClick={() => open ? setOpen(false) : openMenu()} className={`select-trigger ${className} ${open ? 'select-trigger-open' : ''} ${invalid ? 'select-trigger-invalid' : ''}`}>
        {selected?.person && <Avatar user={selected.person} />}
        <span className={`min-w-0 flex-1 truncate text-left ${!selected || selected.value === '' ? 'text-slate-400' : ''}`}>{selected?.label || 'Select an option'}</span>
        <span className="select-chevron" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg></span>
      </button>
      <select {...props} ref={nativeRef} name={name} value={selected?.value ?? ''} disabled={disabled} required={required} aria-hidden="true" tabIndex={-1} className="pointer-events-none absolute left-0 top-0 h-px w-px opacity-0" onInvalid={(event) => { event.preventDefault(); setInvalid(true); triggerRef.current?.focus(); }} onChange={(event) => { if (value === undefined) setInternalValue(event.target.value); setInvalid(false); onChange?.(event); }}>
        {children}
      </select>
      {invalid && <span id={`${buttonId}-error`} className="mt-1 block text-xs font-medium text-rose-600">Please select an option.</span>}
      {open && portalTarget && createPortal(
        <div ref={menuRef} className={`select-menu ${above ? 'select-menu-above' : ''}`} style={position} onPointerDown={(event) => { if (event.target !== searchInputRef.current) event.preventDefault(); }}>
          {searchable && <div className="sticky top-0 z-10 border-b border-slate-100 bg-white p-2">
            <input ref={searchInputRef} type="search" role="combobox" aria-label={searchPlaceholder} aria-expanded="true" aria-controls={listId} aria-autocomplete="list" aria-activedescendant={visibleOptions.some((option) => option.index === activeIndex) ? `${listId}-${activeIndex}` : undefined} placeholder={searchPlaceholder} value={query} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-normal text-slate-700 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" onKeyDown={onKeyDown} onChange={(event) => {
              const next = event.target.value;
              setQuery(next);
              setActiveIndex(options.findIndex((option) => !option.disabled && option.searchText.toLocaleLowerCase().includes(next.trim().toLocaleLowerCase())));
            }} />
          </div>}
          <div id={listId} role="listbox" aria-label={label}>
          {visibleOptions.map((option) => { const index = option.index; return <div key={`${option.value}-${index}`} id={`${listId}-${index}`} role="option" aria-selected={option.value === selected?.value} aria-disabled={option.disabled || undefined} className={`select-option ${index === activeIndex ? 'select-option-active' : ''} ${option.value === selected?.value ? 'select-option-selected' : ''} ${option.disabled ? 'select-option-disabled' : ''}`} onPointerMove={() => !option.disabled && setActiveIndex(index)} onClick={(event) => { event.stopPropagation(); choose(index); }}>
            {option.person && <Avatar user={option.person} />}<span className="min-w-0 flex-1 break-words">{option.label}{option.subtitle && <span className="mt-0.5 block text-xs font-normal text-slate-500">{option.subtitle}</span>}</span>
            {option.value === selected?.value && <svg aria-hidden="true" className="h-4 w-4 shrink-0 text-indigo-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4L19 6" /></svg>}
          </div>; })}
          </div>
          {!visibleOptions.some((option) => !option.disabled) && <p role="status" className="px-3 py-5 text-center text-xs text-slate-500">No matches found.</p>}
        </div>, portalTarget,
      )}
    </span>
  );
}
