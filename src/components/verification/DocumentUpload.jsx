import React, { useEffect, useRef, useState } from 'react';
import { verificationApi } from '@api/verificationApi';
import { useFileUpload } from '@hooks/useFileUpload';
import { useToast } from '@hooks/useToast';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { useAuthStore } from '@store/authStore';
import CallSupervisorButton from '@components/dashboard/CallSupervisorButton';
import Message from '@components/common/Message';
import Card from '@components/common/Card';
import Button from '@components/common/Button';
import FileUpload from '@components/common/FileUpload';
import { getApiErrorMessage } from '@api/apiErrors';

const DocumentUpload = ({ isDocumentUploaded, isIdVerified, onUploaded, onRefresh }) => {
  const toast = useToast();
  const navigate = useNavigate();
  const rejectionReason = useAuthStore((state) => state.user?.id_rejection_reason);
  const supervisorPhone = useAuthStore((state) => state.user?.supervisor_phone);
  const [justSent, setJustSent] = useState(false);
  const refreshRef = useRef(onRefresh);
  refreshRef.current = onRefresh;
  const rejected = Boolean(rejectionReason) && !justSent && !isIdVerified;
  const waiting = (isDocumentUploaded || justSent) && !rejected && !isIdVerified;
  const {
    file,
    preview,
    uploading,
    error,
    setUploading,
    handleFileSelect,
    clearFile,
  } = useFileUpload();

  // Waiting for approval: look again every 30 seconds while the screen is open.
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setInterval(() => { if (document.visibilityState === 'visible') refreshRef.current(true); }, 30000);
    return () => clearInterval(timer);
  }, [waiting]);

  const handleUpload = async () => {
    if (!file) {
      toast.error('Please select a file to upload');
      return;
    }

    setUploading(true);
    try {
      await verificationApi.uploadDocument(file);
      toast.success('Document sent for approval');
      onUploaded();
      setJustSent(true);
      clearFile();
      onRefresh(true);
    } catch (err) {
      const message = getApiErrorMessage(err);
      toast.error(message);
    } finally {
      setUploading(false);
    }
  };

  const handleContinue = () => {
    navigate('/dashboard');
  };

  if (waiting || isIdVerified) {
    return (
      <Card padding="p-6">
        <div className="pt-8 pb-8 text-center flex flex-col items-center">
          <CheckCircle2 className="mx-auto mb-4 h-16 w-16 text-success" />
          <h3 className="text-xl font-semibold text-foreground mb-2">{isIdVerified ? 'Your ID is approved' : 'ID sent. Waiting for approval.'}</h3>
          <p className="text-muted-foreground mb-6">{isIdVerified ? 'You can now see your jobs and check in.' : 'Your supervisor will review it. You do not need to send it again. Check here to see if it is approved.'}</p>
          <Button size="lg" onClick={isIdVerified ? handleContinue : () => onRefresh()}>
            {isIdVerified ? 'Go to my jobs' : 'Check approval status'}
          </Button>
          {!isIdVerified && <div className="mt-3"><CallSupervisorButton phone={supervisorPhone} className="h-12 w-full" /></div>}
        </div>
      </Card>
    );
  }

  return (
    <Card title="Your ID" padding="p-6">
      <p className="mb-6 text-base text-muted-foreground">Take a clear photo of one of these: Aadhaar card, PAN card, driving licence, voter ID or passport. Your jobs and check-in open once your supervisor approves it.</p>
        <div>
        {rejected && (
          <div className="mb-6">
            <Message>{`Your ID was not accepted. ${rejectionReason}`}</Message>
          </div>
        )}
        <FileUpload
          file={file}
          preview={preview}
          onFileSelect={handleFileSelect}
          onClear={clearFile}
          error={error}
          label="Identity document"
          disabled={uploading}
        />

        <div className="flex gap-3 mt-8">
          <Button
            size="lg"
            fullWidth
            disabled={!file || uploading}
            onClick={handleUpload}
          >
            {uploading ? "Sending..." : rejected ? "Send again" : "Send for approval"}
          </Button>
        </div>

        <p className="text-base text-muted-foreground text-center mt-4">
          Photo (JPG or PNG) or PDF, up to 5 MB.
        </p>
      </div>
    </Card>
  );
};

export default DocumentUpload;
