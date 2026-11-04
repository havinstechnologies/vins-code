"""Subtopics of each Day for the Static tasks (used by static_tasks.py).
Each subtopic has three steps:
  write  a small program from the points (checked with output rules)
  fix    a broken program (checked against the exact expected output)
  test   10 multiple-choice questions: (question html, [4 options as plain text], index of the correct option, explanation)
Days not listed here have no subtopics yet.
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


def broken(title, mistakes, code):
    return (f"# Fix the code — {title}\n"
            f"# This program has {mistakes} mistakes. Fix them so it prints the expected output.\n\n" + code)


SUBTOPICS = {}

# ================================================================ Day 1 · Introduction to Python
SUBTOPICS[1] = [
    {
        "title": "What is Python",
        "write": {
            "title": "Introduce Python",
            "intro": "Python is a general-purpose, high-level programming language created by Guido van Rossum and first released in 1991. Write a program that introduces it.",
            "points": [
                "Store the text <code>\"Python\"</code> in a variable <code>language</code> and print <code>Language: Python</code>",
                "Print <code>Created by: Guido van Rossum</code>",
                "Store the year <code>1991</code> in a variable and print <code>First released: 1991</code>",
                "Calculate Python's age in 2026 with subtraction (don't type the answer) and print <code>Age in 2026: 35</code>",
            ],
            "check": {"rules": [
                line("Language: Python"), line("Created by: Guido van Rossum"),
                line("First released: 1991"), line("Age in 2026: 35"),
            ]},
            "tip": "print(\"Label:\", value) prints the label, a space, then the value.",
            "solution": 'language = "Python"\nyear = 1991\nprint("Language:", language)\nprint("Created by: Guido van Rossum")\nprint("First released:", year)\nprint("Age in 2026:", 2026 - year)\n',
        },
        "fix": {
            "title": "Fix the introduction",
            "intro": "This short program has 3 mistakes. Fix them so it prints exactly the expected output.",
            "points": [
                "Every string needs a closing quote.",
                "Items passed to <code>print()</code> are separated by commas. Two strings side by side are joined with no space.",
                "Every <code>(</code> needs a <code>)</code>.",
            ],
            "starter": broken("What is Python", 3, 'language = "Python\nprint("Language:", language)\nprint("Creator:" "Guido van Rossum")\nprint("Released in", 1991\n'),
            "check": {"output": "Language: Python\nCreator: Guido van Rossum\nReleased in 1991"},
            "tip": "\"a\" \"b\" (no comma) becomes \"ab\". With a comma, print adds a space between them.",
            "solution": 'language = "Python"\nprint("Language:", language)\nprint("Creator:", "Guido van Rossum")\nprint("Released in", 1991)\n',
        },
        "test": [
            ("Who created Python?", ["Guido van Rossum", "Dennis Ritchie", "James Gosling", "Bjarne Stroustrup"], 0,
             "Guido van Rossum started Python in the late 1980s."),
            ("In which year was Python first released?", ["1985", "1991", "2000", "2008"], 1,
             "Python 0.9.0 was released in February 1991."),
            ("Python is named after…", ["A snake", "The comedy show Monty Python's Flying Circus", "A Greek god", "Its creator's pet"], 1,
             "Guido named it after Monty Python, not the snake."),
            ("Python is a ___ language.", ["Low-level", "High-level", "Machine", "Assembly"], 1,
             "High-level languages are close to human language and hide hardware details."),
            ("Python is mainly…", ["Interpreted", "Only compiled to machine code", "A markup language", "A query language"], 0,
             "The Python interpreter runs your code; you don't compile it yourself."),
            ("Which statement about Python is true?", ["It is free and open source", "It needs a paid licence", "It only runs on Windows", "It can only make websites"], 0,
             "Python is free, open source and runs on Windows, macOS and Linux."),
            ("Which major version of Python is used today?", ["Python 1", "Python 2", "Python 3", "Python 4"], 2,
             "Python 2 reached end of life in 2020; use Python 3."),
            ("What kind of language is Python?", ["General-purpose", "Only for games", "Only for databases", "Only for web pages"], 0,
             "Python is general-purpose: web, data, AI, automation, and more."),
            ("Python code is mostly known for being…", ["Hard to read", "Easy to read", "Written in binary", "Full of semicolons"], 1,
             "Readable syntax is one of Python's main design goals."),
            ("Which of these is a Python program?", ["print(\"Hi\")", "console.log(\"Hi\")", "echo \"Hi\";", "System.out.println(\"Hi\");"], 0,
             "print() is Python; the others are JavaScript, PHP/shell and Java."),
        ],
    },
    {
        "title": "Features",
        "write": {
            "title": "Show Python's features",
            "intro": "Python is dynamically typed, easy to read, handles very big numbers and comes with a large standard library (\"batteries included\"). Show each feature in code.",
            "points": [
                "Dynamic typing: set <code>x = 5</code> and print <code>x is int</code> (use <code>type(x).__name__</code>). Then set <code>x = \"five\"</code> and print <code>x is str</code>",
                "Readability: loop over <code>[\"Simple\", \"Free\", \"Portable\"]</code> and print each as <code>Feature: Simple</code>, <code>Feature: Free</code>, <code>Feature: Portable</code>",
                "Big numbers: print <code>2 ** 100</code>",
                "Batteries included: <code>import math</code> and print <code>sqrt(16) = 4.0</code>",
            ],
            "check": {"rules": [
                line("x is int"), line("x is str"),
                rx(r"^Feature: \S+$", "Prints 3 features (Feature: …)", 3),
                line("1267650600228229401496703205376", "Prints 2 ** 100"),
                line("sqrt(16) = 4.0"),
            ]},
            "tip": "The same variable can hold a number first and text later: that is dynamic typing.",
            "solution": 'import math\nx = 5\nprint("x is", type(x).__name__)\nx = "five"\nprint("x is", type(x).__name__)\nfor feature in ["Simple", "Free", "Portable"]:\n    print("Feature:", feature)\nprint(2 ** 100)\nprint("sqrt(16) =", math.sqrt(16))\n',
        },
        "fix": {
            "title": "Fix the feature list",
            "intro": "This program lists features but has 3 mistakes. Fix them.",
            "points": [
                "A <code>for</code> line ends with a colon.",
                "The body of a loop is indented.",
                "You can't join text and a number with <code>+</code>: convert the number with <code>str()</code>.",
            ],
            "starter": broken("Features", 3, 'features = ["Simple", "Free", "Portable"]\nfor f in features\nprint("Feature:", f)\ncount = len(features)\nprint("Total features: " + count)\n'),
            "check": {"output": "Feature: Simple\nFeature: Free\nFeature: Portable\nTotal features: 3"},
            "tip": "Indent with 4 spaces (press Tab in the editor).",
            "solution": 'features = ["Simple", "Free", "Portable"]\nfor f in features:\n    print("Feature:", f)\ncount = len(features)\nprint("Total features: " + str(count))\n',
        },
        "test": [
            ("\"Dynamically typed\" means…", ["You declare every variable's type", "A variable's type is decided when the program runs", "Variables can't change", "Only numbers are allowed"], 1,
             "You write x = 5 without saying int; Python works out the type at run time."),
            ("What does \"batteries included\" mean for Python?", ["It needs a battery", "It has a large standard library", "It runs only on laptops", "It is fast"], 1,
             "Modules like math, json, os and csv come with Python."),
            ("Python is portable. This means…", ["It runs on many operating systems", "It fits on a USB stick only", "It works only offline", "It has no libraries"], 0,
             "The same code runs on Windows, macOS and Linux."),
            ("What does Python use to mark a block of code?", ["Curly braces", "Indentation", "begin / end", "Brackets"], 1,
             "Indentation is part of Python's syntax."),
            ("What is <code>2 ** 100</code> in Python?", ["An overflow error", "A very big exact integer", "Infinity", "0"], 1,
             "Python ints can grow as big as memory allows."),
            ("Which feature lets one variable hold a number and later a string?", ["Static typing", "Dynamic typing", "Compilation", "Encapsulation"], 1,
             "x = 5 and then x = \"five\" is fine in Python."),
            ("Python is open source. This means…", ["Its source code is free to use and change", "It has no documentation", "It can't be used by companies", "It costs money"], 0,
             "Anyone can read, use and contribute to Python's source code."),
            ("Python supports which programming styles?", ["Only procedural", "Only object-oriented", "Procedural, object-oriented and functional", "None"], 2,
             "Python is multi-paradigm."),
            ("Do you need semicolons at the end of Python lines?", ["Yes, always", "No", "Only in loops", "Only after print"], 1,
             "A new line ends a statement in Python."),
            ("What does Python do with memory for you?", ["Nothing: you free memory yourself", "Manages it automatically (garbage collection)", "Deletes all variables after each line", "Stores everything on disk"], 1,
             "Python frees objects that are no longer used."),
        ],
    },
    {
        "title": "Applications",
        "write": {
            "title": "Where Python is used",
            "intro": "Python is used for web development, data science, machine learning, automation and much more. Build a small map of areas and the libraries used for them.",
            "points": [
                "Create a dictionary <code>apps</code> with these pairs: Web development → Django, Data science → pandas, Machine learning → scikit-learn, Automation → pathlib",
                "Loop over it and print each pair as <code>Web development -&gt; Django</code> (one line per pair)",
                "Print <code>Total areas: 4</code> using <code>len()</code>",
            ],
            "check": {"rules": [
                line("Web development -> Django"), line("Data science -> pandas"),
                line("Machine learning -> scikit-learn"), line("Automation -> pathlib"),
                line("Total areas: 4"),
            ]},
            "tip": "for area, library in apps.items(): gives you each key and value.",
            "solution": 'apps = {\n    "Web development": "Django",\n    "Data science": "pandas",\n    "Machine learning": "scikit-learn",\n    "Automation": "pathlib",\n}\nfor area, library in apps.items():\n    print(area, "->", library)\nprint("Total areas:", len(apps))\n',
        },
        "fix": {
            "title": "Fix the application list",
            "intro": "This program lists areas where Python is used. Fix the 3 mistakes.",
            "points": [
                "List indexes start at 0.",
                "Every <code>(</code> needs a <code>)</code>.",
                "The body of a loop must be indented.",
            ],
            "starter": broken("Applications", 3, 'apps = ["Web", "Data", "AI"]\nprint("First area:", apps[1])\nprint("Areas:", len(apps)\napps.append("Games")\nprint("Last area:", apps[-1])\nfor app in apps:\nprint("-", app)\n'),
            "check": {"output": "First area: Web\nAreas: 3\nLast area: Games\n- Web\n- Data\n- AI\n- Games"},
            "tip": "apps[-1] is the last item, apps[0] the first.",
            "solution": 'apps = ["Web", "Data", "AI"]\nprint("First area:", apps[0])\nprint("Areas:", len(apps))\napps.append("Games")\nprint("Last area:", apps[-1])\nfor app in apps:\n    print("-", app)\n',
        },
        "test": [
            ("Which Python library is used for web development?", ["Django", "pandas", "NumPy", "Matplotlib"], 0,
             "Django and Flask are popular web frameworks."),
            ("Which library is used to work with tables of data?", ["pandas", "Flask", "Tkinter", "pytest"], 0,
             "pandas gives you DataFrames for tabular data."),
            ("Which library is popular for machine learning?", ["scikit-learn", "Django", "requests", "csv"], 0,
             "scikit-learn has ready-made ML models; PyTorch and TensorFlow are used for deep learning."),
            ("Which library draws charts?", ["Matplotlib", "Flask", "os", "json"], 0,
             "Matplotlib (and seaborn, plotly) make charts."),
            ("Automating file tasks in Python usually uses…", ["os and pathlib", "HTML", "CSS", "SQL only"], 0,
             "os and pathlib work with files and folders."),
            ("Which library makes HTTP requests to APIs?", ["requests", "math", "random", "turtle"], 0,
             "requests.get(url) fetches a web resource."),
            ("Can Python be used to build desktop apps?", ["Yes, e.g. with Tkinter", "No, never", "Only on Linux", "Only with Java"], 0,
             "Tkinter comes with Python; PyQt is another choice."),
            ("Which of these companies/projects is known to use Python heavily?", ["Instagram's back end", "The C language compiler", "The HTML standard", "The BIOS"], 0,
             "Instagram runs a large Django code base."),
            ("Python in data science is popular mainly because…", ["It has strong libraries like NumPy and pandas", "It is the only language with numbers", "It runs in the BIOS", "It needs no data"], 0,
             "The data ecosystem (NumPy, pandas, Jupyter) is a big reason."),
            ("Which is NOT a typical Python application?", ["Writing device drivers for a GPU", "Web back-ends", "Data analysis", "Automation scripts"], 0,
             "Low-level drivers are written in C/C++; Python is used for the others."),
        ],
    },
    {
        "title": "Installation",
        "write": {
            "title": "Check the installation",
            "intro": "After installing Python (from python.org, the Microsoft Store, Homebrew or your Linux package manager) you check it with python --version. You can also check it from inside Python with the sys module.",
            "points": [
                "Import <code>sys</code> and print the version as <code>Python version: 3.x.y</code> using <code>sys.version_info</code> (major, minor and micro)",
                "Print <code>Major version: 3</code>",
                "Print <code>Version OK: True</code> by checking that <code>sys.version_info &gt;= (3, 10)</code>",
                "Print the terminal command that checks the installation: <code>Check with: python --version</code>",
            ],
            "check": {"rules": [
                rx(r"^Python version: 3\.\d+\.\d+$", "Prints Python version: 3.x.y"),
                line("Major version: 3"),
                line("Version OK: True"),
                line("Check with: python --version"),
            ]},
            "tip": "v = sys.version_info, then f\"{v.major}.{v.minor}.{v.micro}\".",
            "solution": 'import sys\nv = sys.version_info\nprint(f"Python version: {v.major}.{v.minor}.{v.micro}")\nprint("Major version:", v.major)\nprint("Version OK:", v >= (3, 10))\nprint("Check with: python --version")\n',
        },
        "fix": {
            "title": "Fix the installation check",
            "intro": "This script checks the installed Python but has 3 mistakes. Fix them.",
            "points": [
                "Module names are lower case: <code>sys</code>.",
                "Attribute names are case-sensitive: <code>major</code>, not <code>Major</code>.",
                "An <code>if</code> line ends with a colon.",
            ],
            "starter": broken("Installation", 3, 'import Sys\nversion = Sys.version_info\nprint("Major:", version.Major)\nprint("Minor is number:", type(version.minor) == int)\nif version >= (3, 0)\n    print("Python 3 installed")\nprint("Check:", "python" + " --version")\n'),
            "check": {"output": "Major: 3\nMinor is number: True\nPython 3 installed\nCheck: python --version"},
            "tip": "Rename Sys everywhere it is used.",
            "solution": 'import sys\nversion = sys.version_info\nprint("Major:", version.major)\nprint("Minor is number:", type(version.minor) == int)\nif version >= (3, 0):\n    print("Python 3 installed")\nprint("Check:", "python" + " --version")\n',
        },
        "test": [
            ("Where do you download the official Python installer?", ["python.org", "java.com", "pythonstore.net", "github.com/python-installer"], 0,
             "python.org/downloads has the official installers."),
            ("Which command shows the installed Python version?", ["python --version", "python --install", "pip version", "py show"], 0,
             "On some systems it is python3 --version."),
            ("On Windows, which installer option lets you run python from any terminal?", ["Add python.exe to PATH", "Install for all users only", "Disable path length limit only", "Install debug symbols"], 0,
             "Adding Python to PATH lets the terminal find python."),
            ("What is pip?", ["Python's package installer", "A Python editor", "A Python version", "A web browser"], 0,
             "pip installs packages from PyPI, e.g. pip install requests."),
            ("On macOS/Linux the command is often…", ["python3", "py3exe", "pythonw", "run-python"], 0,
             "Many systems name the Python 3 command python3."),
            ("What is an IDE?", ["A program for writing and running code, like VS Code or PyCharm", "A Python library", "A type of error", "A file format"], 0,
             "An IDE (or code editor) helps you write, run and debug code."),
            ("What does <code>pip install requests</code> do?", ["Downloads and installs the requests package", "Runs requests.py", "Uninstalls Python", "Updates Windows"], 0,
             "pip fetches the package from PyPI and installs it."),
            ("Which file extension do you save Python code in?", [".py", ".pt", ".pyth", ".txt only"], 0,
             "Save as e.g. hello.py and run python hello.py."),
            ("How do you run a file called <code>hello.py</code> from a terminal?", ["python hello.py", "run hello", "open hello.py --python", "hello.exe"], 0,
             "python followed by the file name runs it."),
            ("What does <code>sys.version_info.major</code> give on Python 3.12?", ["3", "12", "3.12", "\"Python\""], 0,
             "major is 3, minor is 12."),
        ],
    },
    {
        "title": "Interpreter",
        "write": {
            "title": "See the interpreter at work",
            "intro": "The interpreter reads your program from top to bottom and runs each line. It stops at an error unless you catch it. You can also type code into the interactive shell (REPL, the >>> prompt).",
            "points": [
                "Show that lines run in order: print <code>Step 1</code>, <code>Step 2</code>, <code>Step 3</code>",
                "Let the interpreter evaluate text as code: print <code>eval: 42</code> using <code>eval(\"6 * 7\")</code>",
                "Print <code>Running as: __main__</code> using the special variable <code>__name__</code>",
                "Catch the error from <code>int(\"x\")</code> and print <code>Interpreter caught: ValueError</code> (use <code>type(e).__name__</code>)",
            ],
            "check": {"rules": [
                line("Step 1"), line("Step 2"), line("Step 3"),
                line("eval: 42"),
                line("Running as: __main__"),
                line("Interpreter caught: ValueError"),
            ]},
            "tip": "try:\n    int(\"x\")\nexcept ValueError as e:\n    print(...)",
            "solution": 'print("Step 1")\nprint("Step 2")\nprint("Step 3")\nprint("eval:", eval("6 * 7"))\nprint("Running as:", __name__)\ntry:\n    int("x")\nexcept ValueError as e:\n    print("Interpreter caught:", type(e).__name__)\n',
        },
        "fix": {
            "title": "Fix the order",
            "intro": "The interpreter runs lines top to bottom, so order matters. Fix the 3 mistakes.",
            "points": [
                "A variable must be created before a line uses it.",
                "Items in <code>print()</code> are separated by commas.",
                "Built-in functions are lower case.",
            ],
            "starter": broken("Interpreter", 3, 'print("Start")\nprint("Total:", total)\ntotal = 10 + 5\nprint("Double:" total * 2)\nPrint("End")\n'),
            "check": {"output": "Start\nTotal: 15\nDouble: 30\nEnd"},
            "tip": "NameError: name 'total' is not defined means the line runs before total exists.",
            "solution": 'print("Start")\ntotal = 10 + 5\nprint("Total:", total)\nprint("Double:", total * 2)\nprint("End")\n',
        },
        "test": [
            ("How does the Python interpreter run a program?", ["All at once, randomly", "Line by line, top to bottom", "Bottom to top", "Only the last line"], 1,
             "It reads and runs statements in order."),
            ("What is the REPL?", ["The interactive >>> shell", "A Python library", "An error type", "A text file"], 0,
             "Read–Eval–Print Loop: type code, see the result immediately."),
            ("What happens when the interpreter reaches an uncaught error?", ["It skips the line", "It stops and shows a traceback", "It restarts the program", "It fixes the error"], 1,
             "Uncaught exceptions stop the program."),
            ("What is CPython?", ["The standard Python interpreter, written in C", "A Python library for C", "A C compiler", "A paid Python version"], 0,
             "CPython from python.org is the reference implementation."),
            ("Before running, CPython turns your code into…", ["Bytecode", "HTML", "Machine code for every CPU", "A PDF"], 0,
             "Code is compiled to bytecode, which the Python virtual machine runs."),
            ("What does <code>__name__</code> equal in the file you run directly?", ["\"__main__\"", "The file name", "None", "\"main.py\""], 0,
             "That's why scripts use if __name__ == \"__main__\":"),
            ("What does <code>eval(\"2 + 3\")</code> return?", ["\"2 + 3\"", "5", "23", "An error"], 1,
             "eval evaluates a string as a Python expression."),
            ("Which error appears when you use a variable before creating it?", ["NameError", "TypeError", "ValueError", "IndexError"], 0,
             "NameError: name 'x' is not defined."),
            ("How do you leave the interactive shell?", ["exit()", "stop()", "close", "end"], 0,
             "exit() or quit() (or Ctrl+D / Ctrl+Z then Enter)."),
            ("In which folder are compiled bytecode files (.pyc) cached?", ["__pycache__", "bin", "node_modules", "build_cache"], 0,
             "Python saves .pyc files in __pycache__ to start faster next time."),
        ],
    },
    {
        "title": "First program",
        "write": {
            "title": "Write your first program",
            "intro": "Every programmer starts with Hello, World! Write a short first program with a variable and an f-string.",
            "points": [
                "Print <code>Hello, World!</code>",
                "Store your name in <code>name = \"Asha\"</code> and print <code>Hello, Asha!</code> using an f-string",
                "Print a line of 20 stars using <code>\"*\" * 20</code>",
                "Print <code>Goodbye!</code> as the last line",
            ],
            "check": {"rules": [
                line("Hello, World!"), line("Hello, Asha!"),
                line("********************", "Prints 20 stars"),
                line("Goodbye!"),
            ]},
            "tip": "An f-string puts variables inside text: f\"Hello, {name}!\"",
            "solution": '# My first program\nprint("Hello, World!")\nname = "Asha"\nprint(f"Hello, {name}!")\nprint("*" * 20)\nprint("Goodbye!")\n',
        },
        "fix": {
            "title": "Fix the first program",
            "intro": "Three classic first-program mistakes. Fix them.",
            "points": [
                "Strings start and end with the same quote.",
                "Variable names are case-sensitive: <code>name</code> and <code>Name</code> are different.",
                "Repeat text with a number: <code>\"*\" * 20</code>, not <code>\"20\"</code>.",
            ],
            "starter": broken("First program", 3, '# My first program\nprint("Hello, World!)\nname = "Asha"\nprint(f"Hello, {Name}!")\nprint("*" * "20")\n'),
            "check": {"output": "Hello, World!\nHello, Asha!\n********************"},
            "tip": "Read the error message: it names the line and the problem.",
            "solution": '# My first program\nprint("Hello, World!")\nname = "Asha"\nprint(f"Hello, {name}!")\nprint("*" * 20)\n',
        },
        "test": [
            ("What does <code>print(\"Hello, World!\")</code> show?", ["Hello, World!", "\"Hello, World!\"", "print Hello, World!", "Nothing"], 0,
             "print shows the text without the quotes."),
            ("Which line has a syntax error?", ["print(\"Hi)", "print(\"Hi\")", "print('Hi')", "print(\"Hi\", \"there\")"], 0,
             "The string is never closed."),
            ("What does <code>print(\"Hi\", \"there\")</code> show?", ["Hi there", "Hithere", "Hi, there", "(\"Hi\", \"there\")"], 0,
             "print puts a space between items."),
            ("What does <code>\"ab\" * 3</code> give?", ["ababab", "ab3", "An error", "abababab"], 0,
             "Multiplying a string repeats it."),
            ("Which is the correct way to write a comment?", ["# my comment", "// my comment", "<!-- my comment -->", "-- my comment"], 0,
             "Comments start with #."),
            ("With <code>name = \"Ravi\"</code>, what does <code>print(f\"Hi {name}\")</code> show?", ["Hi Ravi", "Hi {name}", "Hi name", "f\"Hi Ravi\""], 0,
             "The f-string replaces {name} with its value."),
            ("What does <code>print()</code> with nothing inside do?", ["Prints an empty line", "Raises an error", "Prints None", "Does nothing at all"], 0,
             "It prints just a newline."),
            ("Which name is NOT the same variable as <code>name</code>?", ["Name", "name", "both are the same", "neither"], 0,
             "Python is case-sensitive, so Name is a different variable."),
            ("What does <code>print(3 + 4)</code> show?", ["7", "3 + 4", "34", "\"7\""], 0,
             "Without quotes, Python calculates the expression."),
            ("What does <code>print(\"3\" + \"4\")</code> show?", ["34", "7", "3 4", "An error"], 0,
             "+ joins two strings."),
        ],
    },
]

# Days 2–40 live in static_sub/dayNN.py. Days 21+ also carry their Day review there: TOPIC (write, fix) and QUIZ.
import importlib  # noqa: E402
import pathlib  # noqa: E402

DAY_TOPICS = {}  # day -> (topic, 5 quiz questions), for days whose module has TOPIC
for _file in sorted((pathlib.Path(__file__).parent / "static_sub").glob("day*.py")):
    _module = importlib.import_module(f"static_sub.{_file.stem}")
    SUBTOPICS[_module.DAY] = _module.SUBS
    if hasattr(_module, "TOPIC"):
        DAY_TOPICS[_module.DAY] = (_module.TOPIC, _module.QUIZ)
