'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { UserNote } from '@/lib/firestore/notes';
import { 
  Search, 
  Filter, 
  Plus, 
  FileText, 
  Star, 
  Calendar,
  Tag,
  Edit3,
  Trash2,
  Download
} from 'lucide-react';

interface NotesListProps {
  notes: UserNote[];
  onNoteSelect: (note: UserNote) => void;
  onNoteEdit: (note: UserNote) => void;
  onNoteDelete: (noteId: string) => void;
  onNewNote: () => void;
}

const SUBJECTS = [
  'All Subjects',
  'Mathematics',
  'Physical Sciences',
  'Life Sciences',
  'Accounting',
  'Information Technology',
  'English',
  'History',
  'Geography',
];

const GRADES = ['All Grades', '10', '11', '12'];

export function NotesList({ 
  notes, 
  onNoteSelect, 
  onNoteEdit, 
  onNoteDelete, 
  onNewNote 
}: NotesListProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('All Subjects');
  const [selectedGrade, setSelectedGrade] = useState('All Grades');
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);

  const filteredNotes = notes.filter(note => {
    const matchesSearch = note.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         note.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         note.tags.some(tag => tag.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesSubject = selectedSubject === 'All Subjects' || note.subject === selectedSubject;
    const matchesGrade = selectedGrade === 'All Grades' || note.grade.toString() === selectedGrade;
    const matchesFavorite = !showFavoritesOnly || note.isFavorite;

    return matchesSearch && matchesSubject && matchesGrade && matchesFavorite;
  });

  const sortedNotes = filteredNotes.sort((a, b) => {
    // Favorites first
    if (a.isFavorite && !b.isFavorite) return -1;
    if (!a.isFavorite && b.isFavorite) return 1;
    // Then by updated date
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });

  const formatDate = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - new Date(date).getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    
    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days} days ago`;
    if (days < 30) return `${Math.floor(days / 7)} weeks ago`;
    return new Date(date).toLocaleDateString();
  };

  const truncateContent = (content: string, maxLength: number = 100) => {
    if (content.length <= maxLength) return content;
    return content.substring(0, maxLength) + '...';
  };

  return (
    <Card className="h-full flex flex-col">
      <CardHeader>
        <div className="flex justify-between items-center">
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            My Notes
          </CardTitle>
          <Button onClick={onNewNote}>
            <Plus className="h-4 w-4 mr-2" />
            New Note
          </Button>
        </div>
        
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search notes..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>

          <div className="flex gap-2">
            <Select value={selectedSubject} onValueChange={setSelectedSubject}>
              <SelectTrigger className="flex-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SUBJECTS.map(subject => (
                  <SelectItem key={subject} value={subject}>
                    {subject}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedGrade} onValueChange={setSelectedGrade}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {GRADES.map(grade => (
                  <SelectItem key={grade} value={grade}>
                    {grade === 'All Grades' ? grade : `Grade ${grade}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              variant={showFavoritesOnly ? "default" : "outline"}
              size="sm"
              onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
            >
              <Star className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 p-0">
        <ScrollArea className="h-full">
          <div className="p-4 space-y-3">
            {sortedNotes.length === 0 ? (
              <div className="text-center py-8">
                <FileText className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">No notes found</h3>
                <p className="text-muted-foreground mb-4">
                  {searchTerm || selectedSubject !== 'All Subjects' || selectedGrade !== 'All Grades' || showFavoritesOnly
                    ? 'Try adjusting your filters or search terms.'
                    : 'Create your first note to get started.'}
                </p>
                {!searchTerm && selectedSubject === 'All Subjects' && selectedGrade === 'All Grades' && !showFavoritesOnly && (
                  <Button onClick={onNewNote}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Note
                  </Button>
                )}
              </div>
            ) : (
              sortedNotes.map(note => (
                <Card 
                  key={note.id} 
                  className="cursor-pointer hover:shadow-md transition-shadow group"
                  onClick={() => onNoteSelect(note)}
                >
                  <CardContent className="p-4">
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-semibold text-lg flex-1 mr-2">
                        {note.title}
                        {note.isFavorite && <Star className="h-4 w-4 text-yellow-500 ml-2 inline fill-current" />}
                      </h3>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            onNoteEdit(note);
                          }}
                        >
                          <Edit3 className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            onNoteDelete(note.id);
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    
                    <p className="text-sm text-muted-foreground mb-3">
                      {truncateContent(note.content)}
                    </p>
                    
                    <div className="flex flex-wrap gap-1 mb-2">
                      <Badge variant="outline" className="text-xs">
                        {note.subject}
                      </Badge>
                      <Badge variant="secondary" className="text-xs">
                        Grade {note.grade}
                      </Badge>
                      {note.tags.map(tag => (
                        <Badge key={tag} variant="outline" className="text-xs">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                    
                    <div className="flex justify-between items-center text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {formatDate(note.updatedAt)}
                      </span>
                      <span>{note.content.length} characters</span>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
