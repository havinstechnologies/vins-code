from .helpers import S, T, W, F

DAY = 52  # Project: Student Records App (file handling practice task)

TOPIC = T(
    "Project: Student Records App",
    "Save and load student records as TXT, CSV and JSON; validate input; handle missing and broken files with exceptions",
    W("Build the Student Records app",
      "Put file handling together: one class keeps the records and saves them three ways: a readable TXT report, a CSV table for spreadsheets and a JSON file the app loads back. Bad input and missing files are handled, not crashed on.",
      ["Write <code>StudentRecords</code> with <code>add(name, course, marks)</code> raising <code>ValueError(f\"marks for {name} must be 0-100\")</code>",
       "Add <code>save_report</code> (TXT lines like <code>Riya (Python): 91</code>), <code>save_csv</code> (DictWriter) and <code>save_json</code>",
       "Add a <code>from_json(path)</code> classmethod that returns empty records when the file is missing",
       "Add Riya (Python, 91) and Rahul (SQL, 78); adding Asha with 120 prints <code>Error: marks for Asha must be 0-100</code>",
       "Save all three files, print the TXT report and <code>CSV rows: 2</code>",
       "Print <code>From JSON: ['Riya', 'Rahul']</code> and <code>Missing file: 0 students</code>"],
      ["Error: marks for Asha must be 0-100", "Riya (Python): 91", "Rahul (SQL): 78", "CSV rows: 2", "From JSON: ['Riya', 'Rahul']", "Missing file: 0 students"],
      r'''import csv
import json


class StudentRecords:
    def __init__(self):
        self.students = []

    def add(self, name, course, marks):
        if not 0 <= marks <= 100:
            raise ValueError(f"marks for {name} must be 0-100")
        self.students.append({"name": name, "course": course, "marks": marks})

    def save_report(self, path):
        with open(path, "w") as f:
            for s in self.students:
                f.write(f"{s['name']} ({s['course']}): {s['marks']}\n")

    def save_csv(self, path):
        with open(path, "w", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=["name", "course", "marks"])
            writer.writeheader()
            writer.writerows(self.students)

    def save_json(self, path):
        with open(path, "w") as f:
            json.dump(self.students, f, indent=2)

    @classmethod
    def from_json(cls, path):
        records = cls()
        try:
            with open(path) as f:
                records.students = json.load(f)
        except FileNotFoundError:
            pass
        return records


records = StudentRecords()
records.add("Riya", "Python", 91)
records.add("Rahul", "SQL", 78)
try:
    records.add("Asha", "FastAPI", 120)
except ValueError as e:
    print("Error:", e)
records.save_report("records.txt")
records.save_csv("records.csv")
records.save_json("records.json")
with open("records.txt") as f:
    print(f.read().strip())
with open("records.csv", newline="") as f:
    print("CSV rows:", len(list(csv.DictReader(f))))
print("From JSON:", [s["name"] for s in StudentRecords.from_json("records.json").students])
print("Missing file:", len(StudentRecords.from_json("nothing_here.json").students), "students")
''',
      "TXT is for people, CSV for spreadsheets, JSON for programs: the same data can serve all three."),
    F("Fix the records app",
      "This program has 3 mistakes. Fix them so it prints exactly the expected output.",
      ["End each report line with <code>\\n</code>, or both students land on one line.",
       "Opening a missing file raises <code>FileNotFoundError</code>.",
       "Dicts can't be compared, so give max a key: <code>max(data, key=lambda s: s[\"marks\"])</code>."],
      r'''import json

students = [{"name": "Riya", "marks": 91}, {"name": "Rahul", "marks": 78}]
with open("class.json", "w") as f:
    json.dump(students, f)

with open("class.json") as f:
    data = json.load(f)

with open("report.txt", "w") as f:
    for s in data:
        f.write(f"{s['name']}: {s['marks']}")
with open("report.txt") as f:
    print("Lines:", len(f.readlines()))

print("Average:", sum(s["marks"] for s in data) / len(data))
try:
    with open("backup_records.json") as f:
        json.load(f)
except FileExistsError:
    print("No backup yet")
print("Top:", max(data)["name"])
''',
      "Lines: 2\nAverage: 84.5\nNo backup yet\nTop: Riya",
      r'''import json

students = [{"name": "Riya", "marks": 91}, {"name": "Rahul", "marks": 78}]
with open("class.json", "w") as f:
    json.dump(students, f)

with open("class.json") as f:
    data = json.load(f)

with open("report.txt", "w") as f:
    for s in data:
        f.write(f"{s['name']}: {s['marks']}\n")
with open("report.txt") as f:
    print("Lines:", len(f.readlines()))

print("Average:", sum(s["marks"] for s in data) / len(data))
try:
    with open("backup_records.json") as f:
        json.load(f)
except FileNotFoundError:
    print("No backup yet")
print("Top:", max(data, key=lambda s: s["marks"])["name"])
''',
      "FileExistsError is for creating a file that already exists (mode \"x\"), not for a missing one.",
      mistakes=3),
)

QUIZ = [
    ("Which format is best for a report people will read?", ["TXT", "JSON", "Binary", "A .pyc file"], 0,
     "Plain, readable lines."),
    ("Which format opens directly in a spreadsheet?", ["CSV", "JSON", "TXT with no structure", "ZIP"], 0,
     "Rows and columns."),
    ("Which format keeps numbers, booleans and nesting when loaded back?", ["JSON", "CSV", "TXT", "All of them"], 0,
     "Types survive."),
    ("What should the app do when its data file is missing on first run?", ["Start with empty records", "Crash", "Delete Python", "Ask for a new computer"], 0,
     "Catch FileNotFoundError."),
    ("Where should the 0-100 marks check live?", ["In the method that adds a record", "In the report", "In the CSV file", "Nowhere"], 0,
     "Validate on the way in."),
]

SUBS = [
    S("Saving a text report",
      W("Write and read a report",
        "A TXT report is easy to read and easy to write: a title, one line per student and a footer. Reading it back means splitting each line yourself, which is why programs prefer CSV or JSON.",
        ["Write <code>STUDENT REPORT</code>, then <code>Riya | Python | 91</code> style lines for three students, then <code>Total students: 3</code> to <code>report.txt</code>",
         "Read the lines back and print the title and <code>Body lines: 3</code>",
         "Parse the body with <code>split(\" | \")</code> and <code>int()</code> and print <code>Parsed back: True</code> (equal to the original list)",
         "Print <code>Best: Riya</code> and the footer line"],
        ["STUDENT REPORT", "Body lines: 3", "Parsed back: True", "Best: Riya", "Total students: 3"],
        r'''students = [("Riya", "Python", 91), ("Rahul", "SQL", 78), ("Asha", "FastAPI", 85)]
with open("report.txt", "w") as f:
    f.write("STUDENT REPORT\n")
    for name, course, marks in students:
        f.write(f"{name} | {course} | {marks}\n")
    f.write(f"Total students: {len(students)}\n")

with open("report.txt") as f:
    lines = f.read().splitlines()
print(lines[0])
print("Body lines:", len(lines) - 2)
parsed = []
for line in lines[1:-1]:
    name, course, marks = line.split(" | ")
    parsed.append((name, course, int(marks)))
print("Parsed back:", parsed == students)
print("Best:", max(parsed, key=lambda s: s[2])[0])
print(lines[-1])
''',
        "Pick a separator that never appears inside the values, like \" | \"."),
      F("Fix the marks file",
        "Two mistakes. Fix them.",
        ["Adding Asha must keep the first two lines: open with <code>\"a\"</code>.",
         "The lines are separated by <code>\" | \"</code>, not a comma."],
        r'''with open("marks.txt", "w") as f:
    f.write("Riya | 91\n")
    f.write("Rahul | 78\n")
with open("marks.txt", "w") as f:
    f.write("Asha | 85\n")

total = 0
with open("marks.txt") as f:
    for line in f:
        name, marks = line.split(",")
        total += int(marks)
print("Total:", total)
''',
        "Total: 254",
        r'''with open("marks.txt", "w") as f:
    f.write("Riya | 91\n")
    f.write("Rahul | 78\n")
with open("marks.txt", "a") as f:
    f.write("Asha | 85\n")

total = 0
with open("marks.txt") as f:
    for line in f:
        name, marks = line.split(" | ")
        total += int(marks)
print("Total:", total)
''',
        "not enough values to unpack means split() didn't find the separator you expected."),
      [("Why is a TXT report hard for programs to load?", ["You must split and convert every line yourself", "Python can't read TXT", "It's binary", "It's encrypted"], 0, "No structure."),
       ("What does <code>lines[1:-1]</code> skip?", ["The first and last lines", "Only the first line", "Only the last line", "Nothing"], 0, "Title and footer."),
       ("What does <code>\"Riya | 91\".split(\" | \")</code> give?", ["['Riya', '91']", "['Riya', ' 91']", "['Riya | 91']", "('Riya', 91)"], 0, "Split on the separator."),
       ("Does <code>int(\" 91\\n\")</code> work?", ["Yes, int ignores surrounding whitespace", "No, ValueError", "It gives 0", "It gives \" 91\""], 0, "Spaces are fine."),
       ("Why write a footer like <code>Total students: 3</code>?", ["It summarises the report for readers", "Python needs it", "To close the file", "It's required"], 0, "Readable."),
       ("Which separator is risky if names can contain it?", ["A comma", "\" | \"", "A tab", "\" ; \""], 0, "Commas appear in addresses."),
       ("What does <code>len(lines) - 2</code> count here?", ["The student lines", "All lines", "Characters", "Students times 2"], 0, "Minus title and footer."),
       ("What does mode \"a\" do on the second open?", ["Keeps the existing lines and adds new ones", "Erases the file", "Reads only", "Fails"], 0, "Append."),
       ("Which tuple comparison makes <code>parsed == students</code> True?", ["Each tuple has the same values and types", "Same length only", "Same first item only", "Always True"], 0, "91 must be int."),
       ("What does <code>max(rows, key=lambda r: r[2])</code> compare?", ["The third value of each row", "The whole row", "The names", "The first value"], 0, "Marks.")]),

    S("Saving and loading CSV records",
      W("Append rows to a CSV",
        "For a growing class list, append each new student to the CSV. Write the header only when the file is new, and convert the columns back to numbers when loading.",
        ["Write <code>append_student(path, student)</code> that opens with <code>\"a\"</code> and writes the header only if the file didn't exist (<code>os.path.exists</code>)",
         "Write <code>load_students(path)</code> returning dicts with <code>roll</code> and <code>marks</code> as ints",
         "Delete any old <code>class.csv</code>, then append Riya (1, 91), Rahul (2, 78) and Asha (3, 85)",
         "Print <code>Header lines: 1</code> and <code>Loaded: {'roll': 1, 'name': 'Riya', 'marks': 91}</code>",
         "Print <code>Above 80: ['Riya', 'Asha']</code> and <code>Average: 84.67</code>"],
        ["Header lines: 1", "Loaded: {'roll': 1, 'name': 'Riya', 'marks': 91}", "Above 80: ['Riya', 'Asha']", "Average: 84.67"],
        r'''import csv
import os

FIELDS = ["roll", "name", "marks"]


def append_student(path, student):
    new_file = not os.path.exists(path)
    with open(path, "a", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=FIELDS)
        if new_file:
            writer.writeheader()
        writer.writerow(student)


def load_students(path):
    with open(path, newline="") as f:
        return [{"roll": int(r["roll"]), "name": r["name"], "marks": int(r["marks"])} for r in csv.DictReader(f)]


if os.path.exists("class.csv"):
    os.remove("class.csv")
for roll, name, marks in [(1, "Riya", 91), (2, "Rahul", 78), (3, "Asha", 85)]:
    append_student("class.csv", {"roll": roll, "name": name, "marks": marks})
with open("class.csv") as f:
    print("Header lines:", f.read().count("roll,name,marks"))
students = load_students("class.csv")
print("Loaded:", students[0])
print("Above 80:", [s["name"] for s in students if s["marks"] > 80])
print("Average:", round(sum(s["marks"] for s in students) / len(students), 2))
''',
        "Check whether the file exists before opening it: opening with \"a\" creates it."),
      F("Fix the grade filter",
        "Two mistakes. Fix them.",
        ["DictReader keys match the header exactly: <code>r[\"grade\"]</code>.",
         "The list is called <code>rows</code>."],
        r'''import csv

with open("grades.csv", "w", newline="") as f:
    writer = csv.writer(f)
    writer.writerow(["name", "grade"])
    writer.writerows([["Riya", "A"], ["Rahul", "B"], ["Asha", "A"]])

with open("grades.csv", newline="") as f:
    rows = list(csv.DictReader(f))
print("A grades:", [r["name"] for r in rows if r["Grade"] == "A"])
print("Count:", len(row))
''',
        "A grades: ['Riya', 'Asha']\nCount: 3",
        r'''import csv

with open("grades.csv", "w", newline="") as f:
    writer = csv.writer(f)
    writer.writerow(["name", "grade"])
    writer.writerows([["Riya", "A"], ["Rahul", "B"], ["Asha", "A"]])

with open("grades.csv", newline="") as f:
    rows = list(csv.DictReader(f))
print("A grades:", [r["name"] for r in rows if r["grade"] == "A"])
print("Count:", len(rows))
''',
        "A KeyError from DictReader usually means a header spelt differently, often in case."),
      [("Why write the header only for a new file?", ["Appending it again would add a header row in the middle", "Headers are optional", "It's faster", "CSV forbids headers"], 0, "One header."),
       ("What does opening a missing file with \"a\" do?", ["Creates it", "Raises an error", "Reads it", "Nothing"], 0, "So check first."),
       ("Why convert roll and marks when loading?", ["CSV values are strings", "JSON needs it", "To sort names", "It's not needed"], 0, "int()."),
       ("What does <code>round(254 / 3, 2)</code> give?", ["84.67", "84.66", "84.7", "85"], 0, "84.666..."),
       ("What does <code>text.count(\"roll,name,marks\")</code> check?", ["How many header lines are in the file", "The number of rows", "Column widths", "Nothing"], 0, "Should be 1."),
       ("Why delete the old file at the start of the demo?", ["So re-running gives the same result", "CSV needs it", "To save memory", "It's required"], 0, "Repeatable."),
       ("What does DictWriter write for <code>{\"roll\": 1}</code> if name and marks are missing?", ["1 followed by empty values", "An error", "Nothing", "None, None"], 0, "restval=\"\"."),
       ("Which is faster for adding one row: append or rewrite?", ["Append", "Rewrite", "Same always", "Neither works"], 0, "No need to reload."),
       ("Which check finds students above 80?", ["s[\"marks\"] > 80 after converting to int", "s[\"marks\"] > \"80\"", "len(s) > 80", "s > 80"], 0, "Compare numbers."),
       ("Are DictReader keys case-sensitive?", ["Yes", "No", "Only the first", "Only in Excel"], 0, "\"Grade\" isn't \"grade\".")]),

    S("Saving and loading JSON records",
      W("Save objects as JSON",
        "json can't save your own objects directly. Give the class a to_dict() method for saving and a from_dict() classmethod for loading, and objects survive a round trip.",
        ["Write <code>Student(roll, name, marks)</code> where marks is a dict, with <code>to_dict()</code>, a <code>from_dict(data)</code> classmethod and a <code>__repr__</code>",
         "Print <code>Direct dump: Object of type Student is not JSON serializable</code> when dumping a Student directly",
         "Save two students to <code>students_obj.json</code> using <code>to_dict()</code>, then load them back with <code>from_dict</code>",
         "Print the loaded list, <code>Riya SQL: 84</code> and <code>Type: Student</code>"],
        ["Direct dump: Object of type Student is not JSON serializable", "[Student(1, 'Riya', {'Python': 91, 'SQL': 84}), Student(2, 'Rahul', {'Python': 67})]",
         "Riya SQL: 84", "Type: Student"],
        r'''import json


class Student:
    def __init__(self, roll, name, marks):
        self.roll = roll
        self.name = name
        self.marks = marks

    def to_dict(self):
        return {"roll": self.roll, "name": self.name, "marks": self.marks}

    @classmethod
    def from_dict(cls, data):
        return cls(data["roll"], data["name"], data["marks"])

    def __repr__(self):
        return f"Student({self.roll}, {self.name!r}, {self.marks})"


students = [Student(1, "Riya", {"Python": 91, "SQL": 84}), Student(2, "Rahul", {"Python": 67})]
try:
    json.dumps(students[0])
except TypeError as e:
    print("Direct dump:", e)
with open("students_obj.json", "w") as f:
    json.dump([s.to_dict() for s in students], f)
with open("students_obj.json") as f:
    loaded = [Student.from_dict(d) for d in json.load(f)]
print(loaded)
print("Riya SQL:", loaded[0].marks["SQL"])
print("Type:", type(loaded[0]).__name__)
''',
        "to_dict/from_dict is the same idea FastAPI's models use to turn objects into JSON and back."),
      F("Fix the book store",
        "Two mistakes. Fix them.",
        ["Save dicts, not objects: <code>json.dump([b.to_dict() for b in books], f)</code>.",
         "Build each Book from the dict's values: <code>Book(d[\"title\"], d[\"pages\"])</code>."],
        r'''import json


class Book:
    def __init__(self, title, pages):
        self.title = title
        self.pages = pages

    def to_dict(self):
        return {"title": self.title, "pages": self.pages}


books = [Book("Python", 320), Book("SQL", 210)]
with open("books.json", "w") as f:
    json.dump(books, f)
with open("books.json") as f:
    data = json.load(f)
loaded = [Book(d) for d in data]
print("Titles:", [b.title for b in loaded])
print("Pages:", sum(b.pages for b in loaded))
''',
        "Titles: ['Python', 'SQL']\nPages: 530",
        r'''import json


class Book:
    def __init__(self, title, pages):
        self.title = title
        self.pages = pages

    def to_dict(self):
        return {"title": self.title, "pages": self.pages}


books = [Book("Python", 320), Book("SQL", 210)]
with open("books.json", "w") as f:
    json.dump([b.to_dict() for b in books], f)
with open("books.json") as f:
    data = json.load(f)
loaded = [Book(d["title"], d["pages"]) for d in data]
print("Titles:", [b.title for b in loaded])
print("Pages:", sum(b.pages for b in loaded))
''',
        "Book(**d) also works when the dict keys match the parameter names."),
      [("Can json.dump save your own class objects directly?", ["No, TypeError: not JSON serializable", "Yes", "Only with indent", "Only small ones"], 0, "Convert to dicts."),
       ("What does <code>to_dict()</code> return?", ["A plain dict of the object's data", "A JSON string", "A file", "The class"], 0, "JSON-friendly."),
       ("Why is <code>from_dict</code> a classmethod?", ["It builds a new object, so it needs the class, not an instance", "It's faster", "JSON requires it", "To hide it"], 0, "An alternative constructor."),
       ("What does <code>Book(**{\"title\": \"SQL\", \"pages\": 210})</code> do?", ["Passes the dict items as keyword arguments", "Raises an error", "Passes one dict", "Ignores the dict"], 0, "Unpacking."),
       ("What type does json.load give back for each saved student?", ["dict", "Student", "str", "tuple"], 0, "Rebuild with from_dict."),
       ("What does <code>{self.name!r}</code> in an f-string do?", ["Uses repr(), adding quotes around strings", "Reverses the name", "Removes spaces", "Prints raw bytes"], 0, "'Riya'."),
       ("Which nested values can stay inside to_dict?", ["Dicts, lists, strings, numbers, booleans, None", "Sets", "Objects", "Functions"], 0, "JSON types."),
       ("What's a good name for turning objects into a storable form?", ["Serialization", "Compilation", "Encryption", "Indentation"], 0, "And deserialization back."),
       ("What does <code>Book(d)</code> do when Book needs title and pages?", ["TypeError: missing an argument", "Works", "Uses defaults", "Creates two books"], 0, "Two arguments needed."),
       ("Why keep marks as a dict inside Student?", ["Subject names map naturally to scores and save cleanly as a JSON object", "JSON needs it", "Lists can't hold numbers", "No reason"], 0, "{\"Python\": 91}.")]),

    S("Exception handling in the app",
      W("Report problems clearly",
        "A custom exception class turns many low-level failures (missing file, broken JSON, wrong shape) into one clear error type the rest of the app can catch. else runs on success, finally always runs.",
        ["Write <code>class RecordError(Exception)</code>",
         "Write <code>load_records(path)</code> raising <code>RecordError</code> with <code>PATH not found</code>, <code>PATH is not valid JSON</code> or <code>PATH should hold a list</code>",
         "Create <code>good.json</code> (a list), <code>bad.json</code> (broken text) and <code>dict.json</code> (an object)",
         "For good.json, missing.json, bad.json and dict.json print <code>OK: 1 record(s) in good.json</code> or <code>Problem: ...</code> using try/except/else",
         "Count each path in <code>finally</code> and print <code>Checked: 4</code>"],
        ["OK: 1 record(s) in good.json", "Problem: missing.json not found", "Problem: bad.json is not valid JSON", "Problem: dict.json should hold a list", "Checked: 4"],
        r'''import json


class RecordError(Exception):
    pass


def load_records(path):
    try:
        with open(path) as f:
            data = json.load(f)
    except FileNotFoundError:
        raise RecordError(f"{path} not found")
    except json.JSONDecodeError:
        raise RecordError(f"{path} is not valid JSON")
    if not isinstance(data, list):
        raise RecordError(f"{path} should hold a list")
    return data


with open("good.json", "w") as f:
    json.dump([{"name": "Riya"}], f)
with open("bad.json", "w") as f:
    f.write("[{oops")
with open("dict.json", "w") as f:
    json.dump({"name": "Riya"}, f)

checked = 0
for path in ["good.json", "missing.json", "bad.json", "dict.json"]:
    try:
        records = load_records(path)
    except RecordError as e:
        print("Problem:", e)
    else:
        print("OK:", len(records), "record(s) in", path)
    finally:
        checked += 1
print("Checked:", checked)
''',
        "Callers only need except RecordError: they don't have to know about every file or JSON error."),
      F("Fix the marks check",
        "Two mistakes. Fix them.",
        ["Custom exceptions must inherit from Exception: <code>class MarksError(Exception)</code>.",
         "Put the specific <code>except MarksError</code> before the general <code>except Exception</code>."],
        r'''class MarksError:
    pass


def check(marks):
    if not 0 <= marks <= 100:
        raise MarksError(f"{marks} is out of range")
    return marks


for value in [85, 120]:
    try:
        print("OK:", check(value))
    except Exception:
        print("Something went wrong")
    except MarksError as e:
        print("Marks error:", e)
''',
        "OK: 85\nMarks error: 120 is out of range",
        r'''class MarksError(Exception):
    pass


def check(marks):
    if not 0 <= marks <= 100:
        raise MarksError(f"{marks} is out of range")
    return marks


for value in [85, 120]:
    try:
        print("OK:", check(value))
    except MarksError as e:
        print("Marks error:", e)
    except Exception:
        print("Something went wrong")
''',
        "Python tries except clauses top to bottom and uses the first match, so list specific errors first."),
      [("How do you create your own exception type?", ["class MyError(Exception): pass", "def MyError(): pass", "raise MyError", "import MyError"], 0, "Inherit from Exception."),
       ("Why wrap low-level errors in one custom error?", ["Callers catch one clear type", "It's faster", "Python requires it", "To hide all errors"], 0, "A clean boundary."),
       ("What happens if you raise a class that doesn't inherit from BaseException?", ["TypeError: exceptions must derive from BaseException", "It works", "SyntaxError", "Nothing"], 0, "Inherit."),
       ("In which order are except clauses checked?", ["Top to bottom; the first match wins", "Most specific first automatically", "Random", "Bottom to top"], 0, "Order matters."),
       ("When does the else block of a try run?", ["Only when no exception happened", "Always", "Only on errors", "Never"], 0, "Success path."),
       ("Why count in finally?", ["It runs whether the load worked or not", "It's faster", "else can't count", "It's required"], 0, "Always runs."),
       ("What does <code>raise RecordError(...) from e</code> add?", ["Keeps the original error as the cause in the traceback", "Hides the original", "Raises two errors", "Nothing"], 0, "Exception chaining."),
       ("What does <code>str(e)</code> give for <code>RecordError(\"x not found\")</code>?", ["x not found", "RecordError", "RecordError('x not found')", "None"], 0, "The message."),
       ("Should you catch Exception everywhere?", ["No, catch the errors you expect and can handle", "Yes always", "Only in loops", "Only in classes"], 0, "Hidden bugs otherwise."),
       ("Which check catches JSON that's valid but the wrong shape?", ["isinstance(data, list)", "json.loads", "open()", "len(path)"], 0, "Validate types.")]),

    S("Choosing TXT, CSV or JSON",
      W("One save function, three formats",
        "A save() function can pick the format from the file extension. Loading the files back shows the difference: TXT gives raw text, CSV gives strings in columns, JSON gives the original types.",
        ["Write <code>save(path, rows)</code> that uses <code>os.path.splitext</code> and raises <code>ValueError(f\"unsupported format {ext}\")</code> for anything other than .txt, .csv or .json, before opening the file",
         "Save two students to s.txt, s.csv, s.json and s.xml, printing <code>Saved s.txt</code> and so on, or <code>Error: unsupported format .xml</code>",
         "Print <code>TXT gives: Riya scored 91</code>",
         "Print <code>CSV gives: {'name': 'Riya', 'marks': '91'}</code> (marks is a string)",
         "Print <code>JSON gives: {'name': 'Riya', 'marks': 91}</code> (marks is a number)"],
        ["Saved s.txt", "Saved s.csv", "Saved s.json", "Error: unsupported format .xml", "TXT gives: Riya scored 91", "CSV gives: {'name': 'Riya', 'marks': '91'}",
         "JSON gives: {'name': 'Riya', 'marks': 91}"],
        r'''import csv
import json
import os


def save(path, rows):
    ext = os.path.splitext(path)[1]
    if ext not in (".txt", ".csv", ".json"):
        raise ValueError(f"unsupported format {ext}")
    with open(path, "w", newline="") as f:
        if ext == ".txt":
            for r in rows:
                f.write(f"{r['name']} scored {r['marks']}\n")
        elif ext == ".csv":
            writer = csv.DictWriter(f, fieldnames=["name", "marks"])
            writer.writeheader()
            writer.writerows(rows)
        else:
            json.dump(rows, f)


students = [{"name": "Riya", "marks": 91}, {"name": "Rahul", "marks": 78}]
for path in ["s.txt", "s.csv", "s.json", "s.xml"]:
    try:
        save(path, students)
        print("Saved", path)
    except ValueError as e:
        print("Error:", e)

with open("s.txt") as f:
    print("TXT gives:", f.readline().strip())
with open("s.csv", newline="") as f:
    print("CSV gives:", next(csv.DictReader(f)))
with open("s.json") as f:
    print("JSON gives:", json.load(f)[0])
''',
        "Validate before opening: open(path, \"w\") would create an empty s.xml even though saving fails."),
      F("Fix the file type checker",
        "Three mistakes. Fix them.",
        ["<code>splitext</code> returns (name, extension): use index <code>[1]</code>.",
         "Compare extensions in lower case: <code>ext.lower()</code>.",
         "Unknown extensions need a default: <code>kinds.get(..., \"unknown\")</code>."],
        r'''import os


def file_type(path):
    ext = os.path.splitext(path)[0]
    kinds = {".txt": "text", ".csv": "table", ".json": "data"}
    return kinds[ext]


for p in ["report.txt", "marks.CSV", "app.json", "photo.png"]:
    print(p, "->", file_type(p))
''',
        "report.txt -> text\nmarks.CSV -> table\napp.json -> data\nphoto.png -> unknown",
        r'''import os


def file_type(path):
    ext = os.path.splitext(path)[1]
    kinds = {".txt": "text", ".csv": "table", ".json": "data"}
    return kinds.get(ext.lower(), "unknown")


for p in ["report.txt", "marks.CSV", "app.json", "photo.png"]:
    print(p, "->", file_type(p))
''',
        "os.path.splitext(\"marks.CSV\") gives ('marks', '.CSV'), dot included."),
      [("What does <code>os.path.splitext(\"a.json\")</code> return?", ["('a', '.json')", "('a', 'json')", "['a', 'json']", "'.json'"], 0, "Name and extension."),
       ("Which format keeps 91 as a number when loaded?", ["JSON", "CSV", "TXT", "None of them"], 0, "Types survive."),
       ("What does CSV give back for 91?", ["'91' (a string)", "91 (an int)", "91.0", "None"], 0, "Convert it."),
       ("Which format suits nested data like marks per subject?", ["JSON", "CSV", "TXT", "All equally"], 0, "Objects and arrays."),
       ("Which format suits a big flat table for Excel?", ["CSV", "JSON", "TXT", "XML only"], 0, "Rows and columns."),
       ("Why check the extension before opening the file?", ["Opening with \"w\" would create an empty file even on failure", "It's faster", "open needs it", "No reason"], 0, "No junk files."),
       ("Why lower-case the extension?", ["So .CSV and .csv are treated the same", "Python requires it", "To sort files", "It's shorter"], 0, "Case-insensitive."),
       ("Is <code>newline=\"\"</code> harmful for TXT or JSON files?", ["No, it just turns off newline translation", "Yes, it breaks them", "It deletes lines", "It's required"], 0, "Safe."),
       ("Which format is easiest for a person to skim?", ["A TXT report", "Compact JSON", "Binary", "A pickle file"], 0, "Plain text."),
       ("What does <code>next(csv.DictReader(f))</code> give?", ["The first data row as a dict", "The header list", "All rows", "None"], 0, "One row.")]),
]
