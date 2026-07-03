import { useEffect, useMemo, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { listSources, saveSource, deleteSource, StudySource, SourceType, extractPdfText } from './sourcesApi';
import { autoGenerateFlashcards } from '@/features/flashcards/flashcardsApi';
import { toast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';

const SOURCE_TYPES: { value: SourceType; label: string; description: string }[] = [
  { value: 'note', label: 'Note', description: 'General study note or summary' },
  { value: 'txt', label: 'TXT', description: 'Plain text upload' },
  { value: 'pdf', label: 'PDF', description: 'PDF file or pasted extraction' },
  { value: 'docx', label: 'DOCX', description: 'Word document or pasted extraction' },
  { value: 'url', label: 'URL', description: 'Website or article link' },
  { value: 'transcript', label: 'Transcript', description: 'YouTube or lecture transcript' },
  { value: 'audio', label: 'Audio', description: 'Audio file with transcript notes' },
];

async function fileToText(file: File): Promise<string> {
  if (file.type.startsWith('text/') || file.name.toLowerCase().endsWith('.txt')) {
    return await file.text();
  }
  
  // Handle PDF files with PDF.js
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    try {
      const pdfText = await extractPdfText(file);
      return pdfText;
    } catch (error) {
      console.error('PDF extraction failed:', error);
      toast({ 
        title: 'PDF extraction failed', 
        description: 'Please paste the extracted text manually.',
        variant: 'destructive'
      });
      return '';
    }
  }
  
  return '';
}

const SourcesPage = ({ embedded = false }: { embedded?: boolean }) => {
  const { user } = useAuth();
  const [sources, setSources] = useState<StudySource[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [sourceType, setSourceType] = useState<SourceType>('note');
  const [url, setUrl] = useState('');
  const [content, setContent] = useState('');
  const [originalName, setOriginalName] = useState('');
  const [mimeType, setMimeType] = useState('');
  const [fileLabel, setFileLabel] = useState('');
  const [saving, setSaving] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [generatingCards, setGeneratingCards] = useState(false);

  const active = useMemo(() => sources.find(s => s.id === activeId) ?? null, [sources, activeId]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const data = await listSources();
      setSources(data);
      setLoading(false);
    };
    void load();
  }, []);

  useEffect(() => {
    if (!active) return;
    setTitle(active.title);
    setSourceType(active.sourceType);
    setUrl(active.url ?? '');
    setContent(active.content ?? active.transcript ?? '');
    setOriginalName(active.originalName ?? '');
    setMimeType(active.mimeType ?? '');
  }, [active]);

  const reset = () => {
    setActiveId(null);
    setTitle('');
    setSourceType('note');
    setUrl('');
    setContent('');
    setOriginalName('');
    setMimeType('');
    setFileLabel('');
  };

  const handleFile = async (file: File) => {
    setOriginalName(file.name);
    setMimeType(file.type || 'application/octet-stream');
    setFileLabel(file.name);
    
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext === 'txt') setSourceType('txt');
    else if (ext === 'pdf') setSourceType('pdf');
    else if (ext === 'docx') setSourceType('docx');
    else if (file.type.startsWith('audio/')) setSourceType('audio');
    
    // Show loading for file extraction
    if (ext === 'pdf') {
      setExtracting(true);
      setContent('Extracting PDF text...');
    }
    
    const extracted = await fileToText(file);
    setExtracting(false);
    
    if (extracted) {
      setContent(extracted);
      toast({ title: 'File extracted successfully' });
    } else {
      setContent('');
      if (ext === 'pdf') {
        toast({ title: 'PDF upload successful', description: 'Paste extracted text or transcript if needed.' });
      } else {
        toast({ title: 'File uploaded as metadata', description: 'Paste extracted text or transcript if needed.' });
      }
    }
  };

  const onSave = async () => {
    if (!title.trim()) return;
    setSaving(true);
    try {
      const saved = await saveSource({
        id: activeId || undefined,
        title: title.trim(),
        sourceType,
        content,
        url: url.trim() || undefined,
        originalName: originalName || undefined,
        mimeType: mimeType || undefined,
        transcript: sourceType === 'transcript' ? content : undefined
      });
      setSources(prev => {
        const next = prev.filter(s => s.id !== saved.id);
        return [saved, ...next];
      });
      setActiveId(saved.id);
      toast({ title: 'Source saved' });
    } catch (error) {
      toast({ title: 'Failed to save source', description: error instanceof Error ? error.message : 'Try again', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async () => {
    if (!activeId) return;
    await deleteSource(activeId);
    setSources(prev => prev.filter(s => s.id !== activeId));
    reset();
  };

  const onGenerateCards = async () => {
    if (!activeId || !active) return;
    if (!content || content.length < 100) {
      toast({ title: 'Not enough content', description: 'Source must have at least 100 characters to generate flashcards.' });
      return;
    }

    setGeneratingCards(true);
    try {
      const result = await autoGenerateFlashcards(activeId, title, 5);
      toast({
        title: `Generated ${result.cardsGenerated} flashcards!`,
        description: `Added ${result.cardsGenerated} cards to your deck from this source.`
      });
    } catch (error) {
      toast({
        title: 'Failed to generate flashcards',
        description: error instanceof Error ? error.message : 'Try again',
        variant: 'destructive'
      });
    } finally {
      setGeneratingCards(false);
    }
  };

  return (
    <div className={embedded ? 'h-full flex flex-col' : 'bg-background'}>
      <div className={embedded ? 'flex-1 min-h-0 flex flex-col overflow-hidden px-6 py-5' : 'px-4 py-5 sm:px-6 sm:py-8 max-w-6xl sm:mx-auto'}>
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h1 className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '32px', fontWeight: 500 }}>Source Hub</h1>
            <p className="text-muted-foreground">Upload notes, files, links, transcripts, and audio metadata into one study source library.</p>
          </div>
          <Button variant="secondary" onClick={reset}>New Source</Button>
        </div>

        <div className={embedded ? 'grid grid-cols-1 md:grid-cols-3 gap-4 flex-1 min-h-0' : 'grid grid-cols-1 md:grid-cols-3 gap-4'}>
          <Card className={`p-4 lg:col-span-1 ${embedded ? 'flex flex-col overflow-hidden' : ''}`}>
            <p className="text-sm font-medium text-foreground mb-3">Your sources</p>
            <div className={embedded ? 'flex-1 min-h-0 overflow-y-auto space-y-2' : 'space-y-2'}>
              {loading ? (
                <p className="text-sm text-muted-foreground">Loading sources…</p>
              ) : sources.length === 0 ? (
                <p className="text-sm text-muted-foreground">No sources saved yet.</p>
              ) : (
                sources.map(s => (
                  <button
                    key={s.id}
                    onClick={() => setActiveId(s.id)}
                    className={`w-full text-left rounded-md px-3 py-2 border transition-colors ${activeId === s.id ? 'bg-muted border-border' : 'bg-background border-border hover:bg-muted/50'}`}
                  >
                    <p className="text-sm font-medium text-foreground truncate">{s.title}</p>
                    <p className="text-xs text-muted-foreground">{s.sourceType}{s.originalName ? ` · ${s.originalName}` : ''}</p>
                  </button>
                ))
              )}
            </div>
          </Card>

          <Card className={`p-5 lg:col-span-2 ${embedded ? 'flex flex-col overflow-hidden' : ''}`}>
            <Tabs defaultValue="edit" className={embedded ? 'flex-1 flex flex-col min-h-0' : ''}>
              <TabsList>
                <TabsTrigger value="edit">Edit</TabsTrigger>
                <TabsTrigger value="help">What to upload</TabsTrigger>
              </TabsList>

              <TabsContent value="edit" className={embedded ? 'flex-1 min-h-0 overflow-y-auto' : ''}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                  <div>
                    <label className="text-sm text-muted-foreground">Title</label>
                    <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Photosynthesis chapter notes" />
                  </div>
                  <div>
                    <label className="text-sm text-muted-foreground">Type</label>
                    <select className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm" value={sourceType} onChange={(e) => setSourceType(e.target.value as SourceType)}>
                      {SOURCE_TYPES.map(type => <option key={type.value} value={type.value}>{type.label}</option>)}
                    </select>
                  </div>
                </div>

                <div className="mt-4">
                  <label className="text-sm text-muted-foreground">Link / URL</label>
                  <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." />
                </div>

                <div className="mt-4">
                  <label className="text-sm text-muted-foreground">Attach file</label>
                  <Input
                    type="file"
                    accept=".txt,.pdf,.docx,.mp3,.m4a,.wav,.ogg,.webm,.mp4,.mov"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleFile(file);
                    }}
                  />
                  {fileLabel ? <p className="text-xs text-muted-foreground mt-1">Selected: {fileLabel}</p> : null}
                </div>

                <div className="mt-4">
                  <label className="text-sm text-muted-foreground">Content / transcript</label>
                  <Textarea value={content} onChange={(e) => setContent(e.target.value)} className="min-h-[240px]" placeholder="Paste extracted text, notes, transcript, or article content here..." />
                </div>

                <div className="flex flex-col sm:flex-row gap-3 mt-5">
                  <Button onClick={onSave} disabled={!title.trim() || saving}>{saving ? 'Saving...' : 'Save source'}</Button>
                  {activeId && content.length >= 100 ? (
                    <Button variant="secondary" onClick={onGenerateCards} disabled={generatingCards}>
                      {generatingCards ? 'Generating...' : '✨ Generate flashcards'}
                    </Button>
                  ) : null}
                  {activeId ? <Button variant="destructive" onClick={onDelete}>Delete</Button> : null}
                </div>
              </TabsContent>

              <TabsContent value="help">
                <div className="mt-4 space-y-3 text-sm text-muted-foreground">
                  <p><span className="text-foreground font-medium">TXT</span>: fully extracted in browser.</p>
                  <p><span className="text-foreground font-medium">PDF / DOCX</span>: upload the file and paste extracted text if browser extraction is not available yet.</p>
                  <p><span className="text-foreground font-medium">URL</span>: store the article link and add the article text you want the assistant to use.</p>
                  <p><span className="text-foreground font-medium">Transcript</span>: paste YouTube or lecture transcripts for direct search/chat grounding.</p>
                  <p><span className="text-foreground font-medium">Audio</span>: store audio metadata now and add the transcript after processing.</p>
                </div>
              </TabsContent>
            </Tabs>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default SourcesPage;
