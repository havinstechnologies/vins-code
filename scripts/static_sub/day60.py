from .helpers import S, T, W, F
from .stubs import FASTAPI

DAY = 60  # Project: full-stack Student Management app (OOP + SQL + FastAPI + HTML)


def f(code):
    return FASTAPI + "\n" + code


START = f("app = FastAPI()\n\n# Write your code below\n")

TOPIC = T(
    "Project: Full Stack Student App",
    "The sprint's final project: a Student class with rules, a SQL repository, a FastAPI back end with CRUD and reports, an HTML front end, exports and tests",
    W("Build the full-stack Student app",
      "Put the whole sprint together. The Student class enforces the rules (OOP), a repository stores students in SQL, FastAPI exposes them as an API, and a front-end function turns the API's JSON into a safe HTML page.",
      ["Write <code>Student(name, course, marks)</code> raising ValueError <code>name is required</code> or <code>marks must be 0-100</code>, title-casing the name, with a <code>grade</code> property (A from 85, B from 70, C from 40, else F)",
       "Write <code>StudentRepo</code> (sqlite3, dict rows) with <code>add(student)</code>, <code>get(id)</code>, <code>all()</code> (best marks first) and <code>delete(id)</code>",
       "Add POST /api/students (201, ValueError becomes 400), GET /api/students, DELETE /api/students/{sid} (404 <code>Student not found</code>) and GET /api/report (count, average, top)",
       "Post riya sharma (Python 91), rahul (SQL 64), <code>asha &lt;b&gt;</code> (FastAPI 78), a blank name and John with 101, printing each status and JSON",
       "Delete student 2 twice, printing <code>{'deleted': 2}</code> then <code>404</code>",
       "Write <code>page()</code> that builds an escaped HTML table and a summary paragraph from the API, and print it"],
      ["201 {'id': 1, 'name': 'Riya Sharma', 'course': 'Python', 'marks': 91, 'grade': 'A'}", "201 {'id': 2, 'name': 'Rahul', 'course': 'SQL', 'marks': 64, 'grade': 'C'}",
       "201 {'id': 3, 'name': 'Asha <B>', 'course': 'FastAPI', 'marks': 78, 'grade': 'B'}", "400 {'detail': 'name is required'}", "400 {'detail': 'marks must be 0-100'}",
       "{'deleted': 2}", "404",
       "<table><tr><td>Riya Sharma</td><td>Python</td><td>91</td><td>A</td></tr><tr><td>Asha &lt;B&gt;</td><td>FastAPI</td><td>78</td><td>B</td></tr></table>",
       "<p>2 students, average 84.5, top Riya Sharma</p>"],
      f(r'''import html
import sqlite3


# ---- Model: the rules ----
class Student:
    def __init__(self, name, course, marks):
        if not name.strip():
            raise ValueError("name is required")
        if not 0 <= marks <= 100:
            raise ValueError("marks must be 0-100")
        self.name = name.strip().title()
        self.course = course
        self.marks = marks

    @property
    def grade(self):
        for cutoff, letter in [(85, "A"), (70, "B"), (40, "C")]:
            if self.marks >= cutoff:
                return letter
        return "F"


# ---- Repository: the database ----
class StudentRepo:
    def __init__(self):
        self.db = sqlite3.connect(":memory:")
        self.db.row_factory = sqlite3.Row
        self.db.execute("""CREATE TABLE students (
            id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, course TEXT, marks INTEGER, grade TEXT)""")

    def add(self, s):
        with self.db:
            cur = self.db.execute("INSERT INTO students (name, course, marks, grade) VALUES (?, ?, ?, ?)",
                                  (s.name, s.course, s.marks, s.grade))
        return cur.lastrowid

    def get(self, sid):
        row = self.db.execute("SELECT * FROM students WHERE id = ?", (sid,)).fetchone()
        return dict(row) if row else None

    def all(self):
        return [dict(r) for r in self.db.execute("SELECT * FROM students ORDER BY marks DESC")]

    def delete(self, sid):
        with self.db:
            return self.db.execute("DELETE FROM students WHERE id = ?", (sid,)).rowcount == 1


# ---- API: the back end ----
repo = StudentRepo()
app = FastAPI()


class StudentIn(BaseModel):
    name: str
    course: str
    marks: int


@app.post("/api/students", status_code=201)
def create(data: StudentIn):
    try:
        student = Student(data.name, data.course, data.marks)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return repo.get(repo.add(student))


@app.get("/api/students")
def list_students():
    return repo.all()


@app.delete("/api/students/{sid}")
def remove(sid: int):
    if not repo.delete(sid):
        raise HTTPException(status_code=404, detail="Student not found")
    return {"deleted": sid}


@app.get("/api/report")
def report():
    rows = repo.all()
    average = round(sum(r["marks"] for r in rows) / len(rows), 1) if rows else 0
    return {"count": len(rows), "average": average, "top": rows[0]["name"] if rows else None}


# ---- Front end: the page ----
client = TestClient(app)


def page():
    rows = "".join(f"<tr><td>{html.escape(s['name'])}</td><td>{html.escape(s['course'])}</td><td>{s['marks']}</td><td>{s['grade']}</td></tr>"
                   for s in client.get("/api/students").json())
    r = client.get("/api/report").json()
    return f"<table>{rows}</table>\n<p>{r['count']} students, average {r['average']}, top {html.escape(r['top'])}</p>"


for body in [{"name": "riya sharma", "course": "Python", "marks": 91}, {"name": "rahul", "course": "SQL", "marks": 64},
             {"name": "asha <b>", "course": "FastAPI", "marks": 78}, {"name": " ", "course": "SQL", "marks": 50},
             {"name": "John", "course": "SQL", "marks": 101}]:
    r = client.post("/api/students", json=body)
    print(r.status_code, r.json())
print(client.delete("/api/students/2").json())
print(client.delete("/api/students/2").status_code)
print(page())
'''),
      "Each layer does one job: Student checks rules, the repo stores, the API speaks HTTP, page() draws. That's the shape of real full-stack apps.",
      starter=START),
    F("Fix the notes app",
      "This program has 3 mistakes. Fix them so it prints exactly the expected output.",
      ["The model's field is <code>text</code>: post <code>{\"text\": text}</code>.",
       "The list route must be <code>/api/notes</code>, the path the front end calls.",
       "<code>json</code> is a method: <code>.json()</code>."],
      f(r'''import sqlite3

db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE notes (id INTEGER PRIMARY KEY, text TEXT)")
app = FastAPI()


class NoteIn(BaseModel):
    text: str


@app.post("/api/notes", status_code=201)
def add(note: NoteIn):
    with db:
        note_id = db.execute("INSERT INTO notes (text) VALUES (?)", (note.text,)).lastrowid
    return {"id": note_id}


@app.get("/api/note")
def notes():
    return [{"id": i, "text": t} for i, t in db.execute("SELECT id, text FROM notes ORDER BY id")]


client = TestClient(app)


def ui(texts):
    for text in texts:
        client.post("/api/notes", json={"txt": text})
    items = client.get("/api/notes").json
    return "<ol>" + "".join(f"<li>{n['text']}</li>" for n in items) + "</ol>"


print(ui(["Plan", "Build", "Ship"]))
'''),
      "<ol><li>Plan</li><li>Build</li><li>Ship</li></ol>",
      f(r'''import sqlite3

db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE notes (id INTEGER PRIMARY KEY, text TEXT)")
app = FastAPI()


class NoteIn(BaseModel):
    text: str


@app.post("/api/notes", status_code=201)
def add(note: NoteIn):
    with db:
        note_id = db.execute("INSERT INTO notes (text) VALUES (?)", (note.text,)).lastrowid
    return {"id": note_id}


@app.get("/api/notes")
def notes():
    return [{"id": i, "text": t} for i, t in db.execute("SELECT id, text FROM notes ORDER BY id")]


client = TestClient(app)


def ui(texts):
    for text in texts:
        client.post("/api/notes", json={"text": text})
    items = client.get("/api/notes").json()
    return "<ol>" + "".join(f"<li>{n['text']}</li>" for n in items) + "</ol>"


print(ui(["Plan", "Build", "Ship"]))
'''),
      "When the page shows nothing, check each layer in turn: did the POST succeed, does the GET path exist, is the JSON parsed?",
      mistakes=3),
)

QUIZ = [
    ("Which layer of the project checks that marks are 0-100?", ["The Student model (and the API turns its error into 400)", "The HTML page", "TestClient", "The CSS"], 0,
     "Rules live in the model."),
    ("Which layer runs the SQL?", ["The repository", "The page() function", "The Student class", "BaseModel"], 0,
     "StudentRepo."),
    ("Why escape names in the HTML table?", ["A name like asha <b> must show as text, not change the page", "To shorten names", "SQL needs it", "To sort them"], 0,
     "XSS protection."),
    ("What does the API return for a blank name?", ["400 with name is required", "201", "404", "500"], 0,
     "ValueError becomes 400."),
    ("What did this sprint cover?", ["OOP, files, SQL and NoSQL databases, FastAPI and full-stack apps", "Only HTML", "Only loops", "Only Excel"], 0,
     "Advanced Python."),
]

SUBS = [
    S("The data layer",
      W("Model and store students",
        "Start the project at the bottom: a Student class that refuses bad data and a repository that stores students in SQL. The database adds its own guards too (UNIQUE email, CHECK on marks).",
        ["Write <code>Student(name, email, course, marks)</code>: ValueError <code>invalid email ...</code> or <code>marks must be 0-100</code>; title-case the name, lower-case the email; <code>to_row()</code> returns a tuple",
         "Write <code>StudentRepo</code> with a students table (email UNIQUE, CHECK on marks) and <code>add</code>, <code>get</code>, <code>update_marks</code> (returns True/False) and <code>by_course</code> (course to count)",
         "Add Riya, Rahul and Asha, printing <code>Added id: 1</code> to <code>3</code>",
         "Try john-at-mail, Meena with 120 and Riya's email again, printing <code>Rejected: ...</code> for each",
         "Print <code>Get 1: {...}</code>, <code>Update 2: True | Update 9: False</code> and <code>By course: {'Python': 2, 'SQL': 1}</code>"],
        ["Added id: 1", "Added id: 2", "Added id: 3", "Rejected: invalid email john-at-mail", "Rejected: marks must be 0-100", "Rejected: email already used",
         "Get 1: {'id': 1, 'name': 'Riya Sharma', 'email': 'riya@codeinit.site', 'course': 'Python', 'marks': 91}", "Update 2: True | Update 9: False",
         "By course: {'Python': 2, 'SQL': 1}"],
        r'''import sqlite3


class Student:
    def __init__(self, name, email, course, marks):
        if "@" not in email:
            raise ValueError(f"invalid email {email}")
        if not 0 <= marks <= 100:
            raise ValueError("marks must be 0-100")
        self.name = name.strip().title()
        self.email = email.lower()
        self.course = course
        self.marks = marks

    def to_row(self):
        return (self.name, self.email, self.course, self.marks)


class StudentRepo:
    def __init__(self):
        self.db = sqlite3.connect(":memory:")
        self.db.row_factory = sqlite3.Row
        self.db.execute("""CREATE TABLE students (
            id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT UNIQUE,
            course TEXT, marks INTEGER CHECK (marks BETWEEN 0 AND 100))""")

    def add(self, student):
        with self.db:
            cur = self.db.execute("INSERT INTO students (name, email, course, marks) VALUES (?, ?, ?, ?)", student.to_row())
        return cur.lastrowid

    def get(self, sid):
        row = self.db.execute("SELECT * FROM students WHERE id = ?", (sid,)).fetchone()
        return dict(row) if row else None

    def update_marks(self, sid, marks):
        with self.db:
            return self.db.execute("UPDATE students SET marks = ? WHERE id = ?", (marks, sid)).rowcount == 1

    def by_course(self):
        return dict(self.db.execute("SELECT course, COUNT(*) FROM students GROUP BY course ORDER BY course"))


repo = StudentRepo()
for args in [(" riya sharma", "Riya@CodeInit.site", "Python", 91), ("rahul", "rahul@codeinit.site", "SQL", 64),
             ("asha", "asha@codeinit.site", "Python", 78)]:
    print("Added id:", repo.add(Student(*args)))
for args in [("john", "john-at-mail", "SQL", 70), ("meena", "meena@codeinit.site", "SQL", 120)]:
    try:
        repo.add(Student(*args))
    except ValueError as e:
        print("Rejected:", e)
try:
    repo.add(Student("copy", "riya@codeinit.site", "SQL", 50))
except sqlite3.IntegrityError:
    print("Rejected: email already used")
print("Get 1:", repo.get(1))
print("Update 2:", repo.update_marks(2, 72), "| Update 9:", repo.update_marks(9, 50))
print("By course:", repo.by_course())
''',
        "Validate in the class and constrain in the database: two locks on the same door."),
      F("Fix the course repository",
        "Two mistakes. Fix them.",
        ["<code>add</code> takes a Course object: <code>repo.add(Course(\"db\", \"Databases\"))</code>.",
         "Call the method: <code>repo.titles()</code>."],
        r'''import sqlite3


class Course:
    def __init__(self, code, title):
        self.code = code.upper()
        self.title = title


class CourseRepo:
    def __init__(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute("CREATE TABLE courses (code TEXT PRIMARY KEY, title TEXT)")

    def add(self, course):
        with self.db:
            self.db.execute("INSERT INTO courses VALUES (?, ?)", (course.code, course.title))

    def titles(self):
        return [r[0] for r in self.db.execute("SELECT title FROM courses ORDER BY code")]


repo = CourseRepo()
repo.add(Course("py", "Python"))
repo.add("db", "Databases")
print(repo.titles)
''',
        "['Databases', 'Python']",
        r'''import sqlite3


class Course:
    def __init__(self, code, title):
        self.code = code.upper()
        self.title = title


class CourseRepo:
    def __init__(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute("CREATE TABLE courses (code TEXT PRIMARY KEY, title TEXT)")

    def add(self, course):
        with self.db:
            self.db.execute("INSERT INTO courses VALUES (?, ?)", (course.code, course.title))

    def titles(self):
        return [r[0] for r in self.db.execute("SELECT title FROM courses ORDER BY code")]


repo = CourseRepo()
repo.add(Course("py", "Python"))
repo.add(Course("db", "Databases"))
print(repo.titles())
''',
        "takes 2 positional arguments but 3 were given: count self as one of them."),
      [("Why validate in the Student class and in the table?", ["Code bugs or other programs can't sneak bad data past both", "It's faster", "SQL needs Python checks", "No reason"], 0, "Defence in depth."),
       ("What does <code>to_row()</code> give the repository?", ["The values in column order for the INSERT", "A dict", "JSON", "The id"], 0, "A tuple."),
       ("Which error does a duplicate email raise from SQLite?", ["sqlite3.IntegrityError", "ValueError", "KeyError", "TypeError"], 0, "UNIQUE broken."),
       ("What does <code>Student(*args)</code> do?", ["Unpacks the tuple into the constructor's arguments", "Passes one tuple", "Multiplies args", "Copies a student"], 0, "Star unpacking."),
       ("What does <code>dict(cursor)</code> build from (course, count) rows?", ["A dict from course to count", "A list", "A tuple", "An error"], 0, "Pairs."),
       ("Why title-case names when storing?", ["Names look the same however they were typed", "SQL requires it", "To hide them", "To sort numbers"], 0, "Consistent data."),
       ("Which layer will the API call?", ["The repository (with the model checking rules)", "The database file directly", "The HTML", "TestClient"], 0, "Layers."),
       ("What does <code>CHECK (marks BETWEEN 0 AND 100)</code> do?", ["Rejects rows with marks outside 0-100", "Rounds marks", "Sorts marks", "Nothing"], 0, "Database rule."),
       ("What should <code>update_marks</code> return for a missing id?", ["False", "True", "None", "An error"], 0, "rowcount 0."),
       ("Why keep SQL out of the Student class?", ["The model stays about rules; storage can change separately", "Classes can't run SQL", "It's slower", "No reason"], 0, "Single responsibility.")]),

    S("The API layer",
      W("Expose the students over HTTP",
        "The API sits on the repository: each route validates input, calls the repository and turns the outcome into the right status code (201, 400, 404, 409).",
        ["Write a compact <code>StudentRepo</code> (sqlite3, email UNIQUE) with add, get, list(course), set_marks and delete",
         "Write <code>StudentIn</code> (name, email, course, marks: int = 0) and a <code>found()</code> helper raising 404 <code>Student not found</code>",
         "Add POST /api/students (201; 400 bad marks; 409 <code>email already registered</code>), GET list with a course filter, GET one, PUT /api/students/{sid}/marks?marks=N and DELETE",
         "Run the eight calls (two creates, a duplicate, two mark updates, a SQL filter, a delete and a read) and print each as <code>METHOD URL STATUS JSON</code>"],
        ["POST /api/students 201 {'id': 1, 'name': 'Riya', 'email': 'riya@codeinit.site', 'course': 'Python', 'marks': 91}",
         "POST /api/students 201 {'id': 2, 'name': 'Rahul', 'email': 'rahul@codeinit.site', 'course': 'SQL', 'marks': 0}",
         "POST /api/students 409 {'detail': 'email already registered'}",
         "PUT /api/students/2/marks?marks=74 200 {'id': 2, 'name': 'Rahul', 'email': 'rahul@codeinit.site', 'course': 'SQL', 'marks': 74}",
         "PUT /api/students/2/marks?marks=140 400 {'detail': 'marks must be 0-100'}",
         "GET /api/students?course=SQL 200 [{'id': 2, 'name': 'Rahul', 'email': 'rahul@codeinit.site', 'course': 'SQL', 'marks': 74}]",
         "DELETE /api/students/1 200 {'deleted': 1}", "GET /api/students/1 404 {'detail': 'Student not found'}"],
        f(r'''import sqlite3


class StudentRepo:
    def __init__(self):
        self.db = sqlite3.connect(":memory:")
        self.db.row_factory = sqlite3.Row
        self.db.execute("""CREATE TABLE students (
            id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, email TEXT UNIQUE, course TEXT, marks INTEGER)""")

    def add(self, name, email, course, marks):
        with self.db:
            cur = self.db.execute("INSERT INTO students (name, email, course, marks) VALUES (?, ?, ?, ?)", (name, email, course, marks))
        return cur.lastrowid

    def get(self, sid):
        row = self.db.execute("SELECT * FROM students WHERE id = ?", (sid,)).fetchone()
        return dict(row) if row else None

    def list(self, course=""):
        rows = self.db.execute("SELECT * FROM students WHERE ? = '' OR course = ? ORDER BY id", (course, course))
        return [dict(r) for r in rows]

    def set_marks(self, sid, marks):
        with self.db:
            self.db.execute("UPDATE students SET marks = ? WHERE id = ?", (marks, sid))

    def delete(self, sid):
        with self.db:
            self.db.execute("DELETE FROM students WHERE id = ?", (sid,))


repo = StudentRepo()
app = FastAPI()


class StudentIn(BaseModel):
    name: str
    email: str
    course: str
    marks: int = 0


def found(student):
    if student is None:
        raise HTTPException(status_code=404, detail="Student not found")
    return student


def check_marks(marks):
    if not 0 <= marks <= 100:
        raise HTTPException(status_code=400, detail="marks must be 0-100")


@app.post("/api/students", status_code=201)
def create(data: StudentIn):
    check_marks(data.marks)
    try:
        sid = repo.add(data.name, data.email.lower(), data.course, data.marks)
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="email already registered")
    return repo.get(sid)


@app.get("/api/students")
def list_students(course: str = ""):
    return repo.list(course)


@app.get("/api/students/{sid}")
def read(sid: int):
    return found(repo.get(sid))


@app.put("/api/students/{sid}/marks")
def set_marks(sid: int, marks: int):
    check_marks(marks)
    found(repo.get(sid))
    repo.set_marks(sid, marks)
    return repo.get(sid)


@app.delete("/api/students/{sid}")
def delete(sid: int):
    found(repo.get(sid))
    repo.delete(sid)
    return {"deleted": sid}


client = TestClient(app)
calls = [
    ("post", "/api/students", {"name": "Riya", "email": "riya@codeinit.site", "course": "Python", "marks": 91}),
    ("post", "/api/students", {"name": "Rahul", "email": "rahul@codeinit.site", "course": "SQL"}),
    ("post", "/api/students", {"name": "Copy", "email": "RIYA@codeinit.site", "course": "SQL"}),
    ("put", "/api/students/2/marks?marks=74", None),
    ("put", "/api/students/2/marks?marks=140", None),
    ("get", "/api/students?course=SQL", None),
    ("delete", "/api/students/1", None),
    ("get", "/api/students/1", None),
]
for method, url, body in calls:
    r = client.post(url, json=body) if method == "post" else getattr(client, method)(url)
    print(method.upper(), url, r.status_code, r.json())
'''),
        "Small helpers like found() and check_marks() keep every route's errors identical.",
        starter=START),
      F("Fix the marks API",
        "Two mistakes. Fix them.",
        ["Look up with the lower-cased key: <code>marks[key]</code>.",
         "The query parameter is called <code>value</code>: <code>?value=70</code>."],
        f(r'''app = FastAPI()
marks = {"riya": 91, "rahul": 64}


@app.get("/api/marks/{name}")
def get_marks(name: str):
    key = name.lower()
    if key not in marks:
        raise HTTPException(status_code=404, detail=f"No marks for {name}")
    return {"name": name.title(), "marks": marks[name]}


@app.put("/api/marks/{name}")
def set_marks(name: str, value: int):
    marks[name.lower()] = value
    return {"name": name.title(), "marks": value}


client = TestClient(app)
print(client.get("/api/marks/Riya").json())
print(client.put("/api/marks/rahul?marks=70").json())
print(client.get("/api/marks/rahul").json())
'''),
        "{'name': 'Riya', 'marks': 91}\n{'name': 'Rahul', 'marks': 70}\n{'name': 'Rahul', 'marks': 70}",
        f(r'''app = FastAPI()
marks = {"riya": 91, "rahul": 64}


@app.get("/api/marks/{name}")
def get_marks(name: str):
    key = name.lower()
    if key not in marks:
        raise HTTPException(status_code=404, detail=f"No marks for {name}")
    return {"name": name.title(), "marks": marks[key]}


@app.put("/api/marks/{name}")
def set_marks(name: str, value: int):
    marks[name.lower()] = value
    return {"name": name.title(), "marks": value}


client = TestClient(app)
print(client.get("/api/marks/Riya").json())
print(client.put("/api/marks/rahul?value=70").json())
print(client.get("/api/marks/rahul").json())
'''),
        "Once you normalise a key, use the normalised one everywhere."),
      [("Which status does a duplicate email get?", ["409", "201", "400", "404"], 0, "Conflict."),
       ("Why check marks in the API as well as the database?", ["To return a clear 400 instead of a database error", "SQL can't check", "It's required", "No reason"], 0, "Friendly errors."),
       ("What does <code>WHERE ? = '' OR course = ?</code> do?", ["Returns everything when the filter is empty, else that course", "Always returns nothing", "Raises an error", "Deletes rows"], 0, "Optional filter."),
       ("Why lower-case emails before storing?", ["So the UNIQUE rule catches RIYA@ and riya@ as the same", "SQL needs it", "To shorten them", "No reason"], 0, "Normalise."),
       ("What does <code>found()</code> return when the student exists?", ["The student", "True", "None", "404"], 0, "So routes can use it."),
       ("Which route changes only the marks?", ["PUT /api/students/{sid}/marks", "POST /api/students", "DELETE /api/students/{sid}", "GET /api/students"], 0, "A narrow update."),
       ("What does the second POST's JSON show for marks?", ["0, the model's default", "None", "An error", "91"], 0, "marks: int = 0."),
       ("Why use <code>getattr(client, method)</code>?", ["To call get, put or delete from a string", "To read attributes", "To create clients", "It's required"], 0, "Dynamic call."),
       ("What does reading a deleted student return?", ["404 Student not found", "200 with old data", "500", "201"], 0, "Gone."),
       ("Which layer should never import FastAPI?", ["The repository", "The API routes", "The tests", "The main file"], 0, "Storage only.")]),

    S("The UI layer",
      W("Draw the page and handle the form",
        "The front end reads the API and writes HTML; a form submission goes back to the API, and the page shows either a success message or the API's error. Everything users typed is escaped.",
        ["Back end: a students list, GET /api/students (best marks first) and POST /api/students (201, 400 <code>Marks must be 0-100</code>)",
         "Write <code>table_html()</code>: one line of <code>&lt;table&gt;&lt;tr&gt;&lt;td&gt;...</code> rows with name, course and marks (escaped)",
         "Write <code>submit(form_text)</code>: parse with parse_qs, post as JSON, return <code>&lt;p class='ok'&gt;Added NAME&lt;/p&gt;</code>, the 400 detail, or <code>Please fill every field</code> for anything else",
         "Print the table, submit Asha (FastAPI 78), John (marks 120) and Meena (no marks), then print the table again"],
        ["<table><tr><td>Riya</td><td>Python</td><td>91</td></tr><tr><td>Rahul</td><td>SQL</td><td>64</td></tr></table>", "<p class='ok'>Added Asha</p>",
         "<p class='error'>Marks must be 0-100</p>", "<p class='error'>Please fill every field</p>",
         "<table><tr><td>Riya</td><td>Python</td><td>91</td></tr><tr><td>Asha</td><td>FastAPI</td><td>78</td></tr><tr><td>Rahul</td><td>SQL</td><td>64</td></tr></table>"],
        f(r'''import html
from urllib.parse import parse_qs

app = FastAPI()
students = [{"name": "Riya", "course": "Python", "marks": 91}, {"name": "Rahul", "course": "SQL", "marks": 64}]


class StudentIn(BaseModel):
    name: str
    course: str
    marks: int


@app.get("/api/students")
def list_students():
    return sorted(students, key=lambda s: -s["marks"])


@app.post("/api/students", status_code=201)
def add_student(s: StudentIn):
    if not 0 <= s.marks <= 100:
        raise HTTPException(status_code=400, detail="Marks must be 0-100")
    students.append(s.model_dump())
    return s


client = TestClient(app)


def table_html():
    rows = [f"<tr><td>{html.escape(s['name'])}</td><td>{html.escape(s['course'])}</td><td>{s['marks']}</td></tr>"
            for s in client.get("/api/students").json()]
    return "<table>" + "".join(rows) + "</table>"


def submit(form_text):
    form = {key: values[0] for key, values in parse_qs(form_text).items()}
    r = client.post("/api/students", json=form)
    if r.status_code == 201:
        return f"<p class='ok'>Added {html.escape(form['name'])}</p>"
    detail = r.json()["detail"] if r.status_code == 400 else "Please fill every field"
    return f"<p class='error'>{html.escape(detail)}</p>"


print(table_html())
print(submit("name=Asha&course=FastAPI&marks=78"))
print(submit("name=John&course=SQL&marks=120"))
print(submit("name=Meena&course=SQL"))
print(table_html())
'''),
        "In a real browser page, JavaScript's fetch() does what client.get and client.post do here.",
        starter=START),
      F("Fix the navigation bar",
        "Two mistakes. Fix them.",
        ["The API path is <code>/api/menu</code>.",
         "Escape the labels: <code>html.escape(item[\"label\"])</code>, so Q&amp;A is safe HTML."],
        f(r'''import html

app = FastAPI()


@app.get("/api/menu")
def menu():
    return [{"label": "Home", "url": "/"}, {"label": "Q&A", "url": "/qa"}]


client = TestClient(app)


def nav():
    links = [f'<a href="{item["url"]}">{item["label"]}</a>' for item in client.get("/api/menus").json()]
    return "<nav>" + " | ".join(links) + "</nav>"


print(nav())
'''),
        '<nav><a href="/">Home</a> | <a href="/qa">Q&amp;A</a></nav>',
        f(r'''import html

app = FastAPI()


@app.get("/api/menu")
def menu():
    return [{"label": "Home", "url": "/"}, {"label": "Q&A", "url": "/qa"}]


client = TestClient(app)


def nav():
    links = [f'<a href="{item["url"]}">{html.escape(item["label"])}</a>' for item in client.get("/api/menu").json()]
    return "<nav>" + " | ".join(links) + "</nav>"


print(nav())
'''),
        "A 404 body is a dict, and looping over a dict gives its keys (strings), hence the confusing error."),
      [("What does the UI layer do here?", ["Turns API JSON into HTML and sends form data to the API", "Runs SQL", "Defines models", "Hashes passwords"], 0, "The front end."),
       ("Why does the page call the API instead of reading the list directly?", ["The API is the only way in, so its rules always apply", "Lists can't be read", "It's faster", "Python requires it"], 0, "One gateway."),
       ("Which status means show the success message?", ["201", "400", "404", "422"], 0, "Created."),
       ("Why escape the name in the success message?", ["The name came from the user", "It's too long", "To translate it", "SQL needs it"], 0, "Always escape."),
       ("What does sorting by <code>-s[\"marks\"]</code> do?", ["Highest marks first", "Lowest first", "Alphabetical", "Nothing"], 0, "Negate to reverse."),
       ("What does Meena's form get back, and why?", ["A validation error, because marks is missing", "201", "404", "The table"], 0, "Required field."),
       ("Which browser feature replaces TestClient in a real page?", ["fetch()", "localStorage", "CSS", "alert()"], 0, "HTTP from JavaScript."),
       ("Should the front end trust its own checks and skip the API's?", ["No, the API must check everything", "Yes", "Only for admins", "Only for numbers"], 0, "Clients can be bypassed."),
       ("What does <code>&amp;</code> look like after html.escape?", ["The entity for an ampersand", "Unchanged", "Removed", "A space"], 0, "So it can't start a code of its own."),
       ("Where does the error message on the page come from?", ["The API's detail field", "The database", "CSS", "The URL"], 0, "One source of truth.")]),

    S("Reports and exports",
      W("Summarise and download",
        "Reports turn rows into answers (averages, toppers, who failed) and exports let people take the data away as CSV or JSON. io.StringIO lets the csv module write into a string instead of a file.",
        ["Keep four students: Riya Python 91, Rahul SQL 64, Asha Python 78, John SQL 35",
         "Add GET /api/report returning count, average, top, failed (under 40) and by_course averages",
         "Add GET /api/export/csv and /api/export/json, each returning <code>{\"filename\", \"content\"}</code>; write the CSV with DictWriter into <code>io.StringIO</code> using <code>lineterminator=\"\\n\"</code>",
         "Print <code>Report: {...}</code>, <code>students.csv lines: 5</code> and <code>First CSV row: Riya,Python,91</code>",
         "Read the CSV back and print <code>CSV marks are text: True</code>; print <code>JSON round trip equal: True</code>"],
        ["Report: {'count': 4, 'average': 67.0, 'top': 'Riya', 'failed': ['John'], 'by_course': {'Python': 84.5, 'SQL': 49.5}}", "students.csv lines: 5",
         "First CSV row: Riya,Python,91", "CSV marks are text: True", "JSON round trip equal: True"],
        f(r'''import csv
import io
import json

app = FastAPI()
students = [
    {"name": "Riya", "course": "Python", "marks": 91},
    {"name": "Rahul", "course": "SQL", "marks": 64},
    {"name": "Asha", "course": "Python", "marks": 78},
    {"name": "John", "course": "SQL", "marks": 35},
]


@app.get("/api/report")
def report():
    marks = [s["marks"] for s in students]
    courses = {}
    for s in students:
        courses.setdefault(s["course"], []).append(s["marks"])
    return {
        "count": len(students),
        "average": round(sum(marks) / len(marks), 1),
        "top": max(students, key=lambda s: s["marks"])["name"],
        "failed": [s["name"] for s in students if s["marks"] < 40],
        "by_course": {c: round(sum(m) / len(m), 1) for c, m in sorted(courses.items())},
    }


@app.get("/api/export/csv")
def export_csv():
    buffer = io.StringIO()
    writer = csv.DictWriter(buffer, fieldnames=["name", "course", "marks"], lineterminator="\n")
    writer.writeheader()
    writer.writerows(students)
    return {"filename": "students.csv", "content": buffer.getvalue()}


@app.get("/api/export/json")
def export_json():
    return {"filename": "students.json", "content": json.dumps(students)}


client = TestClient(app)
print("Report:", client.get("/api/report").json())
csv_file = client.get("/api/export/csv").json()
lines = csv_file["content"].splitlines()
print(csv_file["filename"], "lines:", len(lines))
print("First CSV row:", lines[1])
back = list(csv.DictReader(io.StringIO(csv_file["content"])))
print("CSV marks are text:", back[0]["marks"] == "91")
json_file = client.get("/api/export/json").json()
print("JSON round trip equal:", json.loads(json_file["content"]) == students)
'''),
        "A real export returns the file itself: Response(content, media_type=\"text/csv\") with a Content-Disposition header. JSON wrapping keeps this example small.",
        starter=START),
      F("Fix the CSV export",
        "Two mistakes. Fix them.",
        ["Every key in the rows must be a field: <code>fieldnames=[\"item\", \"qty\"]</code>.",
         "Call the method: <code>buffer.getvalue().strip()</code>."],
        r'''import csv
import io

rows = [{"item": "pen", "qty": 2}, {"item": "bag", "qty": 1}]
buffer = io.StringIO()
writer = csv.DictWriter(buffer, fieldnames=["item"], lineterminator="\n")
writer.writeheader()
writer.writerows(rows)
print(buffer.getvalue)
''',
        "item,qty\npen,2\nbag,1",
        r'''import csv
import io

rows = [{"item": "pen", "qty": 2}, {"item": "bag", "qty": 1}]
buffer = io.StringIO()
writer = csv.DictWriter(buffer, fieldnames=["item", "qty"], lineterminator="\n")
writer.writeheader()
writer.writerows(rows)
print(buffer.getvalue().strip())
''',
        "dict contains fields not in fieldnames means a row has a key the writer wasn't told about."),
      [("What does <code>io.StringIO</code> give you?", ["A file-like object that stores text in memory", "A real file on disk", "A database", "A network socket"], 0, "No disk needed."),
       ("What does <code>buffer.getvalue()</code> return?", ["Everything written so far, as a string", "The first line", "The file name", "Nothing"], 0, "The CSV text."),
       ("Why set <code>lineterminator=\"\\n\"</code>?", ["The csv module uses \\r\\n by default", "It's required for JSON", "To add blank lines", "No reason"], 0, "Unix line endings."),
       ("What does <code>setdefault(key, []).append(x)</code> do?", ["Groups values into a list per key", "Replaces the list", "Raises an error", "Sorts keys"], 0, "Grouping."),
       ("Which export keeps marks as numbers?", ["JSON", "CSV", "Both", "Neither"], 0, "CSV is all text."),
       ("What's the average of 64 and 35?", ["49.5", "50", "49", "99"], 0, "99 / 2."),
       ("Who failed here?", ["John (35)", "Rahul (64)", "Nobody", "Asha"], 0, "Under 40."),
       ("How does a browser know to download a file?", ["A Content-Disposition: attachment header", "The URL ends in /download", "JSON says so", "It guesses"], 0, "HTTP header."),
       ("Which media type is CSV?", ["text/csv", "application/json", "text/html", "image/png"], 0, "Content-Type."),
       ("Why compute reports on the server?", ["Every client gets the same numbers, and raw data stays private", "Browsers can't add", "It's required", "No reason"], 0, "One source of truth.")]),

    S("Testing the app",
      W("Prove it works with tests",
        "Tests are small functions that call the app and assert what should happen. A tiny runner calls every test_ function and counts passes. The last test fails until the feature exists: add it, and everything passes.",
        ["Build a todo API: POST /api/todos (201; 400 <code>title required</code> for a blank title) and PUT /api/todos/{todo_id}/done (404 if unknown), plus GET /api/todos",
         "Write six tests: create returns 201 and the todo, blank title is 400, missing title is 422, finishing marks done, unknown id is 404, and the list route returns 200",
         "Collect every global whose name starts with <code>test_</code>, run each in try/except AssertionError and print <code>PASS name</code> or <code>FAIL name</code>",
         "Print <code>6 passed, 0 failed</code>"],
        ["PASS test_create_returns_201_and_todo", "PASS test_blank_title_is_400", "PASS test_missing_title_is_422", "PASS test_finish_marks_done",
         "PASS test_finish_unknown_is_404", "PASS test_list_route_exists", "6 passed, 0 failed"],
        f(r'''app = FastAPI()
todos = {}


class TodoIn(BaseModel):
    title: str


@app.post("/api/todos", status_code=201)
def create(todo: TodoIn):
    if not todo.title.strip():
        raise HTTPException(status_code=400, detail="title required")
    todo_id = len(todos) + 1
    todos[todo_id] = {"id": todo_id, "title": todo.title.strip(), "done": False}
    return todos[todo_id]


@app.get("/api/todos")
def list_todos():
    return list(todos.values())


@app.put("/api/todos/{todo_id}/done")
def finish(todo_id: int):
    if todo_id not in todos:
        raise HTTPException(status_code=404, detail="not found")
    todos[todo_id]["done"] = True
    return todos[todo_id]


client = TestClient(app)


def test_create_returns_201_and_todo():
    r = client.post("/api/todos", json={"title": " Write tests "})
    assert r.status_code == 201
    assert r.json() == {"id": 1, "title": "Write tests", "done": False}


def test_blank_title_is_400():
    assert client.post("/api/todos", json={"title": "  "}).status_code == 400


def test_missing_title_is_422():
    assert client.post("/api/todos", json={}).status_code == 422


def test_finish_marks_done():
    assert client.put("/api/todos/1/done").json()["done"] is True


def test_finish_unknown_is_404():
    assert client.put("/api/todos/99/done").status_code == 404


def test_list_route_exists():
    assert client.get("/api/todos").status_code == 200


tests = [func for name, func in list(globals().items()) if name.startswith("test_")]
passed = 0
for test in tests:
    try:
        test()
        passed += 1
        print("PASS", test.__name__)
    except AssertionError:
        print("FAIL", test.__name__)
print(f"{passed} passed, {len(tests) - passed} failed")
'''),
        "This is what pytest automates: on your computer, save the test_ functions in test_app.py and run pytest.",
        starter=START),
      F("Fix the discount tests",
        "Two mistakes. Fix them.",
        ["Prices are whole rupees: use <code>//</code> so 15% of 999 rounds down to 149.",
         "Run every test: add <code>test_rounding</code> to the list."],
        r'''def apply_discount(price, percent):
    return price - price * percent / 100


def test_ten_percent():
    assert apply_discount(500, 10) == 450


def test_no_discount():
    assert apply_discount(500, 0) == 500


def test_rounding():
    assert apply_discount(999, 15) == 850


passed = 0
for test in [test_ten_percent, test_no_discount]:
    try:
        test()
        passed += 1
        print("PASS", test.__name__)
    except AssertionError:
        print("FAIL", test.__name__)
print(passed, "passed")
''',
        "PASS test_ten_percent\nPASS test_no_discount\nPASS test_rounding\n3 passed",
        r'''def apply_discount(price, percent):
    return price - price * percent // 100


def test_ten_percent():
    assert apply_discount(500, 10) == 450


def test_no_discount():
    assert apply_discount(500, 0) == 500


def test_rounding():
    assert apply_discount(999, 15) == 850


passed = 0
for test in [test_ten_percent, test_no_discount, test_rounding]:
    try:
        test()
        passed += 1
        print("PASS", test.__name__)
    except AssertionError:
        print("FAIL", test.__name__)
print(passed, "passed")
''',
        "A test that never runs can't fail: make sure the runner picks up every test."),
      [("What does <code>assert x == y</code> do when they differ?", ["Raises AssertionError", "Prints a warning", "Returns False", "Nothing"], 0, "The test fails."),
       ("What's a good test name?", ["One that says what should happen, like test_blank_title_is_400", "test1", "abc", "do_it"], 0, "Readable failures."),
       ("Which tool runs test_ functions automatically?", ["pytest", "pip", "uvicorn", "sqlite3"], 0, "pip install pytest."),
       ("Why test error cases like 404 and 422?", ["Errors are behaviour too, and they break silently", "They never break", "It's required", "To slow the app"], 0, "Cover both paths."),
       ("What does <code>globals()</code> return?", ["A dict of the module's global names", "Only functions", "Local variables", "Imports only"], 0, "Name to object."),
       ("Why might a test pass while the code is wrong?", ["The test never ran, or it checks the wrong thing", "Python bug", "Tests can't be wrong", "It can't"], 0, "Test your tests."),
       ("What does TestClient avoid in tests?", ["Starting a real server", "Writing asserts", "Using Python", "Defining routes"], 0, "Fast and simple."),
       ("When should tests run?", ["Before every commit or deploy (often in CI)", "Once a year", "Never", "Only after bugs"], 0, "Catch problems early."),
       ("What's a failing test that names a missing feature called in TDD?", ["A red test you make green by building the feature", "A syntax error", "A crash", "Dead code"], 0, "Red, green, refactor."),
       ("What does <code>999 * 15 // 100</code> give?", ["149", "149.85", "150", "14985"], 0, "Floor division.")]),
]
