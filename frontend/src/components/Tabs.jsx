/*
 * components/Tabs.jsx - Accessible tabs drawn as the pill group from the
 * Money component (the active pill slides between tabs).
 *
 * ARIA tabs pattern: role="tablist" / "tab" / "tabpanel", aria-selected,
 * aria-controls. Left/Right/Home/End move between tabs (automatic activation).
 * The page renders the panel with id `${idBase}-panel` and
 * aria-labelledby `${idBase}-tab-${value}`.
 */
import { motion, useReducedMotion } from 'motion/react';
import { useRef } from 'react';

const spring = { type: 'spring', stiffness: 520, damping: 46, mass: 1 };

export default function Tabs({ tabs, value, onChange, label, idBase }) {
  const reduce = useReducedMotion();
  const id = idBase;
  const refs = useRef({});

  function onKeyDown(e) {
    const index = tabs.findIndex((t) => t.id === value);
    const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const tab = tabs[(next + tabs.length) % tabs.length];
    onChange(tab.id);
    refs.current[tab.id]?.focus();
  }

  return (
    <div className="pill-group tabs" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {tabs.map((t) => {
        const active = t.id === value;
        return (
          <button key={t.id} ref={(el) => { refs.current[t.id] = el; }} type="button" role="tab"
            id={`${id}-tab-${t.id}`} aria-selected={active} aria-controls={`${id}-panel`}
            tabIndex={active ? 0 : -1} className="pill" onClick={() => onChange(t.id)}>
            {active && <motion.span className="pill-indicator" layoutId={`${id}-tabs`} transition={reduce ? { duration: 0 } : spring} />}
            {t.icon && <t.icon size={14} aria-hidden="true" />}
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
