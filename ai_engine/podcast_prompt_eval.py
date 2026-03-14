import argparse
import json
from dataclasses import dataclass
from pathlib import Path
from statistics import mean
from typing import Any, Iterable, Literal

from uhambo import PodcastGenerator


@dataclass
class EvalResult:
    provider: str
    prompt_variant: str
    example_id: str
    score: float
    details: dict[str, Any]


def _iter_jsonl(path: Path) -> Iterable[dict[str, Any]]:
    with path.open("r", encoding="utf-8") as f:
        for line_no, line in enumerate(f, start=1):
            line = line.strip()
            if not line:
                continue
            try:
                obj = json.loads(line)
            except json.JSONDecodeError as e:
                raise ValueError(f"Invalid JSON on line {line_no} in {path}: {e}")
            yield obj


def _format_score(script_text: str, host1: str, host2: str) -> tuple[float, dict[str, Any]]:
    lines = [ln.strip() for ln in script_text.splitlines() if ln.strip()]

    tagged = 0
    host_lines = 0
    alternations = 0
    prev_speaker = None

    for ln in lines:
        if ln.startswith("[") and "]:" in ln:
            tagged += 1
            speaker = ln[1 : ln.index("]")].strip()
            if speaker in (host1, host2):
                host_lines += 1
                if prev_speaker and speaker != prev_speaker:
                    alternations += 1
                prev_speaker = speaker

    if not lines:
        return 0.0, {"reason": "empty_output"}

    tagged_ratio = tagged / len(lines)
    host_ratio = host_lines / max(1, tagged)
    alternation_ratio = alternations / max(1, host_lines - 1)

    score = 0.5 * tagged_ratio + 0.3 * host_ratio + 0.2 * alternation_ratio
    return float(score), {
        "lines": len(lines),
        "tagged": tagged,
        "host_lines": host_lines,
        "alternations": alternations,
        "tagged_ratio": tagged_ratio,
        "host_ratio": host_ratio,
        "alternation_ratio": alternation_ratio,
    }


def run_eval(
    dataset_path: Path,
    provider: Literal["gemini", "openai", "claude", "ollama"],
    prompt_variants: list[str],
    duration_target: int,
    style: str,
    host1_name: str,
    host2_name: str,
    api_key: str | None,
    limit: int | None,
) -> list[EvalResult]:
    results: list[EvalResult] = []

    examples = list(_iter_jsonl(dataset_path))
    if limit is not None:
        examples = examples[:limit]

    for variant in prompt_variants:
        gen = PodcastGenerator(
            provider=provider,
            host1_name=host1_name,
            host2_name=host2_name,
            api_key=api_key,
        )

        for idx, ex in enumerate(examples):
            example_id = str(ex.get("id") or idx)
            content = ex.get("content")
            topic = ex.get("topic")
            if not content or not topic:
                raise ValueError("Each JSONL example must have 'content' and 'topic' fields")

            try:
                script = gen.generate(
                    content=content,
                    topic=topic,
                    duration_target=duration_target,
                    style=style,
                    prompt_variant=variant,
                )
                raw_text = "\n".join([f"[{s.speaker}]: {s.text}" for s in script.segments])
                score, details = _format_score(raw_text, host1_name, host2_name)
                results.append(
                    EvalResult(
                        provider=provider,
                        prompt_variant=variant,
                        example_id=example_id,
                        score=score,
                        details=details,
                    )
                )
            except Exception as e:
                results.append(
                    EvalResult(
                        provider=provider,
                        prompt_variant=variant,
                        example_id=example_id,
                        score=0.0,
                        details={"error": str(e)},
                    )
                )

    return results


def summarize(results: list[EvalResult]) -> dict[str, Any]:
    by_variant: dict[str, list[EvalResult]] = {}
    for r in results:
        by_variant.setdefault(r.prompt_variant, []).append(r)

    summary: dict[str, Any] = {"variants": {}}
    for variant, rows in by_variant.items():
        summary["variants"][variant] = {
            "n": len(rows),
            "avg_score": mean([r.score for r in rows]) if rows else 0.0,
            "min_score": min([r.score for r in rows]) if rows else 0.0,
            "max_score": max([r.score for r in rows]) if rows else 0.0,
        }

    return summary


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dataset", required=True, help="Path to JSONL file with {id?, content, topic}")
    parser.add_argument("--provider", default="gemini", choices=["gemini", "openai", "claude", "ollama"])
    parser.add_argument(
        "--variants",
        default="v1,concise,structured",
        help="Comma-separated prompt variants",
    )
    parser.add_argument("--duration-target", type=int, default=180)
    parser.add_argument("--style", default="educational")
    parser.add_argument("--host1", default="Alex")
    parser.add_argument("--host2", default="Jordan")
    parser.add_argument("--api-key", default=None)
    parser.add_argument("--limit", type=int, default=None)
    parser.add_argument("--out", default="podcast_prompt_eval_results.json")

    args = parser.parse_args()

    dataset_path = Path(args.dataset)
    results = run_eval(
        dataset_path=dataset_path,
        provider=args.provider,
        prompt_variants=[v.strip() for v in args.variants.split(",") if v.strip()],
        duration_target=args.duration_target,
        style=args.style,
        host1_name=args.host1,
        host2_name=args.host2,
        api_key=args.api_key,
        limit=args.limit,
    )

    payload = {
        "summary": summarize(results),
        "results": [
            {
                "provider": r.provider,
                "prompt_variant": r.prompt_variant,
                "example_id": r.example_id,
                "score": r.score,
                "details": r.details,
            }
            for r in results
        ],
    }

    out_path = Path(args.out)
    out_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(json.dumps(payload["summary"], indent=2))
    print(f"\nWrote detailed results to: {out_path}")


if __name__ == "__main__":
    main()
