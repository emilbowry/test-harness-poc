"""A standalone Python observer for integer distances."""
import json
import sys


def gap(start, end):
    return abs(end - start)


def observe(request):
    if request["operation"] != "gap":
        raise ValueError("Unknown measurement")
    return {"id": request["id"], "actual": gap(**request["input"])}


if __name__ == "__main__":
    json.dump([observe(row) for row in json.load(sys.stdin)], sys.stdout)
