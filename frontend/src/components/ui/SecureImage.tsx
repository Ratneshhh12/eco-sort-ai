import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { fetchProtectedImageBlobUrl } from '../../services/api';

interface SecureImageProps {
  path: string;
  alt: string;
  className?: string;
}

export function SecureImage({ path, alt, className = '' }: SecureImageProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    fetchProtectedImageBlobUrl(path)
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setBlobUrl(url);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [path]);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 text-slate-400 rounded-xl border border-slate-200 ${className}`}
      >
        <ImageOff className="h-6 w-6 mb-1" />
        <span className="text-xs">Image unavailable</span>
      </div>
    );
  }

  if (!blobUrl) {
    return (
      <div
        className={`animate-pulse bg-slate-200/70 rounded-xl ${className}`}
        aria-label="Loading image"
      />
    );
  }

  return <img src={blobUrl} alt={alt} className={className} />;
}
