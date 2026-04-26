"""Multi-model chat router"""

from fastapi import APIRouter, HTTPException
from app.models import ChatRequest, ChatResponse, Message
from app.services.chat_service import ChatService
from datetime import datetime
import logging
import uuid

router = APIRouter()
logger = logging.getLogger(__name__)
chat_service = ChatService()

@router.post("/send", response_model=ChatResponse)
async def send_message(request: ChatRequest):
    """
    Send a chat message with lecture context
    
    Supports multiple AI providers:
    - openai: GPT-4, GPT-3.5
    - anthropic: Claude
    - google: Gemini
    - groq: Mixtral
    """
    try:
        conversation_id = request.conversation_id or str(uuid.uuid4())
        
        # Get relevant context from lectures
        context = await chat_service.get_context(
            lecture_id=request.lecture_id,
            context_lectures=request.context_lectures,
            query=request.message
        )
        
        # Generate response with chosen AI provider
        response_text = await chat_service.generate_response(
            message=request.message,
            context=context,
            ai_provider=request.ai_provider,
            temperature=request.temperature,
            conversation_id=conversation_id
        )
        
        logger.info(f"💬 Chat response generated for conversation: {conversation_id}")
        
        return ChatResponse(
            conversation_id=conversation_id,
            message=response_text,
            sources=context.get("sources", []),
            timestamp=datetime.utcnow()
        )
    except Exception as e:
        logger.error(f"❌ Chat failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/conversations/{user_id}")
async def get_conversations(user_id: str):
    """Get all chat conversations for a user"""
    try:
        conversations = await chat_service.get_user_conversations(user_id)
        return {"conversations": conversations}
    except Exception as e:
        logger.error(f"Error retrieving conversations: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/conversation/{conversation_id}")
async def get_conversation_history(conversation_id: str):
    """Get chat history for a specific conversation"""
    try:
        messages = await chat_service.get_conversation_messages(conversation_id)
        return {"conversation_id": conversation_id, "messages": messages}
    except Exception as e:
        logger.error(f"Error retrieving conversation: {e}")
        raise HTTPException(status_code=500, detail=str(e))
