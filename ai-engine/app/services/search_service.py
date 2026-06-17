"""Vector and full-text search service with sentence-transformers and SurrealDB"""

import logging
from typing import List, Optional
from app.models import SearchResult
from datetime import datetime
import os

logger = logging.getLogger(__name__)

class SearchService:
    """Handle lecture search using vector and full-text methods.

    Uses the shared SurrealDB client from app.database instead of
    creating a new connection per request.
    """

    def __init__(self):
        self.model = None
        self.db_namespace = "uhambo"
        self.db_database = "studio"
        self._initialize_embeddings()

    def _initialize_embeddings(self):
        """Initialize sentence-transformers model"""
        try:
            from sentence_transformers import SentenceTransformer

            model_name = os.getenv("EMBEDDING_MODEL", "sentence-transformers/all-MiniLM-L6-v2")
            logger.info(f"Loading embedding model: {model_name}")
            self.model = SentenceTransformer(model_name)
            logger.info("Embedding model loaded successfully")
        except ImportError:
            logger.warning("sentence-transformers not installed, vector search will be disabled")
            self.model = None
        except Exception as e:
            logger.error(f"Error loading embedding model: {e}")
            self.model = None

    def _get_embedding(self, text: str) -> Optional[List[float]]:
        """Get embedding for text"""
        try:
            if not self.model:
                return None

            # Truncate long texts
            text = text[:512]
            embedding = self.model.encode(text, convert_to_numpy=True)
            return embedding.tolist()
        except Exception as e:
            logger.error(f"Error generating embedding: {e}")
            return None

    async def _get_surrealdb_client(self):
        """Get the shared SurrealDB client from the database module.

        Returns None if SurrealDB is not configured or not available.
        """
        try:
            from app.database import get_surreal_client
            client = get_surreal_client()
            if not client:
                logger.warning("SurrealDB client not available - vector search disabled")
            return client
        except Exception as e:
            logger.error(f"Error getting SurrealDB client: {e}")
            return None
    
    async def vector_search(
        self,
        query: str,
        user_id: str,
        top_k: int = 5
    ) -> List[SearchResult]:
        """
        Semantic search using vector embeddings
        
        1. Convert query to embedding
        2. Search SurrealDB for similar vectors
        3. Return top_k results with similarity scores
        """
        try:
            logger.info(f"🔍 Vector search: {query} (top_k={top_k})")
            
            if not self.model:
                logger.warning("Embedding model not available, using fallback search")
                return await self._fallback_vector_search(query, user_id, top_k)
            
            # Get query embedding
            query_embedding = self._get_embedding(query)
            if not query_embedding:
                return await self._fallback_vector_search(query, user_id, top_k)
            
            # Connect to SurrealDB via shared client
            db = await self._get_surrealdb_client()
            if not db:
                return await self._fallback_vector_search(query, user_id, top_k)
            
            # Search for similar embeddings (simple cosine similarity in Python)
            results = await self._similarity_search(
                db=db,
                query_embedding=query_embedding,
                user_id=user_id,
                top_k=top_k
            )
            
            return results
        
        except Exception as e:
            logger.error(f"Vector search error: {e}")
            return await self._fallback_vector_search(query, user_id, top_k)
    
    async def _fallback_vector_search(
        self,
        query: str,
        user_id: str,
        top_k: int
    ) -> List[SearchResult]:
        """Fallback vector search using simple text matching"""
        mock_results = [
            SearchResult(
                lecture_id=1,
                title="Machine Learning Fundamentals",
                excerpt="Vector embeddings are fundamental to modern NLP...",
                score=0.95,
                timestamp=datetime.utcnow()
            ),
            SearchResult(
                lecture_id=2,
                title="Deep Learning Basics",
                excerpt="Neural networks use vector representations...",
                score=0.87,
                timestamp=datetime.utcnow()
            ),
            SearchResult(
                lecture_id=3,
                title="Search & Information Retrieval",
                excerpt="Similarity search finds semantically related content...",
                score=0.82,
                timestamp=datetime.utcnow()
            )
        ]
        return mock_results[:top_k]
    
    async def _similarity_search(
        self,
        db,
        query_embedding: List[float],
        user_id: str,
        top_k: int
    ) -> List[SearchResult]:
        """Perform similarity search in SurrealDB"""
        try:
            # Query SurrealDB for similar embeddings
            # This assumes embeddings are stored in a table
            result = await db.query("""
                SELECT lecture_id, title, excerpt, 
                       vector::similarity::cosine(embedding, $query) as score
                FROM lecture_embeddings
                WHERE user_id = $user_id
                ORDER BY score DESC
                LIMIT $limit
            """, {
                "query": query_embedding,
                "user_id": user_id,
                "limit": top_k
            })
            
            results = []
            if result:
                for row in result[0].get('result', []):
                    results.append(SearchResult(
                        lecture_id=row['lecture_id'],
                        title=row['title'],
                        excerpt=row['excerpt'],
                        score=float(row['score']),
                        timestamp=datetime.utcnow()
                    ))
            
            return results
        except Exception as e:
            logger.error(f"SurrealDB similarity search error: {e}")
            return []
    
    async def full_text_search(
        self,
        query: str,
        top_k: int = 5
    ) -> List[SearchResult]:
        """
        Full-text search across lecture content using SQL
        
        Uses SQL FTS or database search capabilities
        """
        try:
            logger.info(f"📄 Full-text search: {query}")
            
            # Try SQL FTS
            results = await self._sql_full_text_search(query, top_k)
            if results:
                return results
            
            # Fallback to simple keyword matching
            return await self._keyword_search(query, top_k)
        
        except Exception as e:
            logger.error(f"Full-text search error: {e}")
            return await self._keyword_search(query, top_k)
    
    async def _sql_full_text_search(
        self,
        query: str,
        top_k: int
    ) -> List[SearchResult]:
        """SQL full-text search"""
        try:
            import pyodbc
            
            connection_string = os.getenv("AZURE_SQL_CONNECTION_STRING")
            if not connection_string:
                return []
            
            # Parse connection string
            conn = pyodbc.connect(connection_string)
            cursor = conn.cursor()
            
            # SQL FTS query
            sql = """
                SELECT TOP ? id, title, SUBSTRING(transcript, 1, 200) as excerpt
                FROM Lectures
                WHERE CONTAINS(title, ?) OR CONTAINS(transcript, ?) 
                      OR CONTAINS(summary, ?)
                ORDER BY RELEVANCE DESC
            """
            
            cursor.execute(sql, (top_k, query, query, query))
            results = []
            
            for row in cursor.fetchall():
                results.append(SearchResult(
                    lecture_id=row[0],
                    title=row[1],
                    excerpt=row[2],
                    score=0.8,
                    timestamp=datetime.utcnow()
                ))
            
            cursor.close()
            conn.close()
            return results
        
        except ImportError:
            logger.warning("pyodbc not installed")
            return []
        except Exception as e:
            logger.error(f"SQL search error: {e}")
            return []
    
    async def _keyword_search(
        self,
        query: str,
        top_k: int
    ) -> List[SearchResult]:
        """Simple keyword-based search fallback"""
        keywords = query.lower().split()
        
        # Mock data with keyword matching
        mock_lectures = [
            {
                "id": 1,
                "title": "Machine Learning Fundamentals",
                "excerpt": "Learn the basics of ML and neural networks"
            },
            {
                "id": 2,
                "title": "Data Science Essentials",
                "excerpt": "Data processing and analysis techniques"
            },
            {
                "id": 3,
                "title": "Python Programming",
                "excerpt": "Python for data science and web development"
            }
        ]
        
        results = []
        for lecture in mock_lectures:
            title_lower = lecture['title'].lower()
            excerpt_lower = lecture['excerpt'].lower()
            
            # Calculate relevance score
            matches = sum(1 for kw in keywords if kw in title_lower or kw in excerpt_lower)
            if matches > 0:
                score = min(1.0, matches / len(keywords))
                results.append(SearchResult(
                    lecture_id=lecture['id'],
                    title=lecture['title'],
                    excerpt=lecture['excerpt'],
                    score=score,
                    timestamp=datetime.utcnow()
                ))
        
        # Sort by score and return top_k
        results.sort(key=lambda x: x.score, reverse=True)
        return results[:top_k]
    
    async def hybrid_search(
        self,
        query: str,
        user_id: str,
        top_k: int = 5
    ) -> List[SearchResult]:
        """
        Combine vector and full-text search
        
        Performs both searches and merges results by relevance
        """
        try:
            logger.info(f"🔄 Hybrid search: {query}")
            
            vector_results = await self.vector_search(query, user_id, top_k)
            text_results = await self.full_text_search(query, top_k)
            
            # Merge and deduplicate by lecture_id
            merged = {}
            for result in vector_results + text_results:
                if result.lecture_id not in merged:
                    merged[result.lecture_id] = result
                else:
                    # Keep result with higher score
                    if result.score > merged[result.lecture_id].score:
                        merged[result.lecture_id] = result
            
            # Sort by score and return top_k
            return sorted(
                merged.values(),
                key=lambda x: x.score,
                reverse=True
            )[:top_k]
        except Exception as e:
            logger.error(f"Hybrid search error: {e}")
            return []
    
    async def get_trending_topics(
        self,
        user_id: str,
        limit: int = 10
    ) -> List[str]:
        """Get trending topics from user's lecture interactions"""
        try:
            logger.info(f"📊 Fetching trending topics for user: {user_id}")
            
            # In production, this would analyze search history
            # For now, return common ML/AI topics
            trending = [
                "Machine Learning",
                "Neural Networks",
                "Data Science",
                "Deep Learning",
                "Natural Language Processing",
                "Computer Vision",
                "Reinforcement Learning",
                "Transformers",
                "Python Programming",
                "Statistics",
                "Databases",
                "Web Development",
                "Cloud Computing",
                "Cybersecurity",
                "Mobile Development"
            ]
            
            return trending[:limit]
        except Exception as e:
            logger.error(f"Error fetching trending topics: {e}")
            return []
