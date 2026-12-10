// A live front-camera selfie for check-in. Uses the camera stream itself rather
// than a file input: `capture` is only a hint, and some browsers still offer the
// gallery, which would let an old photo stand in for being on site.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Button from '@components/common/Button';
import { Camera } from 'lucide-react';

// ponytail: 1280px wide is plenty to recognise a face and stays well under the 5 MB limit.
const MAX_WIDTH = 1280;

const cameraErrorMessage = (err) => {
  if (!navigator.mediaDevices?.getUserMedia) return 'This browser cannot open the camera. Open this page in Chrome, then try again.';
  if (err?.name === 'NotAllowedError') return 'The camera is turned off for this site. Tap the icon left of the web address, tap Permissions, turn on Camera, then tap Try again.';
  if (err?.name === 'NotFoundError') return 'No front camera was found on this phone.';
  return 'The camera did not open. Close other apps using the camera, then tap Try again.';
};

const SelfieCamera = ({ onCapture, className = '' }) => {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  const stop = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setReady(false);
  };

  const start = useCallback(async () => {
    setError('');
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported');
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setReady(true);
    } catch (err) {
      setError(cameraErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    start();
    return stop;
  }, [start]);

  const capture = () => {
    const video = videoRef.current;
    if (!video?.videoWidth) return;
    const scale = Math.min(1, MAX_WIDTH / video.videoWidth);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) return setError('The photo did not save. Tap Try again.');
      stop();
      onCapture(new File([blob], `selfie-${Date.now()}.jpg`, { type: 'image/jpeg' }));
    }, 'image/jpeg', 0.85);
  };

  return (
    <div className={`space-y-3 ${className}`}>
      {/* Mirrored like a mirror; the saved photo is not. */}
      <video ref={videoRef} playsInline muted aria-label="Front camera" className={`h-72 w-full rounded-lg border border-border bg-muted object-cover -scale-x-100 ${ready ? '' : 'hidden'}`} />
      {!ready && !error && <p role="status" className="py-8 text-center text-base text-muted-foreground">Opening the camera…</p>}
      {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-base text-destructive">{error}</p>}
      {error
        ? <Button onClick={start} className="h-12 w-full text-base">Try again</Button>
        : <Button onClick={capture} disabled={!ready} className="h-12 w-full text-base"><Camera /> Take selfie</Button>}
    </div>
  );
};

export default SelfieCamera;
