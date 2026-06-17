"""Grade Intelligence compute-only API routes.

Authoritative grade persistence and CRUD are owned by Azure Functions.
"""

from typing import Any, Dict, List, Optional
import logging

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.core.auth import get_authenticated_user_id
from app.grade_intel import advisors, engine, ingestion

router = APIRouter(prefix="/grades", tags=["grades"])
logger = logging.getLogger(__name__)


class CoursePayload(BaseModel):
    id: Optional[str] = None
    module_name: Optional[str] = None
    target_grade: Optional[float] = None
    semester: Optional[str] = None
    credits: Optional[int] = None
    lecturer_name: Optional[str] = None


class AssessmentPayload(BaseModel):
    id: str
    name: Optional[str] = None
    assessment_type: Optional[str] = None
    weighting: float = 0.0
    due_date: Optional[str] = None

    @classmethod
    def __get_validators__(cls):
        yield cls.validate_weighting

    @staticmethod
    def validate_weighting(values):
        w = values.get('weighting', 0.0)
        try:
            w = float(w)
        except Exception:
            raise ValueError('weighting must be numeric')
        if w < 0:
            raise ValueError('weighting must be >= 0')
        values['weighting'] = w
        return values


class MarkPayload(BaseModel):
    assessment_id: str
    score: float
    out_of: float = 100.0
    entered_at: Optional[str] = None

    @classmethod
    def __get_validators__(cls):
        yield cls.validate_scores

    @staticmethod
    def validate_scores(values):
        try:
            s = float(values.get('score', 0.0))
            o = float(values.get('out_of', 100.0))
        except Exception:
            raise ValueError('score and out_of must be numeric')
        if s < 0 or o <= 0:
            raise ValueError('score must be >=0 and out_of must be >0')
        if s > o:
            # allow but warn by rejecting malformed payloads
            raise ValueError('score cannot exceed out_of')
        values['score'] = s
        values['out_of'] = o
        return values


class ComputeRequest(BaseModel):
    course: CoursePayload
    assessments: List[AssessmentPayload] = Field(default_factory=list)
    marks: List[MarkPayload] = Field(default_factory=list)
    expected_future_score: float = 75.0

    @classmethod
    def validate_structure(cls, values):
        # ensure weight totals are sensible
        assays = values.get('assessments', [])
        total = sum(float(a.get('weighting', 0.0)) for a in assays)
        if any(float(a.get('weighting', 0.0)) < 0 for a in assays):
            raise ValueError('assessments must have non-negative weights')
        if total > 100.0 + 1e-6:
            raise ValueError('total assessment weighting must not exceed 100')
        return values

    class Config:
        validate_assignment = True
        arbitrary_types_allowed = True
        @staticmethod
        def root_validator(values):
            return ComputeRequest.validate_structure(values)


class ParseRequest(BaseModel):
    module_name: str
    text: str
    semester: Optional[str] = None
    credits: Optional[int] = None
    lecturer_name: Optional[str] = None
    target_grade: Optional[float] = None


# Response models
class ForecastResponse(BaseModel):
    course_id: Optional[str]
    current_average: float
    accounted_weight: float
    remaining_weight: float
    projected_final: float
    required_average_for_target: Optional[float]
    pass_probability: float


class RiskResponse(BaseModel):
    metrics: Dict[str, Any]
    alerts: List[Dict[str, Any]]


class AdviceResponse(BaseModel):
    source: str
    advice: Any
    metrics: Dict[str, Any]


class ParseResponse(BaseModel):
    course: Dict[str, Any]
    assessments: List[Dict[str, Any]]


@router.post("/forecast", response_model=ForecastResponse)
async def forecast_grades(
    request: ComputeRequest,
    _current_user_id: str = Depends(get_authenticated_user_id),
    x_correlation_id: Optional[str] = Header(default=None),
):
    """Compute forecasting metrics from provided course payload."""
    try:
        result = engine.compute_course_metrics(
            request.course.model_dump(),
            [a.model_dump() for a in request.assessments],
            [m.model_dump() for m in request.marks],
            expected_future_score=request.expected_future_score,
        )
        logger.info({"event": "forecast", "correlation_id": x_correlation_id, "user": _current_user_id, "course_id": request.course.id})
        return result
    except ValueError as e:
        logger.error({"event": "forecast_error", "error": str(e), "correlation_id": x_correlation_id})
        raise HTTPException(status_code=422, detail=str(e))
    except Exception as e:
        logger.error({"event": "forecast_failed", "error": str(e), "correlation_id": x_correlation_id})
        raise HTTPException(status_code=400, detail="Invalid compute payload")


@router.post("/advice", response_model=AdviceResponse)
async def generate_advice(
    request: ComputeRequest,
    _current_user_id: str = Depends(get_authenticated_user_id),
    x_correlation_id: Optional[str] = Header(default=None),
):
    """Generate academic advice from provided payload."""
    try:
        res = await advisors.generate_advice(
            request.course.model_dump(),
            [a.model_dump() for a in request.assessments],
            [m.model_dump() for m in request.marks],
            ai_client=None,
        )
        logger.info({"event": "advice", "correlation_id": x_correlation_id, "user": _current_user_id, "course_id": request.course.id})
        return res
    except ValueError as e:
        logger.error({"event": "advice_error", "error": str(e), "correlation_id": x_correlation_id})
        raise HTTPException(status_code=422, detail=str(e))
    except Exception as e:
        logger.error({"event": "advice_failed", "error": str(e), "correlation_id": x_correlation_id})
        raise HTTPException(status_code=400, detail="Invalid advice payload")


@router.post("/risk", response_model=RiskResponse)
async def evaluate_risk(
    request: ComputeRequest,
    _current_user_id: str = Depends(get_authenticated_user_id),
    x_correlation_id: Optional[str] = Header(default=None),
):
    """Compute risk alerts from provided payload."""
    try:
        metrics = engine.compute_course_metrics(
            request.course.model_dump(),
            [a.model_dump() for a in request.assessments],
            [m.model_dump() for m in request.marks],
            expected_future_score=request.expected_future_score,
        )

        alerts: List[Dict[str, Any]] = []
        req = metrics.get("required_average_for_target")
        if req is not None and req > 100:
            alerts.append({"type": "impossible_target", "severity": "critical"})
        elif req is not None and req > 75:
            alerts.append({"type": "high_risk", "severity": "warning"})

        if metrics.get("pass_probability", 1.0) < 0.4:
            alerts.append({"type": "failing_trajectory", "severity": "critical"})

        if metrics.get("current_average", 100.0) < 50:
            alerts.append({"type": "below_target", "severity": "warning"})

        logger.info({"event": "risk", "correlation_id": x_correlation_id, "user": _current_user_id, "course_id": request.course.id})
        return {"metrics": metrics, "alerts": alerts}
    except ValueError as e:
        logger.error({"event": "risk_error", "error": str(e), "correlation_id": x_correlation_id})
        raise HTTPException(status_code=422, detail=str(e))
    except Exception as e:
        logger.error({"event": "risk_failed", "error": str(e), "correlation_id": x_correlation_id})
        raise HTTPException(status_code=400, detail="Invalid risk payload")


@router.post("/parse-outline", response_model=ParseResponse)
async def parse_outline(
    request: ParseRequest,
    _current_user_id: str = Depends(get_authenticated_user_id),
    x_correlation_id: Optional[str] = Header(default=None),
):
    """Parse course outline text into structured course/assessment payload."""
    try:
        parsed = ingestion.parse_course_outline_text(
            module_name=request.module_name,
            text=request.text,
            semester=request.semester,
            credits=request.credits,
            lecturer=request.lecturer_name,
            target_grade=request.target_grade,
        )
        logger.info({"event": "parse_outline", "correlation_id": x_correlation_id, "user": _current_user_id})
        # return in stable shaped response
        return {"course": parsed.get('course', {}), "assessments": parsed.get('assessments', [])}
    except ValueError as e:
        logger.error({"event": "parse_error", "error": str(e), "correlation_id": x_correlation_id})
        raise HTTPException(status_code=422, detail=str(e))
    except Exception as e:
        logger.error({"event": "parse_failed", "error": str(e), "correlation_id": x_correlation_id})
        raise HTTPException(status_code=400, detail="Invalid outline payload")
