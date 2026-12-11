// hooks/useTheme.js - Light/dark theme switch, saved in localStorage.
import { useState } from 'react';

export default function useTheme() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme || 'light');
  function toggle() {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('theme', next);
    setTheme(next);
  }
  return { theme, toggle };
}
