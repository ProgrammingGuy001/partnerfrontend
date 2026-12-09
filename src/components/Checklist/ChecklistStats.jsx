// components/Checklist/ChecklistStats.jsx
import React from 'react';
import useChecklistStore from '../../store/checklistStore';
import Card from '../common/Card';

const ChecklistStats = () => {
  const { totalItems, checkedCount, approvedCount } = useChecklistStore((state) => state.stats);
  const percent = totalItems ? Math.round((checkedCount / totalItems) * 100) : 0;

  return (
    <Card padding="p-4">
      <p className="text-xl font-semibold text-foreground">
        {checkedCount} of {totalItems} done
      </p>
      <div
        role="progressbar"
        aria-label="Items done"
        aria-valuemin={0}
        aria-valuemax={totalItems}
        aria-valuenow={checkedCount}
        className="mt-3 h-3 w-full rounded-full bg-secondary"
      >
        <div className="h-3 rounded-full bg-primary transition-all" style={{ width: `${percent}%` }} />
      </div>
      {approvedCount > 0 && (
        <p className="mt-2 text-sm text-muted-foreground">{approvedCount} approved by your supervisor</p>
      )}
    </Card>
  );
};

export default ChecklistStats;
