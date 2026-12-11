/*
 * components/Animated.jsx - Number animations ported from the Money component.
 *
 * <Odometer>  each digit rolls like a car odometer when the value changes.
 * <Tween>     the number counts smoothly from the old value to the new one.
 * Both respect "reduce motion" (they jump straight to the value), and the
 * Odometer keeps the real text in a visually hidden span for screen readers.
 */
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { useEffect } from 'react';

const roll = { type: 'spring', stiffness: 210, damping: 30, mass: 1 };

function Digit({ digit }) {
  const reduce = useReducedMotion();
  return (
    <span aria-hidden="true" className="odo-digit">
      <span className="ghost">0</span>
      <motion.span className="odo-strip" initial={false} animate={{ y: `${-digit * 1.15}em` }}
        transition={reduce ? { duration: 0 } : roll}>
        {Array.from({ length: 10 }, (_, n) => <span key={n}>{n}</span>)}
      </motion.span>
    </span>
  );
}

export function Odometer({ value, format }) {
  const text = format(value);
  const chars = text.split('');
  return (
    <span className="odometer">
      <span className="visually-hidden">{text}</span>
      {chars.map((ch, i) => {
        const key = chars.length - i; // key from the right so digits keep their place
        return /\d/.test(ch)
          ? <Digit key={`d${key}`} digit={Number(ch)} />
          : <span key={`c${key}${ch}`} aria-hidden="true" className="odo-char">{ch}</span>;
      })}
    </span>
  );
}

export function Tween({ value, format = (n) => Math.round(n).toLocaleString('en-PK') }) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(value);
  const text = useTransform(mv, format);
  useEffect(() => {
    if (reduce) { mv.set(value); return undefined; }
    const controls = animate(mv, value, { type: 'spring', stiffness: 160, damping: 26 });
    return () => controls.stop();
  }, [value, reduce, mv]);
  return <motion.span className="num">{text}</motion.span>;
}
