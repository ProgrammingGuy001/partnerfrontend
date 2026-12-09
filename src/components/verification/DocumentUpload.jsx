import React from 'react';
import { verificationApi } from '@api/verificationApi';
import { useFileUpload } from '@hooks/useFileUpload';
import { useToast } from '@hooks/useToast';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@components/ui/card';
import Button from '@components/common/Button';
import FileUpload from '@components/common/FileUpload';
import { getApiErrorMessage } from '@api/apiErrors';

const DocumentUpload = ({ isDocumentUploaded, isIdVerified, onUploaded, onRefresh }) => {
  const toast = useToast();
  const navigate = useNavigate();
  const {
    file,
    preview,
    uploading,
    error,
    setUploading,
    handleFileSelect,
    clearFile,
  } = useFileUpload();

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
      clearFile();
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

  if (isDocumentUploaded || isIdVerified) {
    return (
      <Card className="border-border/80">
        <CardContent className="pt-8 pb-8 text-center flex flex-col items-center">
          <CheckCircle2 className="mx-auto mb-4 h-16 w-16 text-success" />
          <h3 className="text-xl font-semibold text-foreground mb-2">{isIdVerified ? 'Your ID is approved' : 'ID sent. Waiting for approval.'}</h3>
          <p className="text-muted-foreground mb-6">{isIdVerified ? 'You can now see your jobs and check in.' : 'Your supervisor will review it. You do not need to send it again. Check here to see if it is approved.'}</p>
          <Button size="lg" onClick={isIdVerified ? handleContinue : onRefresh}>
            {isIdVerified ? 'Go to my jobs' : 'Check approval status'}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border/80 transition-all">
      <CardHeader>
        <CardTitle className="text-xl">Send your identity document</CardTitle>
        <CardDescription>
          Take a clear photo of one of these: Aadhaar card, PAN card, driving licence, voter ID or passport. Your jobs and check-in open once your supervisor approves it.
        </CardDescription>
      </CardHeader>
      <CardContent>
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
            {uploading ? "Sending..." : "Send for approval"}
          </Button>
        </div>

        <p className="text-xs text-muted-foreground text-center mt-4">
          Photo (JPG or PNG) or PDF, up to 5 MB.
        </p>
      </CardContent>
    </Card>
  );
};

export default DocumentUpload;
