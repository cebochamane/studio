import pytest
from app.grade_intel import engine


def make_course(target=None):
    return {
        "id": "c1",
        "name": "Test Course",
        "target_grade": target
    }


def test_compute_normal_case():
    course = make_course(80)
    assessments = [{"id": "a1", "weighting": 50}, {"id": "a2", "weighting": 50}]
    marks = [{"assessment_id": "a1", "score": 80, "out_of": 100}]
    res = engine.compute_course_metrics(course, assessments, marks)
    assert isinstance(res, dict)
    assert res["current_average"] == pytest.approx(80.0)
    assert res["remaining_weight"] == pytest.approx(50.0)


def test_zero_remaining_weight_implies_projected_equals_current():
    course = make_course(75)
    assessments = [{"id": "a1", "weighting": 100}]
    marks = [{"assessment_id": "a1", "score": 65, "out_of": 100}]
    res = engine.compute_course_metrics(course, assessments, marks)
    assert res["remaining_weight"] == pytest.approx(0.0)
    assert res["projected_final"] == pytest.approx(res["current_average"])


def test_impossible_target_detected():
    course = make_course(95)
    assessments = [{"id": "a1", "weighting": 100}]
    marks = [{"assessment_id": "a1", "score": 50, "out_of": 100}]
    res = engine.compute_course_metrics(course, assessments, marks)
    # required average should be > 100 or flagged as impossible
    assert res["required_average_for_target"] is None or res["required_average_for_target"] > 100


def test_negative_weight_raises():
    course = make_course(80)
    assessments = [{"id": "a1", "weighting": -10}]
    marks = []
    with pytest.raises(ValueError):
        engine.compute_course_metrics(course, assessments, marks)
