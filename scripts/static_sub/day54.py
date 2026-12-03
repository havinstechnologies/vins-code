from .helpers import S, T, W, F

DAY = 54  # Python + SQL: CRUD operations (mysql-connector pattern, run with sqlite3)

TOPIC = T(
    "Python Database CRUD",
    "Connect, cursor, execute with parameters, fetch, commit and rollback; Create, Read, Update, Delete functions; dict rows; SQL injection; a repository class; database errors",
    W("Build a CRUD module",
      "CRUD means Create, Read, Update, Delete: the four things every app does with data. With mysql-connector you'd write mysql.connector.connect(host=..., user=..., password=..., database=...) and %s placeholders; the steps (connect, execute, commit) are the same with sqlite3 and ?.",
      ["Connect to <code>\":memory:\"</code>, set <code>conn.row_factory = sqlite3.Row</code> and create <code>students(id, name NOT NULL, email UNIQUE, marks)</code>",
       "Write <code>create_student(name, email, marks)</code> returning <code>lastrowid</code>, and <code>read_student(id)</code> returning a dict or None",
       "Write <code>update_marks(id, marks)</code> and <code>delete_student(id)</code>, each returning <code>rowcount == 1</code>; commit after every change",
       "Create Riya (88) and Rahul (72) and print <code>Created: 1 2</code> and <code>Read: {'id': 1, 'name': 'Riya', 'email': 'riya@vinscode.site', 'marks': 88}</code>",
       "Print <code>Update: True False</code> (Rahul to 80, then id 99) and <code>Rahul now: 80</code>",
       "Print <code>Delete: True False</code> (Riya twice), <code>Read deleted: None</code> and <code>Left: [{'name': 'Rahul', 'marks': 80}]</code>"],
      ["Created: 1 2", "Read: {'id': 1, 'name': 'Riya', 'email': 'riya@vinscode.site', 'marks': 88}", "Update: True False", "Rahul now: 80", "Delete: True False",
       "Read deleted: None", "Left: [{'name': 'Rahul', 'marks': 80}]"],
      r'''import sqlite3

conn = sqlite3.connect(":memory:")
conn.row_factory = sqlite3.Row
conn.execute("CREATE TABLE students (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT UNIQUE, marks INTEGER)")


def create_student(name, email, marks):
    cur = conn.execute("INSERT INTO students (name, email, marks) VALUES (?, ?, ?)", (name, email, marks))
    conn.commit()
    return cur.lastrowid


def read_student(student_id):
    row = conn.execute("SELECT * FROM students WHERE id = ?", (student_id,)).fetchone()
    return dict(row) if row else None


def update_marks(student_id, marks):
    cur = conn.execute("UPDATE students SET marks = ? WHERE id = ?", (marks, student_id))
    conn.commit()
    return cur.rowcount == 1


def delete_student(student_id):
    cur = conn.execute("DELETE FROM students WHERE id = ?", (student_id,))
    conn.commit()
    return cur.rowcount == 1


riya = create_student("Riya", "riya@vinscode.site", 88)
rahul = create_student("Rahul", "rahul@vinscode.site", 72)
print("Created:", riya, rahul)
print("Read:", read_student(riya))
print("Update:", update_marks(rahul, 80), update_marks(99, 50))
print("Rahul now:", read_student(rahul)["marks"])
print("Delete:", delete_student(riya), delete_student(riya))
print("Read deleted:", read_student(riya))
print("Left:", [dict(r) for r in conn.execute("SELECT name, marks FROM students")])
''',
      "conn.execute() is a shortcut that makes a cursor for you; mysql-connector always needs conn.cursor() first."),
    F("Fix the task store",
      "This program has 3 mistakes. Fix them so it prints exactly the expected output.",
      ["Parameters go in a tuple, even just one: <code>(title,)</code>.",
       "<code>(task_id)</code> is just a number in brackets; a one-item tuple needs a comma: <code>(task_id,)</code>.",
       "Each row is a tuple: print <code>open_tasks[0][0]</code>."],
      r'''import sqlite3

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE tasks (id INTEGER PRIMARY KEY, title TEXT, done INTEGER DEFAULT 0)")


def add_task(title):
    conn.execute("INSERT INTO tasks (title) VALUES (?)", title)
    conn.commit()


def finish(task_id):
    conn.execute("UPDATE tasks SET done = 1 WHERE id = ?", (task_id))
    conn.commit()


add_task("learn SQL")
add_task("build API")
finish(1)
open_tasks = conn.execute("SELECT title FROM tasks WHERE done = 0").fetchall()
print("Open:", open_tasks[0])
print("Total:", conn.execute("SELECT COUNT(*) FROM tasks").fetchone()[0])
''',
      "Open: build API\nTotal: 2",
      r'''import sqlite3

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE tasks (id INTEGER PRIMARY KEY, title TEXT, done INTEGER DEFAULT 0)")


def add_task(title):
    conn.execute("INSERT INTO tasks (title) VALUES (?)", (title,))
    conn.commit()


def finish(task_id):
    conn.execute("UPDATE tasks SET done = 1 WHERE id = ?", (task_id,))
    conn.commit()


add_task("learn SQL")
add_task("build API")
finish(1)
open_tasks = conn.execute("SELECT title FROM tasks WHERE done = 0").fetchall()
print("Open:", open_tasks[0][0])
print("Total:", conn.execute("SELECT COUNT(*) FROM tasks").fetchone()[0])
''',
      "A string passed as parameters is read letter by letter: \"learn SQL\" looks like 9 values.",
      mistakes=3),
)

QUIZ = [
    ("What does CRUD stand for?", ["Create, Read, Update, Delete", "Copy, Run, Undo, Drop", "Connect, Request, Use, Disconnect", "Cursor, Row, Update, Data"], 0,
     "The four basic data operations."),
    ("Which SQL statement does Create map to?", ["INSERT", "CREATE TABLE only", "SELECT", "UPDATE"], 0,
     "Create a row."),
    ("What's <code>(5)</code> in Python?", ["Just the number 5", "A one-item tuple", "A list", "An error"], 0,
     "(5,) is a tuple."),
    ("How does mysql-connector return rows as dicts?", ["conn.cursor(dictionary=True)", "conn.row_factory = dict", "cursor.as_dict()", "It can't"], 0,
     "sqlite3 uses sqlite3.Row."),
    ("Why commit after INSERT, UPDATE and DELETE?", ["Changes aren't saved until you commit", "To close the cursor", "To read rows", "It's optional"], 0,
     "Or use with conn:."),
]

SUBS = [
    S("Connections and cursors",
      W("Open, use and close",
        "A connection is the link to the database; a cursor runs statements and holds results. Using the connection in a with block commits on success and rolls back on an error. After close() the connection can't be used.",
        ["Connect, make a cursor, create <code>logs(id, message)</code> and print <code>Cursor type: Cursor</code>",
         "Insert two messages inside <code>with conn:</code> and print <code>After with: 2</code>",
         "Insert a third inside <code>with conn:</code> but raise <code>ValueError(\"something broke\")</code>; print <code>Error: something broke</code> and <code>Rolled back: 2</code>",
         "Select the messages and print <code>First: ('started',)</code> with fetchone and <code>Rest: [('loaded',)]</code> with fetchall",
         "Close the connection, try another query and print <code>Closed: Cannot operate on a closed database.</code>"],
        ["Cursor type: Cursor", "After with: 2", "Error: something broke", "Rolled back: 2", "First: ('started',)", "Rest: [('loaded',)]", "Closed: Cannot operate on a closed database."],
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
cur = conn.cursor()
cur.execute("CREATE TABLE logs (id INTEGER PRIMARY KEY, message TEXT)")
print("Cursor type:", type(cur).__name__)

with conn:
    conn.execute("INSERT INTO logs (message) VALUES (?)", ("started",))
    conn.execute("INSERT INTO logs (message) VALUES (?)", ("loaded",))
print("After with:", conn.execute("SELECT COUNT(*) FROM logs").fetchone()[0])

try:
    with conn:
        conn.execute("INSERT INTO logs (message) VALUES (?)", ("half done",))
        raise ValueError("something broke")
except ValueError as e:
    print("Error:", e)
print("Rolled back:", conn.execute("SELECT COUNT(*) FROM logs").fetchone()[0])

cur.execute("SELECT message FROM logs ORDER BY id")
print("First:", cur.fetchone())
print("Rest:", cur.fetchall())
conn.close()
try:
    conn.execute("SELECT 1")
except sqlite3.ProgrammingError as e:
    print("Closed:", e)
''',
        "with conn: manages the transaction, not the connection: it doesn't close it."),
      F("Fix the notes connection",
        "Two mistakes. Fix them.",
        ["<code>cursor</code> is a method: <code>conn.cursor()</code>.",
         "Close the connection after you've finished reading, not before."],
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
cur = conn.cursor
cur.execute("CREATE TABLE notes (text TEXT)")
cur.execute("INSERT INTO notes VALUES (?)", ("hello",))
conn.close()
print(cur.execute("SELECT text FROM notes").fetchone()[0])
''',
        "hello",
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
cur = conn.cursor()
cur.execute("CREATE TABLE notes (text TEXT)")
cur.execute("INSERT INTO notes VALUES (?)", ("hello",))
print(cur.execute("SELECT text FROM notes").fetchone()[0])
conn.close()
''',
        "'builtin_function_or_method' object has no attribute 'execute' means a method wasn't called."),
      [("What does a cursor do?", ["Runs SQL statements and holds their results", "Stores the database file", "Draws tables", "Encrypts data"], 0, "cur.execute(...)."),
       ("What does <code>with conn:</code> do when the block raises an error?", ["Rolls back the changes", "Commits anyway", "Closes Python", "Nothing"], 0, "All or nothing."),
       ("Does <code>with conn:</code> close a sqlite3 connection?", ["No, it only commits or rolls back", "Yes", "Only on errors", "Only in MySQL"], 0, "Call close() yourself."),
       ("After <code>fetchone()</code>, what does <code>fetchall()</code> return?", ["The remaining rows", "All rows again", "Nothing ever", "The first row"], 0, "The cursor moves on."),
       ("Which error does using a closed connection raise?", ["sqlite3.ProgrammingError", "ValueError", "OSError", "KeyError"], 0, "Cannot operate on a closed database."),
       ("Which arguments does <code>mysql.connector.connect</code> usually need?", ["host, user, password, database", "only a file name", "a URL only", "nothing"], 0, "A server connection."),
       ("Why close database connections?", ["To free the server's limited connections", "To delete data", "It's never needed", "To commit"], 0, "Servers have limits."),
       ("Where should database passwords live?", ["In environment variables or a secrets file, not in code", "In the code", "In the table", "In comments"], 0, "Keep secrets out of git."),
       ("What does <code>conn.execute(...)</code> return in sqlite3?", ["A new cursor with the results", "A list", "The row count", "None"], 0, "A shortcut."),
       ("What's a transaction?", ["Changes that are committed or rolled back together", "One connection", "A cursor", "A table"], 0, "Atomic.")]),

    S("Rows as dictionaries",
      W("Read rows by column name",
        "By default rows are tuples, so you read them by position. Set conn.row_factory = sqlite3.Row and rows can be read by column name and turned into dicts, which is exactly what an API needs to send JSON.",
        ["Create <code>courses(code, title, fee)</code> with PY Python 4999, DB Databases 3999 and API FastAPI 5999",
         "Fetch PY before setting row_factory and print <code>Plain row: ('PY', 'Python', 4999)</code>",
         "Set <code>conn.row_factory = sqlite3.Row</code>, fetch it again and print <code>By name: Python 4999</code> and <code>Keys: ['code', 'title', 'fee']</code>",
         "Print <code>As dict: {'code': 'PY', 'title': 'Python', 'fee': 4999}</code>",
         "Print all courses as dicts sorted by fee (highest first) and <code>Total fees: 14997</code>"],
        ["Plain row: ('PY', 'Python', 4999)", "By name: Python 4999", "Keys: ['code', 'title', 'fee']", "As dict: {'code': 'PY', 'title': 'Python', 'fee': 4999}",
         "All: [{'code': 'API', 'fee': 5999}, {'code': 'PY', 'fee': 4999}, {'code': 'DB', 'fee': 3999}]", "Total fees: 14997"],
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE courses (code TEXT PRIMARY KEY, title TEXT, fee INTEGER)")
conn.executemany("INSERT INTO courses VALUES (?, ?, ?)", [("PY", "Python", 4999), ("DB", "Databases", 3999), ("API", "FastAPI", 5999)])

print("Plain row:", conn.execute("SELECT * FROM courses WHERE code = 'PY'").fetchone())
conn.row_factory = sqlite3.Row
row = conn.execute("SELECT * FROM courses WHERE code = 'PY'").fetchone()
print("By name:", row["title"], row["fee"])
print("Keys:", row.keys())
print("As dict:", dict(row))
rows = conn.execute("SELECT code, fee FROM courses ORDER BY fee DESC").fetchall()
print("All:", [dict(r) for r in rows])
print("Total fees:", sum(r["fee"] for r in rows))
''',
        "row_factory affects queries run after it's set, so set it right after connecting."),
      F("Fix the user lookup",
        "Two mistakes. Fix them.",
        ["Set <code>conn.row_factory = sqlite3.Row</code> before running the query.",
         "Rows are read with brackets: <code>user[\"city\"]</code>."],
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, city TEXT)")
conn.execute("INSERT INTO users (name, city) VALUES ('Riya', 'Pune')")
user = conn.execute("SELECT * FROM users").fetchone()
conn.row_factory = sqlite3.Row
print(user["name"], "lives in", user.city)
''',
        "Riya lives in Pune",
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
conn.row_factory = sqlite3.Row
conn.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, city TEXT)")
conn.execute("INSERT INTO users (name, city) VALUES ('Riya', 'Pune')")
user = conn.execute("SELECT * FROM users").fetchone()
print(user["name"], "lives in", user["city"])
''',
        "tuple indices must be integers or slices, not str means the row is still a plain tuple."),
      [("What type is a row by default in sqlite3?", ["tuple", "dict", "list", "str"], 0, "Read by position."),
       ("What does <code>conn.row_factory = sqlite3.Row</code> enable?", ["Reading columns by name", "Faster inserts", "Automatic commits", "JSON output"], 0, "row[\"title\"]."),
       ("How do you turn a sqlite3.Row into a dict?", ["dict(row)", "row.to_dict()", "json(row)", "row.dict"], 0, "Easy JSON."),
       ("What does <code>row.keys()</code> return?", ["The column names", "The values", "The table name", "The row id"], 0, "['code', 'title', 'fee']."),
       ("Why are dict rows good for APIs?", ["They turn straight into JSON objects", "They're smaller", "SQL needs them", "They're encrypted"], 0, "{\"code\": \"PY\"}."),
       ("Can you still read a sqlite3.Row by position?", ["Yes, row[0] works too", "No", "Only with keys()", "Only in MySQL"], 0, "Both work."),
       ("What does mysql-connector's <code>cursor(dictionary=True)</code> return per row?", ["A dict", "A tuple", "A string", "A Row"], 0, "Same idea."),
       ("Does row_factory change rows already fetched?", ["No, only later queries", "Yes", "Only tuples", "Only on commit"], 0, "Set it early."),
       ("Can you use attribute access like <code>row.city</code> on sqlite3.Row?", ["No, use row[\"city\"]", "Yes", "Only for ints", "Only after commit"], 0, "Brackets."),
       ("What does <code>sum(r[\"fee\"] for r in rows)</code> do?", ["Adds the fee column of every row", "Counts rows", "Sorts rows", "Fails"], 0, "A generator.")]),

    S("Safe queries and SQL injection",
      W("See why placeholders matter",
        "Building SQL with f-strings lets user input change the query itself: that's SQL injection, one of the most common security bugs. Placeholders send values separately, so input is always treated as data.",
        ["Create <code>users(name, password, role)</code> with riya/s3cret/admin and rahul/hunter2/user",
         "Write <code>login_unsafe</code> (f-string SQL) and <code>login_safe</code> (? placeholders), each returning the matching role row or None",
         "Print <code>Unsafe, right password: ('user',)</code> and <code>Unsafe, attack: ('admin',)</code> for the password <code>' OR '1'='1</code>",
         "Print <code>Unsafe quote: syntax error</code> when the unsafe login gets the name <code>o'brien</code>",
         "Print <code>Safe, right password: ('user',)</code>, <code>Safe, attack: None</code> and <code>Safe quote: None</code>"],
        ["Unsafe, right password: ('user',)", "Unsafe, attack: ('admin',)", "Unsafe quote: syntax error", "Safe, right password: ('user',)", "Safe, attack: None", "Safe quote: None"],
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE users (name TEXT, password TEXT, role TEXT)")
conn.executemany("INSERT INTO users VALUES (?, ?, ?)", [("riya", "s3cret", "admin"), ("rahul", "hunter2", "user")])


def login_unsafe(name, password):
    sql = f"SELECT role FROM users WHERE name = '{name}' AND password = '{password}'"
    return conn.execute(sql).fetchone()


def login_safe(name, password):
    return conn.execute("SELECT role FROM users WHERE name = ? AND password = ?", (name, password)).fetchone()


attack = "' OR '1'='1"
print("Unsafe, right password:", login_unsafe("rahul", "hunter2"))
print("Unsafe, attack:", login_unsafe("anyone", attack))
try:
    login_unsafe("o'brien", "x")
except sqlite3.OperationalError:
    print("Unsafe quote: syntax error")
print("Safe, right password:", login_safe("rahul", "hunter2"))
print("Safe, attack:", login_safe("anyone", attack))
print("Safe quote:", login_safe("o'brien", "x"))
''',
        "Real apps also store password hashes, never plain passwords; this table only shows the injection."),
      F("Fix the product search",
        "Two mistakes. Fix them.",
        ["Don't build SQL with an f-string: use <code>WHERE name = ?</code> with <code>(name,)</code>.",
         "Parameters must be a tuple: <code>(limit,)</code>."],
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE products (name TEXT, price INTEGER)")
conn.executemany("INSERT INTO products VALUES (?, ?)", [("pen", 20), ("kid's bag", 650)])


def find(name):
    return conn.execute(f"SELECT price FROM products WHERE name = '{name}'").fetchone()[0]


def cheaper_than(limit):
    rows = conn.execute("SELECT name FROM products WHERE price < ?", limit).fetchall()
    return [r[0] for r in rows]


print(find("pen"))
print(find("kid's bag"))
print(cheaper_than(100))
''',
        "20\n650\n['pen']",
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE products (name TEXT, price INTEGER)")
conn.executemany("INSERT INTO products VALUES (?, ?)", [("pen", 20), ("kid's bag", 650)])


def find(name):
    return conn.execute("SELECT price FROM products WHERE name = ?", (name,)).fetchone()[0]


def cheaper_than(limit):
    rows = conn.execute("SELECT name FROM products WHERE price < ?", (limit,)).fetchall()
    return [r[0] for r in rows]


print(find("pen"))
print(find("kid's bag"))
print(cheaper_than(100))
''',
        "If an apostrophe in the data breaks a query, the query was built from strings."),
      [("What is SQL injection?", ["User input changing the meaning of a SQL query", "A fast insert", "A database backup", "A type of JOIN"], 0, "A top security bug."),
       ("How do you prevent it?", ["Pass values with placeholders, never build SQL from input", "Use longer passwords", "Use upper-case SQL", "Use LIMIT"], 0, "Parameters."),
       ("Why did <code>' OR '1'='1</code> log in?", ["It made the WHERE clause always true", "It guessed the password", "SQL ignores passwords", "It's a bug in SQLite"], 0, "OR '1'='1'."),
       ("Are placeholders also safer for names like o'brien?", ["Yes, quotes in values are handled for you", "No", "Only in MySQL", "Only for numbers"], 0, "No manual escaping."),
       ("Can placeholders stand for table or column names?", ["No, only values", "Yes", "Only in MySQL", "Only for ORDER BY"], 0, "Use a fixed allow-list for names."),
       ("Which is safe?", ["execute(\"... WHERE id = ?\", (user_id,))", "execute(f\"... WHERE id = {user_id}\")", "execute(\"... WHERE id = \" + user_id)", "execute(\"... WHERE id = %d\" % user_id)"], 0, "The driver binds values."),
       ("What does mysql-connector use as the placeholder?", ["%s for every type", "?", "{}", ":name only"], 0, "Not Python % formatting."),
       ("Why store password hashes instead of passwords?", ["A leaked table doesn't reveal the passwords", "Hashes are shorter", "SQL needs it", "To log in faster"], 0, "e.g. bcrypt."),
       ("Does validating input replace placeholders?", ["No, use both", "Yes", "Only for numbers", "Only for admins"], 0, "Defence in depth."),
       ("What does <code>fetchone()</code> return when login fails?", ["None", "An empty string", "False", "An error"], 0, "No matching row.")]),

    S("A repository class",
      W("Hide SQL behind methods",
        "A repository class keeps all the SQL for one table in one place. The rest of the app calls repo.add() or repo.get() and never writes SQL, which makes switching from SQLite to MySQL a change in one class.",
        ["Write <code>StudentRepository</code> that connects, sets row_factory and creates the table if needed",
         "Add <code>add</code> (returns the new id), <code>get</code> (dict or None), <code>find_by_course</code> (names, best marks first), <code>update_marks</code>, <code>delete</code> and <code>count</code>; use <code>with self.conn:</code> for changes",
         "Add Riya (Python 91), Rahul (SQL 78) and Asha (Python 95); print <code>Count: 3</code> and <code>Get 2: {'id': 2, 'name': 'Rahul', 'course': 'SQL', 'marks': 78}</code>",
         "Print <code>Python by marks: ['Asha', 'Riya']</code>, <code>Update 2: True</code> and <code>Delete 1: True</code>",
         "Print <code>Get 1: None</code> and <code>Count: 2</code>"],
        ["Count: 3", "Get 2: {'id': 2, 'name': 'Rahul', 'course': 'SQL', 'marks': 78}", "Python by marks: ['Asha', 'Riya']", "Update 2: True", "Delete 1: True", "Get 1: None",
         "Count: 2"],
        r'''import sqlite3


class StudentRepository:
    def __init__(self, path=":memory:"):
        self.conn = sqlite3.connect(path)
        self.conn.row_factory = sqlite3.Row
        self.conn.execute("""CREATE TABLE IF NOT EXISTS students (
            id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, course TEXT, marks INTEGER)""")

    def add(self, name, course, marks):
        with self.conn:
            cur = self.conn.execute("INSERT INTO students (name, course, marks) VALUES (?, ?, ?)", (name, course, marks))
        return cur.lastrowid

    def get(self, student_id):
        row = self.conn.execute("SELECT * FROM students WHERE id = ?", (student_id,)).fetchone()
        return dict(row) if row else None

    def find_by_course(self, course):
        rows = self.conn.execute("SELECT name FROM students WHERE course = ? ORDER BY marks DESC", (course,)).fetchall()
        return [r["name"] for r in rows]

    def update_marks(self, student_id, marks):
        with self.conn:
            cur = self.conn.execute("UPDATE students SET marks = ? WHERE id = ?", (marks, student_id))
        return cur.rowcount == 1

    def delete(self, student_id):
        with self.conn:
            cur = self.conn.execute("DELETE FROM students WHERE id = ?", (student_id,))
        return cur.rowcount == 1

    def count(self):
        return self.conn.execute("SELECT COUNT(*) FROM students").fetchone()[0]


repo = StudentRepository()
for name, course, marks in [("Riya", "Python", 91), ("Rahul", "SQL", 78), ("Asha", "Python", 95)]:
    repo.add(name, course, marks)
print("Count:", repo.count())
print("Get 2:", repo.get(2))
print("Python by marks:", repo.find_by_course("Python"))
print("Update 2:", repo.update_marks(2, 85))
print("Delete 1:", repo.delete(1))
print("Get 1:", repo.get(1))
print("Count:", repo.count())
''',
        "This is the layer a FastAPI route calls: the route handles HTTP, the repository handles SQL."),
      F("Fix the notes repository",
        "Two mistakes. Fix them.",
        ["The new row's id is <code>cur.lastrowid</code>; rowcount is how many rows changed.",
         "Inside a method, the connection is <code>self.conn</code>."],
        r'''import sqlite3


class NoteRepo:
    def __init__(self):
        self.conn = sqlite3.connect(":memory:")
        self.conn.execute("CREATE TABLE notes (id INTEGER PRIMARY KEY, text TEXT)")

    def add(self, text):
        cur = self.conn.execute("INSERT INTO notes (text) VALUES (?)", (text,))
        return cur.rowcount

    def all(self):
        return [r[0] for r in conn.execute("SELECT text FROM notes ORDER BY id")]


repo = NoteRepo()
first = repo.add("buy milk")
second = repo.add("call Riya")
print("Ids:", first, second)
print("Notes:", repo.all())
''',
        "Ids: 1 2\nNotes: ['buy milk', 'call Riya']",
        r'''import sqlite3


class NoteRepo:
    def __init__(self):
        self.conn = sqlite3.connect(":memory:")
        self.conn.execute("CREATE TABLE notes (id INTEGER PRIMARY KEY, text TEXT)")

    def add(self, text):
        cur = self.conn.execute("INSERT INTO notes (text) VALUES (?)", (text,))
        return cur.lastrowid

    def all(self):
        return [r[0] for r in self.conn.execute("SELECT text FROM notes ORDER BY id")]


repo = NoteRepo()
first = repo.add("buy milk")
second = repo.add("call Riya")
print("Ids:", first, second)
print("Notes:", repo.all())
''',
        "You can loop over a cursor directly: each step gives the next row."),
      [("What's the job of a repository class?", ["Keep all SQL for one kind of data in one place", "Draw the UI", "Replace the database", "Store passwords"], 0, "A data layer."),
       ("Why does that make switching to MySQL easier?", ["Only the repository's SQL and connection need to change", "MySQL reads SQLite files", "It doesn't help", "Python converts it"], 0, "One place."),
       ("What should <code>get()</code> return for a missing id?", ["None", "An empty dict always", "An error string", "0"], 0, "Caller decides (e.g. 404)."),
       ("What does <code>cur.lastrowid</code> give?", ["The id of the row just inserted", "The number of rows", "The last column", "The table size"], 0, "New id."),
       ("What does <code>rowcount == 1</code> tell you after DELETE?", ["Exactly one row was deleted", "The table has one row", "Nothing", "The id is 1"], 0, "Found and removed."),
       ("Why use <code>with self.conn:</code> for changes?", ["Commits on success, rolls back on error", "It closes the connection", "It makes reads faster", "It's required for SELECT"], 0, "Transactions."),
       ("Why does the constructor use CREATE TABLE IF NOT EXISTS?", ["So it works with an existing database file", "It's faster", "It deletes old data", "It's required"], 0, "Re-runnable."),
       ("Which layer should validate that marks are 0-100?", ["The service or API layer before calling the repository (and a CHECK constraint)", "Only the HTML", "Nobody", "Only the cursor"], 0, "Validate input early."),
       ("What does <code>for r in cursor</code> do?", ["Loops over the result rows", "Loops over columns", "Raises an error", "Commits"], 0, "Cursors are iterable."),
       ("What's an ORM like SQLAlchemy?", ["A library that maps classes to tables so you write less SQL", "A database", "A web server", "A JSON format"], 0, "Builds on these ideas.")]),

    S("Handling database errors",
      W("Turn errors into messages",
        "Database calls fail in predictable ways: IntegrityError (a rule like UNIQUE or NOT NULL), OperationalError (bad SQL or a missing table) and ProgrammingError (wrong number of values). Catch each one and report it clearly.",
        ["Create <code>users(email TEXT PRIMARY KEY, name TEXT NOT NULL)</code>",
         "Write <code>run(sql, params=())</code> that executes inside <code>with conn:</code> and returns <code>ok (1 row)</code>, <code>rejected: ...</code> (text before the colon), <code>bad SQL: ...</code> or <code>wrong number of values</code>",
         "Run: a good insert, the same email again, a NULL name, a missing table <code>user</code>, too few values, and <code>SELEC * FROM users</code>",
         "Print each result, then <code>Users: 1</code>"],
        ["ok (1 row)", "rejected: UNIQUE constraint failed", "rejected: NOT NULL constraint failed", "bad SQL: no such table: user", "wrong number of values",
         'bad SQL: near "SELEC": syntax error', "Users: 1"],
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE users (email TEXT PRIMARY KEY, name TEXT NOT NULL)")


def run(sql, params=()):
    try:
        with conn:
            cur = conn.execute(sql, params)
        return f"ok ({cur.rowcount} row)"
    except sqlite3.IntegrityError as e:
        return "rejected: " + str(e).split(":")[0]
    except sqlite3.OperationalError as e:
        return f"bad SQL: {e}"
    except sqlite3.ProgrammingError:
        return "wrong number of values"


INSERT = "INSERT INTO users VALUES (?, ?)"
print(run(INSERT, ("riya@vinscode.site", "Riya")))
print(run(INSERT, ("riya@vinscode.site", "Copy")))
print(run(INSERT, ("asha@vinscode.site", None)))
print(run("INSERT INTO user VALUES (?, ?)", ("b@vinscode.site", "B")))
print(run(INSERT, ("c@vinscode.site",)))
print(run("SELEC * FROM users"))
print("Users:", conn.execute("SELECT COUNT(*) FROM users").fetchone()[0])
''',
        "In mysql-connector all of these are mysql.connector.Error; e.errno tells them apart (1062 is a duplicate key)."),
      F("Fix the email store",
        "Two mistakes. Fix them.",
        ["A duplicate breaks the UNIQUE rule: catch <code>sqlite3.IntegrityError</code>.",
         "The table is called <code>emails</code>."],
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE emails (address TEXT UNIQUE)")


def add(address):
    try:
        conn.execute("INSERT INTO emails VALUES (?)", (address,))
        return "added"
    except sqlite3.OperationalError:
        return "duplicate"


print(add("riya@vinscode.site"))
print(add("riya@vinscode.site"))
print("Stored:", conn.execute("SELECT COUNT(*) FROM email").fetchone()[0])
''',
        "added\nduplicate\nStored: 1",
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE emails (address TEXT UNIQUE)")


def add(address):
    try:
        conn.execute("INSERT INTO emails VALUES (?)", (address,))
        return "added"
    except sqlite3.IntegrityError:
        return "duplicate"


print(add("riya@vinscode.site"))
print(add("riya@vinscode.site"))
print("Stored:", conn.execute("SELECT COUNT(*) FROM emails").fetchone()[0])
''',
        "Read the error class name in the traceback; that's the one to catch."),
      [("Which error means a constraint like UNIQUE was broken?", ["IntegrityError", "OperationalError", "ProgrammingError", "ValueError"], 0, "Data rule."),
       ("Which error means a missing table or a SQL typo?", ["OperationalError", "IntegrityError", "KeyError", "TypeError"], 0, "Bad SQL."),
       ("Which error means the wrong number of ? values?", ["ProgrammingError", "IntegrityError", "IndexError", "OSError"], 0, "Bindings."),
       ("What's the base class of all sqlite3 errors?", ["sqlite3.Error", "Exception only", "OSError", "DatabaseFail"], 0, "Catch-all for the module."),
       ("Which mysql-connector errno means a duplicate key?", ["1062", "404", "500", "1"], 0, "ER_DUP_ENTRY."),
       ("Should an API show raw database errors to users?", ["No, log them and return a clear message", "Yes, always", "Only SQL text", "Only in production"], 0, "Don't leak details."),
       ("What happens to the transaction when <code>with conn:</code> sees an error?", ["It's rolled back", "It's committed", "It's ignored", "Python exits"], 0, "Nothing half-saved."),
       ("What does a duplicate-email error usually become in an API?", ["409 Conflict or 400 with a message", "200 OK", "500 always", "Nothing"], 0, "A client error."),
       ("Why catch specific database errors?", ["Each one needs a different message or fix", "It's faster", "Python requires it", "To hide bugs"], 0, "Clear handling."),
       ("Is <code>near \"SELEC\": syntax error</code> a data problem or a code problem?", ["A code problem: the SQL is wrong", "A data problem", "A network problem", "A disk problem"], 0, "Fix the query.")]),
]
