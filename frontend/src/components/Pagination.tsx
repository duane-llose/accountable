import { ChevronLeft, ChevronRight } from 'lucide-react';
import { count } from '../lib/format';

type Props = {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
  noun?: string;
};

/** "1–50 of 4,812", with previous and next page buttons (R7). */
export function Pagination({ page, pageSize, total, onPage }: Props) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(total, page * pageSize);
  return (
    <div className="pagination">
      <span className="mono muted" aria-live="polite">
        {count(first)}–{count(last)} of {count(total)}
      </span>
      <div className="pagination-buttons">
        <button
          type="button"
          className="icon-btn"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
        <span className="mono muted">
          Page {count(page)} of {count(pages)}
        </span>
        <button
          type="button"
          className="icon-btn"
          aria-label="Next page"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
