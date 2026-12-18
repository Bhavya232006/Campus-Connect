import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { FileText, Image, File, Download, Eye } from 'lucide-react';

interface AttachmentViewerProps {
  fileUrl: string;
  fileType?: string;
  fileSize?: number;
}

const AttachmentViewer: React.FC<AttachmentViewerProps> = ({ fileUrl, fileType, fileSize }) => {
  const [isOpen, setIsOpen] = useState(false);

  const getFileIcon = () => {
    if (!fileType) return <File className="w-4 h-4" />;

    if (fileType.startsWith('image/')) return <Image className="w-4 h-4" />;
    if (fileType.startsWith('text/') || fileType.includes('pdf')) return <FileText className="w-4 h-4" />;
    return <File className="w-4 h-4" />;
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return '';
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
  };

  const isImage = fileType?.startsWith('image/');
  const isPDF = fileType?.includes('pdf');

  const handleDownload = async () => {
    try {
      const response = await fetch(fileUrl, {
        method: 'GET',
        headers: {
          'Cache-Control': 'no-cache',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);

      // Extract filename from URL or create a default one
      const urlParts = fileUrl.split('/');
      const filename = urlParts[urlParts.length - 1] || `attachment.${fileType?.split('/')[1] || 'file'}`;

      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.style.display = 'none';

      document.body.appendChild(a);
      a.click();

      // Clean up
      setTimeout(() => {
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      }, 100);

    } catch (error) {
      console.error('Download failed:', error);
      // Fallback: try opening in new tab
      try {
        const link = document.createElement('a');
        link.href = fileUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } catch (fallbackError) {
        console.error('Fallback download also failed:', fallbackError);
        // Last resort: direct window.open
        window.open(fileUrl, '_blank');
      }
    }
  };

  const renderContent = () => {
    if (isImage) {
      return (
        <div className="flex justify-center">
          <img
            src={fileUrl}
            alt="Attachment"
            className="max-w-full max-h-96 object-contain rounded-lg"
            onError={(e) => {
              console.error('Failed to load image:', e);
              e.currentTarget.style.display = 'none';
              e.currentTarget.nextElementSibling?.classList.remove('hidden');
            }}
          />
          <div className="hidden text-center text-muted-foreground">
            <File className="w-12 h-12 mx-auto mb-2" />
            <p>Failed to load image</p>
          </div>
        </div>
      );
    }

    if (isPDF) {
      return (
        <div className="w-full h-96">
          <iframe
            src={fileUrl}
            className="w-full h-full border rounded-lg"
            title="PDF Viewer"
            onError={(e) => {
              console.error('Failed to load PDF:', e);
              e.currentTarget.style.display = 'none';
              e.currentTarget.nextElementSibling?.classList.remove('hidden');
            }}
          />
          <div className="hidden text-center text-muted-foreground">
            <FileText className="w-12 h-12 mx-auto mb-2" />
            <p>Failed to load PDF</p>
          </div>
        </div>
      );
    }

    // For other file types, show download option
    return (
      <div className="text-center py-8">
        <File className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
        <p className="text-muted-foreground mb-4">
          This file type cannot be previewed directly.
        </p>
        <Button onClick={handleDownload}>
          <Download className="w-4 h-4 mr-2" />
          Download File
        </Button>
      </div>
    );
  };

  return (
    <div className="flex items-center gap-2">
      {getFileIcon()}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger asChild>
          <Button variant="link" className="p-0 h-auto text-sm text-primary underline">
            <Eye className="w-4 h-4 mr-1" />
            View attachment
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {getFileIcon()}
              Attachment
              {fileSize && <span className="text-sm font-normal text-muted-foreground">
                ({formatFileSize(fileSize)})
              </span>}
            </DialogTitle>
          </DialogHeader>
          <div className="mt-4">
            {renderContent()}
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={handleDownload}>
              <Download className="w-4 h-4 mr-2" />
              Download
            </Button>
            <Button onClick={() => setIsOpen(false)}>Close</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AttachmentViewer;
