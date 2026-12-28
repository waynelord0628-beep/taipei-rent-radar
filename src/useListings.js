import { useEffect, useRef, useState } from 'react';
import { createListingsFeed } from './feed.js';

export function useListings() {
  const [state, setState] = useState(() => ({
    data: null, loading: true, error: '', now: Date.now(),
  }));
  const feed = useRef(null);
  useEffect(() => {
    const current = createListingsFeed(
      patch => setState(previous => ({ ...previous, ...patch })),
      { base: import.meta.env.BASE_URL },
    );
    feed.current = current;
    current.start();
    return () => {
      feed.current = null;
      current.dispose();
    };
  }, []);
  return { ...state, load: () => feed.current?.load() };
}
