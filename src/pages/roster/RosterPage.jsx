import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarX, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import Card from '@components/common/Card';
import Button from '@components/common/Button';
import StatusBadge from '@components/common/StatusBadge';
import { Skeleton } from '@components/ui/skeleton';
import { useRoster } from '@hooks/useQueryHooks';
import { ROSTER_STATUS_TONE, rosterStatusLabel, statusLabel } from '@utils/status';
import { cn } from '@/lib/utils';

const toIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromIso = (s) => new Date(`${s}T00:00:00`);
const addDays = (s, n) => {
  const d = fromIso(s);
  d.setDate(d.getDate() + n);
  return toIso(d);
};

const RosterPage = () => {
  const [weekStart, setWeekStart] = useState(() => toIso(new Date()));
  const [selectedDay, setSelectedDay] = useState(weekStart);
  const weekEnd = addDays(weekStart, 6);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const { data, isLoading, error, refetch, isFetching } = useRoster(weekStart, weekEnd);

  const slots = data?.slots || [];
  const allEntries = data?.entries || [];
  const entries = allEntries.filter((e) => e.work_date === selectedDay);
  const hasData = slots.length > 0 || allEntries.length > 0;
  const fatal = Boolean(error && !hasData);
  const partial = !isLoading && !fatal && (Boolean(error) || slots.length !== 2);

  const goto = (day) => { setWeekStart(day); setSelectedDay(day); };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">My schedule</h1>
        <p className="mt-1 text-base text-muted-foreground">Your jobs for each day</p>
      </div>

      <div className="flex items-center justify-between gap-2">
        <Button variant="outline" size="icon-lg" aria-label="Previous week" onClick={() => goto(addDays(weekStart, -7))}>
          <ChevronLeft aria-hidden="true" />
        </Button>
        <Button variant="outline" className="h-11" onClick={() => goto(toIso(new Date()))}>Today</Button>
        <Button variant="outline" size="icon-lg" aria-label="Next week" onClick={() => goto(addDays(weekStart, 7))}>
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {days.map((day) => {
          const d = fromIso(day);
          const selected = day === selectedDay;
          return (
            <Button
              key={day}
              variant="outline"
              aria-pressed={selected}
              onClick={() => setSelectedDay(day)}
              className={cn('h-16 flex-col gap-0 px-0', selected && 'border-primary bg-primary/10 text-primary')}
            >
              <span className="text-xs font-semibold uppercase">{d.toLocaleDateString('en-IN', { weekday: 'short' })}</span>
              <span className="text-lg font-bold text-foreground">{d.getDate()}</span>
            </Button>
          );
        })}
      </div>

      {isLoading && (
        <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading your schedule">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      )}

      {!isLoading && fatal && (
        <Card padding="p-5">
          <div role="alert" className="flex flex-col gap-3">
            <p className="text-lg font-semibold text-foreground">Your schedule did not load</p>
            <p className="text-base text-muted-foreground">Check your internet and try again.</p>
            <Button variant="outline" className="h-12 w-full sm:w-auto" disabled={isFetching} onClick={() => refetch()}>
              {isFetching ? 'Loading…' : 'Try again'}
            </Button>
          </div>
        </Card>
      )}

      {partial && (
        <Card padding="p-4">
          <div role="alert" className="flex flex-col gap-3">
            <p className="text-base font-semibold text-warning">Some times are missing</p>
            <p className="text-base text-muted-foreground">
              {error ? 'Showing what was saved. Latest changes could not be loaded.' : 'We show the times we have.'}
            </p>
            {error && (
              <Button variant="outline" className="h-12 w-full sm:w-auto" disabled={isFetching} onClick={() => refetch()}>
                {isFetching ? 'Loading…' : 'Try again'}
              </Button>
            )}
          </div>
        </Card>
      )}

      {!isLoading && !fatal && allEntries.length === 0 && (
        <Card padding="p-6">
          <div className="flex flex-col items-center gap-2 text-center">
            <CalendarX className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
            <p className="text-lg font-semibold text-foreground">No jobs this week</p>
            <p className="text-base text-muted-foreground">Use the arrows to look at another week.</p>
          </div>
        </Card>
      )}

      {!isLoading && !fatal && allEntries.length > 0 && [1, 2].map((n) => {
        const slot = slots.find((s) => s.slot_number === n);
        const entry = entries.find((e) => e.slot_number === n);
        const time = entry?.slot_start && entry?.slot_end
          ? `${entry.slot_start}–${entry.slot_end}`
          : slot ? `${slot.start_time}–${slot.end_time}` : 'Time pending';
        return (
          <Card key={n} padding="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold uppercase text-muted-foreground">{`Time ${n}`}</p>
                <p className="mt-1 font-mono text-base font-semibold tabular-nums text-foreground">{time}</p>
              </div>
              {entry && <StatusBadge tone={ROSTER_STATUS_TONE[entry.status]}>{rosterStatusLabel(entry)}</StatusBadge>}
            </div>
            {entry ? (
              <div className="mt-4 flex flex-col gap-2 border-l-2 border-primary pl-4">
                <p className="text-lg font-semibold text-foreground">{entry.job?.name || 'Job details unavailable'}</p>
                <span className="inline-flex items-center gap-1.5 text-base text-muted-foreground">
                  <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {entry.job?.customer_city || 'Location pending'}
                </span>
                {entry.job?.status && <p className="text-base text-muted-foreground">{statusLabel(entry.job.status)}</p>}
                <Button asChild variant="outline" className="h-12 w-full">
                  <Link to={`/dashboard/jobs/${entry.job_id}`}>Open job</Link>
                </Button>
                {entry.status === 'blocked' && (
                  <p className="text-sm text-warning">You cannot check in to this job yet. Open the job to see why.</p>
                )}
              </div>
            ) : (
              <p className="mt-4 text-center text-base text-muted-foreground">No job</p>
            )}
          </Card>
        );
      })}
    </div>
  );
};

export default RosterPage;
