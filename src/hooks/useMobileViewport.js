import { useSyncExternalStore } from 'react';

// Must agree with the mobile.css media queries. Resizing across the boundary
// switches only presentation, without resetting form values or dashboard state.
const phone = window.matchMedia('(max-width: 767px)');

function subscribe(listener) {
  phone.addEventListener('change', listener);
  return () => phone.removeEventListener('change', listener);
}

const matches = () => phone.matches;

export default function useMobileViewport() {
  return useSyncExternalStore(subscribe, matches);
}
