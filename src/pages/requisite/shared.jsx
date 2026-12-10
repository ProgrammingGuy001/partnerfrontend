import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Button from '@components/common/Button';
import Card from '@components/common/Card';
import { Label } from '@components/ui/label';
import { DEPARTMENTS } from './helpers';

export const PageHeader = ({ title, subtitle, back, action }) => (
  <div className="space-y-2">
    {back ? (
      <Button asChild variant="ghost" size="sm" className="-ml-3">
        <Link to={back.to}><ArrowLeft aria-hidden="true" />{back.label}</Link>
      </Button>
    ) : null}
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="space-y-0.5">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        {subtitle ? <p className="text-base text-muted-foreground">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  </div>
);

// tone: 'danger' | 'warning'
export const Notice = ({ tone = 'danger', title, children, onRetry, retrying }) => (
  <Card
    className={tone === 'warning' ? 'border-warning/30 bg-warning/10 shadow-none' : 'border-destructive/30 bg-destructive/10 shadow-none'}
    padding="flex flex-wrap items-center justify-between gap-3 p-4 text-sm"
  >
    <div role="alert" className="space-y-0.5">
      {title ? <p className="font-semibold">{title}</p> : null}
      <p>{children}</p>
    </div>
    {onRetry ? <Button variant="outline" className="h-12" loading={retrying} onClick={onRetry}>Try again</Button> : null}
  </Card>
);

export const EmptyBlock = ({ title, subtitle, children }) => (
  <Card padding="space-y-2 p-8 text-center">
    <p className="text-base font-semibold">{title}</p>
    {subtitle ? <p className="text-sm text-muted-foreground">{subtitle}</p> : null}
    {children}
  </Card>
);

export const Field = ({ label, error, children }) => (
  <div className="space-y-1.5">
    <Label>{label}</Label>
    {children}
    {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
  </div>
);

export const DepartmentPicker = ({ value, onChange }) => (
  <div className="flex flex-wrap gap-2">
    {DEPARTMENTS.map((dept) => {
      const selected = value === dept.value;
      return (
        <Button
          key={dept.value}
          size="sm"
          variant={selected ? 'primary' : 'outline'}
          aria-pressed={selected}
          onClick={() => onChange(selected ? null : dept.value)}
        >
          {dept.label}
        </Button>
      );
    })}
  </div>
);
