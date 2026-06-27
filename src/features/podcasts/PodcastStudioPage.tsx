import { useMemo, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { useLectures } from '@/hooks/useLectures';
import { toast } from '@/hooks/use-toast';
import { generatePodcast, getPodcastDownloadUrl } from './podcastsApi';

function buildPodcastScript(title: string, transcript: string, style: string, speakers: number): string {
  const trimmed = transcript.trim();
  if (!trimmed) return '';

  const lines = trimmed
    .split(/(?<=[.!?])\s+|\n+/)
    .map(line => line.trim())
    .filter(Boolean)
    .slice(0, 10);

  const speakerLabels = Array.from({ length: speakers }).map((_, idx) => `Host ${idx + 1}`);
  const intro = [`[Intro] Welcome to ${title}.`, `Style: ${style}.`, 'Today we are turning lecture notes into a study podcast.'];
  const body = lines.map((line, idx) => `[${speakerLabels[idx % speakerLabels.length]}] ${line}`);
  const outro = ['[Outro] That wraps up the recap. Review the key ideas and test yourself with the mock test tool.'];
  return [...intro, ...body, ...outro].join('\n\n');
}

const PodcastStudioPage = ({ embedded = false }: { embedded?: boolean }) => {
  const { lectures } = useLectures();
  const [lectureId, setLectureId] = useState(lectures[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [style, setStyle] = useState('educational');
  const [speakers, setSpeakers] = useState(2);
  const [script, setScript] = useState('');
  const [voiceName, setVoiceName] = useState('en-US-AriaNeural');
  const [generating, setGenerating] = useState(false);
  const [audioUrl, setAudioUrl] = useState('');
  const [estimatedDuration, setEstimatedDuration] = useState(0);

  const selectedLecture = useMemo(() => lectures.find(l => l.id === lectureId) ?? null, [lectures, lectureId]);

  const generate = () => {
    if (!selectedLecture) return;
    const nextScript = buildPodcastScript(title || selectedLecture.title, selectedLecture.transcript || selectedLecture.summary || '', style, speakers);
    if (!nextScript) {
      toast({ title: 'No transcript available yet', description: 'Wait for lecture processing to finish or paste content into the source hub.' });
      return;
    }
    setScript(nextScript);
    // Estimate duration: ~150 words per minute
    const wordCount = nextScript.split(/\s+/).length;
    setEstimatedDuration(Math.ceil((wordCount / 150) * 60));
    toast({ title: 'Podcast script generated' });
  };

  const generateAudio = async () => {
    if (!script.trim()) return;
    setGenerating(true);
    try {
      const podcast = await generatePodcast({
        script: script.trim(),
        title: title || 'Untitled Podcast',
        voiceName,
        lectureId: lectureId || undefined
      });
      if (podcast.audioUrl) {
        setAudioUrl(podcast.audioUrl);
        toast({ title: 'Podcast generated successfully!', description: 'You can now download or listen to it.' });
      } else {
        toast({ title: 'Podcast saved', description: 'Audio generation is processing. Check back soon!' });
      }
    } catch (error) {
      toast({ title: 'Failed to generate podcast', description: error instanceof Error ? error.message : 'Try again', variant: 'destructive' });
    } finally {
      setGenerating(false);
    }
  };

  const downloadAudio = () => {
    if (!audioUrl) return;
    const a = document.createElement('a');
    a.href = audioUrl;
    a.download = `${title || 'podcast'}.mp3`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className={embedded ? 'h-full flex flex-col' : 'bg-background'}>
      <div className={embedded ? 'flex-1 min-h-0 flex flex-col overflow-hidden px-6 py-5' : 'px-4 py-5 sm:px-6 sm:py-8 max-w-6xl sm:mx-auto'}>
        <div className="mb-4">
          <h1 className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '32px', fontWeight: 500 }}>Podcast Studio</h1>
          <p className="text-muted-foreground">Turn lecture transcripts into a spoken recap script and generate audio in real-time.</p>
        </div>

        <div className={embedded ? 'grid grid-cols-1 md:grid-cols-3 gap-4 flex-1 min-h-0' : 'grid grid-cols-1 md:grid-cols-3 gap-4'}>
          <Card className={`p-4 lg:col-span-1 ${embedded ? 'flex flex-col overflow-hidden' : ''}`}>
            <p className="text-sm font-medium text-foreground mb-3">Lecture source</p>
            <div className={embedded ? 'flex-1 min-h-0 overflow-y-auto space-y-2' : 'space-y-2'}>
              {lectures.length === 0 ? (
                <p className="text-sm text-muted-foreground">No lectures available yet.</p>
              ) : (
                lectures.map(lecture => (
                  <button
                    key={lecture.id}
                    onClick={() => {
                      setLectureId(lecture.id);
                      setTitle(lecture.title);
                    }}
                    className={`w-full text-left rounded-md px-3 py-2 border transition-colors ${lectureId === lecture.id ? 'bg-muted border-border' : 'bg-background border-border hover:bg-muted/50'}`}
                  >
                    <p className="text-sm font-medium text-foreground truncate">{lecture.title}</p>
                    <p className="text-xs text-muted-foreground">{lecture.course}</p>
                  </button>
                ))
              )}
            </div>
          </Card>

          <Card className="p-5 lg:col-span-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm text-muted-foreground">Podcast title</label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Lecture recap podcast" />
              </div>
              <div>
                <label className="text-sm text-muted-foreground">Style</label>
                <Input value={style} onChange={(e) => setStyle(e.target.value)} placeholder="educational, interview, casual" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <div>
                <label className="text-sm text-muted-foreground">Speakers</label>
                <Input type="number" min={1} max={4} value={speakers} onChange={(e) => setSpeakers(Math.max(1, Math.min(4, Number(e.target.value) || 1)))} />
              </div>
              <div>
                <label className="text-sm text-muted-foreground">Voice</label>
                <select value={voiceName} onChange={(e) => setVoiceName(e.target.value)} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm">
                  <option value="en-US-AriaNeural">Aria (Female)</option>
                  <option value="en-US-GuyNeural">Guy (Male)</option>
                  <option value="en-US-AmberNeural">Amber (Female)</option>
                  <option value="en-US-AshleyNeural">Ashley (Female)</option>
                  <option value="en-US-CoraNeural">Cora (Female)</option>
                </select>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              <Button onClick={generate} disabled={!selectedLecture}>Generate script</Button>
              <Button onClick={generateAudio} disabled={!script.trim() || generating} variant="accent">
                {generating ? 'Generating audio...' : 'Generate audio'}
              </Button>
              {audioUrl && <Button onClick={downloadAudio} variant="secondary">Download MP3</Button>}
            </div>

            {estimatedDuration > 0 && (
              <p className="text-xs text-muted-foreground mt-2">Estimated duration: {estimatedDuration}s</p>
            )}

            <div className="mt-5">
              <label className="text-sm text-muted-foreground">Podcast script</label>
              <Textarea value={script} onChange={(e) => setScript(e.target.value)} className="min-h-[320px] mt-1" placeholder="Generate a script to preview it here..." />
            </div>

            {audioUrl && (
              <div className="mt-5">
                <label className="text-sm text-muted-foreground">Preview</label>
                <audio controls className="w-full mt-2 rounded-md">
                  <source src={audioUrl} type="audio/mpeg" />
                  Your browser does not support the audio element.
                </audio>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default PodcastStudioPage;
