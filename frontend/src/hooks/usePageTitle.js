// hooks/usePageTitle.js - Sets the browser tab title for each page (helps screen-reader users too).
import { useEffect } from 'react';

export default function usePageTitle(title) {
  useEffect(() => { document.title = `${title} | Smart Inventory`; }, [title]);
}
