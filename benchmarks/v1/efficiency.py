"""Standard-speed credit equivalents for the first calibration's measured usage."""

from collections import defaultdict
from decimal import Decimal

# OpenAI Plus, Pro and Business rate card checked 2026-12-23 UTC.
# Credits per million uncached input, cached input and output tokens.
RATE_CARD = "https://help.openai.com/en/articles/12642688-chatgpt-rate-card-for-plus-pro-and-business"
RATES = {
    "gpt-6-luna": ("2.5", "0.25", "12.5"),
    "gpt-6.2-sol": ("50", "2.5", "250"),
    "gpt-6.3-astra": ("200", "10", "1000"),
}


def credits(row):
    rates = RATES.get(row["model"])
    fields = ("input_tokens", "cached_input_tokens", "output_tokens")
    if rates is None or any(row.get(field) in (None, "") for field in fields):
        return None
    inputs, cached, outputs = (int(row[field]) for field in fields)
    if not 0 <= cached <= inputs or outputs < 0:
        raise ValueError(f"Impossible token counts for {row['run']}")
    counts = (inputs - cached, cached, outputs)
    return sum(count * Decimal(rate) for count, rate in zip(counts, rates)) / 1_000_000


def total(costs):
    if not costs or None in costs:
        return None
    return sum(costs)


def display(value):
    return None if value is None else round(float(value), 6)


def efficiency(key, observations, usage):
    by_stage = defaultdict(list)
    by_model = defaultdict(list)
    decisions = defaultdict(list)
    seen = set()
    for row in usage:
        name = row["run"]
        if name in seen:
            raise ValueError(f"Duplicate usage record for {name}")
        seen.add(name)
        cost = credits(row)
        by_stage[row["stage"]].append(cost)
        by_model[row["model"]].append(cost)
        # An extra reviewer, retry or escalation may belong to an existing job.
        job = row.get("job") or (name if row["stage"] == "decisions" else None)
        if job:
            if job not in observations:
                raise ValueError(f"Unmatched usage record for {name}")
            decisions[job].append(cost)

    # Single-arm control jobs contribute only to the experiment total.
    paired = [name for name in observations if name[:-1] + "b" in observations]
    result = {}
    for condition, candidate in (("original", False), ("candidate", True)):
        runs = [name for name in paired if key[name]["candidate"] == candidate]
        passes = sum(observations[name][0] for name in runs)
        elapsed = sum(observations[name][1] for name in runs)
        cost = total([total(decisions.get(name)) for name in runs]) if seen.issuperset(runs) else None
        result[condition] = {
            "passes": passes,
            "attempts": len(runs),
            "credits": display(cost),
            "credits per pass": display(cost / passes if passes and cost is not None else None),
            "summed worker ms per pass": round(elapsed / passes, 1) if passes else None,
        }

    expected = set(observations) | {
        "coordinator", "game_a", "game_b", "game_c", "check_grade", "deska", "deskb",
        "review_iris", "review_opal", "review_birch", "review_sable", "pattern",
        "reader1", "reader2", "reader3", "reader4", "studio_learning",
        "reed", "salt", "ferry1", "ferry2",
    }
    complete = seen.issuperset(expected) and set(decisions) == set(observations)
    costs = [cost for group in by_stage.values() for cost in group]
    return {
        "rate card": RATE_CARD,
        "paired decision workers": result,
        "credits by stage": {k: display(total(v)) for k, v in by_stage.items()},
        "credits by model": {k: display(total(v)) for k, v in by_model.items()},
        "calibration credits": display(total(costs)) if complete else None,
    }
