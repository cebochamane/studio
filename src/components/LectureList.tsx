import { useState } from 'react';
import { useLectures, Lecture } from '@/hooks/useLectures';
import { useAuth } from '@/contexts/AuthContext';
import TranscriptViewer from '@/components/TranscriptViewer';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, Trash2, FileText, BookOpen } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

const formatDuration = (s: number) => {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}m ${sec}s`;
};

const LectureList = () => {
  const { user } = useAuth();
  const isHighSchool = user?.educationLevel === 'high_school';
  const { lectures, deleteLecture } = useLectures();
  const [playing, setPlaying] = useState<string | null>(null);
  const [viewingTranscript, setViewingTranscript] = useState<Lecture | null>(null);

  const handlePlay = (lecture: Lecture) => {
    setPlaying(lecture.id);
    const audio = new Audio(lecture.audioBlobUrl);
    audio.onended = () => setPlaying(null);
    audio.play().catch(() => {
      toast({ title: 'Audio could not be played', variant: 'destructive' });
      setPlaying(null);
    });
  };

  if (lectures.length === 0) {
    return (
      <div className="bg-card border border-border rounded-2xl p-6">
        <div className="text-foreground mb-4" style={{ fontFamily: "'Lora', serif", fontSize: '20px', fontWeight: 500 }}>
          {isHighSchool ? 'Class Recordings' : 'Lecture Library'}
        </div>
        <div className="flex flex-col items-center py-8 text-muted-foreground">
          <BookOpen className="w-10 h-10 mb-3 opacity-40" />
          <p className="text-sm">{isHighSchool ? 'No recordings yet' : 'No lectures recorded yet'}</p>
          <p className="text-xs mt-1">{isHighSchool ? 'Use the recorder to capture your first class' : 'Use the recorder to capture your first lecture'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card border border-border rounded-2xl p-6">
      <div className="text-foreground mb-4" style={{ fontFamily: "'Lora', serif", fontSize: '20px', fontWeight: 500 }}>
        {isHighSchool ? 'Class Recordings' : 'Lecture Library'}
      </div>
      <div className="space-y-3">
        <AnimatePresence>
          {lectures.map((lecture, i) => (
            <motion.div
              key={lecture.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ delay: i * 0.05 }}
              className="border border-border rounded-xl p-4 hover:bg-secondary transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="text-foreground text-sm font-medium truncate">{lecture.title}</div>
                  <div className="text-muted-foreground text-xs mt-1">
                    {lecture.course} · {new Date(lecture.dateRecorded).toLocaleDateString()} · {formatDuration(lecture.duration)}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <motion.button
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={() => handlePlay(lecture)}
                    className="p-2 rounded-full hover:bg-accent transition-colors"
                    title="Play"
                  >
                    <Play className={`w-4 h-4 ${playing === lecture.id ? 'text-destructive' : 'text-foreground'}`} />
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={() => setViewingTranscript(lecture)}
                    className="p-2 rounded-full hover:bg-accent transition-colors"
                    title="View transcript"
                  >
                    <FileText className="w-4 h-4 text-foreground" />
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={() => deleteLecture(lecture.id)}
                    className="p-2 rounded-full hover:bg-accent transition-colors"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4 text-muted-foreground" />
                  </motion.button>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <TranscriptViewer
        lecture={viewingTranscript}
        open={!!viewingTranscript}
        onClose={() => setViewingTranscript(null)}
      />
    </div>
  );
};

export default LectureList;
