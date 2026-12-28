import { useEffect, useState } from 'react';
import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export function InviteCodeButton({ code }: { code: string }) {
  const [feedback, setFeedback] = useState('');
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(''), 2500);
    return () => window.clearTimeout(timer);
  }, [feedback]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setFeedback('Copied!');
    } catch {
      setFeedback('Could not copy code');
    }
  }
  return (
    <>
      <Button
        variant="plain"
        className="shrink-0 font-mono"
        aria-label="Copy invite code"
        onClick={copy}
      >
        {code}
        <Copy size={16} />
      </Button>
      {feedback && (
        <span
          role="status"
          className="fixed bottom-6 left-1/2 z-20 -translate-x-1/2 rounded-lg border border-line bg-white p-3 shadow"
        >
          {feedback}
        </span>
      )}
    </>
  );
}
