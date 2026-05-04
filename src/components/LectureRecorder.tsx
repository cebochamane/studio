import { useState } from 'react';
import { useRecorder } from '@/hooks/useRecorder';
import { useLectures } from '@/hooks/useLectures';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, Square, Pause, Play, Save, Trash2, AlertCircle } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

const formatTime = (s: number) => {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
};

const LectureRecorder = () => {
  const {
    isRecording, isPaused, recordingTime, recording, error,
    startRecording, stopRecording, pauseRecording, resumeRecording, discardRecording,
  } = useRecorder();
  const { addLecture } = useLectures();

  const [title, setTitle] = useState('');
  const [course, setCourse] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!recording) return;
    if (!title.trim()) {
      toast({ title: 'Please enter a lecture title', variant: 'destructive' });
      return;
    }

    setSaving(true);

    // Generate a mock transcript (placeholder for Azure Speech-to-Text)
    const transcript = `[Transcript placeholder] This lecture "${title.trim()}" was recorded on ${new Date().toLocaleDateString()}. Connect Azure Speech-to-Text to generate real transcripts.`;

    // Store audio as base64 in localStorage (prototype — replace with Azure Blob Storage)
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result as string;
      addLecture({
        title: title.trim(),
        course: course.trim() || 'Uncategorized',
        dateRecorded: new Date().toISOString(),
        audioBlobUrl: base64,
        transcript,
        duration: recordingTime,
      });

      toast({ title: 'Lecture saved successfully' });
      setTitle('');
      setCourse('');
      discardRecording();
      setSaving(false);
    };
    reader.readAsDataURL(recording.blob);
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-6">
      <div className="text-foreground mb-4" style={{ fontFamily: "'Lora', serif", fontSize: '20px', fontWeight: 500 }}>
        Lecture Recorder
      </div>

      {error && (
        <div className="flex items-center gap-2 text-destructive mb-4 text-sm">
          <AlertCircle className="w-4 h-4" />
          {error}
        </div>
      )}

      {/* Recording controls */}
      <div className="flex flex-col items-center">
        {/* Timer display */}
        <AnimatePresence mode="wait">
          {(isRecording || recording) && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="mb-4"
            >
              <span className="text-foreground" style={{ fontFamily: "'Geist', sans-serif", fontSize: '36px', fontWeight: 300 }}>
                {formatTime(recordingTime)}
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Waveform indicator */}
        {isRecording && !isPaused && (
          <div className="flex items-center gap-1 mb-4">
            {[...Array(5)].map((_, i) => (
              <motion.div
                key={i}
                className="w-1 bg-destructive rounded-full"
                animate={{ height: [8, 20, 8] }}
                transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.1 }}
              />
            ))}
          </div>
        )}

        {/* Buttons */}
        <div className="flex items-center gap-3">
          {!isRecording && !recording && (
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={startRecording}
              className="bg-destructive text-destructive-foreground px-6 py-3 rounded-full flex items-center gap-2 hover:opacity-80 transition-opacity"
            >
              <Mic className="w-4 h-4" />
              Record
            </motion.button>
          )}

          {isRecording && (
            <>
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={isPaused ? resumeRecording : pauseRecording}
                className="border border-border text-foreground px-4 py-3 rounded-full hover:bg-secondary transition-colors"
              >
                {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={stopRecording}
                className="bg-primary text-primary-foreground px-6 py-3 rounded-full flex items-center gap-2 hover:opacity-80 transition-opacity"
              >
                <Square className="w-4 h-4" />
                Stop
              </motion.button>
            </>
          )}
        </div>

        {/* Playback & save */}
        {recording && !isRecording && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full mt-6 space-y-4"
          >
            <audio src={recording.url} controls className="w-full" />

            <input
              type="text"
              placeholder="Lecture title *"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            />
            <input
              type="text"
              placeholder="Course (optional)"
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            />

            <div className="flex items-center gap-3">
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={handleSave}
                disabled={saving}
                className="bg-primary text-primary-foreground px-6 py-3 rounded-full flex items-center gap-2 hover:opacity-80 transition-opacity disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Lecture'}
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={discardRecording}
                className="border border-border text-muted-foreground px-4 py-3 rounded-full hover:bg-secondary transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </motion.button>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default LectureRecorder;
