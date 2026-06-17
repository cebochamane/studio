import os
import pytest
import httpx

E2E = os.getenv("E2E_TEST", "false").lower() == "true"
AZURE_BASE = os.getenv("AZURE_FUNCTION_BASE_URL")
AI_BASE = os.getenv("AI_ENGINE_BASE_URL")
DB_URL = os.getenv("DATABASE_URL")
TEST_USER_JWT = os.getenv("TEST_USER_JWT")

pytestmark = pytest.mark.skipif(not E2E or not (AZURE_BASE and AI_BASE and DB_URL), reason="E2E not configured: set E2E_TEST=true and AZURE_FUNCTION_BASE_URL, AI_ENGINE_BASE_URL, DATABASE_URL")


def test_ai_and_azure_health():
    with httpx.Client(timeout=10) as client:
        r = client.get(f"{AI_BASE}/api/status")
        assert r.status_code == 200

        r2 = client.get(f"{AZURE_BASE}/api/health")
        assert r2.status_code == 200


def test_full_grade_flow_if_creds_present():
    # This part requires TEST_USER_JWT to be set; otherwise skip
    if not TEST_USER_JWT:
        pytest.skip("E2E auth flows skipped: provide TEST_USER_JWT env var")

    headers = {"Authorization": f"Bearer {TEST_USER_JWT}"}
    with httpx.Client(timeout=15) as client:
        # Create course
        payload = {"name": "E2E Course", "semester": "Spring", "targetGrade": "B"}
        r = client.post(f"{AZURE_BASE}/api/courses", json=payload, headers=headers)
        assert r.status_code == 201, r.text
        data = r.json()
        course_id = data.get("id") or data.get("courseId")
        assert course_id

        # Add assessment
        p = {"name": "Midterm", "assessmentType": "exam", "weight": 50}
        r2 = client.post(f"{AZURE_BASE}/api/courses/{course_id}/assessments", json=p, headers=headers)
        assert r2.status_code == 201, r2.text

        # Submit mark
        assessment_id = r2.json().get("id")
        r3 = client.post(f"{AZURE_BASE}/api/courses/{course_id}/assessments/{assessment_id}/marks", json={"marksObtained": 80}, headers=headers)
        assert r3.status_code in (200, 201), r3.text

        # Trigger calculate -> this should call AI Engine
        r4 = client.get(f"{AZURE_BASE}/api/courses/{course_id}/grades", headers=headers)
        assert r4.status_code == 200, r4.text
        body = r4.json()
        assert "calculations" in body
        assert "currentAverage" in body["calculations"] or "current_average" in body["calculations"]
