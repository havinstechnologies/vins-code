from .helpers import S, T, W, F

DAY = 48  # Project: Student Management System (OOP practice task)

TOPIC = T(
    "Project: Student Management System",
    "Student, Course and Marks classes, a system class that adds students and courses, assigns marks, calculates results and prints reports",
    W("Build the Student Management System",
      "Put the week's OOP together: small classes that each do one job, and a School class that connects them. Marks checks scores against the course's maximum; School works out each student's result.",
      ["Write <code>Student(sid, name)</code>, <code>Course(code, title, max_marks=100)</code> and <code>Marks(student, course, score)</code>; Marks raises <code>ValueError(f\"{score} is not between 0 and {max_marks}\")</code> and has a <code>percent</code> property",
       "Write <code>School</code> with <code>add_student</code>, <code>add_course</code> and <code>assign(sid, code, score)</code>",
       "<code>result(sid)</code> returns <code>Riya: 2 courses, 90.0% PASS</code>: the average percent (1 place) and PASS only if every percent is at least 40",
       "Add Riya (1) and Rahul (2), Python (PY, out of 100) and Databases (DB, out of 50); assign Riya 88 and 46, Rahul 72 and 18",
       "Assign Rahul 55 in DB and print <code>Error: 55 is not between 0 and 50</code>",
       "Print both results (<code>Rahul: 2 courses, 54.0% FAIL</code>) and <code>Courses: ['Python', 'Databases']</code>"],
      ["Error: 55 is not between 0 and 50", "Riya: 2 courses, 90.0% PASS", "Rahul: 2 courses, 54.0% FAIL", "Courses: ['Python', 'Databases']"],
      r'''class Student:
    def __init__(self, sid, name):
        self.sid = sid
        self.name = name


class Course:
    def __init__(self, code, title, max_marks=100):
        self.code = code
        self.title = title
        self.max_marks = max_marks


class Marks:
    def __init__(self, student, course, score):
        if not 0 <= score <= course.max_marks:
            raise ValueError(f"{score} is not between 0 and {course.max_marks}")
        self.student = student
        self.course = course
        self.score = score

    @property
    def percent(self):
        return self.score * 100 / self.course.max_marks


class School:
    def __init__(self):
        self.students = {}
        self.courses = {}
        self.marks = []

    def add_student(self, sid, name):
        self.students[sid] = Student(sid, name)

    def add_course(self, code, title, max_marks=100):
        self.courses[code] = Course(code, title, max_marks)

    def assign(self, sid, code, score):
        self.marks.append(Marks(self.students[sid], self.courses[code], score))

    def result(self, sid):
        mine = [m for m in self.marks if m.student.sid == sid]
        average = round(sum(m.percent for m in mine) / len(mine), 1)
        status = "PASS" if all(m.percent >= 40 for m in mine) else "FAIL"
        return f"{self.students[sid].name}: {len(mine)} courses, {average}% {status}"


school = School()
for sid, name in [(1, "Riya"), (2, "Rahul")]:
    school.add_student(sid, name)
school.add_course("PY", "Python")
school.add_course("DB", "Databases", 50)
school.assign(1, "PY", 88)
school.assign(1, "DB", 46)
school.assign(2, "PY", 72)
school.assign(2, "DB", 18)
try:
    school.assign(2, "DB", 55)
except ValueError as e:
    print("Error:", e)
print(school.result(1))
print(school.result(2))
print("Courses:", [c.title for c in school.courses.values()])
''',
      "Percentages make marks from courses with different maximums comparable: 46 out of 50 is 92%."),
    F("Fix the school system",
      "This program has 3 mistakes. Fix them so it prints exactly the expected output.",
      ["Add Rahul to the school, not Riya twice.",
       "Rank by the average itself: <code>key=lambda s: s.average()</code>.",
       "Call the method: <code>rahul.average()</code>."],
      r'''class Student:
    def __init__(self, name):
        self.name = name
        self.marks = {}

    def add_mark(self, course, score):
        self.marks[course] = score

    def average(self):
        return sum(self.marks.values()) / len(self.marks)


class School:
    def __init__(self):
        self.students = []

    def add(self, student):
        self.students.append(student)

    def topper(self):
        return max(self.students, key=lambda s: s.average)


school = School()
riya = Student("Riya")
riya.add_mark("Python", 90)
riya.add_mark("SQL", 80)
rahul = Student("Rahul")
rahul.add_mark("Python", 95)
rahul.add_mark("SQL", 85)
school.add(riya)
school.add(riya)
print("Students:", len(school.students))
print("Topper:", school.topper().name)
print("Rahul average:", rahul.average)
''',
      "Students: 2\nTopper: Rahul\nRahul average: 90.0",
      r'''class Student:
    def __init__(self, name):
        self.name = name
        self.marks = {}

    def add_mark(self, course, score):
        self.marks[course] = score

    def average(self):
        return sum(self.marks.values()) / len(self.marks)


class School:
    def __init__(self):
        self.students = []

    def add(self, student):
        self.students.append(student)

    def topper(self):
        return max(self.students, key=lambda s: s.average())


school = School()
riya = Student("Riya")
riya.add_mark("Python", 90)
riya.add_mark("SQL", 80)
rahul = Student("Rahul")
rahul.add_mark("Python", 95)
rahul.add_mark("SQL", 85)
school.add(riya)
school.add(rahul)
print("Students:", len(school.students))
print("Topper:", school.topper().name)
print("Rahul average:", rahul.average())
''',
      "Comparing bound methods raises TypeError; call the method inside the key function.",
      mistakes=3),
)

QUIZ = [
    ("Why split the system into Student, Course and Marks classes?", ["Each class has one clear job", "Python needs three classes", "It runs faster", "To avoid functions"], 0,
     "Small, focused classes."),
    ("Which class should check that a score fits the course's maximum?", ["Marks, when it's created", "Student", "print()", "Nobody"], 0,
     "Validate where the data enters."),
    ("Why store students in a dict keyed by id?", ["Fast lookup by id and no duplicate ids", "Dicts are sorted", "Lists can't hold objects", "To save memory"], 0,
     "students[sid]."),
    ("What is 46 out of 50 as a percentage?", ["92%", "46%", "96%", "86%"], 0,
     "46 × 100 / 50."),
    ("Which class connects students, courses and marks?", ["The School (system) class", "Student", "Course", "Marks"], 0,
     "It manages the others."),
]

SUBS = [
    S("The Student class",
      W("Model a student",
        "Start the project with a Student class that cleans its data on the way in: tidy the name, lower-case the email and reject an email without @. Two students with the same id are the same student.",
        ["Write <code>Student(student_id, name, email)</code> raising <code>ValueError(f\"invalid email {email}\")</code> when there's no <code>@</code>",
         "Store the name stripped and in title case, and the email in lower case",
         "<code>__repr__</code> returns <code>Student(1, 'Riya Sharma')</code>; <code>__eq__</code> compares ids",
         "Create <code>Student(1, \" riya sharma \", \"Riya@CodeInit.site\")</code> and Rahul (2); print it and <code>Email: riya@codeinit.site</code>",
         "Print <code>Same id: True</code> against another student with id 1, <code>Error: invalid email asha-at-mail</code>, and the list <code>[Student(1, 'Riya Sharma'), Student(2, 'Rahul')]</code>"],
        ["Student(1, 'Riya Sharma')", "Email: riya@codeinit.site", "Same id: True", "Error: invalid email asha-at-mail", "[Student(1, 'Riya Sharma'), Student(2, 'Rahul')]"],
        r'''class Student:
    def __init__(self, student_id, name, email):
        if "@" not in email:
            raise ValueError(f"invalid email {email}")
        self.student_id = student_id
        self.name = name.strip().title()
        self.email = email.lower()

    def __repr__(self):
        return f"Student({self.student_id}, {self.name!r})"

    def __eq__(self, other):
        return self.student_id == other.student_id


s1 = Student(1, " riya sharma ", "Riya@CodeInit.site")
s2 = Student(2, "rahul", "rahul@codeinit.site")
print(s1)
print("Email:", s1.email)
print("Same id:", s1 == Student(1, "Someone", "x@y.z"))
try:
    Student(3, "Asha", "asha-at-mail")
except ValueError as e:
    print("Error:", e)
print([s1, s2])
''',
        "Cleaning data in the constructor means the rest of the system never sees messy names or emails."),
      F("Fix the enrolments",
        "Two mistakes. Fix them.",
        ["Each student needs their own list: create <code>self.courses = []</code> in <code>__init__</code>, not in the class body.",
         "Don't add a course twice: check <code>if course not in self.courses</code>."],
        r'''class Student:
    courses = []

    def __init__(self, student_id, name):
        self.student_id = student_id
        self.name = name

    def enroll(self, course):
        self.courses.append(course)

    def __str__(self):
        return f"{self.name}: {', '.join(self.courses)}"


riya = Student(1, "Riya")
rahul = Student(2, "Rahul")
riya.enroll("Python")
riya.enroll("SQL")
riya.enroll("Python")
rahul.enroll("FastAPI")
print(riya)
print(rahul)
''',
        "Riya: Python, SQL\nRahul: FastAPI",
        r'''class Student:
    def __init__(self, student_id, name):
        self.student_id = student_id
        self.name = name
        self.courses = []

    def enroll(self, course):
        if course not in self.courses:
            self.courses.append(course)

    def __str__(self):
        return f"{self.name}: {', '.join(self.courses)}"


riya = Student(1, "Riya")
rahul = Student(2, "Rahul")
riya.enroll("Python")
riya.enroll("SQL")
riya.enroll("Python")
rahul.enroll("FastAPI")
print(riya)
print(rahul)
''',
        "If one student's change shows up on another, look for a list defined at class level."),
      [("What should identify a student uniquely?", ["A student id", "Their name", "Their age", "Their marks"], 0, "Names can repeat."),
       ("Why lower-case emails when storing them?", ["Emails are case-insensitive, so it avoids duplicates", "It's required by Python", "It saves space", "To hide them"], 0, "Riya@X and riya@x are the same."),
       ("What does <code>\" riya sharma \".strip().title()</code> give?", ["Riya Sharma", " Riya Sharma ", "RIYA SHARMA", "riya sharma"], 0, "Trim, then capitalise words."),
       ("What does <code>__eq__</code> comparing ids give you?", ["Two objects for the same student compare equal", "Faster code", "Sorting", "Printing"], 0, "Identity by id."),
       ("Which error fits a malformed email?", ["ValueError", "TypeError", "KeyError", "IndexError"], 0, "Bad value."),
       ("Where should a student's course list be created?", ["In __init__", "In the class body", "As a global", "In __repr__"], 0, "One list per student."),
       ("What does <code>\", \".join([\"Python\", \"SQL\"])</code> give?", ["Python, SQL", "PythonSQL", "['Python', 'SQL']", "Python,SQL"], 0, "Joins with a comma and space."),
       ("What does a good <code>__repr__</code> help with?", ["Debugging: lists of students print clearly", "Saving to files", "Speed", "Security"], 0, "Readable output."),
       ("Is checking for @ enough to validate an email?", ["No, it's only a basic check", "Yes, completely", "It's not needed", "Only for Gmail"], 0, "Real apps send a confirmation."),
       ("What does <code>if course not in self.courses</code> prevent?", ["Duplicate enrolments", "All enrolments", "Errors in names", "Sorting"], 0, "Each course once.")]),

    S("The Course class",
      W("Model a course with seats",
        "A Course knows its code, title and capacity and keeps its own class list. enroll() enforces the rules (no duplicates, no overbooking) and returns a message either way.",
        ["Write <code>Course(code, title, capacity)</code> storing the code in upper case and an empty <code>students</code> list",
         "<code>enroll(name)</code> returns <code>Riya already in PY101</code>, <code>PY101 is full</code> or <code>Riya joined PY101</code>",
         "Add a <code>seats_left</code> property",
         "For <code>Course(\"py101\", \"Python Basics\", 2)</code> enroll Riya, Rahul, Riya and Asha, printing each message",
         "Print <code>Seats left: 0</code> and <code>Class list: ['Rahul', 'Riya']</code>"],
        ["Riya joined PY101", "Rahul joined PY101", "Riya already in PY101", "PY101 is full", "Seats left: 0", "Class list: ['Rahul', 'Riya']"],
        r'''class Course:
    def __init__(self, code, title, capacity):
        self.code = code.upper()
        self.title = title
        self.capacity = capacity
        self.students = []

    def enroll(self, name):
        if name in self.students:
            return f"{name} already in {self.code}"
        if len(self.students) >= self.capacity:
            return f"{self.code} is full"
        self.students.append(name)
        return f"{name} joined {self.code}"

    @property
    def seats_left(self):
        return self.capacity - len(self.students)


py = Course("py101", "Python Basics", 2)
for name in ["Riya", "Rahul", "Riya", "Asha"]:
    print(py.enroll(name))
print("Seats left:", py.seats_left)
print("Class list:", sorted(py.students))
''',
        "Check the duplicate first: Riya trying again should hear she's already in, not that the course is full."),
      F("Fix the course marks",
        "Two mistakes. Fix them.",
        ["A percentage multiplies by 100: <code>score / self.max_marks * 100</code>.",
         "Read the maximum through self: <code>self.max_marks</code>."],
        r'''class Course:
    def __init__(self, code, max_marks):
        self.code = code
        self.max_marks = max_marks

    def percent(self, score):
        return round(score / self.max_marks * 10)

    def check(self, score):
        if score < 0 or score > max_marks:
            raise ValueError(f"score must be 0-{self.max_marks}")
        return score


sql = Course("SQL201", 50)
print("Percent:", sql.percent(42))
try:
    sql.check(60)
except ValueError as e:
    print("Error:", e)
print("Percent:", sql.percent(sql.check(25)))
''',
        "Percent: 84\nError: score must be 0-50\nPercent: 50",
        r'''class Course:
    def __init__(self, code, max_marks):
        self.code = code
        self.max_marks = max_marks

    def percent(self, score):
        return round(score / self.max_marks * 100)

    def check(self, score):
        if score < 0 or score > self.max_marks:
            raise ValueError(f"score must be 0-{self.max_marks}")
        return score


sql = Course("SQL201", 50)
print("Percent:", sql.percent(42))
try:
    sql.check(60)
except ValueError as e:
    print("Error:", e)
print("Percent:", sql.percent(sql.check(25)))
''',
        "NameError: name 'max_marks' is not defined inside a method usually means a missing self."),
      [("Why store the course code in upper case?", ["So py101 and PY101 are treated the same", "Python requires it", "It's faster", "To hide it"], 0, "Consistent keys."),
       ("What should <code>enroll</code> do when the course is full?", ["Refuse and say so", "Add anyway", "Crash", "Remove someone"], 0, "Enforce capacity."),
       ("What does a <code>seats_left</code> property avoid?", ["Keeping a separate counter that can go out of date", "Using lists", "Using methods", "Printing"], 0, "Computed from the list."),
       ("Which check should come first in enroll?", ["Already enrolled", "Course full", "Name length", "Nothing"], 0, "Gives the most useful message."),
       ("What does <code>sorted([\"Riya\", \"Rahul\"])</code> return?", ["['Rahul', 'Riya']", "['Riya', 'Rahul']", "A tuple", "An error"], 0, "Alphabetical."),
       ("What does <code>round(42 / 50 * 100)</code> give?", ["84", "84.0", "8", "0.84"], 0, "round() with no places gives an int."),
       ("Which data structure fits a course's class list?", ["A list (or set) of student ids", "A single string", "An int", "A float"], 0, "Many students."),
       ("Why return messages instead of printing them in enroll?", ["The caller decides how to show them", "Printing is banned", "It's faster", "Methods can't print"], 0, "Reusable."),
       ("What does <code>len(self.students) &gt;= self.capacity</code> mean?", ["The course is full", "The course is empty", "A seat is free", "Nothing"], 0, "No seats left."),
       ("What does <code>\"py101\".upper()</code> return?", ["PY101", "Py101", "py101", "PY 101"], 0, "Upper case.")]),

    S("The Marks class",
      W("Turn scores into results",
        "A Marks object links a student and a course to a score. Properties work out the percentage, the grade and pass or fail from that one score, so they always agree.",
        ["Write <code>Marks(student, course, score, max_marks=100)</code> raising <code>ValueError(\"score out of range\")</code> for scores outside 0 to max_marks",
         "Add properties: <code>percent</code> (1 decimal place), <code>grade</code> from <code>[(90, \"A+\"), (80, \"A\"), (70, \"B\"), (60, \"C\"), (40, \"D\")]</code> or F, and <code>passed</code> (at least 40%)",
         "Create Riya Python 92, Rahul SQL 36 out of 50, Asha FastAPI 15 out of 40",
         "Print <code>Riya Python: 92.0% A+ pass</code>, <code>Rahul SQL: 72.0% B pass</code> and <code>Asha FastAPI: 37.5% F fail</code>"],
        ["Riya Python: 92.0% A+ pass", "Rahul SQL: 72.0% B pass", "Asha FastAPI: 37.5% F fail"],
        r'''class Marks:
    GRADES = [(90, "A+"), (80, "A"), (70, "B"), (60, "C"), (40, "D")]

    def __init__(self, student, course, score, max_marks=100):
        if not 0 <= score <= max_marks:
            raise ValueError("score out of range")
        self.student = student
        self.course = course
        self.score = score
        self.max_marks = max_marks

    @property
    def percent(self):
        return round(self.score * 100 / self.max_marks, 1)

    @property
    def grade(self):
        for cutoff, letter in Marks.GRADES:
            if self.percent >= cutoff:
                return letter
        return "F"

    @property
    def passed(self):
        return self.percent >= 40


records = [Marks("Riya", "Python", 92), Marks("Rahul", "SQL", 36, 50), Marks("Asha", "FastAPI", 15, 40)]
for m in records:
    print(f"{m.student} {m.course}: {m.percent}% {m.grade} {'pass' if m.passed else 'fail'}")
''',
        "Keep the grade cut-offs in one list, highest first, and the first match wins."),
      F("Fix the marks totals",
        "Two mistakes. Fix them.",
        ["Sum the scores, not the subject names: <code>sum(self.scores.values())</code>.",
         "<code>total</code> is a method: call <code>self.total()</code>."],
        r'''class Marks:
    def __init__(self, scores):
        self.scores = scores

    def total(self):
        return sum(self.scores)

    def average(self):
        return self.total / len(self.scores)

    def grade(self):
        avg = self.average()
        if avg >= 80:
            return "A"
        if avg >= 60:
            return "B"
        return "C"


m = Marks({"Python": 85, "SQL": 70, "FastAPI": 90})
print("Total:", m.total())
print("Average:", round(m.average(), 1))
print("Grade:", m.grade())
''',
        "Total: 245\nAverage: 81.7\nGrade: A",
        r'''class Marks:
    def __init__(self, scores):
        self.scores = scores

    def total(self):
        return sum(self.scores.values())

    def average(self):
        return self.total() / len(self.scores)

    def grade(self):
        avg = self.average()
        if avg >= 80:
            return "A"
        if avg >= 60:
            return "B"
        return "C"


m = Marks({"Python": 85, "SQL": 70, "FastAPI": 90})
print("Total:", m.total())
print("Average:", round(m.average(), 1))
print("Grade:", m.grade())
''',
        "Looping over a dict, or summing it, uses its keys; use .values() for the numbers."),
      [("What is 36 out of 50 as a percent?", ["72.0", "36.0", "50.0", "86.0"], 0, "36 × 100 / 50."),
       ("Why make grade a property instead of storing it?", ["It's always worked out from the current score", "Properties are faster", "To hide it", "It's required"], 0, "Never out of date."),
       ("Why are the grade cut-offs listed highest first?", ["The first cut-off the percent reaches is the right grade", "Alphabetical order", "Python needs it", "No reason"], 0, "92 is A+, not D."),
       ("What does <code>sum({\"a\": 1})</code> try to add?", ["The keys", "The values", "The pairs", "Nothing"], 0, "Use .values()."),
       ("Which property answers pass or fail?", ["passed", "grade", "percent", "score"], 0, "percent >= 40."),
       ("What does <code>round(37.5, 1)</code> give?", ["37.5", "38", "37", "37.50"], 0, "Already 1 place."),
       ("Which raises an error for a score of 120 out of 100?", ["The Marks constructor", "The grade property", "print", "Nothing"], 0, "Validate on the way in."),
       ("What does <code>'pass' if m.passed else 'fail'</code> do?", ["Picks a word from a True/False value", "Loops", "Raises an error", "Prints both"], 0, "A conditional expression."),
       ("Why pass max_marks into Marks?", ["Courses can be marked out of different totals", "Python requires it", "To sort marks", "To print it"], 0, "50, 40 or 100."),
       ("What does <code>round(245 / 3, 1)</code> give?", ["81.7", "81.6", "82", "81.67"], 0, "81.666... rounded.")]),

    S("The management system",
      W("Add, assign and look up",
        "The system class owns the collections: students and courses in dicts, marks keyed by (student id, course code). Its methods check ids before changing anything and raise clear errors.",
        ["Write <code>StudentSystem</code> with dicts <code>students</code>, <code>courses</code> and <code>marks</code>",
         "<code>add_student(sid, name)</code> raises <code>ValueError(f\"student {sid} exists\")</code> for a duplicate id; <code>add_course(code, title)</code> stores the course",
         "<code>assign_marks(sid, code, score)</code> raises <code>KeyError(f\"no student {sid}\")</code> or <code>KeyError(f\"no course {code}\")</code>, otherwise stores <code>marks[(sid, code)]</code>",
         "<code>marks_for(sid)</code> returns a dict from course code to score. Set up Riya (PY 91, DB 84) and Rahul (PY 67) and print <code>Riya: {'PY': 91, 'DB': 84}</code> and <code>Rahul: {'PY': 67}</code>",
         "Try a duplicate id 1, student 9 and course AI, printing <code>Error: student 1 exists</code>, <code>Error: no student 9</code> and <code>Error: no course AI</code> (use <code>e.args[0]</code>), then <code>Counts: 2 2 3</code>"],
        ["Riya: {'PY': 91, 'DB': 84}", "Rahul: {'PY': 67}", "Error: student 1 exists", "Error: no student 9", "Error: no course AI", "Counts: 2 2 3"],
        r'''class StudentSystem:
    def __init__(self):
        self.students = {}
        self.courses = {}
        self.marks = {}

    def add_student(self, sid, name):
        if sid in self.students:
            raise ValueError(f"student {sid} exists")
        self.students[sid] = name

    def add_course(self, code, title):
        self.courses[code] = title

    def assign_marks(self, sid, code, score):
        if sid not in self.students:
            raise KeyError(f"no student {sid}")
        if code not in self.courses:
            raise KeyError(f"no course {code}")
        self.marks[(sid, code)] = score

    def marks_for(self, sid):
        return {code: score for (s, code), score in self.marks.items() if s == sid}


system = StudentSystem()
system.add_student(1, "Riya")
system.add_student(2, "Rahul")
system.add_course("PY", "Python")
system.add_course("DB", "Databases")
system.assign_marks(1, "PY", 91)
system.assign_marks(1, "DB", 84)
system.assign_marks(2, "PY", 67)
print("Riya:", system.marks_for(1))
print("Rahul:", system.marks_for(2))
for action in [lambda: system.add_student(1, "Copy"), lambda: system.assign_marks(9, "PY", 50), lambda: system.assign_marks(2, "AI", 70)]:
    try:
        action()
    except (ValueError, KeyError) as e:
        print("Error:", e.args[0])
print("Counts:", len(system.students), len(system.courses), len(system.marks))
''',
        "str() of a KeyError adds quotes around the message; e.args[0] gives the plain text."),
      F("Fix the registry",
        "Two mistakes. Fix them.",
        ["Key the dict by id: <code>self.students[sid] = name</code>.",
         "Removing an unknown id should return False: check <code>if sid not in self.students</code> first."],
        r'''class Registry:
    def __init__(self):
        self.students = {}

    def add(self, sid, name):
        self.students[name] = sid

    def get(self, sid):
        return self.students.get(sid, "unknown")

    def remove(self, sid):
        del self.students[sid]
        return True


reg = Registry()
reg.add(1, "Riya")
reg.add(2, "Rahul")
print(reg.get(1))
print(reg.remove(2))
print(reg.remove(5))
print(reg.get(2))
''',
        "Riya\nTrue\nFalse\nunknown",
        r'''class Registry:
    def __init__(self):
        self.students = {}

    def add(self, sid, name):
        self.students[sid] = name

    def get(self, sid):
        return self.students.get(sid, "unknown")

    def remove(self, sid):
        if sid not in self.students:
            return False
        del self.students[sid]
        return True


reg = Registry()
reg.add(1, "Riya")
reg.add(2, "Rahul")
print(reg.get(1))
print(reg.remove(2))
print(reg.remove(5))
print(reg.get(2))
''',
        "del d[key] raises KeyError for a missing key, so check first or use d.pop(key, None)."),
      [("Why can a tuple like <code>(1, \"PY\")</code> be a dict key?", ["Tuples are immutable, so they're hashable", "Any value can be a key", "Only numbers can be keys", "It can't"], 0, "Lists can't be keys."),
       ("Which error fits an unknown id?", ["KeyError", "SyntaxError", "IndentationError", "ImportError"], 0, "Missing key."),
       ("Why check ids before storing marks?", ["So marks never point at a missing student or course", "It's faster", "Python requires it", "To sort them"], 0, "Keep data consistent."),
       ("What does <code>for (s, code), score in marks.items()</code> unpack?", ["Each key tuple and its value", "Only keys", "Only values", "An error"], 0, "Nested unpacking."),
       ("What does <code>except (ValueError, KeyError) as e</code> catch?", ["Either error", "Only ValueError", "Only KeyError", "Every error"], 0, "A tuple of types."),
       ("What does <code>str(KeyError(\"no student 9\"))</code> look like?", ["'no student 9' with quotes", "no student 9", "KeyError", "None"], 0, "Hence e.args[0]."),
       ("What's the job of the system class?", ["Manage the collections and enforce the rules between them", "Draw the UI", "Replace the Student class", "Print only"], 0, "The coordinator."),
       ("Why use lambdas in the error-test loop?", ["To delay each call until it's inside the try", "They're faster", "To sort", "They're required"], 0, "Each runs inside try."),
       ("What does <code>d.pop(key, None)</code> do for a missing key?", ["Returns None without an error", "Raises KeyError", "Deletes the dict", "Adds the key"], 0, "Safe removal."),
       ("Which collection prevents two students with the same id?", ["A dict keyed by id (with a check)", "A list", "A string", "A tuple"], 0, "Keys are unique.")]),

    S("Results and reports",
      W("Rank the class",
        "The last step turns stored marks into a report: totals, averages, a pass/fail rule, a ranking and the topper for each subject, printed as a neat table with f-string widths.",
        ["Write <code>Result(name, scores)</code> with properties <code>total</code>, <code>average</code> (1 place) and <code>status</code> (PASS only if every score is at least 40)",
         "Build results for Riya (91, 84, 88), Rahul (67, 35, 72) and Asha (78, 89, 69) in Python, SQL and FastAPI, and sort them by total, highest first",
         "Print the header <code>f\"{'Rank':&lt;5}{'Name':&lt;7}{'Total':&gt;6}{'Avg':&gt;7}  Status\"</code> and one row per student with the same widths",
         "Print <code>Toppers: {'Python': 'Riya', 'SQL': 'Asha', 'FastAPI': 'Riya'}</code> using <code>max(..., key=...)</code> per subject"],
        ["Rank Name    Total    Avg  Status", "1    Riya      263   87.7  PASS", "2    Asha      236   78.7  PASS", "3    Rahul     174   58.0  FAIL",
         "Toppers: {'Python': 'Riya', 'SQL': 'Asha', 'FastAPI': 'Riya'}"],
        r'''results = {
    "Riya": {"Python": 91, "SQL": 84, "FastAPI": 88},
    "Rahul": {"Python": 67, "SQL": 35, "FastAPI": 72},
    "Asha": {"Python": 78, "SQL": 89, "FastAPI": 69},
}


class Result:
    def __init__(self, name, scores):
        self.name = name
        self.scores = scores

    @property
    def total(self):
        return sum(self.scores.values())

    @property
    def average(self):
        return round(self.total / len(self.scores), 1)

    @property
    def status(self):
        return "PASS" if min(self.scores.values()) >= 40 else "FAIL"


ranked = sorted((Result(n, s) for n, s in results.items()), key=lambda r: r.total, reverse=True)
print(f"{'Rank':<5}{'Name':<7}{'Total':>6}{'Avg':>7}  Status")
for rank, r in enumerate(ranked, start=1):
    print(f"{rank:<5}{r.name:<7}{r.total:>6}{r.average:>7}  {r.status}")
toppers = {subject: max(results, key=lambda n: results[n][subject]) for subject in ["Python", "SQL", "FastAPI"]}
print("Toppers:", toppers)
''',
        ":<7 pads on the right (left-aligned text) and :>6 pads on the left (right-aligned numbers)."),
      F("Fix the ranking",
        "Three mistakes. Fix them.",
        ["Highest total first needs <code>reverse=True</code>.",
         "Ranks start at 1: <code>enumerate(ranking, start=1)</code>.",
         "Average the totals: <code>sum(scores.values())</code>."],
        r'''scores = {"Riya": 263, "Asha": 236, "Rahul": 174}
ranking = sorted(scores, key=scores.get)
for rank, name in enumerate(ranking):
    print(f"{rank}. {name} - {scores[name]}")
print("Class average:", round(sum(scores) / len(scores), 1))
''',
        "1. Riya - 263\n2. Asha - 236\n3. Rahul - 174\nClass average: 224.3",
        r'''scores = {"Riya": 263, "Asha": 236, "Rahul": 174}
ranking = sorted(scores, key=scores.get, reverse=True)
for rank, name in enumerate(ranking, start=1):
    print(f"{rank}. {name} - {scores[name]}")
print("Class average:", round(sum(scores.values()) / len(scores), 1))
''',
        "sorted(d, key=d.get) sorts the keys by their values: an easy way to rank a dict."),
      [("What does <code>enumerate(items, start=1)</code> give?", ["Pairs (1, first), (2, second), ...", "Only numbers", "Only items", "A dict"], 0, "Numbered from 1."),
       ("What does <code>f\"{'Name':&lt;7}\"</code> do?", ["Left-aligns Name in 7 characters", "Right-aligns it", "Cuts it to 7", "Repeats it 7 times"], 0, "Pads on the right."),
       ("What does <code>f\"{263:&gt;6}\"</code> give?", ["'   263'", "'263   '", "'263'", "'000263'"], 0, "Right-aligned in 6."),
       ("Which status rule fails a student with one low score?", ["min(scores) >= 40", "average >= 40", "total >= 120", "max(scores) >= 40"], 0, "Every subject must pass."),
       ("What does <code>sorted(d, key=d.get, reverse=True)</code> return?", ["Keys from highest value to lowest", "Values", "Pairs", "A dict"], 0, "A ranking."),
       ("What does <code>max(results, key=lambda n: results[n][\"SQL\"])</code> return?", ["The name with the best SQL score", "The best score", "A dict", "The last name"], 0, "Iterating a dict gives keys."),
       ("Why use a generator expression inside <code>sorted()</code>?", ["It builds the objects on the fly without a temporary list", "It's required", "It sorts faster", "It hides data"], 0, "(Result(n, s) for ...)."),
       ("What's a fair way to break ties in a ranking?", ["Add a second key, e.g. key=lambda r: (-r.total, r.name)", "Random order", "Drop one student", "Nothing"], 0, "Tuples compare in order."),
       ("Which property should reports use for display, average or total?", ["Whichever the report needs; both come from the same scores", "Only total", "Only average", "Neither"], 0, "Computed values stay consistent."),
       ("What does <code>round(673 / 3, 1)</code> give?", ["224.3", "224.33", "224", "224.4"], 0, "224.333...")]),
]
