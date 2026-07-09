import { useEffect, useState } from 'react';
import Navbar from '@/components/Navbar';
import { useLectures } from '@/hooks/useLectures';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { generatePodcast, listUserPodcasts, Podcast } from './podcastsApi';
import { popEvents } from '@/lib/popEvents';

// ── Journey phrases shown while generating ────────────────────────────────────

const JOURNEY_PHRASES = [
  'Cooking…',
  'Gallivanting…',
  'Wandering through your notes…',
  'Setting sail…',
  'Brewing ideas…',
  'Embarking…',
  'Charting the territory…',
  'Exploring…',
  'Trekking…',
  'Roaming the knowledge…',
  'Forging the path…',
  'Navigating…',
  'Venturing forth…',
  'Simmering…',
  'On the journey…',
];

// ── Generating overlay ────────────────────────────────────────────────────────

function GeneratingView() {
  const [phraseIdx, setPhraseIdx] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setPhraseIdx(i => (i + 1) % JOURNEY_PHRASES.length), 2200);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="py-20 flex flex-col items-center gap-6">
      <div className="flex gap-2">
        {[0, 1, 2].map(i => (
          <span
            key={i}
            className="w-2 h-2 rounded-full bg-foreground/30"
            style={{ animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite` }}
          />
        ))}
      </div>
      <p
        key={phraseIdx}
        className="text-foreground/70 text-base"
        style={{ animation: 'fadeIn 0.4s ease' }}
      >
        {JOURNEY_PHRASES[phraseIdx]}
      </p>
      <style>{`
        @keyframes bounce {
          0%, 80%, 100% { transform: translateY(0); opacity: 0.3; }
          40% { transform: translateY(-6px); opacity: 1; }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(4px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}

// ── Ready state ───────────────────────────────────────────────────────────────

function ReadyView({ podcast, onAnother }: { podcast: Podcast; onAnother: () => void }) {
  const download = () => {
    if (!podcast.audioUrl) return;
    const a = document.createElement('a');
    a.href = podcast.audioUrl;
    a.download = `${podcast.title || 'podcast'}.mp3`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="py-8 space-y-6">
      <div>
        <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Ready</p>
        <p className="text-foreground font-medium">{podcast.title || 'Your podcast'}</p>
      </div>
      {podcast.audioUrl && (
        <audio
          controls
          className="w-full rounded-lg"
          onEnded={() => {
            popEvents.emit({
              emoji: '🎯',
              headline: 'Podcast finished!',
              message: "You've listened — now test your retention. Generate a mock exam while it's still fresh.",
              color: '#f59e0b',
              duration: 7000,
            });
          }}
        >
          <source src={podcast.audioUrl} type="audio/mpeg" />
        </audio>
      )}
      <div className="flex gap-3">
        {podcast.audioUrl && (
          <button
            onClick={download}
            className="text-sm text-foreground border border-border rounded-full px-5 py-2 hover:bg-secondary transition-colors"
          >
            Download MP3
          </button>
        )}
        <button
          onClick={onAnother}
          className="text-sm text-muted-foreground hover:text-foreground transition-colors px-2"
        >
          Create another
        </button>
      </div>
    </div>
  );
}

// ── Past podcasts ─────────────────────────────────────────────────────────────

function PastPodcasts({ podcasts }: { podcasts: Podcast[] }) {
  if (podcasts.length === 0) return null;

  return (
    <div className="mt-10 space-y-3">
      <p className="text-xs text-muted-foreground uppercase tracking-widest">Previous episodes</p>
      <div className="space-y-2">
        {podcasts.map((p) => (
          <div
            key={p.id}
            className="flex items-center justify-between rounded-xl border border-border px-4 py-3 bg-background"
          >
            <div>
              <p className="text-sm font-medium text-foreground">{p.title || 'Untitled'}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {new Date(p.createdAt).toLocaleDateString()}
              </p>
            </div>
            {p.audioUrl && (
              <a
                href={p.audioUrl}
                download
                className="text-xs text-foreground/60 hover:text-foreground transition-colors underline underline-offset-2"
              >
                Download
              </a>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

const PodcastStudioPage = () => {
  const { user } = useAuth();
  const isHighSchool = user?.educationLevel === 'high_school';
  const { lectures } = useLectures();
  const [selectedId, setSelectedId] = useState('');
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<Podcast | null>(null);
  const [pastPodcasts, setPastPodcasts] = useState<Podcast[]>([]);

  useEffect(() => {
    listUserPodcasts().then(setPastPodcasts).catch(() => {});
  }, []);

  // Auto-select first lecture
  useEffect(() => {
    if (!selectedId && lectures.length > 0) {
      setSelectedId(lectures[0].id);
    }
  }, [lectures, selectedId]);

  const selectedLecture = lectures.find(l => l.id === selectedId) ?? null;

  const generate = async () => {
    if (!selectedLecture) return;
    const transcript = selectedLecture.transcript || selectedLecture.summary || '';
    if (!transcript.trim()) {
      toast({ title: 'No transcript yet', description: `Wait for the ${isHighSchool ? 'recording' : 'lecture'} to finish processing.` });
      return;
    }
    setGenerating(true);
    setResult(null);
    try {
      const podcast = await generatePodcast({
        script: transcript,
        title: selectedLecture.title,
        lectureId: selectedLecture.id,
      });
      setResult(podcast);
      toast({ title: 'Your podcast is ready!' });
      listUserPodcasts().then(setPastPodcasts).catch(() => {});
    } catch (err) {
      toast({
        title: 'Generation failed',
        description: err instanceof Error ? err.message : 'Try again',
        variant: 'destructive',
      });
    } finally {
      setGenerating(false);
    }
  };

  const reset = () => setResult(null);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-2xl mx-auto px-4 py-8 sm:px-6 sm:py-12">
        {/* Header */}
        <div className="mb-8">
          <h1
            className="text-foreground"
            style={{ fontFamily: "'Lora', serif", fontSize: '32px', fontWeight: 500 }}
          >
            Podcast Hub
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Pick a {isHighSchool ? 'recording' : 'lecture'} and we'll turn it into an educational two-host podcast.
          </p>
        </div>

        {/* Generating */}
        {generating && <GeneratingView />}

        {/* Ready */}
        {!generating && result && <ReadyView podcast={result} onAnother={reset} />}

        {/* Source picker */}
        {!generating && !result && (
          <div className="space-y-4">
            {lectures.length === 0 ? (
              <div className="rounded-xl border border-border px-5 py-8 text-center">
                <p className="text-sm text-muted-foreground">
                  {isHighSchool ? 'No recordings yet' : 'No lectures yet'} — upload study materials first.
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-border overflow-hidden">
                {lectures.map((lecture, idx) => (
                  <button
                    key={lecture.id}
                    onClick={() => setSelectedId(lecture.id)}
                    className={`w-full text-left flex items-center gap-3 px-4 py-3 transition-colors
                      ${selectedId === lecture.id ? 'bg-muted' : 'hover:bg-muted/40'}
                      ${idx !== 0 ? 'border-t border-border' : ''}`}
                  >
                    {/* Radio dot */}
                    <span className={`w-4 h-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-colors
                      ${selectedId === lecture.id ? 'border-foreground' : 'border-border'}`}
                    >
                      {selectedId === lecture.id && (
                        <span className="w-2 h-2 rounded-full bg-foreground" />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm text-foreground truncate">{lecture.title}</span>
                      {lecture.course && (
                        <span className="block text-xs text-muted-foreground truncate">{lecture.course}</span>
                      )}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <button
              onClick={generate}
              disabled={!selectedLecture}
              className="w-full bg-primary text-primary-foreground py-3 rounded-full font-medium hover:opacity-80 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Generate podcast
            </button>

            <PastPodcasts podcasts={pastPodcasts} />
          </div>
        )}

        {/* Past podcasts shown below completed result too */}
        {!generating && result && <PastPodcasts podcasts={pastPodcasts} />}
      </div>
    </div>
  );
};

export default PodcastStudioPage;
