'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import type { UserNote } from '@/lib/firestore/notes';
import { 
  Save, 
  Trash2, 
  Plus, 
  Edit3, 
  FileText, 
  Brain,
  Download,
  Share2,
  Search,
  Filter,
  Calendar,
  Tag
} from 'lucide-react';

interface NoteEditorProps {
  note?: UserNote;
  onSave: (note: UserNote) => void;
  onDelete?: (noteId: string) => void;
  onCancel?: () => void;
}

const SUBJECTS = [
  'Mathematics',
  'Physical Sciences',
  'Life Sciences',
  'Accounting',
  'Information Technology',
  'English',
  'History',
  'Geography',
];

const GRADES = [10, 11, 12];

export function NoteEditor({ note, onSave, onDelete, onCancel }: NoteEditorProps) {
  const [title, setTitle] = useState(note?.title || '');
  const [content, setContent] = useState(note?.content || '');
  const [subject, setSubject] = useState(note?.subject || '');
  const [grade, setGrade] = useState(note?.grade || 10);
  const [tags, setTags] = useState<string[]>(note?.tags || []);
  const [newTag, setNewTag] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const handleSave = async () => {
    if (!title.trim() || !content.trim()) {
      return;
    }

    setIsSaving(true);
    const updatedNote: UserNote = {
      id: note?.id || `note-${Date.now()}`,
      title: title.trim(),
      content: content.trim(),
      subject,
      grade,
      tags,
      createdAt: note?.createdAt || new Date(),
      updatedAt: new Date(),
      isFavorite: note?.isFavorite || false,
    };

    try {
      await onSave(updatedNote);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddTag = () => {
    if (newTag.trim() && !tags.includes(newTag.trim())) {
      setTags([...tags, newTag.trim()]);
      setNewTag('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
  };

  const handleAIGenerate = async () => {
    setIsGenerating(true);
    try {
      // Call AI service to enhance or generate content
      const response = await fetch('/api/notes/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title,
          content,
          subject,
          grade,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setContent(data.content);
      }
    } catch (error) {
      console.error('Error generating content:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExport = () => {
    const noteData = {
      title,
      content,
      subject,
      grade,
      tags,
      createdAt: new Date().toISOString(),
    };
    
    const blob = new Blob([JSON.stringify(noteData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.replace(/\s+/g, '_')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <Card className="h-full flex flex-col">
      <CardHeader>
        <div className="flex justify-between items-start">
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            {note ? 'Edit Note' : 'New Note'}
          </CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
            {onDelete && (
              <Button variant="destructive" size="sm" onClick={() => onDelete(note?.id || '')}>
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col space-y-4">
        <div className="space-y-2">
          <Input
            placeholder="Note title..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="text-lg font-semibold"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Select value={subject} onValueChange={setSubject}>
            <SelectTrigger>
              <SelectValue placeholder="Select subject" />
            </SelectTrigger>
            <SelectContent>
              {SUBJECTS.map(sub => (
                <SelectItem key={sub} value={sub}>
                  {sub}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={grade.toString()} onValueChange={(value) => setGrade(parseInt(value))}>
            <SelectTrigger>
              <SelectValue placeholder="Select grade" />
            </SelectTrigger>
            <SelectContent>
              {GRADES.map(g => (
                <SelectItem key={g} value={g.toString()}>
                  Grade {g}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <div className="flex gap-2">
            <Input
              placeholder="Add a tag..."
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleAddTag()}
              className="flex-1"
            />
            <Button onClick={handleAddTag} size="sm">
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-1">
            {tags.map(tag => (
              <Badge key={tag} variant="secondary" className="cursor-pointer" onClick={() => handleRemoveTag(tag)}>
                {tag}
                <span className="ml-1">×</span>
              </Badge>
            ))}
          </div>
        </div>

        <Separator />

        <div className="flex-1 flex flex-col space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-sm font-medium">Content</span>
            <Button
              variant="outline"
              size="sm"
              onClick={handleAIGenerate}
              disabled={isGenerating || !title}
            >
              <Brain className="h-4 w-4 mr-2" />
              {isGenerating ? 'Generating...' : 'AI Enhance'}
            </Button>
          </div>
          <Textarea
            placeholder="Start writing your note..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="flex-1 min-h-[300px] resize-none"
          />
        </div>

        <div className="flex justify-end gap-2 pt-4">
          {onCancel && (
            <Button variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          )}
          <Button onClick={handleSave} disabled={isSaving || !title.trim() || !content.trim()}>
            <Save className="h-4 w-4 mr-2" />
            {isSaving ? 'Saving...' : 'Save'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
