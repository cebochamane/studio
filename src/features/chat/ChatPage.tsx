import { useEffect, useMemo, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { apiGet, apiPost } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { searchSources } from '@/features/sources/sourcesApi';

interface ConversationItem {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

interface ChatSource {
  id: string;
  title: string;
  excerpt: string;
  score: number;
  sourceType: string;
}

interface ChatMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: ChatSource[];
  citations?: { [key: number]: ChatSource };
  createdAt: string;
}

const ChatPage = ({ embedded = false }: { embedded?: boolean }) => {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const activeConversation = useMemo(
    () => conversations.find(c => c.id === activeId) ?? null,
    [conversations, activeId]
  );

  useEffect(() => {
    const load = async () => {
      const res = await apiGet<ConversationItem[]>('chat/conversations');
      if (res.success && res.data) {
        setConversations(res.data);
        if (!activeId && res.data.length > 0) {
          setActiveId(res.data[0].id);
        }
      }
    };
    void load();
  }, [activeId]);

  useEffect(() => {
    const loadMessages = async () => {
      if (!activeId) {
        setMessages([]);
        return;
      }
      const res = await apiGet<ChatMessage[]>(`chat/messages?conversationId=${activeId}`);
      if (res.success && res.data) {
        setMessages(res.data.map(m => ({ ...m, sources: m.sources || [] })));
      }
    };
    void loadMessages();
  }, [activeId]);

  const startNewChat = () => {
    setActiveId(null);
    setMessages([]);
  };

  const sendMessage = async () => {
    if (!draft.trim() || sending) return;
    setSending(true);

    const optimistic: ChatMessage = {
      id: `local_${Date.now()}`,
      conversationId: activeId || 'new',
      role: 'user',
      content: draft.trim(),
      createdAt: new Date().toISOString()
    };
    setMessages(prev => [...prev, optimistic]);
    setDraft('');

    try {
      // Search for relevant sources based on the user's message
      const relevantSources = await searchSources(draft.trim(), 5);

      const res = await apiPost<{ conversationId: string; message: string; sources: ChatSource[] }>('chat/send', {
        message: optimistic.content,
        conversationId: activeId || undefined,
        sources: relevantSources // Include found sources for context
      });

      if (res.success && res.data) {
        const assistantMessage: ChatMessage = {
          id: `assistant_${Date.now()}`,
          conversationId: res.data.conversationId,
          role: 'assistant',
          content: res.data.message,
          sources: res.data.sources || relevantSources || [],
          createdAt: new Date().toISOString()
        };

        setActiveId(res.data.conversationId);
        setMessages(prev => [...prev, assistantMessage]);

        const convoRes = await apiGet<ConversationItem[]>('chat/conversations');
        if (convoRes.success && convoRes.data) {
          setConversations(convoRes.data);
        }
      }
    } catch (error) {
      console.error('Error sending message:', error);
    }

    setSending(false);
  };

  return (
    <div className={embedded ? 'h-full flex flex-col' : 'bg-background'}>
      <div className={embedded ? 'flex-1 min-h-0 flex flex-col overflow-hidden px-6 py-5' : 'px-4 py-5 sm:px-6 sm:py-8 max-w-6xl sm:mx-auto'}>
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h1 className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '32px', fontWeight: 500 }}>AI Study Chat</h1>
            <p className="text-muted-foreground">Ask questions and get answers grounded in your study sources.</p>
          </div>
          <Button variant="secondary" onClick={startNewChat}>New chat</Button>
        </div>

        <div className={embedded ? 'grid grid-cols-1 md:grid-cols-3 gap-4 flex-1 min-h-0' : 'grid grid-cols-1 md:grid-cols-3 gap-4'}>
          <Card className={`p-4 lg:col-span-1 ${embedded ? 'flex flex-col overflow-hidden' : ''}`}>
            <p className="text-sm font-medium text-foreground mb-3">Conversations</p>
            <div className={embedded ? 'flex-1 min-h-0 overflow-y-auto space-y-2' : 'space-y-2'}>
              {conversations.length === 0 ? (
                <p className="text-sm text-muted-foreground">No conversations yet.</p>
              ) : (
                conversations.map(c => (
                  <button
                    key={c.id}
                    onClick={() => setActiveId(c.id)}
                    className={`w-full text-left rounded-md px-3 py-2 border transition-colors ${activeId === c.id ? 'bg-muted border-border' : 'bg-background border-border hover:bg-muted/50'}`}
                  >
                    <p className="text-sm font-medium text-foreground truncate">{c.title}</p>
                    <p className="text-xs text-muted-foreground">{new Date(c.updatedAt).toLocaleString()}</p>
                  </button>
                ))
              )}
            </div>
          </Card>

          <Card className={`p-5 lg:col-span-2 flex flex-col gap-4 ${embedded ? 'overflow-hidden' : 'min-h-[520px]'}`}>
            {!user ? (
              <p className="text-sm text-muted-foreground">Log in to start chatting.</p>
            ) : (
              <>
                <div className="flex-1 space-y-4 overflow-auto">
                  {messages.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Ask your first question to get started.</p>
                  ) : (
                    messages.map(m => (
                      <div key={m.id} className={`rounded-xl border border-border p-4 ${m.role === 'assistant' ? 'bg-secondary/60' : 'bg-background'}`}>
                        <p className="text-xs text-muted-foreground mb-2">{m.role === 'assistant' ? 'Uhambo AI' : 'You'}</p>
                        <p className="text-sm text-foreground whitespace-pre-wrap">{m.content}</p>
                        {m.sources && m.sources.length > 0 && (
                          <div className="mt-3 text-xs text-muted-foreground">
                            <p className="font-medium text-foreground mb-2">📚 Sources</p>
                            <div className="space-y-2">
                              {m.sources.map((s, idx) => (
                                <div 
                                  key={`${m.id}_${idx}`} 
                                  className="border border-border/50 rounded-md p-2 bg-background/50 hover:bg-background/80 transition-colors cursor-pointer"
                                  title={s.title}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex-1 min-w-0">
                                      <p className="text-foreground font-medium truncate">[{idx + 1}] {s.title}</p>
                                      <p className="text-muted-foreground text-xs mt-1 line-clamp-2">{s.excerpt}</p>
                                      <p className="text-muted-foreground text-xs mt-1">
                                        <span className="inline-block bg-secondary/50 rounded px-2 py-0.5">
                                          {s.sourceType || 'source'}
                                        </span>
                                        {s.score && (
                                          <span className="ml-2 text-muted-foreground">
                                            Relevance: {(s.score * 100).toFixed(0)}%
                                          </span>
                                        )}
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>

                <div className="border-t border-border pt-4">
                  <Textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    className="min-h-[120px]"
                    placeholder="Ask a question about your notes..."
                  />
                  <div className="flex justify-end mt-3">
                    <Button onClick={sendMessage} disabled={!draft.trim() || sending}>
                      {sending ? 'Sending...' : 'Send'}
                    </Button>
                  </div>
                </div>
              </>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default ChatPage;
