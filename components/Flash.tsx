'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from './Toaster';
import { feedback, type Cue } from '@/lib/feedback';

// Shows a toast (+ sound) for a result that arrived through a redirect (?saved=1 …),
// then removes the flag from the address so a refresh doesn't repeat it.
export default function Flash({ text, cue = 'save', tone = 'ok', param }: { text: string; cue?: Cue; tone?: 'ok' | 'celebrate' | 'error'; param: string }) {
  const toast = useToast();
  const router = useRouter();
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    feedback(cue);
    toast({ text, tone });
    const url = new URL(window.location.href);
    url.searchParams.delete(param);
    router.replace(url.pathname + url.search, { scroll: false });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
