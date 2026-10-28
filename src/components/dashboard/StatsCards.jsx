import React from 'react';
import { formatters } from '@utils/formatters';
import { CheckCircle2, Clock, IndianRupee, Trophy } from 'lucide-react';
import { Card, CardContent } from '@components/ui/card';

const StatsCards = ({ stats, totalJobs = 0, completionRate = 0, isInternal = false }) => {
  const averageEarning = stats.completedJobs
    ? stats.totalEarnings / stats.completedJobs
    : 0;

  const backlogJobs = Math.max(totalJobs - stats.completedJobs - stats.inProgressJobs, 0);

  const baseCards = [
    {
      title: 'In progress',
      value: stats.inProgressJobs,
      subtitle: `${backlogJobs} to start`,
      icon: Clock,
    },
    {
      title: 'Completed',
      value: stats.completedJobs,
      subtitle: `${completionRate}% done`,
      icon: CheckCircle2,
    },
  ];

  // External partners are paid a rate, so they see Earnings and never Incentives.
  // Internal members are salaried, so they see Incentives and never Earnings.
  const financialCards = isInternal
    ? [
        {
          title: 'Incentives',
          value: formatters.currency(stats.totalIncentives),
          subtitle: 'Total pool',
          icon: Trophy,
        },
      ]
    : [
        {
          title: 'Earnings',
          value: formatters.currency(stats.totalEarnings),
          subtitle: `${formatters.currency(averageEarning)} avg per job`,
          icon: IndianRupee,
        },
      ];

  const cards = [...baseCards, ...financialCards];

  // Three cards: two base + one financial. Phones stay 2-up and the odd card fills its row.
  return (
    <section aria-label="Your numbers" className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
      {cards.map((card) => (
        <Card key={card.title} className="gap-0 py-4 shadow-none max-sm:last:col-span-2 sm:py-5">
          <CardContent className="space-y-1.5 px-4 sm:px-5">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm font-medium text-muted-foreground">{card.title}</p>
              <card.icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </div>
            <p className="truncate font-mono text-2xl font-semibold tracking-tight tabular-nums">{card.value}</p>
            <p className="truncate text-xs text-muted-foreground">{card.subtitle}</p>
          </CardContent>
        </Card>
      ))}
    </section>
  );
};

export default StatsCards;
