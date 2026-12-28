import { Button } from '@/components/ui/Button';
import previous from '../icons/ChevronLeft.svg';
import next from '../icons/ChevronRight1.svg';

type Props = {
  page: number;
  pageSize: number;
  count: number;
  total: number;
  navigate: (page: number, size?: number) => void;
};
export function Pagination({ page, pageSize, count, total, navigate }: Props) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const start = (page - 1) * pageSize;
  return (
    <footer className="flex flex-wrap items-center justify-between gap-3 text-[13px]">
      <span className="text-secondary">
        {start + 1}–{start + count} of {total}
        <span className="hidden sm:inline"> products</span>
      </span>
      <div className="flex items-center gap-3 sm:gap-5">
        <label className="hidden items-center gap-2 text-secondary md:flex">
          Rows per page
          <select
            className="rounded-md border border-field bg-white px-2 py-1.5 text-ink"
            value={pageSize}
            onChange={e => navigate(1, Number(e.target.value))}
          >
            {[10, 20, 50].map(n => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <span>
          Page {page} of {pages}
        </span>
        <div className="flex gap-2">
          <Button
            variant="icon"
            className="border border-line"
            disabled={page === 1}
            aria-label="Previous page"
            onClick={() => navigate(page - 1)}
          >
            <img src={previous} alt="" />
          </Button>
          <Button
            variant="icon"
            className="border border-line"
            disabled={page >= pages}
            aria-label="Next page"
            onClick={() => navigate(page + 1)}
          >
            <img src={next} alt="" />
          </Button>
        </div>
      </div>
    </footer>
  );
}
