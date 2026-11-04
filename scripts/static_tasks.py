#!/usr/bin/env python3
"""Source of the Static tasks (dashboard/tasks/static/). Run:  python3 scripts/static_tasks.py

Each topic has two tasks and a quiz:
  write  the student writes a program from the points; checked with output rules
  fix    the student gets a broken program and fixes it; checked against the exact expected output
  quiz   5 multiple-choice questions (static_quizzes.py), 6 points per correct answer
Every task also has a reference solution (never published) used by tests/static-tasks.test.mjs.

Writes:
  dashboard/tasks/static/tasks-data.js   the tasks shown on the site (no solutions)
  tests/static-tasks-solutions.json      reference solutions for the tests
"""
import json
import pathlib
import random

from static_quizzes import QUIZZES
from static_subtopics import SUBTOPICS, DAY_TOPICS

ROOT = pathlib.Path(__file__).resolve().parent.parent

# Readable generated JS goes to the private src/ mirror when it exists, so the obfuscation
# build (node build.mjs) produces the served, encrypted copy. Falls back to the served path
# if there is no src/ mirror. JSON solution files are never served, so they stay under ROOT.
SRC = ROOT / "src"


def js_out(rel):
    base = SRC if SRC.exists() else ROOT
    target = base / rel
    target.parent.mkdir(parents=True, exist_ok=True)
    return target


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


def broken(title, mistakes, code):
    return (f"# Fix the error — {title}\n"
            f"# This program has {mistakes} mistakes. Fix them so it prints the expected output.\n\n" + code)


TOPICS = []

# ---------------------------------------------------------------- 1
TOPICS.append({
    "title": "Introduction to Python",
    "about": "What is Python, features, applications, installation, interpreter, first program",
    "write": {
        "title": "Your first Python program",
        "intro": "Python is a high-level, interpreted language: the interpreter reads your code line by line and runs it straight away, no compiling step. Write a short program that introduces Python.",
        "points": [
            "Print the classic first program: <code>Hello, World!</code>",
            "Print the line <code>I am learning Python</code>",
            "Import <code>sys</code> and print the interpreter version as <code>Python version: 3.x.y</code> (use <code>sys.version.split()[0]</code>)",
            "Print 3 features of Python as a numbered list, one per line: <code>1. …</code>, <code>2. …</code>, <code>3. …</code>",
            "Print 2 applications of Python, each line starting with <code>Used for: </code> (e.g. <code>Used for: Web development</code>)",
            "Use Python as a calculator: print the result of <code>7 * 6</code>",
        ],
        "check": {"rules": [
            line("Hello, World!"),
            line("I am learning Python"),
            rx(r"^Python version: 3\.\d+\.\d+$", "Prints the Python version"),
            rx(r"^1\.\s*\S+", "Numbered feature 1"),
            rx(r"^2\.\s*\S+", "Numbered feature 2"),
            rx(r"^3\.\s*\S+", "Numbered feature 3"),
            rx(r"^Used for: \S+", "At least 2 applications (Used for: …)", 2),
            line("42", "Prints 42 (7 * 6)"),
        ]},
        "tip": "print() writes one line each time you call it. Text goes inside quotes; numbers and calculations don't.",
        "solution": 'import sys\nprint("Hello, World!")\nprint("I am learning Python")\nprint("Python version:", sys.version.split()[0])\nprint("1. Easy to read")\nprint("2. Free and open source")\nprint("3. Huge library")\nprint("Used for: Web development")\nprint("Used for: Data science")\nprint(7 * 6)\n',
    },
    "fix": {
        "title": "Fix the first program",
        "intro": "This program should introduce Python, but it has 4 mistakes beginners often make. Run it, read the error, fix it, and run again until it prints exactly the expected output.",
        "points": [
            "Python is case-sensitive: built-in functions are lower case.",
            "Every opening bracket <code>(</code> needs a closing <code>)</code>.",
            "A string must start and end with the same kind of quote.",
            "Indentation matters: top-level lines start at the left edge.",
        ],
        "starter": broken("Introduction to Python", 4, 'import sys\n\nPrint("Hello, World!")\nprint("Welcome to Python", sys.version_info.major\nprint(\'Python is easy to learn")\n    print("2 + 3 =", 2 + 3)\n'),
        "check": {"output": "Hello, World!\nWelcome to Python 3\nPython is easy to learn\n2 + 3 = 5"},
        "tip": "Python stops at the first error it finds. Fix that one, run again, and the next error appears.",
        "solution": 'import sys\n\nprint("Hello, World!")\nprint("Welcome to Python", sys.version_info.major)\nprint(\'Python is easy to learn\')\nprint("2 + 3 =", 2 + 3)\n',
    },
})

# ---------------------------------------------------------------- 2
TOPICS.append({
    "title": "Python Syntax and Fundamentals",
    "about": "Syntax, indentation, comments, statements, expressions, keywords, identifiers, literals, built-in functions",
    "write": {
        "title": "Syntax building blocks",
        "intro": "A Python program is made of statements. Expressions produce values, indentation groups lines into blocks, keywords are reserved words, and identifiers are the names you choose.",
        "points": [
            "Store the expression <code>(8 + 2) * 5</code> in a variable <code>result</code> and print <code>Result: 50</code>",
            "Write an <code>if</code> block with an indented body that prints <code>Even</code> when <code>result</code> is even",
            "Import <code>keyword</code> and print how many keywords Python has: <code>Keywords: N</code> (use <code>len(keyword.kwlist)</code>)",
            "Print <code>for is keyword: True</code> using <code>keyword.iskeyword(\"for\")</code>",
            "Check identifiers with <code>.isidentifier()</code>: print <code>my_var valid: True</code> and <code>2name valid: False</code>",
            "Use built-in functions: print <code>len: 6</code> for <code>len(\"Python\")</code>, <code>max: 9</code> for <code>max(3, 9, 4)</code> and <code>abs: 7</code> for <code>abs(-7)</code>",
        ],
        "check": {"rules": [
            line("Result: 50"),
            line("Even"),
            rx(r"^Keywords: \d+$", "Prints the number of keywords"),
            line("for is keyword: True"),
            line("my_var valid: True"),
            line("2name valid: False"),
            line("len: 6"),
            line("max: 9"),
            line("abs: 7"),
        ]},
        "tip": "Comments start with #. Python ignores them, so use them to explain your code.",
        "solution": 'import keyword\n# expression stored in a variable\nresult = (8 + 2) * 5\nprint("Result:", result)\nif result % 2 == 0:\n    print("Even")\nprint("Keywords:", len(keyword.kwlist))\nprint("for is keyword:", keyword.iskeyword("for"))\nprint("my_var valid:", "my_var".isidentifier())\nprint("2name valid:", "2name".isidentifier())\nprint("len:", len("Python"))\nprint("max:", max(3, 9, 4))\nprint("abs:", abs(-7))\n',
    },
    "fix": {
        "title": "Fix the syntax",
        "intro": "This program breaks four basic syntax rules. Fix each one so it runs and prints the expected output.",
        "points": [
            "A line that starts a block (like <code>if</code>) ends with a colon <code>:</code>.",
            "Every line in a block must use the same indentation.",
            "Identifiers can't start with a digit.",
            "Comments start with <code>#</code>, not <code>//</code>.",
        ],
        "starter": broken("Python Syntax and Fundamentals", 4, 'total = 10 + 5\nif total > 10\n    print("Total:", total)\n  print("Big number")\n1st_name = "Asha"\nprint("Name:", 1st_name)\n// print the length of the name\nprint("Length:", len(1st_name))\n'),
        "check": {"output": "Total: 15\nBig number\nName: Asha\nLength: 4"},
        "tip": "Rename the variable everywhere it is used, not just where it is created.",
        "solution": 'total = 10 + 5\nif total > 10:\n    print("Total:", total)\n    print("Big number")\nfirst_name = "Asha"\nprint("Name:", first_name)\n# print the length of the name\nprint("Length:", len(first_name))\n',
    },
})

# ---------------------------------------------------------------- 3
TOPICS.append({
    "title": "Variables and Data Types",
    "about": "Variables, identifiers, constants, int, float, complex, str, bool, None, type conversion",
    "write": {
        "title": "Store and convert values",
        "intro": "A variable is a name for a value. Every value has a type: int, float, complex, str, bool or NoneType. Constants are written in CAPITALS by convention.",
        "points": [
            "Create <code>name</code> (str), <code>age</code> (int), <code>height</code> (float) and <code>is_student</code> (bool). Print each type like <code>age is int</code> using <code>type(age).__name__</code>",
            "Create <code>z = 3 + 4j</code> and print <code>real: 3.0 imag: 4.0</code>",
            "Set <code>result = None</code> and print <code>result is None: True</code>",
            "Make a constant <code>PI = 3.14159</code> and print the area of a circle with radius 5, rounded to 2 places: <code>Area: 78.54</code>",
            "Convert types: print <code>Converted: 50</code> (<code>int(\"42\") + 8</code>), <code>Float: 5.0</code> (<code>float(\"2.5\") * 2</code>), <code>Text: 100%</code> (<code>str(100) + \"%\"</code>) and <code>bool(0): False</code>",
        ],
        "check": {"rules": [
            line("name is str"), line("age is int"), line("height is float"), line("is_student is bool"),
            line("real: 3.0 imag: 4.0"),
            line("result is None: True"),
            line("Area: 78.54"),
            line("Converted: 50"), line("Float: 5.0"), line("Text: 100%"), line("bool(0): False"),
        ]},
        "tip": "print(\"a\", b) puts a space between the items. Use type(x).__name__ to get just the type's name.",
        "solution": 'name = "Asha"\nage = 21\nheight = 5.4\nis_student = True\nprint("name is", type(name).__name__)\nprint("age is", type(age).__name__)\nprint("height is", type(height).__name__)\nprint("is_student is", type(is_student).__name__)\nz = 3 + 4j\nprint("real:", z.real, "imag:", z.imag)\nresult = None\nprint("result is None:", result is None)\nPI = 3.14159\nprint("Area:", round(PI * 5 ** 2, 2))\nprint("Converted:", int("42") + 8)\nprint("Float:", float("2.5") * 2)\nprint("Text: " + str(100) + "%")\nprint("bool(0):", bool(0))\n',
    },
    "fix": {
        "title": "Fix the type errors",
        "intro": "Mixing types the wrong way is the most common beginner error. Fix the four mistakes.",
        "points": [
            "You can't add a number to a string: convert it first with <code>int()</code>.",
            "To join text with <code>+</code>, every part must be a string: use <code>str()</code>.",
            "The boolean values are <code>True</code> and <code>False</code>, with capital letters.",
            "Use <code>is</code> to test for <code>None</code>; <code>=</code> assigns a value.",
        ],
        "starter": broken("Variables and Data Types", 4, 'age = "25"\nnext_year = age + 1\nprint("Next year:", next_year)\nprice = 9.99\nprint("Price as int: " + int(price))\nis_ready = true\nprint("Ready:", is_ready)\ncount = None\nprint("Count is None:", count = None)\n'),
        "check": {"output": "Next year: 26\nPrice as int: 9\nReady: True\nCount is None: True"},
        "tip": "int(9.99) cuts off the decimals and gives 9.",
        "solution": 'age = "25"\nnext_year = int(age) + 1\nprint("Next year:", next_year)\nprice = 9.99\nprint("Price as int: " + str(int(price)))\nis_ready = True\nprint("Ready:", is_ready)\ncount = None\nprint("Count is None:", count is None)\n',
    },
})

# ---------------------------------------------------------------- 4
TOPICS.append({
    "title": "Python Operators",
    "about": "Arithmetic, comparison, assignment, logical, bitwise, membership, identity, operator precedence",
    "write": {
        "title": "Use every kind of operator",
        "intro": "Operators combine values. Use a = 17 and b = 5 for the arithmetic and comparison parts.",
        "points": [
            "Arithmetic with <code>a = 17</code>, <code>b = 5</code>: print <code>17 / 5 = 3.4</code>, <code>17 // 5 = 3</code>, <code>17 % 5 = 2</code> and <code>17 ** 2 = 289</code>",
            "Comparison: print <code>17 > 5: True</code> and <code>17 == 5: False</code>",
            "Logical: print <code>a > 10 and b > 10: False</code> and <code>a > 10 or b > 10: True</code>",
            "Bitwise on 5 and 3: print <code>5 & 3 = 1</code>, <code>5 | 3 = 7</code>, <code>5 ^ 3 = 6</code>",
            "Membership and identity: print <code>py in python: True</code>; with <code>x = [1, 2]</code> and <code>y = x</code> print <code>x is y: True</code>",
            "Assignment: start <code>score = 10</code>, then <code>score += 5</code> and <code>score *= 2</code>, and print <code>score: 30</code>",
            "Precedence: print <code>2 + 3 * 4 = 14</code> and <code>(2 + 3) * 4 = 20</code>",
        ],
        "check": {"rules": [
            line("17 / 5 = 3.4"), line("17 // 5 = 3"), line("17 % 5 = 2"), line("17 ** 2 = 289"),
            line("17 > 5: True"), line("17 == 5: False"),
            line("a > 10 and b > 10: False"), line("a > 10 or b > 10: True"),
            line("5 & 3 = 1"), line("5 | 3 = 7"), line("5 ^ 3 = 6"),
            line("py in python: True"), line("x is y: True"),
            line("score: 30"),
            line("2 + 3 * 4 = 14"), line("(2 + 3) * 4 = 20"),
        ]},
        "tip": "Calculate the values with operators, e.g. print(\"17 // 5 =\", a // b), instead of typing the answers.",
        "solution": 'a, b = 17, 5\nprint("17 / 5 =", a / b)\nprint("17 // 5 =", a // b)\nprint("17 % 5 =", a % b)\nprint("17 ** 2 =", a ** 2)\nprint("17 > 5:", a > b)\nprint("17 == 5:", a == b)\nprint("a > 10 and b > 10:", a > 10 and b > 10)\nprint("a > 10 or b > 10:", a > 10 or b > 10)\nprint("5 & 3 =", 5 & 3)\nprint("5 | 3 =", 5 | 3)\nprint("5 ^ 3 =", 5 ^ 3)\nprint("py in python:", "py" in "python")\nx = [1, 2]\ny = x\nprint("x is y:", x is y)\nscore = 10\nscore += 5\nscore *= 2\nprint("score:", score)\nprint("2 + 3 * 4 =", 2 + 3 * 4)\nprint("(2 + 3) * 4 =", (2 + 3) * 4)\n',
    },
    "fix": {
        "title": "Fix the operators",
        "intro": "Every line here uses the wrong operator. Fix the five mistakes.",
        "points": [
            "<code>//</code> is floor division, <code>%</code> is the remainder, <code>/</code> always gives a float.",
            "<code>**</code> is power. <code>^</code> is bitwise XOR, not power.",
            "<code>+=</code> adds to a variable. <code>=+</code> just assigns a positive number.",
            "<code>==</code> compares; <code>=</code> assigns.",
        ],
        "starter": broken("Python Operators", 5, 'a = 15\nb = 4\nprint("Floor division:", a / b)\nprint("Remainder:", a // b)\nprint("Power:", a ^ 2)\nscore = 10\nscore =+ 5\nprint("Score:", score)\nprint("Equal:", a = b)\n'),
        "check": {"output": "Floor division: 3\nRemainder: 3\nPower: 225\nScore: 15\nEqual: False"},
        "tip": "Run after each fix and compare your output with the expected output line by line.",
        "solution": 'a = 15\nb = 4\nprint("Floor division:", a // b)\nprint("Remainder:", a % b)\nprint("Power:", a ** 2)\nscore = 10\nscore += 5\nprint("Score:", score)\nprint("Equal:", a == b)\n',
    },
})

# ---------------------------------------------------------------- 5
TOPICS.append({
    "title": "Input and Output",
    "about": "input(), print(), type conversion, f-strings, output formatting",
    "write": {
        "title": "Talk to the user",
        "intro": "input() reads one line of text from the user; print() shows output. The checker types these answers for you: Asha, 21 and 2.5 (one per input() call).",
        "points": [
            "Read a name with <code>input()</code> and print <code>Hello, Asha!</code> using an f-string",
            "Read an age, convert it with <code>int()</code>, and print <code>Next year you will be 22</code>",
            "Read hours studied, convert with <code>float()</code>, and print it with 2 decimals: <code>You studied 2.50 hours</code>",
            "Print a table header with <code>sep</code>: <code>print(\"Name\", \"Age\", sep=\" | \")</code> gives <code>Name | Age</code>",
            "Print the row <code>Asha | 21</code> using the values you read",
            "Use <code>end</code> to stay on one line: print <code>Loading...</code> and then <code>ok</code> so the line reads <code>Loading...ok</code>",
        ],
        "check": {"stdin": "Asha\n21\n2.5\n", "rules": [
            line("Hello, Asha!"),
            line("Next year you will be 22"),
            line("You studied 2.50 hours"),
            line("Name | Age"),
            line("Asha | 21"),
            line("Loading...ok"),
        ]},
        "tip": "input() always returns a string. Convert it before doing maths. f\"{hours:.2f}\" shows 2 decimals.",
        "solution": 'name = input("Name: ")\nage = int(input("Age: "))\nhours = float(input("Hours: "))\nprint(f"Hello, {name}!")\nprint(f"Next year you will be {age + 1}")\nprint(f"You studied {hours:.2f} hours")\nprint("Name", "Age", sep=" | ")\nprint(f"{name} | {age}")\nprint("Loading...", end="")\nprint("ok")\n',
    },
    "fix": {
        "title": "Fix the input and output",
        "intro": "This program reads a name and an age (the checker types Ravi and 19). Fix the four mistakes.",
        "points": [
            "<code>input()</code> returns text: convert numbers with <code>int()</code> before doing maths.",
            "An f-string needs the <code>f</code> before the quote.",
            "<code>:.1f</code> formats a number, not a string.",
            "<code>sep</code> is what goes between the printed items.",
        ],
        "starter": broken("Input and Output", 4, 'name = input("Name: ")\nage = input("Age: ")\nprint("Hello, " + name + "!")\nprint("In 5 years you will be", age + 5)\nprint("{name} is {age} years old")\nprint("Average score: {:.1f}".format("87.456"))\nprint("Total", "=", 100, sep=" ")\n'),
        "check": {"stdin": "Ravi\n19\n", "output": "Hello, Ravi!\nIn 5 years you will be 24\nRavi is 19 years old\nAverage score: 87.5\nTotal=100"},
        "tip": "Use the input box under the editor to choose what ▶ Run types into input().",
        "solution": 'name = input("Name: ")\nage = int(input("Age: "))\nprint("Hello, " + name + "!")\nprint("In 5 years you will be", age + 5)\nprint(f"{name} is {age} years old")\nprint("Average score: {:.1f}".format(87.456))\nprint("Total", "=", 100, sep="")\n',
    },
})

# ---------------------------------------------------------------- 6
TOPICS.append({
    "title": "Conditional Statements",
    "about": "if, elif, else, nested conditions, conditional expressions",
    "write": {
        "title": "Make decisions",
        "intro": "if / elif / else let your program choose what to do. Only the first true branch runs.",
        "points": [
            "With <code>marks = 72</code>, use if/elif/else to print the grade: 90+ A, 75+ B, 60+ C, otherwise F, as <code>Grade: C</code>",
            "With <code>temperature = 35</code>, print <code>Hot</code> above 30, <code>Warm</code> above 20, otherwise <code>Cold</code>",
            "Nested condition: with <code>age = 20</code> and <code>has_id = True</code>, print <code>Entry allowed</code> only if age is 18+ and they have an ID (an if inside an if)",
            "Conditional expression: with <code>n = 7</code>, print <code>7 is odd</code> using <code>\"odd\" if … else \"even\"</code>",
            "Leap years: a year is a leap year if divisible by 4 and not by 100, or divisible by 400. Print <code>2024 is a leap year</code> and <code>1900 is not a leap year</code>",
        ],
        "check": {"rules": [
            line("Grade: C"), line("Hot"), line("Entry allowed"), line("7 is odd"),
            line("2024 is a leap year"), line("1900 is not a leap year"),
        ]},
        "tip": "Write the leap-year test once in a loop over [2024, 1900] or as a function, instead of copying it.",
        "solution": 'marks = 72\nif marks >= 90:\n    print("Grade: A")\nelif marks >= 75:\n    print("Grade: B")\nelif marks >= 60:\n    print("Grade: C")\nelse:\n    print("Grade: F")\ntemperature = 35\nif temperature > 30:\n    print("Hot")\nelif temperature > 20:\n    print("Warm")\nelse:\n    print("Cold")\nage, has_id = 20, True\nif age >= 18:\n    if has_id:\n        print("Entry allowed")\nn = 7\nprint(f"{n} is", "odd" if n % 2 else "even")\nfor year in [2024, 1900]:\n    leap = (year % 4 == 0 and year % 100 != 0) or year % 400 == 0\n    print(f"{year} is a leap year" if leap else f"{year} is not a leap year")\n',
    },
    "fix": {
        "title": "Fix the decisions",
        "intro": "The program prints the wrong things or crashes. Fix the four mistakes.",
        "points": [
            "Two separate <code>if</code> statements can both run; <code>elif</code> runs only if the earlier test was false.",
            "Every <code>if</code>, <code>elif</code> and <code>else</code> line ends with a colon.",
            "Python spells \"else if\" as <code>elif</code>.",
            "A number is even when <code>n % 2 == 0</code>.",
        ],
        "starter": broken("Conditional Statements", 4, 'marks = 95\nif marks >= 90:\n    print("Grade: A")\nif marks >= 75:\n    print("Grade: B")\nelif marks >= 60\n    print("Grade: C")\nelse:\n    print("Grade: F")\n\nage = 16\nif age >= 18:\n    print("Adult")\nelse if age >= 13:\n    print("Teenager")\nelse:\n    print("Child")\n\nn = 10\nprint("Even" if n % 2 == 1 else "Odd")\n'),
        "check": {"output": "Grade: A\nTeenager\nEven"},
        "tip": "Trace the code by hand: for marks = 95, which lines run?",
        "solution": 'marks = 95\nif marks >= 90:\n    print("Grade: A")\nelif marks >= 75:\n    print("Grade: B")\nelif marks >= 60:\n    print("Grade: C")\nelse:\n    print("Grade: F")\n\nage = 16\nif age >= 18:\n    print("Adult")\nelif age >= 13:\n    print("Teenager")\nelse:\n    print("Child")\n\nn = 10\nprint("Even" if n % 2 == 0 else "Odd")\n',
    },
})

# ---------------------------------------------------------------- 7
TOPICS.append({
    "title": "Loops",
    "about": "for, while, range(), break, continue, pass, nested loops",
    "write": {
        "title": "Repeat with loops",
        "intro": "for loops go over a sequence; while loops repeat while a condition is true. break leaves a loop, continue skips to the next round, pass does nothing.",
        "points": [
            "Use <code>for</code> and <code>range()</code> to print <code>1 2 3 4 5</code> on one line (<code>end=\" \"</code>), then a newline",
            "Add up 1 to 100 with a loop and print <code>Sum: 5050</code>",
            "Use a <code>while</code> loop to count down: <code>Countdown: 3</code>, <code>Countdown: 2</code>, <code>Countdown: 1</code>, then print <code>Go!</code>",
            "Use <code>break</code> to find the first multiple of 7 above 50: <code>First multiple of 7 above 50: 56</code>",
            "Use <code>continue</code> to skip even numbers and print <code>Odd: 1 3 5 7 9</code> on one line",
            "Use nested loops to print a 3×3 times table, one line per product, like <code>2 x 3 = 6</code> and <code>3 x 3 = 9</code>",
        ],
        "check": {"rules": [
            rx(r"^1 2 3 4 5$", "Prints 1 2 3 4 5 on one line"),
            line("Sum: 5050"),
            rx(r"^Countdown: [123]$", "Counts down 3, 2, 1", 3),
            line("Go!"),
            line("First multiple of 7 above 50: 56"),
            rx(r"^Odd: 1 3 5 7 9$", "Prints Odd: 1 3 5 7 9"),
            line("2 x 3 = 6"), line("3 x 3 = 9"),
        ]},
        "tip": "A while loop must change something each round, or it never stops (this page stops it after 10 seconds).",
        "solution": 'for i in range(1, 6):\n    print(i, end=" ")\nprint()\ntotal = 0\nfor i in range(1, 101):\n    total += i\nprint("Sum:", total)\ncount = 3\nwhile count > 0:\n    print("Countdown:", count)\n    count -= 1\nprint("Go!")\nfor n in range(51, 100):\n    if n % 7 == 0:\n        print("First multiple of 7 above 50:", n)\n        break\nprint("Odd:", end=" ")\nfor n in range(1, 10):\n    if n % 2 == 0:\n        continue\n    print(n, end=" ")\nprint()\nfor i in range(1, 4):\n    for j in range(1, 4):\n        print(f"{i} x {j} = {i * j}")\n',
    },
    "fix": {
        "title": "Fix the loops",
        "intro": "One loop stops too early, one never stops, and one stops when it shouldn't. Fix the three mistakes.",
        "points": [
            "<code>range(1, 5)</code> stops before 5.",
            "A <code>while</code> loop needs to change its variable, or it runs forever.",
            "<code>break</code> ends the whole loop; <code>continue</code> only skips one round.",
        ],
        "starter": broken("Loops", 3, 'total = 0\nfor i in range(1, 5):\n    total += i\nprint("Sum 1 to 5:", total)\n\ncount = 3\nwhile count > 0:\n    print("Count:", count)\n\nfor n in range(1, 10):\n    if n == 4:\n        break\n    if n % 2 == 0:\n        continue\n    print("Odd:", n)\n'),
        "check": {"output": "Sum 1 to 5: 15\nCount: 3\nCount: 2\nCount: 1\nOdd: 1\nOdd: 3\nOdd: 5\nOdd: 7\nOdd: 9"},
        "tip": "If Run says the program ran too long, look for a while loop whose condition never becomes false.",
        "solution": 'total = 0\nfor i in range(1, 6):\n    total += i\nprint("Sum 1 to 5:", total)\n\ncount = 3\nwhile count > 0:\n    print("Count:", count)\n    count -= 1\n\nfor n in range(1, 10):\n    if n % 2 == 0:\n        continue\n    print("Odd:", n)\n',
    },
})

# ---------------------------------------------------------------- 8
TOPICS.append({
    "title": "Strings",
    "about": "Indexing, slicing, string methods, formatting, searching, replacing, splitting, joining",
    "write": {
        "title": "Work with text",
        "intro": "Strings are sequences of characters. Use s = \"Python Programming\" for every point.",
        "points": [
            "Indexing: print <code>First: P</code> and <code>Last: g</code>",
            "Slicing: print <code>Slice: Python</code> (the first 6 letters) and <code>Reversed: gnimmargorP nohtyP</code>",
            "Methods: print <code>PYTHON PROGRAMMING</code> with <code>.upper()</code> and <code>m count: 2</code> with <code>.count()</code>",
            "Searching: print <code>Index of Pro: 7</code> with <code>.find()</code>",
            "Replacing: print <code>Python Coding</code> by replacing <code>Programming</code>",
            "Splitting and joining: print <code>Words: ['Python', 'Programming']</code> and <code>Python-Programming</code>",
            "Formatting: print <code>Length: 18</code> with an f-string",
        ],
        "check": {"rules": [
            line("First: P"), line("Last: g"),
            line("Slice: Python"), line("Reversed: gnimmargorP nohtyP"),
            line("PYTHON PROGRAMMING"), line("m count: 2"),
            line("Index of Pro: 7"),
            line("Python Coding"),
            line("Words: ['Python', 'Programming']"), line("Python-Programming"),
            line("Length: 18"),
        ]},
        "tip": "s[::-1] reverses a string. Negative indexes count from the end: s[-1] is the last character.",
        "solution": 's = "Python Programming"\nprint("First:", s[0])\nprint("Last:", s[-1])\nprint("Slice:", s[:6])\nprint("Reversed:", s[::-1])\nprint(s.upper())\nprint("m count:", s.count("m"))\nprint("Index of Pro:", s.find("Pro"))\nprint(s.replace("Programming", "Coding"))\nwords = s.split()\nprint("Words:", words)\nprint("-".join(words))\nprint(f"Length: {len(s)}")\n',
    },
    "fix": {
        "title": "Fix the string handling",
        "intro": "Six small string mistakes. Fix them all.",
        "points": [
            "Indexes start at 0, and the last index is <code>len(text) - 1</code> (or <code>-1</code>).",
            "Methods need brackets to run: <code>text.title()</code>.",
            "<code>split()</code> with no argument splits on spaces.",
            "<code>\"+\".join(…)</code> joins a list of words.",
            "Strings can't be changed in place: build a new string instead.",
        ],
        "starter": broken("Strings", 6, 'text = "hello world"\nprint("First letter:", text[1])\nprint("Last letter:", text[len(text)])\nprint("Title:", text.title)\nwords = text.split(",")\nprint("Words:", len(words))\nprint("Joined:", "+".join(text))\ntext[0] = "H"\nprint(text)\n'),
        "check": {"output": "First letter: h\nLast letter: d\nTitle: Hello World\nWords: 2\nJoined: hello+world\nHello world"},
        "tip": "\"H\" + text[1:] makes a new string with a capital first letter.",
        "solution": 'text = "hello world"\nprint("First letter:", text[0])\nprint("Last letter:", text[-1])\nprint("Title:", text.title())\nwords = text.split()\nprint("Words:", len(words))\nprint("Joined:", "+".join(words))\ntext = "H" + text[1:]\nprint(text)\n',
    },
})

# ---------------------------------------------------------------- 9
TOPICS.append({
    "title": "Lists and Tuples",
    "about": "Creating, accessing, updating, deleting, list methods, tuple operations, mutability",
    "write": {
        "title": "Manage a list",
        "intro": "Lists are ordered and can change (mutable). Tuples are ordered and can't change (immutable). Start with fruits = [\"apple\", \"banana\", \"cherry\"].",
        "points": [
            "Access: print <code>First fruit: apple</code>",
            "Add: <code>append</code> \"mango\" and <code>insert</code> \"kiwi\" at index 1, then print the list: <code>['apple', 'kiwi', 'banana', 'cherry', 'mango']</code>",
            "Update and delete: change index 2 to \"blueberry\", <code>remove</code> \"cherry\", and print <code>['apple', 'kiwi', 'blueberry', 'mango']</code>",
            "<code>pop()</code> the last item and print <code>Popped: mango</code>, then <code>Count: 3</code>",
            "Sort <code>[5, 2, 9, 1]</code> and print <code>Sorted: [1, 2, 5, 9]</code>",
            "Tuples: unpack <code>point = (3, 4)</code> into x and y and print <code>x = 3, y = 4</code>; with <code>colors = (\"red\", \"green\", \"red\")</code> print <code>red appears 2 times</code>",
        ],
        "check": {"rules": [
            line("First fruit: apple"),
            line("['apple', 'kiwi', 'banana', 'cherry', 'mango']"),
            line("['apple', 'kiwi', 'blueberry', 'mango']"),
            line("Popped: mango"), line("Count: 3"),
            line("Sorted: [1, 2, 5, 9]"),
            line("x = 3, y = 4"), line("red appears 2 times"),
        ]},
        "tip": "Updating index 2 replaces \"banana\" (after the insert). Print the list after each step to see what changed.",
        "solution": 'fruits = ["apple", "banana", "cherry"]\nprint("First fruit:", fruits[0])\nfruits.append("mango")\nfruits.insert(1, "kiwi")\nprint(fruits)\nfruits[2] = "blueberry"\nfruits.remove("cherry")\nprint(fruits)\nprint("Popped:", fruits.pop())\nprint("Count:", len(fruits))\nnums = [5, 2, 9, 1]\nnums.sort()\nprint("Sorted:", nums)\npoint = (3, 4)\nx, y = point\nprint(f"x = {x}, y = {y}")\ncolors = ("red", "green", "red")\nprint("red appears", colors.count("red"), "times")\n',
    },
    "fix": {
        "title": "Fix the list code",
        "intro": "Four mistakes with lists and tuples. Fix them.",
        "points": [
            "Lists grow with <code>append()</code>; <code>add()</code> is for sets.",
            "The second item is at index 1.",
            "<code>remove(x)</code> removes the value x, not the item at position x.",
            "Tuples can't be changed: make a new tuple, e.g. <code>point + (3,)</code>.",
        ],
        "starter": broken("Lists and Tuples", 4, 'nums = [10, 20, 30]\nnums.add(40)\nprint("After add:", nums)\nprint("Second:", nums[2])\nnums.remove(1)\nprint("After remove:", nums)\npoint = (1, 2)\npoint.append(3)\nprint("Point:", point)\n'),
        "check": {"output": "After add: [10, 20, 30, 40]\nSecond: 20\nAfter remove: [20, 30, 40]\nPoint: (1, 2, 3)"},
        "tip": "(3,) with a comma is a tuple with one item; (3) is just the number 3.",
        "solution": 'nums = [10, 20, 30]\nnums.append(40)\nprint("After add:", nums)\nprint("Second:", nums[1])\nnums.remove(10)\nprint("After remove:", nums)\npoint = (1, 2)\npoint = point + (3,)\nprint("Point:", point)\n',
    },
})

# ---------------------------------------------------------------- 10
TOPICS.append({
    "title": "Sets and Dictionaries",
    "about": "Set operations, unique elements, dictionary keys and values, dictionary methods",
    "write": {
        "title": "Sets and key-value data",
        "intro": "A set holds unique items. A dictionary maps keys to values.",
        "points": [
            "With <code>a = {1, 2, 3, 4}</code> and <code>b = {3, 4, 5, 6}</code> print <code>Union: {1, 2, 3, 4, 5, 6}</code>, <code>Intersection: {3, 4}</code> and <code>Difference: {1, 2}</code>",
            "Remove duplicates from <code>[1, 2, 2, 3, 3, 3]</code> with a set and print <code>Unique count: 3</code>",
            "Create <code>student = {\"name\": \"Asha\", \"age\": 21}</code> and print <code>Name: Asha</code>",
            "Add <code>\"city\": \"Pune\"</code>, change the age to 22, and print <code>Keys: ['name', 'age', 'city']</code>",
            "Use <code>.get()</code> with a default to print <code>Email: not set</code>",
            "Loop over <code>.items()</code> and print each pair: <code>name -> Asha</code>, <code>age -> 22</code>, <code>city -> Pune</code>",
        ],
        "check": {"rules": [
            line("Union: {1, 2, 3, 4, 5, 6}"), line("Intersection: {3, 4}"), line("Difference: {1, 2}"),
            line("Unique count: 3"),
            line("Name: Asha"),
            line("Keys: ['name', 'age', 'city']"),
            line("Email: not set"),
            line("name -> Asha"), line("age -> 22"), line("city -> Pune"),
        ]},
        "tip": "a | b is the union, a & b the intersection and a - b the difference. list(d.keys()) prints the keys as a list.",
        "solution": 'a = {1, 2, 3, 4}\nb = {3, 4, 5, 6}\nprint("Union:", a | b)\nprint("Intersection:", a & b)\nprint("Difference:", a - b)\nprint("Unique count:", len(set([1, 2, 2, 3, 3, 3])))\nstudent = {"name": "Asha", "age": 21}\nprint("Name:", student["name"])\nstudent["city"] = "Pune"\nstudent["age"] = 22\nprint("Keys:", list(student.keys()))\nprint("Email:", student.get("email", "not set"))\nfor key, value in student.items():\n    print(key, "->", value)\n',
    },
    "fix": {
        "title": "Fix the dictionary code",
        "intro": "Four mistakes with sets and dictionaries. Fix them.",
        "points": [
            "Dictionary keys that are text need quotes: <code>scores[\"Asha\"]</code>.",
            "<code>==</code> compares; use <code>=</code> to add a key.",
            "<code>.get</code> is a method: call it with round brackets.",
            "Looping over a dictionary gives only keys; use <code>.items()</code> for key and value.",
        ],
        "starter": broken("Sets and Dictionaries", 4, 'colors = {"red", "green", "red"}\nprint("Colors:", len(colors))\nscores = {"Asha": 90, "Ravi": 85}\nprint("Asha:", scores[Asha])\nscores["Meena"] == 78\nprint("Students:", len(scores))\nprint("Ravi:", scores.get["Ravi"])\nfor name, score in scores:\n    print(name, score)\n'),
        "check": {"output": "Colors: 2\nAsha: 90\nStudents: 3\nRavi: 85\nAsha 90\nRavi 85\nMeena 78"},
        "tip": "Sets drop duplicates automatically, so {\"red\", \"green\", \"red\"} has 2 items.",
        "solution": 'colors = {"red", "green", "red"}\nprint("Colors:", len(colors))\nscores = {"Asha": 90, "Ravi": 85}\nprint("Asha:", scores["Asha"])\nscores["Meena"] = 78\nprint("Students:", len(scores))\nprint("Ravi:", scores.get("Ravi"))\nfor name, score in scores.items():\n    print(name, score)\n',
    },
})

# ---------------------------------------------------------------- 11
TOPICS.append({
    "title": "Functions",
    "about": "Function definition, parameters, arguments, return values, default arguments, keyword arguments",
    "write": {
        "title": "Write reusable functions",
        "intro": "A function is a named block of code. Parameters receive values, return sends a result back.",
        "points": [
            "Write <code>greet(name)</code> that returns <code>\"Hello, &lt;name&gt;!\"</code> and print <code>greet(\"Asha\")</code>: <code>Hello, Asha!</code>",
            "Write <code>add(a, b)</code> that returns the sum, and print <code>Sum: 12</code> for <code>add(5, 7)</code>",
            "Default argument: <code>power(base, exp=2)</code>. Print <code>power(4) = 16</code> and <code>power(2, 5) = 32</code>",
            "Keyword arguments: <code>describe(name, role)</code> returns a sentence. Call it as <code>describe(role=\"Engineer\", name=\"Ravi\")</code> and print <code>Ravi is an Engineer</code>",
            "Write <code>is_even(n)</code> returning True or False and print <code>is_even(10): True</code>",
            "Return two values: <code>min_max(nums)</code> returns the smallest and largest. For <code>[4, 1, 9, 3]</code> print <code>Min: 1, Max: 9</code>",
        ],
        "check": {"rules": [
            line("Hello, Asha!"), line("Sum: 12"),
            line("power(4) = 16"), line("power(2, 5) = 32"),
            line("Ravi is an Engineer"),
            line("is_even(10): True"),
            line("Min: 1, Max: 9"),
        ]},
        "tip": "return a, b returns a tuple; unpack it with low, high = min_max(nums).",
        "solution": 'def greet(name):\n    return f"Hello, {name}!"\n\ndef add(a, b):\n    return a + b\n\ndef power(base, exp=2):\n    return base ** exp\n\ndef describe(name, role):\n    return f"{name} is an {role}"\n\ndef is_even(n):\n    return n % 2 == 0\n\ndef min_max(nums):\n    return min(nums), max(nums)\n\nprint(greet("Asha"))\nprint("Sum:", add(5, 7))\nprint("power(4) =", power(4))\nprint("power(2, 5) =", power(2, 5))\nprint(describe(role="Engineer", name="Ravi"))\nprint("is_even(10):", is_even(10))\nlow, high = min_max([4, 1, 9, 3])\nprint(f"Min: {low}, Max: {high}")\n',
    },
    "fix": {
        "title": "Fix the functions",
        "intro": "Three function mistakes. Fix them.",
        "points": [
            "<code>print()</code> shows a value; <code>return</code> gives it back to the caller.",
            "A <code>def</code> line ends with a colon.",
            "Call a function with as many arguments as it has parameters (unless they have defaults).",
        ],
        "starter": broken("Functions", 3, 'def square(n):\n    print(n * n)\n\nresult = square(4)\nprint("Square:", result)\n\ndef greet(name="friend")\n    return "Hi, " + name\n\nprint(greet())\nprint(greet("Ravi"))\n\ndef area(length, width):\n    return length * width\n\nprint("Area:", area(5))\n'),
        "check": {"output": "Square: 16\nHi, friend\nHi, Ravi\nArea: 15"},
        "tip": "A function without return gives back None.",
        "solution": 'def square(n):\n    return n * n\n\nresult = square(4)\nprint("Square:", result)\n\ndef greet(name="friend"):\n    return "Hi, " + name\n\nprint(greet())\nprint(greet("Ravi"))\n\ndef area(length, width):\n    return length * width\n\nprint("Area:", area(5, 3))\n',
    },
})

# ---------------------------------------------------------------- 12
TOPICS.append({
    "title": "Advanced Functions",
    "about": "Scope, lambda, *args, **kwargs, recursion, comprehensions",
    "write": {
        "title": "Functions, level two",
        "intro": "Scope decides where a name is visible. lambda makes small one-line functions, *args and **kwargs accept any number of arguments, and a recursive function calls itself.",
        "points": [
            "Scope: a global <code>counter = 0</code> and a function <code>increment()</code> that uses <code>global</code>. Call it 3 times and print <code>Counter: 3</code>",
            "lambda: <code>square = lambda x: x * x</code>, print <code>Lambda square of 6: 36</code>",
            "Sort <code>[\"banana\", \"kiwi\", \"apple\"]</code> by length with <code>key=lambda …</code> and print <code>By length: ['kiwi', 'apple', 'banana']</code>",
            "<code>*args</code>: <code>total(*nums)</code> returns the sum. Print <code>Total: 15</code> for <code>total(1, 2, 3, 4, 5)</code>",
            "<code>**kwargs</code>: <code>profile(**info)</code> prints each pair as <code>key=value</code>. Call <code>profile(name=\"Asha\", city=\"Pune\")</code> to print <code>name=Asha</code> and <code>city=Pune</code>",
            "Recursion: <code>factorial(n)</code> calls itself. Print <code>5! = 120</code>",
            "Comprehensions: print <code>Squares: [1, 4, 9, 16, 25]</code> and <code>Evens: [2, 4, 6, 8, 10]</code> (from <code>range(1, 11)</code> with an <code>if</code>)",
        ],
        "check": {"rules": [
            line("Counter: 3"),
            line("Lambda square of 6: 36"),
            line("By length: ['kiwi', 'apple', 'banana']"),
            line("Total: 15"),
            line("name=Asha"), line("city=Pune"),
            line("5! = 120"),
            line("Squares: [1, 4, 9, 16, 25]"), line("Evens: [2, 4, 6, 8, 10]"),
        ]},
        "tip": "Every recursive function needs a base case that stops it, e.g. if n <= 1: return 1.",
        "solution": 'counter = 0\ndef increment():\n    global counter\n    counter += 1\nfor _ in range(3):\n    increment()\nprint("Counter:", counter)\nsquare = lambda x: x * x\nprint("Lambda square of 6:", square(6))\nprint("By length:", sorted(["banana", "kiwi", "apple"], key=lambda w: len(w)))\ndef total(*nums):\n    return sum(nums)\nprint("Total:", total(1, 2, 3, 4, 5))\ndef profile(**info):\n    for key, value in info.items():\n        print(f"{key}={value}")\nprofile(name="Asha", city="Pune")\ndef factorial(n):\n    return 1 if n <= 1 else n * factorial(n - 1)\nprint("5! =", factorial(5))\nprint("Squares:", [n * n for n in range(1, 6)])\nprint("Evens:", [n for n in range(1, 11) if n % 2 == 0])\n',
    },
    "fix": {
        "title": "Fix the advanced functions",
        "intro": "Four mistakes with scope, lambda, *args and recursion. Fix them.",
        "points": [
            "To change a global variable inside a function, declare it with <code>global</code>.",
            "A lambda body is a single expression, with no <code>return</code> keyword.",
            "Inside the function, <code>nums</code> is already a tuple: pass it to <code>sum()</code> as it is.",
            "A recursive function needs a base case, or it never stops.",
        ],
        "starter": broken("Advanced Functions", 4, 'count = 0\ndef add_one():\n    count += 1\nadd_one()\nprint("Count:", count)\n\ndouble = lambda x: return x * 2\nprint("Double:", double(4))\n\ndef total(*nums):\n    return sum(*nums)\nprint("Total:", total(1, 2, 3))\n\ndef factorial(n):\n    return n * factorial(n - 1)\nprint("Factorial:", factorial(5))\n\nsquares = [n * n for n in range(1, 4)]\nprint("Squares:", squares)\n'),
        "check": {"output": "Count: 1\nDouble: 8\nTotal: 6\nFactorial: 120\nSquares: [1, 4, 9]"},
        "tip": "RecursionError means a function kept calling itself without stopping.",
        "solution": 'count = 0\ndef add_one():\n    global count\n    count += 1\nadd_one()\nprint("Count:", count)\n\ndouble = lambda x: x * 2\nprint("Double:", double(4))\n\ndef total(*nums):\n    return sum(nums)\nprint("Total:", total(1, 2, 3))\n\ndef factorial(n):\n    if n <= 1:\n        return 1\n    return n * factorial(n - 1)\nprint("Factorial:", factorial(5))\n\nsquares = [n * n for n in range(1, 4)]\nprint("Squares:", squares)\n',
    },
})

# ---------------------------------------------------------------- 13
TOPICS.append({
    "title": "Modules, Packages and Environments",
    "about": "import, built-in modules, custom modules, packages, pip, venv",
    "write": {
        "title": "Import and build modules",
        "intro": "A module is a .py file; a package is a folder of modules with an __init__.py. pip installs packages and venv makes an isolated environment. In this browser task you create the files from Python itself.",
        "points": [
            "Built-in module: <code>import math</code> and print <code>sqrt(81) = 9.0</code> and <code>pi = 3.14</code> (rounded)",
            "Alias: <code>import math as m</code> and print <code>m.floor(7.8) = 7</code>",
            "From-import: <code>from os.path import join</code> and print <code>Path: data/file.txt</code> using <code>join(\"data\", \"file.txt\")</code>",
            "Custom module: write a file <code>greetings.py</code> (with <code>open(…, \"w\")</code>) containing <code>def hello(name): return f\"Hello, {name}\"</code>. Then call <code>importlib.invalidate_caches()</code>, <code>import greetings</code> and print <code>Hello, Asha</code>",
            "Package: create a folder <code>tools</code> with an empty <code>__init__.py</code> and <code>calc.py</code> (<code>def add(a, b): return a + b</code>). Import with <code>from tools.calc import add</code> and print <code>tools add: 7</code>",
            "Environments: print <code>In virtual env: True</code> or <code>False</code> by comparing <code>sys.prefix</code> with <code>sys.base_prefix</code>",
        ],
        "check": {"rules": [
            line("sqrt(81) = 9.0"), line("pi = 3.14"),
            line("m.floor(7.8) = 7"),
            line("Path: data/file.txt"),
            line("Hello, Asha"),
            line("tools add: 7"),
            rx(r"^In virtual env: (True|False)$", "Prints whether it runs in a virtual env"),
        ]},
        "tip": "os.makedirs(\"tools\", exist_ok=True) creates the folder without failing if it already exists. On your own computer: python -m venv .venv, then pip install requests.",
        "solution": 'import importlib, math, os, sys\nimport math as m\nfrom os.path import join\nprint("sqrt(81) =", math.sqrt(81))\nprint("pi =", round(math.pi, 2))\nprint("m.floor(7.8) =", m.floor(7.8))\nprint("Path:", join("data", "file.txt"))\nwith open("greetings.py", "w") as f:\n    f.write(\'def hello(name):\\n    return f"Hello, {name}"\\n\')\nos.makedirs("tools", exist_ok=True)\nopen("tools/__init__.py", "w").close()\nwith open("tools/calc.py", "w") as f:\n    f.write("def add(a, b):\\n    return a + b\\n")\nimportlib.invalidate_caches()\nimport greetings\nfrom tools.calc import add\nprint(greetings.hello("Asha"))\nprint("tools add:", add(3, 4))\nprint("In virtual env:", sys.prefix != sys.base_prefix)\n',
    },
    "fix": {
        "title": "Fix the imports",
        "intro": "Four import mistakes. Fix them.",
        "points": [
            "Module names are case-sensitive: it's <code>math</code>, not <code>Math</code>.",
            "After <code>from math import floor</code>, use the name exactly as imported.",
            "Arguments in a call are separated by commas.",
            "After <code>import datetime as dt</code>, use the alias <code>dt</code>.",
        ],
        "starter": broken("Modules, Packages and Environments", 4, 'import Math\nprint("Square root:", Math.sqrt(49))\nfrom math import floor, ceil, pi\nprint("Ceil:", ceil(4.2))\nprint("Floor:", Floor(4.8))\nprint("Pi:", round(pi 2))\nimport datetime as dt\nprint("Year:", datetime.date(2024, 5, 1).year)\n'),
        "check": {"output": "Square root: 7.0\nCeil: 5\nFloor: 4\nPi: 3.14\nYear: 2024"},
        "tip": "ModuleNotFoundError means the module name is wrong; NameError means a name was never imported or defined.",
        "solution": 'import math\nprint("Square root:", math.sqrt(49))\nfrom math import floor, ceil, pi\nprint("Ceil:", ceil(4.2))\nprint("Floor:", floor(4.8))\nprint("Pi:", round(pi, 2))\nimport datetime as dt\nprint("Year:", dt.date(2024, 5, 1).year)\n',
    },
})

# ---------------------------------------------------------------- 14
TOPICS.append({
    "title": "Exception Handling",
    "about": "Exceptions, try, except, else, finally, raise, custom exceptions",
    "write": {
        "title": "Handle errors gracefully",
        "intro": "An exception stops a program unless you catch it. try runs risky code, except handles the error, else runs if nothing failed, finally always runs.",
        "points": [
            "Catch <code>ValueError</code> from <code>int(\"abc\")</code> and print <code>Invalid number</code>",
            "Catch <code>ZeroDivisionError</code> from <code>10 / 0</code> and print <code>Cannot divide by zero</code>",
            "try / except / else: convert <code>\"25\"</code> and, in <code>else</code>, print <code>Converted: 25</code>",
            "Add a <code>finally</code> block that prints <code>Done checking</code>",
            "raise: <code>withdraw(balance, amount)</code> raises <code>ValueError(\"Insufficient balance\")</code> when amount is too big. Catch it and print <code>Error: Insufficient balance</code>",
            "Custom exception: <code>class AgeError(Exception)</code>. Raise <code>AgeError(\"Age must be positive\")</code>, catch it and print <code>AgeError: Age must be positive</code>",
        ],
        "check": {"rules": [
            line("Invalid number"), line("Cannot divide by zero"),
            line("Converted: 25"), line("Done checking"),
            line("Error: Insufficient balance"),
            line("AgeError: Age must be positive"),
        ]},
        "tip": "except SomeError as e gives you the error; type(e).__name__ is its class name and str(e) its message.",
        "solution": 'try:\n    int("abc")\nexcept ValueError:\n    print("Invalid number")\ntry:\n    10 / 0\nexcept ZeroDivisionError:\n    print("Cannot divide by zero")\ntry:\n    value = int("25")\nexcept ValueError:\n    print("Bad")\nelse:\n    print("Converted:", value)\nfinally:\n    print("Done checking")\n\ndef withdraw(balance, amount):\n    if amount > balance:\n        raise ValueError("Insufficient balance")\n    return balance - amount\ntry:\n    withdraw(100, 500)\nexcept ValueError as e:\n    print("Error:", e)\n\nclass AgeError(Exception):\n    pass\ntry:\n    raise AgeError("Age must be positive")\nexcept AgeError as e:\n    print(f"{type(e).__name__}: {e}")\n',
    },
    "fix": {
        "title": "Fix the error handling",
        "intro": "Three mistakes in how errors are caught and raised. Fix them.",
        "points": [
            "Catch the error that actually happens: <code>int(\"ten\")</code> raises <code>ValueError</code>.",
            "<code>try</code> ends with a colon like any other block.",
            "You raise an exception object, e.g. <code>raise ValueError(\"…\")</code>, not a plain string.",
        ],
        "starter": broken("Exception Handling", 3, 'try:\n    number = int("ten")\nexcept ZeroDivisionError:\n    print("Not a number")\n\ntry\n    result = 10 / 0\nexcept ZeroDivisionError:\n    print("Cannot divide by zero")\nfinally:\n    print("Finished")\n\ndef check_age(age):\n    if age < 0:\n        raise "Age cannot be negative"\n    return age\n\ntry:\n    check_age(-5)\nexcept ValueError as error:\n    print("Error:", error)\n'),
        "check": {"output": "Not a number\nCannot divide by zero\nFinished\nError: Age cannot be negative"},
        "tip": "Read the last line of the traceback first: it names the exception and the reason.",
        "solution": 'try:\n    number = int("ten")\nexcept ValueError:\n    print("Not a number")\n\ntry:\n    result = 10 / 0\nexcept ZeroDivisionError:\n    print("Cannot divide by zero")\nfinally:\n    print("Finished")\n\ndef check_age(age):\n    if age < 0:\n        raise ValueError("Age cannot be negative")\n    return age\n\ntry:\n    check_age(-5)\nexcept ValueError as error:\n    print("Error:", error)\n',
    },
})

# ---------------------------------------------------------------- 15
TOPICS.append({
    "title": "File Handling",
    "about": "Reading, writing, appending, file modes, context managers, CSV, JSON",
    "write": {
        "title": "Read and write files",
        "intro": "open() opens a file in a mode: \"w\" write (replace), \"a\" append, \"r\" read. A with block (context manager) closes the file for you. The files live in this page's own sandbox.",
        "points": [
            "Write <code>notes.txt</code> with two lines, <code>Python</code> and <code>Files</code>, using <code>with open(\"notes.txt\", \"w\")</code>",
            "Append a third line <code>Rocks</code> using mode <code>\"a\"</code>",
            "Read it back and print <code>Lines: 3</code>, then each line numbered: <code>1: Python</code>, <code>2: Files</code>, <code>3: Rocks</code>",
            "CSV: with the <code>csv</code> module write <code>students.csv</code> with rows <code>name,marks</code>, <code>Asha,90</code>, <code>Ravi,85</code>. Read it back and print <code>Asha scored 90</code> and <code>Ravi scored 85</code>",
            "JSON: <code>json.dump</code> the dictionary <code>{\"course\": \"Python\", \"days\": 40}</code> to <code>data.json</code>, load it back and print <code>Course: Python, days: 40</code>",
        ],
        "check": {"rules": [
            line("Lines: 3"), line("1: Python"), line("2: Files"), line("3: Rocks"),
            line("Asha scored 90"), line("Ravi scored 85"),
            line("Course: Python, days: 40"),
        ]},
        "tip": "Each line read from a file ends with \\n; use .strip() before printing. Open CSV files with newline=\"\".",
        "solution": 'import csv, json\nwith open("notes.txt", "w") as f:\n    f.write("Python\\nFiles\\n")\nwith open("notes.txt", "a") as f:\n    f.write("Rocks\\n")\nwith open("notes.txt") as f:\n    lines = f.readlines()\nprint("Lines:", len(lines))\nfor i, text in enumerate(lines, 1):\n    print(f"{i}: {text.strip()}")\nwith open("students.csv", "w", newline="") as f:\n    writer = csv.writer(f)\n    writer.writerows([["name", "marks"], ["Asha", 90], ["Ravi", 85]])\nwith open("students.csv", newline="") as f:\n    rows = list(csv.reader(f))\nfor name, marks in rows[1:]:\n    print(f"{name} scored {marks}")\nwith open("data.json", "w") as f:\n    json.dump({"course": "Python", "days": 40}, f)\nwith open("data.json") as f:\n    data = json.load(f)\nprint(f"Course: {data[\'course\']}, days: {data[\'days\']}")\n',
    },
    "fix": {
        "title": "Fix the file code",
        "intro": "Four mistakes with files and JSON. Fix them.",
        "points": [
            "Mode <code>\"r\"</code> only reads, and fails if the file doesn't exist yet. Use <code>\"w\"</code> to create and write.",
            "<code>readlines</code> is a method: call it with brackets.",
            "Lines from a file keep their <code>\\n</code>, so printing them adds blank lines: strip them.",
            "<code>json.dump(data, file)</code>: the data comes first, then the file.",
        ],
        "starter": broken("File Handling", 4, 'with open("log.txt", "r") as f:\n    f.write("Started\\n")\n\nwith open("log.txt", "a") as f:\n    f.write("Running\\n")\n\nwith open("log.txt") as f:\n    lines = f.readlines\n\nprint("Lines:", len(lines))\nfor line in lines:\n    print(line)\n\nimport json\ndata = {"name": "Asha", "score": 95}\nwith open("data.json", "w") as f:\n    json.dump(f, data)\nwith open("data.json") as f:\n    loaded = json.load(f)\nprint("Score:", loaded["score"])\n'),
        "check": {"output": "Lines: 2\nStarted\nRunning\nScore: 95"},
        "tip": "print(line.strip()) or print(line, end=\"\") avoids the extra blank lines.",
        "solution": 'with open("log.txt", "w") as f:\n    f.write("Started\\n")\n\nwith open("log.txt", "a") as f:\n    f.write("Running\\n")\n\nwith open("log.txt") as f:\n    lines = f.readlines()\n\nprint("Lines:", len(lines))\nfor line in lines:\n    print(line.strip())\n\nimport json\ndata = {"name": "Asha", "score": 95}\nwith open("data.json", "w") as f:\n    json.dump(data, f)\nwith open("data.json") as f:\n    loaded = json.load(f)\nprint("Score:", loaded["score"])\n',
    },
})

# ---------------------------------------------------------------- 16
TOPICS.append({
    "title": "Object-Oriented Programming",
    "about": "Classes, objects, constructors, self, inheritance, encapsulation, polymorphism",
    "write": {
        "title": "Model with classes",
        "intro": "A class is a blueprint; objects are made from it. __init__ is the constructor and self is the object itself.",
        "points": [
            "Class <code>Student</code> with <code>__init__(self, name, marks)</code> and a method <code>info()</code> that returns <code>\"Asha: 88\"</code>. Print it",
            "Count objects with a class attribute: create two students and print <code>Students created: 2</code>",
            "<code>__str__</code>: printing a student shows <code>Student(Asha, 88)</code>",
            "Encapsulation: class <code>BankAccount</code> with a private <code>__balance</code>, <code>deposit(amount)</code> and <code>get_balance()</code>. Start at 1000, deposit 500, print <code>Balance: 1500</code>",
            "Inheritance and polymorphism: <code>Animal</code> with <code>speak()</code>, and <code>Dog</code> / <code>Cat</code> that override it. Loop over both and print <code>Dog says Woof</code> and <code>Cat says Meow</code>",
            "Print <code>Dog is an Animal: True</code> with <code>isinstance()</code>",
        ],
        "check": {"rules": [
            line("Asha: 88"), line("Students created: 2"), line("Student(Asha, 88)"),
            line("Balance: 1500"),
            line("Dog says Woof"), line("Cat says Meow"),
            line("Dog is an Animal: True"),
        ]},
        "tip": "type(self).__name__ gives the class name, handy for \"Dog says Woof\".",
        "solution": 'class Student:\n    count = 0\n    def __init__(self, name, marks):\n        self.name = name\n        self.marks = marks\n        Student.count += 1\n    def info(self):\n        return f"{self.name}: {self.marks}"\n    def __str__(self):\n        return f"Student({self.name}, {self.marks})"\n\nasha = Student("Asha", 88)\nravi = Student("Ravi", 75)\nprint(asha.info())\nprint("Students created:", Student.count)\nprint(asha)\n\nclass BankAccount:\n    def __init__(self, balance):\n        self.__balance = balance\n    def deposit(self, amount):\n        self.__balance += amount\n    def get_balance(self):\n        return self.__balance\n\nacc = BankAccount(1000)\nacc.deposit(500)\nprint("Balance:", acc.get_balance())\n\nclass Animal:\n    def speak(self):\n        return "..."\nclass Dog(Animal):\n    def speak(self):\n        return "Woof"\nclass Cat(Animal):\n    def speak(self):\n        return "Meow"\nfor pet in [Dog(), Cat()]:\n    print(type(pet).__name__, "says", pet.speak())\nprint("Dog is an Animal:", isinstance(Dog(), Animal))\n',
    },
    "fix": {
        "title": "Fix the classes",
        "intro": "Four mistakes in two classes. Fix them.",
        "points": [
            "Every method's first parameter is <code>self</code>, including <code>__init__</code>.",
            "Call the parent constructor with <code>super().__init__(…)</code>: <code>super</code> needs brackets.",
            "Inside a method, the object's data is <code>self.name</code>, not just <code>name</code>.",
            "To run a method, call it with brackets.",
        ],
        "starter": broken("Object-Oriented Programming", 4, 'class Car:\n    def __init__(brand, speed):\n        self.brand = brand\n        self.speed = speed\n\n    def describe(self):\n        return f"{self.brand} runs at {self.speed} km/h"\n\nclass ElectricCar(Car):\n    def __init__(self, brand, speed, battery):\n        super.__init__(brand, speed)\n        self.battery = battery\n\n    def describe(self):\n        return f"{self.brand} runs at {self.speed} km/h on {battery} kWh"\n\ncar = Car("Tata", 120)\nprint(car.describe)\nev = ElectricCar("Tesla", 200, 75)\nprint(ev.describe())\n'),
        "check": {"output": "Tata runs at 120 km/h\nTesla runs at 200 km/h on 75 kWh"},
        "tip": "Printing a method without () shows something like <bound method …> instead of its result.",
        "solution": 'class Car:\n    def __init__(self, brand, speed):\n        self.brand = brand\n        self.speed = speed\n\n    def describe(self):\n        return f"{self.brand} runs at {self.speed} km/h"\n\nclass ElectricCar(Car):\n    def __init__(self, brand, speed, battery):\n        super().__init__(brand, speed)\n        self.battery = battery\n\n    def describe(self):\n        return f"{self.brand} runs at {self.speed} km/h on {self.battery} kWh"\n\ncar = Car("Tata", 120)\nprint(car.describe())\nev = ElectricCar("Tesla", 200, 75)\nprint(ev.describe())\n',
    },
})

# ---------------------------------------------------------------- 17
TOPICS.append({
    "title": "Advanced Python",
    "about": "Iterators, generators, yield, decorators, comprehensions, shallow and deep copying",
    "write": {
        "title": "Iterators, generators and decorators",
        "intro": "Iterators give values one at a time with next(). Generators make iterators with yield. Decorators wrap a function to add behaviour.",
        "points": [
            "Iterator: <code>it = iter([10, 20, 30])</code>, print <code>next: 10</code> and <code>next: 20</code> with <code>next(it)</code>",
            "Generator: <code>countdown(n)</code> uses <code>yield</code>. Print <code>Countdown: [3, 2, 1]</code> with <code>list(countdown(3))</code>",
            "Generator expression: print <code>Sum of squares: 385</code> for 1 to 10 without building a list",
            "Decorator: <code>shout</code> makes a function's result upper case. Decorate <code>greet(name)</code> and print <code>HELLO, ASHA</code>",
            "Dictionary comprehension: print <code>{1: 1, 2: 4, 3: 9}</code>",
            "Copying: with <code>original = [[1, 2], [3, 4]]</code> make a shallow copy and a deep copy, set <code>original[0][0] = 99</code>, then print <code>Shallow: [[99, 2], [3, 4]]</code> and <code>Deep: [[1, 2], [3, 4]]</code>",
        ],
        "check": {"rules": [
            line("next: 10"), line("next: 20"),
            line("Countdown: [3, 2, 1]"),
            line("Sum of squares: 385"),
            line("HELLO, ASHA"),
            line("{1: 1, 2: 4, 3: 9}"),
            line("Shallow: [[99, 2], [3, 4]]"), line("Deep: [[1, 2], [3, 4]]"),
        ]},
        "tip": "A shallow copy shares the inner lists with the original; copy.deepcopy copies them too.",
        "solution": 'import copy\nit = iter([10, 20, 30])\nprint("next:", next(it))\nprint("next:", next(it))\ndef countdown(n):\n    while n > 0:\n        yield n\n        n -= 1\nprint("Countdown:", list(countdown(3)))\nprint("Sum of squares:", sum(n * n for n in range(1, 11)))\ndef shout(func):\n    def wrapper(*args, **kwargs):\n        return func(*args, **kwargs).upper()\n    return wrapper\n@shout\ndef greet(name):\n    return f"Hello, {name}"\nprint(greet("Asha"))\nprint({n: n * n for n in range(1, 4)})\noriginal = [[1, 2], [3, 4]]\nshallow = copy.copy(original)\ndeep = copy.deepcopy(original)\noriginal[0][0] = 99\nprint("Shallow:", shallow)\nprint("Deep:", deep)\n',
    },
    "fix": {
        "title": "Fix the generator and decorator",
        "intro": "Four mistakes. Fix them.",
        "points": [
            "A generator uses <code>yield</code>; <code>return</code> ends the function after the first value.",
            "A decorator returns the wrapper function itself, not the result of calling it.",
            "The wrapper must <code>return</code> what the original function returns.",
            "To keep the original list unchanged, use <code>copy.deepcopy()</code>.",
        ],
        "starter": broken("Advanced Python", 4, 'def numbers(n):\n    for i in range(n):\n        return i\n\nprint("Numbers:", list(numbers(3)))\n\ndef log(func):\n    def wrapper():\n        print("Calling", func.__name__)\n        func()\n    return wrapper()\n\n@log\ndef hello():\n    return "Hello!"\n\nprint(hello())\n\nimport copy\na = [[1, 2], [3]]\nb = copy.copy(a)\nb[0].append(9)\nprint("a:", a)\n'),
        "check": {"output": "Numbers: [0, 1, 2]\nCalling hello\nHello!\na: [[1, 2], [3]]"},
        "tip": "Decorating with @log is the same as writing hello = log(hello).",
        "solution": 'def numbers(n):\n    for i in range(n):\n        yield i\n\nprint("Numbers:", list(numbers(3)))\n\ndef log(func):\n    def wrapper():\n        print("Calling", func.__name__)\n        return func()\n    return wrapper\n\n@log\ndef hello():\n    return "Hello!"\n\nprint(hello())\n\nimport copy\na = [[1, 2], [3]]\nb = copy.deepcopy(a)\nb[0].append(9)\nprint("a:", a)\n',
    },
})

# ---------------------------------------------------------------- 18
TOPICS.append({
    "title": "Python Scripting and Automation",
    "about": "os, pathlib, sys, subprocess, environment variables, logging, command-line arguments",
    "write": {
        "title": "Automate files and settings",
        "intro": "Scripts automate work: creating folders, finding files, reading settings and logging what happened. (subprocess runs other programs; a browser can't do that, so it's not part of this task.)",
        "points": [
            "os: create a folder <code>reports</code> (<code>os.makedirs(…, exist_ok=True)</code>), write <code>a.txt</code> and <code>b.txt</code> into it, and print <code>Files: ['a.txt', 'b.txt']</code> with <code>sorted(os.listdir(\"reports\"))</code>",
            "pathlib: for <code>Path(\"reports/a.txt\")</code> print <code>Suffix: .txt</code>, <code>Stem: a</code> and <code>Exists: True</code>",
            "Command-line arguments: build an <code>argparse</code> parser with <code>--name</code> and <code>--count</code> (int), parse <code>[\"--name\", \"Asha\", \"--count\", \"2\"]</code>, and print <code>Hello Asha</code> count times",
            "Environment variables: set <code>os.environ[\"APP_MODE\"] = \"test\"</code>, print <code>Mode: test</code> with <code>os.getenv</code>, and <code>Missing: default</code> for an unset variable",
            "logging: <code>logging.basicConfig(level=logging.INFO, format=\"%(levelname)s: %(message)s\", stream=sys.stdout, force=True)</code>, then log <code>Backup started</code> so it prints <code>INFO: Backup started</code>",
            "Print <code>Script: main.py</code> using <code>os.path.basename(sys.argv[0])</code>",
        ],
        "check": {"rules": [
            rx(r"^Files: \[.*'a\.txt', 'b\.txt'.*\]$", "Lists a.txt and b.txt"),
            line("Suffix: .txt"), line("Stem: a"), line("Exists: True"),
            line("Hello Asha", "Prints Hello Asha twice", 2),
            line("Mode: test"), line("Missing: default"),
            line("INFO: Backup started"),
            rx(r"^Script: \S+\.py$", "Prints the script name"),
        ]},
        "tip": "parser.parse_args(list) parses that list instead of the real command line, which makes scripts easy to test.",
        "solution": 'import argparse, logging, os, sys\nfrom pathlib import Path\nos.makedirs("reports", exist_ok=True)\nfor name in ["a.txt", "b.txt"]:\n    Path("reports", name).write_text("ok")\nprint("Files:", sorted(os.listdir("reports")))\np = Path("reports/a.txt")\nprint("Suffix:", p.suffix)\nprint("Stem:", p.stem)\nprint("Exists:", p.exists())\nparser = argparse.ArgumentParser()\nparser.add_argument("--name")\nparser.add_argument("--count", type=int)\nargs = parser.parse_args(["--name", "Asha", "--count", "2"])\nfor _ in range(args.count):\n    print("Hello", args.name)\nos.environ["APP_MODE"] = "test"\nprint("Mode:", os.getenv("APP_MODE"))\nprint("Missing:", os.getenv("NOT_SET_ANYWHERE", "default"))\nlogging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s", stream=sys.stdout, force=True)\nlogging.info("Backup started")\nprint("Script:", os.path.basename(sys.argv[0] or "main.py"))\n',
    },
    "fix": {
        "title": "Fix the automation script",
        "intro": "Five mistakes in a small backup script. Fix them.",
        "points": [
            "Creating a folder that already exists fails: use <code>os.makedirs(…, exist_ok=True)</code>.",
            "The pathlib method is <code>.exists()</code>; <code>.name</code> is a property, not a method.",
            "Environment variable values must be strings.",
            "A logger set to <code>WARNING</code> hides <code>info</code> messages: lower the level to <code>INFO</code>.",
        ],
        "starter": broken("Python Scripting and Automation", 5, 'import os, sys, logging\nfrom pathlib import Path\n\nos.mkdir("backup")\nos.mkdir("backup")\nPath("backup/data.txt").write_text("saved")\nprint("Exists:", Path("backup/data.txt").exist())\nprint("Name:", Path("backup/data.txt").name())\n\nos.environ["LEVEL"] = 3\nprint("Level:", os.getenv("LEVEL"))\n\nlogging.basicConfig(level=logging.WARNING, format="%(levelname)s: %(message)s", stream=sys.stdout, force=True)\nlogging.info("Backup complete")\n'),
        "check": {"output": "Exists: True\nName: data.txt\nLevel: 3\nINFO: Backup complete"},
        "tip": "The backup folder stays after a run, so the fixed script must work when it already exists.",
        "solution": 'import os, sys, logging\nfrom pathlib import Path\n\nos.makedirs("backup", exist_ok=True)\nPath("backup/data.txt").write_text("saved")\nprint("Exists:", Path("backup/data.txt").exists())\nprint("Name:", Path("backup/data.txt").name)\n\nos.environ["LEVEL"] = "3"\nprint("Level:", os.getenv("LEVEL"))\n\nlogging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s", stream=sys.stdout, force=True)\nlogging.info("Backup complete")\n',
    },
})

# ---------------------------------------------------------------- 19
TOPICS.append({
    "title": "APIs, JSON and Git Integration",
    "about": "HTTP requests, REST APIs, status codes, JSON processing, authentication basics, Git workflows",
    "write": {
        "title": "Work with API data",
        "intro": "A REST API answers HTTP requests with a status code and (usually) JSON. This browser task can't reach the internet, so you work with a sample response like the one requests.get(url).text would give you.",
        "points": [
            "Parse <code>response = '{\"status\": 200, \"data\": {\"user\": \"asha\", \"repos\": 12}}'</code> with <code>json.loads</code> and print <code>Status: 200</code> and <code>User: asha has 12 repos</code>",
            "Status codes: with <code>codes = {200: \"OK\", 401: \"Unauthorized\", 404: \"Not Found\"}</code> print <code>404 means Not Found</code>",
            "Build a request URL with <code>urllib.parse.urlencode({\"q\": \"python\", \"page\": 2})</code> and print <code>URL: https://api.github.com/search/repositories?q=python&amp;page=2</code>",
            "Authentication: with <code>token = \"abc123\"</code> build <code>headers = {\"Authorization\": f\"Bearer {token}\"}</code> and print <code>Authorization: Bearer abc123</code>",
            "Turn data into JSON text: print <code>json.dumps({\"b\": 1, \"a\": 2}, sort_keys=True)</code>, which gives <code>{\"a\": 2, \"b\": 1}</code>",
            "Git workflow: print the 3 commands to share a change, numbered: <code>1. git add .</code>, <code>2. git commit -m \"…\"</code>, <code>3. git push</code>",
        ],
        "check": {"rules": [
            line("Status: 200"), line("User: asha has 12 repos"),
            line("404 means Not Found"),
            line("URL: https://api.github.com/search/repositories?q=python&page=2"),
            line("Authorization: Bearer abc123"),
            line('{"a": 2, "b": 1}'),
            line("1. git add ."), rx(r'^2\. git commit -m ".+"$', 'Prints 2. git commit -m "…"'), line("3. git push"),
        ]},
        "tip": "On your own computer: import requests; r = requests.get(url, headers=headers); r.status_code; r.json().",
        "solution": 'import json\nfrom urllib.parse import urlencode\nresponse = \'{"status": 200, "data": {"user": "asha", "repos": 12}}\'\ndata = json.loads(response)\nprint("Status:", data["status"])\nprint(f"User: {data[\'data\'][\'user\']} has {data[\'data\'][\'repos\']} repos")\ncodes = {200: "OK", 401: "Unauthorized", 404: "Not Found"}\nprint("404 means", codes[404])\nprint("URL: https://api.github.com/search/repositories?" + urlencode({"q": "python", "page": 2}))\ntoken = "abc123"\nheaders = {"Authorization": f"Bearer {token}"}\nprint("Authorization:", headers["Authorization"])\nprint(json.dumps({"b": 1, "a": 2}, sort_keys=True))\nfor i, cmd in enumerate(["git add .", \'git commit -m "Add API task"\', "git push"], 1):\n    print(f"{i}. {cmd}")\n',
    },
    "fix": {
        "title": "Fix the API handling",
        "intro": "This code reads a failed API response. Fix the five mistakes.",
        "points": [
            "<code>json.loads</code> reads a string; <code>json.load</code> reads a file.",
            "Compare the status with <code>==</code>.",
            "Dictionary keys that are text need quotes.",
            "<code>data[\"items\"]</code> is the list; <code>data.items</code> is a dictionary method.",
            "JSON writes booleans as <code>true</code>/<code>false</code>: print <code>json.dumps()</code> as it is.",
        ],
        "starter": broken("APIs, JSON and Git Integration", 5, 'import json\nresponse = \'{"status": 404, "error": "Not Found", "items": []}\'\ndata = json.load(response)\nif data["status"] = 200:\n    print("Success")\nelse:\n    print("Request failed:", data[error])\nprint("Items:", len(data.items))\npayload = {"name": "Asha", "active": True}\nprint(json.dumps(payload).replace("true", "True"))\n'),
        "check": {"output": "Request failed: Not Found\nItems: 0\n{\"name\": \"Asha\", \"active\": true}"},
        "tip": "Status 2xx means success, 4xx means the request was wrong, 5xx means the server failed.",
        "solution": 'import json\nresponse = \'{"status": 404, "error": "Not Found", "items": []}\'\ndata = json.loads(response)\nif data["status"] == 200:\n    print("Success")\nelse:\n    print("Request failed:", data["error"])\nprint("Items:", len(data["items"]))\npayload = {"name": "Asha", "active": True}\nprint(json.dumps(payload))\n',
    },
})

# ---------------------------------------------------------------- 20
TOPICS.append({
    "title": "Final Project and Revision",
    "about": "Python automation project, testing, debugging, revision, interview questions",
    "write": {
        "title": "Mini project: student report",
        "intro": "Put it all together: functions, error handling, files, loops and tests. Start with records = [\"Asha,90\", \"Ravi,85\", \"Meena,abc\", \"John,72\"].",
        "points": [
            "Write <code>parse(record)</code> that returns <code>(name, marks)</code> with marks as an int",
            "Loop over the records; when parsing fails, catch the error and print <code>Skipped: Meena,abc</code>",
            "Save the valid records to <code>results.csv</code>, read the file back, and print <code>Valid records: 3</code>",
            "Print <code>Average: 82.33</code> (rounded to 2 places) and <code>Top student: Asha</code>",
            "Test your function with <code>assert parse(\"Test,50\") == (\"Test\", 50)</code> and then print <code>All tests passed</code>",
        ],
        "check": {"rules": [
            line("Skipped: Meena,abc"),
            line("Valid records: 3"),
            line("Average: 82.33"),
            line("Top student: Asha"),
            line("All tests passed"),
        ]},
        "tip": "max(results, key=lambda r: r[1]) finds the record with the highest marks.",
        "solution": 'import csv\nrecords = ["Asha,90", "Ravi,85", "Meena,abc", "John,72"]\ndef parse(record):\n    name, marks = record.split(",")\n    return name, int(marks)\nvalid = []\nfor record in records:\n    try:\n        valid.append(parse(record))\n    except ValueError:\n        print("Skipped:", record)\nwith open("results.csv", "w", newline="") as f:\n    csv.writer(f).writerows(valid)\nwith open("results.csv", newline="") as f:\n    rows = [(name, int(marks)) for name, marks in csv.reader(f)]\nprint("Valid records:", len(rows))\nprint("Average:", round(sum(m for _, m in rows) / len(rows), 2))\nprint("Top student:", max(rows, key=lambda r: r[1])[0])\nassert parse("Test,50") == ("Test", 50)\nprint("All tests passed")\n',
    },
    "fix": {
        "title": "Debug the final project",
        "intro": "A small grading tool with three bugs. Debug it so the report and the test both pass.",
        "points": [
            "<code>.items</code> is a method: call it with brackets.",
            "<code>sum()</code> of a dictionary adds its keys; pass <code>scores.values()</code> instead.",
            "Check what the test expects: a score of 90 is an A.",
        ],
        "starter": broken("Final Project and Revision", 3, 'def average(nums):\n    return sum(nums) / len(nums)\n\ndef grade(score):\n    if score >= 90:\n        return "A"\n    elif score >= 75:\n        return "B"\n    return "C"\n\nscores = {"Asha": 92, "Ravi": 78, "John": 64}\nfor name, score in scores.items:\n    print(name, grade(score))\n\nprint("Average:", round(average(scores), 1))\nassert grade(90) == "B", "90 should be an A"\nprint("All tests passed")\n'),
        "check": {"output": "Asha A\nRavi B\nJohn C\nAverage: 78.0\nAll tests passed"},
        "tip": "An AssertionError means a test failed: compare what the test expects with what the code returns.",
        "solution": 'def average(nums):\n    return sum(nums) / len(nums)\n\ndef grade(score):\n    if score >= 90:\n        return "A"\n    elif score >= 75:\n        return "B"\n    return "C"\n\nscores = {"Asha": 92, "Ravi": 78, "John": 64}\nfor name, score in scores.items():\n    print(name, grade(score))\n\nprint("Average:", round(average(scores.values()), 1))\nassert grade(90) == "A", "90 should be an A"\nprint("All tests passed")\n',
    },
})


def shuffled(questions, seed):
    """The questions with the options in a fixed shuffled order, so the answer isn't always in the same place."""
    out = []
    for n, (q, options, answer, why) in enumerate(questions):
        assert len(options) == 4 and 0 <= answer < 4, (seed, n)
        order = list(range(4))
        random.Random(f"{seed}-{n}").shuffle(order)
        out.append({"q": q, "options": [options[k] for k in order], "answer": order.index(answer), "why": why})
    return out


def quiz_for(i):
    return shuffled(QUIZZES[i], i)



# Topics 21+ are written next to their subtopics (static_sub/dayNN.py: TOPIC and QUIZ).
for _day, (_topic, _quiz) in sorted(DAY_TOPICS.items()):
    assert _day == len(TOPICS) + 1, f"Day {_day} topic is out of order"
    TOPICS.append(_topic)
    QUIZZES.append(_quiz)


def main():
    assert len(QUIZZES) == len(TOPICS) and all(len(q) == 5 for q in QUIZZES)
    public, solutions = [], []
    for topic in TOPICS:
        entry = {"title": topic["title"], "about": topic["about"]}
        sol = {}
        for kind in ("write", "fix"):
            task = dict(topic[kind])
            sol[kind] = task.pop("solution")
            task.setdefault("starter", "")
            entry[kind] = task
        entry["quiz"] = quiz_for(len(public))
        entry["subtopics"] = [sub["title"] for sub in SUBTOPICS.get(len(public) + 1, [])]
        public.append(entry)
        solutions.append(sol)
    data = json.dumps(public, indent=2, ensure_ascii=False)
    js = (
        "// GENERATED by scripts/static_tasks.py from the topic list. Edit that file, then run: python3 scripts/static_tasks.py\n"
        f"// Static tasks: {len(TOPICS)} topics, two tasks each ({len(TOPICS) * 2} tasks) and a 5-question quiz per topic.\n"
        "//   write  the student writes a program from the points (checked with output rules)\n"
        "//   fix    the student fixes a broken program (checked against the exact expected output)\n"
        "//   quiz   [{ q (html), options (text), answer (index), why }]\n"
        "//   subtopics  titles of the Day's subtopics; their tasks and tests are in subtopics/day-N.js\n"
        "// check.stdin is what input() reads; see check.js for how output is checked.\n\n"
        f"export const TOPICS = {data};\n\n"
        "// Task numbers: topic i (0-based) -> write is 2i+1, fix is 2i+2.\n"
        "export const TOTAL_DAYS = TOPICS.length * 2;\n"
        "export function taskForDay(day) {\n"
        "  const topic = TOPICS[Math.floor((day - 1) / 2)];\n"
        "  if (!topic) return null;\n"
        "  const kind = day % 2 === 1 ? \"write\" : \"fix\";\n"
        "  return { day, kind, topic, task: topic[kind], topicNumber: Math.floor((day - 1) / 2) + 1 };\n"
        "}\n"
    )
    js_out("dashboard/tasks/static/tasks-data.js").write_text(js)
    (ROOT / "tests/static-tasks-solutions.json").write_text(json.dumps(solutions, indent=2, ensure_ascii=False) + "\n")

    # Subtopics: one file per Day, loaded when the Day is opened.
    sub_dir = js_out("dashboard/tasks/static/subtopics/.keep").parent
    sub_solutions = {}
    for day, subs in sorted(SUBTOPICS.items()):
        assert 1 <= len(subs) <= 15, day
        items, sols = [], []
        for s_i, sub in enumerate(subs):
            item = {"title": sub["title"]}
            sol = {}
            for kind in ("write", "fix"):
                task = dict(sub[kind])
                sol[kind] = task.pop("solution")
                task.setdefault("starter", "")
                item[kind] = task
            assert len(sub["test"]) == 10, (day, sub["title"])
            item["test"] = shuffled(sub["test"], f"d{day}-s{s_i}")
            items.append(item)
            sols.append(sol)
        (sub_dir / f"day-{day}.js").write_text(
            f"// GENERATED by scripts/static_tasks.py from scripts/static_subtopics.py. Day {day}: {TOPICS[day - 1]['title']}.\n"
            "// Each subtopic: write (output rules), fix (exact output), test (10 questions: q html, options text, answer index, why).\n\n"
            f"export default {json.dumps(items, indent=2, ensure_ascii=False)};\n")
        sub_solutions[day] = sols
    (ROOT / "tests/static-subtopics-solutions.json").write_text(json.dumps(sub_solutions, indent=2, ensure_ascii=False) + "\n")
    print(f"{len(TOPICS)} topics, {len(TOPICS) * 2} tasks, subtopics for days {sorted(SUBTOPICS)} written.")


if __name__ == "__main__":
    main()
