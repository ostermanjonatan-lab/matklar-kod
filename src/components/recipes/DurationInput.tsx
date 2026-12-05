import React, { useEffect, useState } from 'react';

interface DurationInputProps {
  id: string;
  /** The time in minutes, or '' while both fields are empty */
  minutes: number | string;
  onChange: (minutes: number | string) => void;
  fieldClass: string;
}

const split = (total: number | string) => {
  const n = Number(total);
  if (total === '' || !Number.isFinite(n) || n <= 0) return { h: '', m: total === '' ? '' : '0' };
  const h = Math.floor(n / 60);
  return { h: h > 0 ? String(h) : '', m: String(n % 60) };
};

const digits = (s: string) => s.replace(/\D/g, '').slice(0, 3);

/** A time typed as hours and minutes, kept as minutes */
export const DurationInput: React.FC<DurationInputProps> = ({ id, minutes, onChange, fieldClass }) => {
  const [text, setText] = useState(() => split(minutes));
  const totalOf = (t: { h: string; m: string }) =>
    t.h === '' && t.m === '' ? '' : (parseInt(t.h, 10) || 0) * 60 + (parseInt(t.m, 10) || 0);

  // Follow a time set from outside, like one read from a recipe page
  useEffect(() => {
    if (totalOf(text) !== minutes && !(minutes === 0 && totalOf(text) === '')) setText(split(minutes));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minutes]);

  const update = (next: { h: string; m: string }) => {
    setText(next);
    onChange(totalOf(next));
  };

  // 75 minutes typed in the minute field becomes 1 h 15 min
  const tidy = () => {
    const total = totalOf(text);
    if (total === '') {
      onChange(0);
      return;
    }
    setText(split(total));
  };

  const box = (value: string, unit: string, key: 'h' | 'm', label: string, inputId?: string) => (
    <div className="relative flex-1 min-w-0">
      <input
        id={inputId}
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label={label}
        value={value}
        onChange={(e) => update({ ...text, [key]: digits(e.target.value) })}
        onBlur={tidy}
        className={fieldClass}
      />
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-stone-500">{unit}</span>
    </div>
  );

  return (
    <div className="flex gap-1.5">
      {box(text.h, 'h', 'h', 'Timmar', id)}
      {box(text.m, 'min', 'm', 'Minuter')}
    </div>
  );
};
