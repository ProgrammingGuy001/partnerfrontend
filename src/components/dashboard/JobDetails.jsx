import React from 'react';
import Card from '@components/common/Card';
import { formatters } from '@utils/formatters';
import { useToast } from '@hooks/useToast';
import { useAuthStore } from '@/store/authStore';
import Button from '@components/common/Button';
import {
  Banknote,
  Calendar,
  Copy,
  FileText,
  Map,
  MapPin,
  Paperclip,
  Ruler,
  User,
} from 'lucide-react';

const JobDetails = ({ job }) => {
  const toast = useToast();
  const user = useAuthStore((state) => state.user);
  const isInternal = user?.is_internal;

  const copyToClipboard = async (value, label) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error(`Failed to copy ${label.toLowerCase()}`);
    }
  };

  const details = [
    {
      label: 'Customer',
      value: job.customer_name || 'N/A',
      icon: User,
    },
    {
      label: 'Job Type',
      value: job.type || 'N/A',
      icon: FileText,
    },
    {
      label: 'Address',
      value: (
        <Button
          variant="ghost"
          type="button"
          className="h-auto justify-start whitespace-normal p-0 text-left break-words hover:text-primary"
          title={[job.address_line_1, job.address_line_2, job.city, job.state, job.pincode].filter(Boolean).join(', ')}
          onClick={() => copyToClipboard([job.address_line_1, job.address_line_2, job.city, job.state, job.pincode].filter(Boolean).join(', '), 'Address')}
        >
          {[job.address_line_1, job.address_line_2].filter(Boolean).join(', ') || 'N/A'}
          {(job.city || job.state || job.pincode) && (
            <>
              <br />
              <span className="text-xs text-muted-foreground">
                {[job.city, job.state, job.pincode].filter(Boolean).join(', ')}
              </span>
            </>
          )}
        </Button>
      ),
      icon: MapPin,
    },
    {
      label: 'Size',
      value: job.size || 'N/A',
      icon: Ruler,
    },
    ...(!isInternal ? [{
      label: 'Rate',
      value: <span className="font-mono tabular-nums">{formatters.currency(job.rate)}</span>,
      icon: Banknote,
    }] : []),
    {
      label: 'Google Map Link',
      value: job.google_map_link ? (
        <a
          href={job.google_map_link}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-primary hover:underline"
        >
          <Map size={14} />
          Open location
        </a>
      ) : 'N/A',
      icon: MapPin,
    },
    {
      label: 'Start Date',
      value: formatters.date(job.start_date) || 'N/A',
      icon: Calendar,
    },
    {
      label: 'Delivery Date',
      value: formatters.date(job.delivery_date) || 'N/A',
      icon: Calendar,
    },
    ...(job.drawing_document_link ? [{
      label: 'Job Drawing',
      value: (
        <a
          href={job.drawing_document_link}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
        >
          Open drawing
        </a>
      ),
      icon: Paperclip,
    }] : []),
  ];

  return (
    <Card title="Job details" padding="p-4 sm:p-6">
      <div className="space-y-4">
        {/* Name and status live in the page header; this card lists the working facts. */}
        <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
          {details.map((detail, index) => (
            <div
              key={index}
              className="flex items-start gap-3 border-b py-3 last:border-b-0 sm:[&:nth-last-child(2)]:border-b-0"
            >
              <detail.icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div className="flex-1 min-w-0">
                <p className="text-xs text-muted-foreground mb-1">
                  {detail.label}
                </p>
                <div className="text-sm font-medium text-foreground break-words">
                  {detail.value}
                </div>
              </div>
              {detail.label === 'Address' && (job.address_line_1 || job.address_line_2 || job.city) && (
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  onClick={() => copyToClipboard([job.address_line_1, job.address_line_2, job.city, job.state, job.pincode].filter(Boolean).join(', '), 'Address')}
                  className="size-11 p-0 text-muted-foreground hover:text-foreground sm:size-8"
                  aria-label="Copy address"
                  title="Copy address"
                >
                  <Copy size={16} />
                </Button>
              )}
            </div>
          ))}
        </div>

        {job.description && (
          <div className="pt-4 border-t border-border">
            <h4 className="text-sm font-medium text-foreground mb-2">
              Description
            </h4>
            <p className="text-sm text-muted-foreground whitespace-pre-wrap">
              {job.description}
            </p>
          </div>
        )}
      </div>
    </Card>
  );
};

export default JobDetails;
