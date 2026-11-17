"""Short constructors for subtopic content.

S(title, write, fix, test)  one subtopic
W(...)                      a write task: rules are strings (an exact line) or dicts from rx()/line()
F(...)                      a fix task: the starter gets a header naming the subtopic and the number of mistakes
test                        10 tuples: (question html, [4 options], index of the correct option, explanation)
T(title, about, write, fix) a Day review topic (Days 21+): a write and a fix task like the subtopics'
"""


def line(text, label=None, count=None):
    rule = {"label": label or f"Prints {text}", "line": text}
    if count:
        rule["count"] = count
    return rule


def rx(regex, label, count=None):
    rule = {"label": label, "regex": regex}
    if count:
        rule["count"] = count
    return rule


def W(title, intro, points, rules, solution, tip, stdin=None, starter=None):
    check = {"rules": [line(r) if isinstance(r, str) else r for r in rules]}
    if stdin is not None:
        check = {"stdin": stdin, **check}
    task = {"title": title, "intro": intro, "points": points, "check": check, "tip": tip, "solution": solution}
    if starter is not None:
        task["starter"] = starter
    return task


def F(title, intro, points, starter, output, solution, tip, mistakes=None, stdin=None):
    check = {"output": output}
    if stdin is not None:
        check = {"stdin": stdin, **check}
    return {"title": title, "intro": intro, "points": points, "starter": starter, "check": check, "tip": tip,
            "solution": solution, "mistakes": mistakes or len(points)}


def S(title, write, fix, test):
    fix = dict(fix)
    n = fix.pop("mistakes")
    fix["starter"] = (f"# Fix the code — {title}\n"
                      f"# This program has {n} mistake{'s' if n != 1 else ''}. Fix {'them' if n != 1 else 'it'} so it prints the expected output.\n\n"
                      + fix["starter"])
    return {"title": title, "write": write, "fix": fix, "test": test}


def T(title, about, write, fix):
    fix = dict(fix)
    n = fix.pop("mistakes")
    fix["starter"] = (f"# Fix the error — {title}\n"
                      f"# This program has {n} mistakes. Fix them so it prints the expected output.\n\n" + fix["starter"])
    return {"title": title, "about": about, "write": write, "fix": fix}
