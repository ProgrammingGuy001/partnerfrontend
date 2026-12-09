import React from 'react';
import { Link } from 'react-router-dom';
import { formatters } from '@utils/formatters';
import { JOB_STATUS, JOB_STATUS_LABELS } from '@utils/constants';
import { JOB_STATUS_TONE } from '@utils/status';
import StatusBadge from '@components/common/StatusBadge';
import { useAuthStore } from '@/store/authStore';
import { ChevronRight } from 'lucide-react';

const getDueMeta = (deliveryDate) => {
  if (!deliveryDate) {
    return { label: 'No date', className: 'text-muted-foreground' };
  }

  const due = new Date(deliveryDate);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = due.setHours(0, 0, 0, 0) - startOfToday.getTime();
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (days < 0) {
    return { label: `${Math.abs(days)} day${Math.abs(days) === 1 ? '' : 's'} overdue`, className: 'text-destructive' };
  }
  if (days === 0) {
    return { label: 'Due today', className: 'text-warning' };
  }
  return { label: days === 1 ? 'Due tomorrow' : `Due in ${days} days`, className: 'text-muted-foreground' };
};

// One row of the job queue. The whole row is a link so it is one large tap target.
const JobCard = ({ job }) => {
  const user = useAuthStore((state) => state.user);
  const dueMeta = job.status === JOB_STATUS.COMPLETED
    ? { label: 'Done', className: 'text-success' }
    : getDueMeta(job.delivery_date);
  const details = [job.city, job.type?.replaceAll('_', ' ')].filter(Boolean).join(' · ');

  return (
    <li>
      <Link
        to={`/dashboard/jobs/${job.id}`}
        className="flex flex-col gap-1.5 px-4 min-h-14 py-4 transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 sm:px-5"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-base text-muted-foreground tabular-nums">#{job.id}</span>
          <StatusBadge tone={JOB_STATUS_TONE[job.status]}>{JOB_STATUS_LABELS[job.status] || job.status}</StatusBadge>
        </div>
        <p className="line-clamp-2 text-lg font-semibold">{job.name || job.customer_name || 'Untitled job'}</p>
        <div className="flex items-center justify-between gap-3 text-base text-muted-foreground">
          <span className="min-w-0 line-clamp-2 capitalize">{details || 'Location not set'}</span>
          <span className="flex shrink-0 items-center gap-1">
            {!user?.is_internal && job.rate != null && (
              <span className="font-mono text-foreground tabular-nums">{formatters.currency(job.rate)} ·</span>
            )}
            <span className={dueMeta.className}>{dueMeta.label}</span>
            <ChevronRight className="size-5" aria-hidden="true" />
          </span>
        </div>
      </Link>
    </li>
  );
};

export default JobCard;
