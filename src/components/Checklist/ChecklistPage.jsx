// components/Checklist/ChecklistPage.jsx
import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import useChecklistStore from '../../store/checklistStore';
import { checklistApi } from '../../api/checklistApi';
import ChecklistHeader from './ChecklistHeader';
import ChecklistStats from './ChecklistStats';
import ChecklistItem from './ChecklistItem';
import LoadingSpinner from '../common/LoadingSpinner';
import Card from '../common/Card';
import Button from '../common/Button';
import { getApiErrorMessage } from '../../api/apiErrors';


// Matches the 10MB ceiling the mobile client shows for checklist documents.
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

/**
 * Main Checklist Page Component
 * 
 * Features:
 * - Bulk data loading on mount
 * - Each item saves on its own
 */

const ChecklistPage = () => {
  const { jobId, checklistId } = useParams();
  
  // Zustand selectors for optimized re-renders
  const checklist = useChecklistStore(state => state.checklist);
  const items = useChecklistStore(state => state.items);
  const jobTitle = useChecklistStore(state => state.jobTitle);
  const isLoading = useChecklistStore(state => state.isLoading);
  const error = useChecklistStore(state => state.error);
  const warning = useChecklistStore(state => state.warning);
  const isSaving = useChecklistStore(state => state.isSaving);
  
  // Actions
  const fetchChecklist = useChecklistStore(state => state.fetchChecklist);
  // console.log('ChecklistPage - fetchChecklist:', fetchChecklist);
  const resetStore = useChecklistStore(state => state.resetStore);
  const uploadChecklistDocument = useChecklistStore(state => state.uploadChecklistDocument);
  const [spreadsheet, setSpreadsheet] = useState(null);
  const [documentError, setDocumentError] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  // console.log('ChecklistPage - resetStore:', resetStore);

  // Load checklist data on mount
  useEffect(() => {
    if (jobId && checklistId) {
      void fetchChecklist(Number(jobId), Number(checklistId)).catch(() => {});
    }

    // Cleanup on unmount
    return () => {
      resetStore();
    };
  }, [jobId, checklistId, fetchChecklist, resetStore]);

  // Show loading state
  if (isLoading) {
    return <LoadingSpinner message="Loading checklist..." />;
  }

  // Show error state
  if (error && !checklist) {
    return (
      <div className="mx-auto max-w-7xl space-y-3 px-4 py-8 sm:px-6 lg:px-8">
        <Card className="border-destructive/30 bg-destructive/5">
          <p className="font-semibold text-destructive">Checklist unavailable</p>
          <p role="alert" className="mt-1 text-sm text-destructive">{error}</p>
        </Card>
        <Button
          variant="outline"
          onClick={() => fetchChecklist(Number(jobId), Number(checklistId))}
        >
          Try again
        </Button>
      </div>
    );
  }

  // Show empty state
  if (!checklist) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Card className="text-center">
          <p className="font-semibold text-foreground">No checklist found</p>
          <p className="mt-1 text-sm text-muted-foreground">Return to the job and choose an assigned checklist.</p>
        </Card>
      </div>
    );
  }

  const exportChecklist = async () => {
    setDocumentError('');
    setIsExporting(true);
    try {
      await checklistApi.exportChecklist(Number(jobId), Number(checklistId));
    } catch (exportError) {
      setDocumentError(getApiErrorMessage(exportError));
    } finally {
      setIsExporting(false);
    }
  };

  const uploadSpreadsheet = async () => {
    if (!spreadsheet) return;
    setDocumentError('');
    try {
      await uploadChecklistDocument(spreadsheet);
      setSpreadsheet(null);
    } catch (uploadError) {
      setDocumentError(getApiErrorMessage(uploadError));
    }
  };

  const documentActions = (
    <div className="space-y-4">
        <Button variant="outline" className="h-12 text-base" onClick={exportChecklist} loading={isExporting} loadingLabel="Exporting…">
          Download PDF
        </Button>
        <div className="space-y-3">
          <p className="text-base text-muted-foreground">Filled this checklist on paper? Upload it here instead.</p>
          {checklist.document_link && (
            <a href={checklist.document_link} target="_blank" rel="noreferrer" className="inline-block text-base font-semibold text-primary underline underline-offset-2">
              See uploaded checklist
            </a>
          )}
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
            aria-label="Completed checklist file"
            onChange={(event) => {
              const file = event.target.files?.[0] || null;
              if (file && file.size > MAX_DOCUMENT_BYTES) {
                setSpreadsheet(null);
                setDocumentError('That file is too big. Choose a file under 10 MB.');
                return;
              }
              setSpreadsheet(file);
              setDocumentError('');
            }}
            className="block w-full text-base text-muted-foreground file:mr-3 file:h-12 file:rounded-md file:border-0 file:bg-secondary file:px-4 file:text-base file:font-semibold file:text-secondary-foreground"
          />
          <Button className="h-12 text-base" onClick={uploadSpreadsheet} disabled={!spreadsheet || isSaving} loading={isSaving} loadingLabel="Uploading…">
            {checklist.document_link ? 'Replace file' : 'Upload file'}
          </Button>
          {documentError && <p role="alert" className="text-base font-medium text-destructive">{documentError}</p>}
        </div>
      </div>
  );

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-8">
      <ChecklistHeader
        jobTitle={jobTitle}
        checklistName={checklist.name}
        checklistDescription={checklist.description}
      />

      {(error || warning) ? (
        <Card className={error ? 'border-destructive/30 bg-destructive/5' : 'border-warning/30 bg-warning/5'} padding="p-4">
          <p role="alert" className={`text-base ${error ? 'text-destructive' : 'text-warning'}`}>{error || warning}</p>
          {error && (
            <Button variant="outline" className="mt-3 h-12 text-base" onClick={() => fetchChecklist(Number(jobId), Number(checklistId))}>
              Reload checklist
            </Button>
          )}
        </Card>
      ) : null}

      {checklist.completed_by_pdf && <p role="status" className="text-base font-medium text-primary">This checklist was completed with an uploaded file.</p>}
      {!checklist.completed_by_pdf && (
        <>
          <ChecklistStats />
          {items.length === 0 ? (
            <p className="text-base text-muted-foreground">This checklist has no items. Use the PDF below.</p>
          ) : (
            items.map((item) => <ChecklistItem key={item.id} item={item} />)
          )}
        </>
      )}

      {items.length === 0 && !checklist.completed_by_pdf ? (
        <Card padding="p-4">{documentActions}</Card>
      ) : (
        <details className="rounded-xl border border-border bg-card p-4">
          <summary className="flex min-h-12 cursor-pointer items-center text-base font-semibold text-foreground">Other options</summary>
          <div className="mt-3">{documentActions}</div>
        </details>
      )}
    </div>
  );
};

export default ChecklistPage;
