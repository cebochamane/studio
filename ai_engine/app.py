from typing import Literal, Optional

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from uhambo import PodcastGenerator


app = FastAPI(title="Uhambo AI Engine", version="1.0.0")


class HealthResponse(BaseModel):
    status: str


class PodcastGenerateRequest(BaseModel):
    content: str = Field(..., min_length=1)
    topic: str = Field(..., min_length=1)
    duration_target: int = Field(300, ge=30, le=3600)
    style: str = Field("educational")
    prompt_variant: str = Field("v1")
    provider: Literal["gemini", "openai", "claude", "ollama"] = "gemini"
    host1_name: str = "Alex"
    host2_name: str = "Jordan"
    api_key: Optional[str] = None


class PodcastGenerateResponse(BaseModel):
    title: str
    total_duration: float
    metadata: dict
    segments: list[dict]


@app.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(status="ok")


@app.post("/podcast/generate", response_model=PodcastGenerateResponse)
def generate_podcast(req: PodcastGenerateRequest) -> PodcastGenerateResponse:
    try:
        gen = PodcastGenerator(
            provider=req.provider,
            host1_name=req.host1_name,
            host2_name=req.host2_name,
            api_key=req.api_key,
        )
        script = gen.generate(
            content=req.content,
            topic=req.topic,
            duration_target=req.duration_target,
            style=req.style,
            prompt_variant=req.prompt_variant,
        )
        return PodcastGenerateResponse(
            title=script.title,
            total_duration=script.total_duration,
            metadata=script.metadata,
            segments=[
                {
                    "speaker": s.speaker,
                    "text": s.text,
                    "duration": s.duration,
                    "emotion": s.emotion,
                }
                for s in script.segments
            ],
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
