import { Lecture } from '@/hooks/useLectures';
import { X } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface TranscriptViewerProps {
  lecture: Lecture | null;
  open: boolean;
  onClose: () => void;
}

const TranscriptViewer = ({ lecture, open, onClose }: TranscriptViewerProps) => {
  if (!lecture) return null;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: "'Lora', serif", fontWeight: 500 }}>
            {lecture.title}
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            {lecture.course} · {new Date(lecture.dateRecorded).toLocaleDateString()}
          </p>
        </DialogHeader>

        {/* Audio player */}
        <audio src={lecture.audioBlobUrl} controls className="w-full my-2" />

        {/* Transcript */}
        <div className="text-foreground mb-2" style={{ fontFamily: "'Lora', serif", fontSize: '16px', fontWeight: 500 }}>
          Transcript
        </div>
        <ScrollArea className="flex-1 min-h-0 max-h-[40vh]">
          <div className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap pr-4">
            {lecture.transcript ? lecture.transcript : 'Transcript is still processing. Check back soon.'}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};

export default TranscriptViewer;
