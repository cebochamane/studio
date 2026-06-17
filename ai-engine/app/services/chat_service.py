"""Multi-model chat service with context awareness and database persistence"""

import logging
from typing import Dict, List, Optional
from datetime import datetime
from app.utils import AIProviderFactory, get_ai_response
import uuid
import json

logger = logging.getLogger(__name__)

# Maximum number of messages to keep in a conversation history for context
MAX_CONTEXT_MESSAGES = 20


class ChatService:
    """Handle multi-model AI chat with context awareness.

    Conversations and messages are persisted to Azure SQL via the
    shared database module. In-memory caching is used only for the
    current request's AI client instances.
    """

    def __init__(self):
        # Initialize AI clients (stateless across requests)
        self.openai_client = AIProviderFactory.get_openai_client()
        self.anthropic_client = AIProviderFactory.get_anthropic_client()
        self.google_client = AIProviderFactory.get_google_client()
        self.groq_client = AIProviderFactory.get_groq_client()

        logger.info("ChatService initialized with multi-provider support")

    # ------------------------------------------------------------------
    # Database helpers
    # ------------------------------------------------------------------

    async def _get_db(self):
        """Get a database connection from the pool."""
        from app.database import get_sql_session
        return get_sql_session()

    async def _execute_sql(self, query: str, params: dict = None) -> list:
        """Execute a SQL query via pyodbc (synchronous driver used for simplicity)."""
        import os
        import pyodbc
        conn_str = os.getenv("AZURE_SQL_CONNECTION_STRING")
        if not conn_str:
            return []
        try:
            conn = pyodbc.connect(conn_str)
            cursor = conn.cursor()
            if params:
                # Build parameterized query for pyodbc
                ordered_values = []
                for key, val in params.items():
                    ordered_values.append(val)
                    query = query.replace(f"@{key}", "?")
                cursor.execute(query, ordered_values)
            else:
                cursor.execute(query)
            if cursor.description:
                columns = [desc[0] for desc in cursor.description]
                rows = [dict(zip(columns, row)) for row in cursor.fetchall()]
                cursor.close()
                conn.close()
                return rows
            conn.commit()
            cursor.close()
            conn.close()
            return []
        except Exception as e:
            logger.error(f"SQL execution error: {e}")
            return []

    # ------------------------------------------------------------------
    # Conversation / Message persistence
    # ------------------------------------------------------------------

    async def get_user_conversations(self, user_id: str) -> List[Dict]:
        """Get all conversations for a user, scoped by user_id."""
        try:
            logger.info(f"Retrieving conversations for user: {user_id}")
            rows = await self._execute_sql(
                "SELECT id, userId, title, createdAt, updatedAt FROM Conversations WHERE userId = ? ORDER BY updatedAt DESC",
                {"userId": user_id}
            )
            return [
                {
                    "conversation_id": str(row["id"]),
                    "user_id": str(row["userId"]),
                    "title": row["title"],
                    "created_at": row["createdAt"].isoformat() if row.get("createdAt") else None,
                    "updated_at": row["updatedAt"].isoformat() if row.get("updatedAt") else None,
                }
                for row in rows
            ]
        except Exception as e:
            logger.error(f"Error retrieving conversations: {e}")
            return []

    async def get_conversation_messages(self, conversation_id: str) -> List[Dict]:
        """Get message history for a conversation."""
        try:
            logger.info(f"Retrieving messages for conversation: {conversation_id}")
            rows = await self._execute_sql(
                "SELECT id, role, content, sources, createdAt FROM Messages WHERE conversationId = ? ORDER BY createdAt ASC",
                {"conversationId": conversation_id}
            )
            return [
                {
                    "message_id": str(row["id"]),
                    "role": row["role"],
                    "content": row["content"],
                    "sources": json.loads(row["sources"]) if row.get("sources") else [],
                    "timestamp": row["createdAt"].isoformat() if row.get("createdAt") else None,
                }
                for row in rows
            ]
        except Exception as e:
            logger.error(f"Error retrieving messages: {e}")
            return []

    async def save_message(
        self,
        conversation_id: str,
        user_id: str,
        role: str,
        content: str,
        sources: List[Dict] = None
    ) -> str:
        """Save message to database, creating conversation if needed."""
        try:
            message_id = str(uuid.uuid4())
            now = datetime.utcnow().isoformat()

            # Ensure conversation exists
            existing = await self._execute_sql(
                "SELECT id FROM Conversations WHERE id = ?",
                {"id": conversation_id}
            )
            if not existing:
                title = content[:50] if role == "user" else "Assistant Response"
                await self._execute_sql(
                    "INSERT INTO Conversations (id, userId, title, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)",
                    {"id": conversation_id, "userId": user_id, "title": title, "createdAt": now, "updatedAt": now}
                )

            # Insert message
            sources_json = json.dumps(sources or [])
            await self._execute_sql(
                "INSERT INTO Messages (id, conversationId, role, content, sources, createdAt) VALUES (?, ?, ?, ?, ?, ?)",
                {"id": message_id, "conversationId": conversation_id, "role": role, "content": content, "sources": sources_json, "createdAt": now}
            )

            # Update conversation timestamp
            await self._execute_sql(
                "UPDATE Conversations SET updatedAt = ? WHERE id = ?",
                {"updatedAt": now, "id": conversation_id}
            )

            logger.info(f"Saved message {message_id} to conversation {conversation_id}")
            return message_id
        except Exception as e:
            logger.error(f"Error saving message: {e}")
            return ""
    
    async def get_context(
        self,
        lecture_id: Optional[int],
        context_lectures: Optional[List[int]],
        query: str
    ) -> Dict:
        """
        Retrieve relevant lecture context for the chat query
        
        1. If lecture_id provided, use that
        2. Otherwise, search across context_lectures
        3. Return sources with excerpts
        """
        try:
            sources = []
            context_text = ""
            
            if lecture_id:
                # Get specific lecture content
                source = {
                    "lecture_id": lecture_id,
                    "title": f"Lecture {lecture_id}",
                    "excerpt": self._get_mock_lecture_content(lecture_id)
                }
                sources.append(source)
                context_text += source["excerpt"] + "\n\n"
            
            if context_lectures:
                # Get content from related lectures
                for lid in context_lectures[:3]:  # Limit to 3 context lectures
                    source = {
                        "lecture_id": lid,
                        "title": f"Lecture {lid}",
                        "excerpt": self._get_mock_lecture_content(lid)
                    }
                    sources.append(source)
                    context_text += source["excerpt"] + "\n\n"
            
            logger.info(f"📚 Retrieved context from {len(sources)} lectures")
            
            return {
                "sources": sources,
                "context": context_text
            }
        except Exception as e:
            logger.error(f"Error retrieving context: {e}")
            return {"sources": [], "context": ""}
    
    def _get_mock_lecture_content(self, lecture_id: int) -> str:
        """Get mock lecture content for demo"""
        lectures = {
            1: "Machine learning enables computers to learn from data without explicit programming. It involves training algorithms on datasets to make predictions or decisions.",
            2: "Neural networks are inspired by biological neurons and consist of layers that process information. Deep learning uses many layers for complex pattern recognition.",
            3: "Natural Language Processing (NLP) deals with text and speech. It includes tasks like sentiment analysis, translation, and question answering.",
            4: "Data science combines statistics, programming, and domain expertise to extract insights from data. It's crucial for decision-making in modern organizations.",
        }
        return lectures.get(lecture_id, f"Content from Lecture {lecture_id}")
    
    async def generate_response(
        self,
        message: str,
        context: Dict,
        ai_provider: str,
        temperature: float,
        conversation_id: str
    ) -> str:
        """
        Generate response using specified AI provider
        
        Supported providers: openai, anthropic, google, groq
        """
        try:
            logger.info(f"🤖 Generating response ({ai_provider})")
            
            # Build prompt with context
            system_prompt = """You are an educational AI assistant for university students.
Help them understand lecture content, answer questions, and provide study guidance.
Always cite sources when referencing lecture material. Be concise but thorough."""
            
            user_prompt = f"""Based on the following lecture materials, answer the student's question:

**Lecture Materials:**
{context.get('context', '')}

**Student Question:**
{message}

Provide a clear, educational response with citations to the source materials."""
            
            # Call appropriate AI provider
            response = None
            
            if ai_provider == "openai":
                response = await self._call_openai(user_prompt, temperature)
            elif ai_provider == "anthropic":
                response = await self._call_anthropic(user_prompt, temperature)
            elif ai_provider == "google":
                response = await self._call_google(user_prompt, temperature)
            elif ai_provider == "groq":
                response = await self._call_groq(user_prompt, temperature)
            else:
                logger.warning(f"Unknown provider: {ai_provider}, defaulting to OpenAI")
                response = await self._call_openai(user_prompt, temperature)
            
            if not response:
                response = "I couldn't generate a response. Please try again later."
            
            return response
        except Exception as e:
            logger.error(f"Error generating response: {e}")
            return f"I encountered an error: {str(e)}"
    
    async def _call_openai(self, prompt: str, temperature: float) -> Optional[str]:
        """Call OpenAI API"""
        try:
            if not self.openai_client:
                self.openai_client = AIProviderFactory.get_openai_client()
            
            if not self.openai_client:
                logger.error("OpenAI client not available")
                return None
            
            response = self.openai_client.chat.completions.create(
                model="gpt-4",
                messages=[{"role": "user", "content": prompt}],
                temperature=temperature,
                max_tokens=1500
            )
            return response.choices[0].message.content
        except Exception as e:
            logger.error(f"OpenAI error: {e}")
            return None
    
    async def _call_anthropic(self, prompt: str, temperature: float) -> Optional[str]:
        """Call Anthropic Claude API"""
        try:
            if not self.anthropic_client:
                self.anthropic_client = AIProviderFactory.get_anthropic_client()
            
            if not self.anthropic_client:
                logger.error("Anthropic client not available")
                return None
            
            response = self.anthropic_client.messages.create(
                model="claude-3-sonnet-20240229",
                max_tokens=1500,
                messages=[{"role": "user", "content": prompt}],
                temperature=temperature
            )
            return response.content[0].text
        except Exception as e:
            logger.error(f"Anthropic error: {e}")
            return None
    
    async def _call_google(self, prompt: str, temperature: float) -> Optional[str]:
        """Call Google Generative AI API"""
        try:
            if not self.google_client:
                self.google_client = AIProviderFactory.get_google_client()
            
            if not self.google_client:
                logger.error("Google client not available")
                return None
            
            response = self.google_client.generate_content(
                prompt,
                generation_config={"temperature": temperature}
            )
            return response.text
        except Exception as e:
            logger.error(f"Google error: {e}")
            return None
    
    async def _call_groq(self, prompt: str, temperature: float) -> Optional[str]:
        """Call Groq API"""
        try:
            if not self.groq_client:
                self.groq_client = AIProviderFactory.get_groq_client()
            
            if not self.groq_client:
                logger.error("Groq client not available")
                return None
            
            response = self.groq_client.chat.completions.create(
                model="mixtral-8x7b-32768",
                messages=[{"role": "user", "content": prompt}],
                temperature=temperature,
                max_tokens=1500
            )
            return response.choices[0].message.content
        except Exception as e:
            logger.error(f"Groq error: {e}")
            return None

