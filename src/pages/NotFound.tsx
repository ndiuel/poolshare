import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button, Panel } from '@/components/ui';

export function NotFound() {
  return (
    <Panel className="mx-auto mt-10 max-w-xl p-10 text-center">
      <div className="ps-eyebrow">404</div>
      <h1 className="ps-display mt-2 text-3xl">This pool does not exist.</h1>
      <p className="mx-auto mt-3 max-w-sm text-sm text-[var(--color-muted)]">
        The link may be wrong, or the pool was never created. The open ones are easier to find.
      </p>
      <Link to="/pools" className="mt-6 inline-block">
        <Button variant="primary">
          <ArrowLeft size={14} /> Back to pools
        </Button>
      </Link>
    </Panel>
  );
}

