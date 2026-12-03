from .helpers import S, T, W, F

DAY = 53  # SQL databases (MySQL concepts, run with Python's built-in sqlite3)

TOPIC = T(
    "SQL Databases",
    "Relational databases, tables and columns, CREATE TABLE, INSERT, SELECT with WHERE, ORDER BY and LIMIT, UPDATE, DELETE, COUNT/AVG/GROUP BY, JOIN; MySQL vs SQLite syntax",
    W("Query a student database",
      "A SQL database stores rows in tables and answers questions written in SQL. The sprint uses MySQL through mysql-connector; the browser runs SQLite through Python's built-in sqlite3, which speaks the same SQL. (MySQL writes AUTO_INCREMENT and %s placeholders; SQLite writes AUTOINCREMENT and ?.)",
      ["Connect to <code>sqlite3.connect(\":memory:\")</code> and create <code>students(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, course TEXT, marks INTEGER)</code>",
       "Insert Riya Python 91, Rahul SQL 78, Asha Python 85, John SQL 62 with <code>executemany</code> and <code>?</code> placeholders, then print <code>Rows: 4</code>",
       "Print <code>Python: [('Asha',), ('Riya',)]</code> (WHERE + ORDER BY) and <code>Top 2: [('Riya', 91), ('Asha', 85)]</code> (ORDER BY ... DESC LIMIT 2)",
       "Add 5 to John's marks with UPDATE and print <code>John now: 67</code>",
       "DELETE rows with marks below 70 and print <code>Deleted: 1</code> (<code>cur.rowcount</code>)",
       "Print <code>Averages: [('Python', 88.0), ('SQL', 78.0)]</code> using <code>ROUND(AVG(marks), 1)</code> and GROUP BY"],
      ["Rows: 4", "Python: [('Asha',), ('Riya',)]", "Top 2: [('Riya', 91), ('Asha', 85)]", "John now: 67", "Deleted: 1", "Averages: [('Python', 88.0), ('SQL', 78.0)]"],
      r'''import sqlite3

conn = sqlite3.connect(":memory:")
cur = conn.cursor()
cur.execute("""
CREATE TABLE students (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    course TEXT,
    marks INTEGER
)""")
cur.executemany("INSERT INTO students (name, course, marks) VALUES (?, ?, ?)",
                [("Riya", "Python", 91), ("Rahul", "SQL", 78), ("Asha", "Python", 85), ("John", "SQL", 62)])
conn.commit()
print("Rows:", cur.execute("SELECT COUNT(*) FROM students").fetchone()[0])
print("Python:", cur.execute("SELECT name FROM students WHERE course = 'Python' ORDER BY name").fetchall())
print("Top 2:", cur.execute("SELECT name, marks FROM students ORDER BY marks DESC LIMIT 2").fetchall())
cur.execute("UPDATE students SET marks = marks + 5 WHERE name = ?", ("John",))
print("John now:", cur.execute("SELECT marks FROM students WHERE name = 'John'").fetchone()[0])
cur.execute("DELETE FROM students WHERE marks < 70")
print("Deleted:", cur.rowcount)
conn.commit()
print("Averages:", cur.execute("SELECT course, ROUND(AVG(marks), 1) FROM students GROUP BY course ORDER BY course").fetchall())
conn.close()
''',
      "\":memory:\" makes a fresh database in RAM each run; a file name like \"school.db\" keeps it on disk."),
    F("Fix the product queries",
      "This program has 3 mistakes. Fix them so it prints exactly the expected output.",
      ["Pass the values as one tuple: <code>(\"bag\", 650)</code>.",
       "<code>fetchone</code> is a method and returns a row: <code>fetchone()[0]</code>.",
       "Sorting in SQL is <code>ORDER BY price</code>."],
      r'''import sqlite3

conn = sqlite3.connect(":memory:")
cur = conn.cursor()
cur.execute("CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, price INTEGER)")
cur.execute("INSERT INTO products (name, price) VALUES (?, ?)", ("pen", 20))
cur.execute("INSERT INTO products (name, price) VALUES (?, ?)", "bag", 650)
cur.execute("INSERT INTO products (name, price) VALUES (?, ?)", ("lamp", 899))
print("Count:", cur.execute("SELECT COUNT(*) FROM products").fetchone)
print("Costly:", cur.execute("SELECT name FROM products WHERE price > 100 ORDER price").fetchall())
''',
      "Count: 3\nCostly: [('bag',), ('lamp',)]",
      r'''import sqlite3

conn = sqlite3.connect(":memory:")
cur = conn.cursor()
cur.execute("CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, price INTEGER)")
cur.execute("INSERT INTO products (name, price) VALUES (?, ?)", ("pen", 20))
cur.execute("INSERT INTO products (name, price) VALUES (?, ?)", ("bag", 650))
cur.execute("INSERT INTO products (name, price) VALUES (?, ?)", ("lamp", 899))
print("Count:", cur.execute("SELECT COUNT(*) FROM products").fetchone()[0])
print("Costly:", cur.execute("SELECT name FROM products WHERE price > 100 ORDER BY price").fetchall())
''',
      "sqlite3.OperationalError: near \"price\": syntax error points at the SQL, not the Python.",
      mistakes=3),
)

QUIZ = [
    ("What is a row in a SQL table?", ["One record, like one student", "One column", "One database", "One query"], 0,
     "Columns are fields."),
    ("Which SQL statement reads data?", ["SELECT", "INSERT", "UPDATE", "CREATE"], 0,
     "SELECT ... FROM ..."),
    ("Why use <code>?</code> placeholders instead of f-strings in SQL?", ["They stop SQL injection and handle quoting", "They're shorter", "SQL needs question marks", "They run faster always"], 0,
     "Never build SQL from user input."),
    ("What does <code>conn.commit()</code> do?", ["Saves the changes made in the current transaction", "Closes the database", "Undoes changes", "Runs a SELECT"], 0,
     "Then other connections see them."),
    ("Which placeholder does mysql-connector use?", ["%s", "?", ":1", "$1"], 0,
     "SQLite uses ?."),
]

SUBS = [
    S("Databases and tables",
      W("Create tables with rules",
        "CREATE TABLE names each column and its type, and constraints guard the data: PRIMARY KEY (unique id), NOT NULL, UNIQUE and CHECK. Breaking a rule raises sqlite3.IntegrityError.",
        ["Create <code>courses(code TEXT PRIMARY KEY, title TEXT NOT NULL, fee INTEGER CHECK (fee &gt;= 0))</code>",
         "Create <code>students</code> with <code>CREATE TABLE IF NOT EXISTS</code>: id (auto-increment primary key), email (UNIQUE NOT NULL), name (NOT NULL)",
         "Print <code>Tables: ['courses', 'students']</code> from <code>sqlite_master</code> and <code>Student columns: ['id', 'email', 'name']</code> from <code>PRAGMA table_info(students)</code>",
         "Insert Riya, then try a duplicate email, a missing name and a negative fee, printing <code>Rejected: UNIQUE constraint failed</code> and so on (the text before the colon)",
         "DROP the courses table and print <code>After drop: ['students']</code>"],
        ["Tables: ['courses', 'students']", "Student columns: ['id', 'email', 'name']", "Rejected: UNIQUE constraint failed", "Rejected: NOT NULL constraint failed",
         "Rejected: CHECK constraint failed", "After drop: ['students']"],
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
cur = conn.cursor()
cur.execute("""CREATE TABLE courses (
    code TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    fee INTEGER CHECK (fee >= 0)
)""")
cur.execute("""CREATE TABLE IF NOT EXISTS students (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL
)""")
LIST_TABLES = "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
print("Tables:", [t[0] for t in cur.execute(LIST_TABLES).fetchall()])
print("Student columns:", [c[1] for c in cur.execute("PRAGMA table_info(students)").fetchall()])

cur.execute("INSERT INTO students (email, name) VALUES ('riya@vinscode.site', 'Riya')")
for sql in ["INSERT INTO students (email, name) VALUES ('riya@vinscode.site', 'Copy')",
            "INSERT INTO students (email) VALUES ('x@vinscode.site')",
            "INSERT INTO courses VALUES ('PY', 'Python', -10)"]:
    try:
        cur.execute(sql)
    except sqlite3.IntegrityError as e:
        print("Rejected:", str(e).split(":")[0])
cur.execute("DROP TABLE courses")
print("After drop:", [t[0] for t in cur.execute(LIST_TABLES).fetchall()])
''',
        "In MySQL you'd also run CREATE DATABASE school; and USE school; first. In SQLite the file is the database."),
      F("Fix the books table",
        "Two mistakes. Fix them.",
        ["Creating a table that exists fails: write <code>CREATE TABLE IF NOT EXISTS</code> (on the second line at least).",
         "The table is called <code>books</code>."],
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
cur = conn.cursor()
cur.execute("CREATE TABLE books (id INTEGER PRIMARY KEY, title TEXT NOT NULL, year INTEGER)")
cur.execute("CREATE TABLE books (id INTEGER PRIMARY KEY, title TEXT NOT NULL, year INTEGER)")
cur.execute("INSERT INTO books (title, year) VALUES ('SQL Guide', 2019)")
cur.execute("INSERT INTO book (title, year) VALUES ('Python Basics', 2021)")
print(cur.execute("SELECT title FROM books ORDER BY year").fetchall())
''',
        "[('SQL Guide',), ('Python Basics',)]",
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
cur = conn.cursor()
cur.execute("CREATE TABLE IF NOT EXISTS books (id INTEGER PRIMARY KEY, title TEXT NOT NULL, year INTEGER)")
cur.execute("CREATE TABLE IF NOT EXISTS books (id INTEGER PRIMARY KEY, title TEXT NOT NULL, year INTEGER)")
cur.execute("INSERT INTO books (title, year) VALUES ('SQL Guide', 2019)")
cur.execute("INSERT INTO books (title, year) VALUES ('Python Basics', 2021)")
print(cur.execute("SELECT title FROM books ORDER BY year").fetchall())
''',
        "OperationalError: no such table usually means a typo in the table name."),
      [("What does PRIMARY KEY guarantee?", ["Each row has a unique, non-null id", "The column is sorted", "The column is a number", "Nothing"], 0, "Identifies rows."),
       ("What does NOT NULL do?", ["Rejects rows with no value in that column", "Rejects zero", "Rejects empty tables", "Nothing"], 0, "Required field."),
       ("What does UNIQUE prevent?", ["Two rows with the same value in that column", "Null values", "Updates", "Deletes"], 0, "e.g. emails."),
       ("Which error does breaking a constraint raise in sqlite3?", ["sqlite3.IntegrityError", "ValueError", "KeyError", "SyntaxError"], 0, "Data rule broken."),
       ("What does <code>CREATE TABLE IF NOT EXISTS</code> do when the table exists?", ["Nothing, no error", "Replaces it", "Raises an error", "Empties it"], 0, "Safe to re-run."),
       ("What does <code>DROP TABLE courses</code> do?", ["Deletes the table and all its rows", "Empties the rows only", "Renames it", "Hides it"], 0, "Gone."),
       ("What's MySQL's spelling of an auto-increment column?", ["id INT AUTO_INCREMENT PRIMARY KEY", "id INTEGER AUTOINCREMENT", "id SERIAL ONLY", "id AUTO"], 0, "SQLite: AUTOINCREMENT."),
       ("Which MySQL type stores text up to a set length?", ["VARCHAR(100)", "TEXTLEN(100)", "STRING(100)", "CHARS"], 0, "SQLite just says TEXT."),
       ("What does CHECK (fee >= 0) do?", ["Rejects rows where fee is negative", "Sets fee to 0", "Sorts by fee", "Nothing"], 0, "A rule per row."),
       ("What does <code>sqlite3.connect(\"school.db\")</code> do if the file is missing?", ["Creates a new empty database file", "Raises an error", "Connects to MySQL", "Nothing"], 0, "Like CREATE DATABASE.")]),

    S("Inserting and selecting rows",
      W("Insert and filter",
        "INSERT adds rows (executemany adds many); SELECT reads them, with WHERE to filter (AND, OR, BETWEEN, IN, LIKE), ORDER BY to sort and LIMIT to cap. fetchone() gets one row, fetchall() a list of row tuples.",
        ["Create <code>employees(id, name, dept, salary, city)</code>, insert Riya (IT, 85000, Hyderabad) and print <code>New id: 1</code> from <code>cur.lastrowid</code>",
         "Insert Rahul (Sales, 52000, Pune), Asha (IT, 91000, Pune), John (HR, 48000, Delhi) and Meena (IT, 67000, Hyderabad) with <code>executemany</code>; print <code>Total: 5</code>",
         "Print <code>IT in Pune: [('Asha',)]</code> and <code>50k-70k: [('Rahul',), ('Meena',)]</code> (BETWEEN, sorted by salary)",
         "Print <code>Starts with R: [('Rahul',), ('Riya',)]</code> (LIKE 'R%') and <code>HR or Sales: [('John',), ('Rahul',)]</code> (IN)",
         "Print <code>Top earner: ('Asha', 91000)</code> with ORDER BY ... DESC LIMIT 1"],
        ["New id: 1", "Total: 5", "IT in Pune: [('Asha',)]", "50k-70k: [('Rahul',), ('Meena',)]", "Starts with R: [('Rahul',), ('Riya',)]", "HR or Sales: [('John',), ('Rahul',)]",
         "Top earner: ('Asha', 91000)"],
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
cur = conn.cursor()
cur.execute("CREATE TABLE employees (id INTEGER PRIMARY KEY, name TEXT, dept TEXT, salary INTEGER, city TEXT)")
INSERT = "INSERT INTO employees (name, dept, salary, city) VALUES (?, ?, ?, ?)"
cur.execute(INSERT, ("Riya", "IT", 85000, "Hyderabad"))
print("New id:", cur.lastrowid)
cur.executemany(INSERT, [("Rahul", "Sales", 52000, "Pune"), ("Asha", "IT", 91000, "Pune"),
                         ("John", "HR", 48000, "Delhi"), ("Meena", "IT", 67000, "Hyderabad")])
conn.commit()
print("Total:", cur.execute("SELECT COUNT(*) FROM employees").fetchone()[0])
print("IT in Pune:", cur.execute("SELECT name FROM employees WHERE dept = 'IT' AND city = 'Pune'").fetchall())
print("50k-70k:", cur.execute("SELECT name FROM employees WHERE salary BETWEEN 50000 AND 70000 ORDER BY salary").fetchall())
print("Starts with R:", cur.execute("SELECT name FROM employees WHERE name LIKE 'R%' ORDER BY name").fetchall())
print("HR or Sales:", cur.execute("SELECT name FROM employees WHERE dept IN ('HR', 'Sales') ORDER BY name").fetchall())
print("Top earner:", cur.execute("SELECT name, salary FROM employees ORDER BY salary DESC LIMIT 1").fetchone())
''',
        "Each row comes back as a tuple, even with one column: ('Asha',) has a trailing comma."),
      F("Fix the adults query",
        "Two mistakes. Fix them.",
        ["Many rows need <code>executemany</code>.",
         "<code>fetchone()</code> returns only one row; use <code>fetchall()</code> for the list."],
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
cur = conn.cursor()
cur.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, age INTEGER)")
people = [("Riya", 20), ("Rahul", 17), ("Asha", 22)]
cur.execute("INSERT INTO users (name, age) VALUES (?, ?)", people)
adults = cur.execute("SELECT name FROM users WHERE age >= 18 ORDER BY name").fetchone()
print("Adults:", [row[0] for row in adults])
''',
        "Adults: ['Asha', 'Riya']",
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
cur = conn.cursor()
cur.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, age INTEGER)")
people = [("Riya", 20), ("Rahul", 17), ("Asha", 22)]
cur.executemany("INSERT INTO users (name, age) VALUES (?, ?)", people)
adults = cur.execute("SELECT name FROM users WHERE age >= 18 ORDER BY name").fetchall()
print("Adults:", [row[0] for row in adults])
''',
        "Incorrect number of bindings supplied means the values don't match the ? placeholders."),
      [("What does <code>executemany(sql, rows)</code> do?", ["Runs the statement once per row of values", "Runs many different statements", "Selects many rows", "Creates many tables"], 0, "Bulk insert."),
       ("What does <code>cur.lastrowid</code> give after an INSERT?", ["The id of the new row", "The row count", "The last column", "None always"], 0, "Handy for links."),
       ("What does <code>WHERE salary BETWEEN 50000 AND 70000</code> include?", ["Both ends and everything between", "Only values strictly between", "Only the ends", "Nothing"], 0, "Inclusive."),
       ("What does <code>LIKE 'R%'</code> match?", ["Text starting with R", "Text ending with R", "Exactly R", "Text containing %"], 0, "% means any characters."),
       ("What does <code>IN ('HR', 'Sales')</code> mean?", ["Equal to any value in the list", "Both at once", "Not in the list", "A join"], 0, "Short for OR."),
       ("What does <code>ORDER BY salary DESC</code> do?", ["Sorts highest first", "Sorts lowest first", "Filters", "Groups"], 0, "Descending."),
       ("What does <code>LIMIT 1</code> do?", ["Returns at most one row", "Skips one row", "Returns the first column", "Nothing"], 0, "Top N."),
       ("What does fetchone() return when no rows match?", ["None", "An empty tuple", "An error", "0"], 0, "Check before indexing."),
       ("How are text values written in SQL?", ["In single quotes: 'IT'", "In backticks", "Without quotes", "In square brackets"], 0, "Or use ? placeholders."),
       ("What does <code>SELECT *</code> return?", ["Every column", "Every table", "The row count", "Only the id"], 0, "All columns.")]),

    S("Updating and deleting rows",
      W("Change, remove and roll back",
        "UPDATE ... SET ... WHERE changes matching rows and DELETE FROM ... WHERE removes them; cur.rowcount says how many rows were affected. Forgetting WHERE hits every row, which is what rollback() is for before you commit.",
        ["Create <code>stock(item TEXT PRIMARY KEY, qty INTEGER, price INTEGER)</code> with pen 120/20, book 40/150, bag 0/650, ink 5/45, and commit",
         "Raise the book price by 10 and print <code>Updated: 1</code>; take 30 pens; update a missing laptop and print <code>Missing item updated: 0</code>",
         "Delete items with qty 0, print <code>Deleted: 1</code>, commit, and print <code>Now: [('book', 40, 160), ('ink', 5, 45), ('pen', 90, 20)]</code>",
         "Run <code>DELETE FROM stock</code> with no WHERE and print <code>Oops, rows left: 0</code>",
         "Call <code>conn.rollback()</code> and print <code>After rollback: 3</code>"],
        ["Updated: 1", "Missing item updated: 0", "Deleted: 1", "Now: [('book', 40, 160), ('ink', 5, 45), ('pen', 90, 20)]", "Oops, rows left: 0", "After rollback: 3"],
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
cur = conn.cursor()
cur.execute("CREATE TABLE stock (item TEXT PRIMARY KEY, qty INTEGER, price INTEGER)")
cur.executemany("INSERT INTO stock VALUES (?, ?, ?)", [("pen", 120, 20), ("book", 40, 150), ("bag", 0, 650), ("ink", 5, 45)])
conn.commit()

cur.execute("UPDATE stock SET price = price + 10 WHERE item = ?", ("book",))
print("Updated:", cur.rowcount)
cur.execute("UPDATE stock SET qty = qty - 30 WHERE item = 'pen'")
cur.execute("UPDATE stock SET price = ? WHERE item = ?", (999, "laptop"))
print("Missing item updated:", cur.rowcount)
cur.execute("DELETE FROM stock WHERE qty = 0")
print("Deleted:", cur.rowcount)
conn.commit()
print("Now:", cur.execute("SELECT * FROM stock ORDER BY item").fetchall())

cur.execute("DELETE FROM stock")
print("Oops, rows left:", cur.execute("SELECT COUNT(*) FROM stock").fetchone()[0])
conn.rollback()
print("After rollback:", cur.execute("SELECT COUNT(*) FROM stock").fetchone()[0])
''',
        "Run the WHERE clause as a SELECT first to see which rows an UPDATE or DELETE will touch."),
      F("Fix the money transfer",
        "Two mistakes. Fix them.",
        ["Only Riya pays: add <code>WHERE name = 'Riya'</code> to the first UPDATE.",
         "Text values need quotes: <code>WHERE name = 'Rahul'</code>."],
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
cur = conn.cursor()
cur.execute("CREATE TABLE accounts (name TEXT, balance INTEGER)")
cur.executemany("INSERT INTO accounts VALUES (?, ?)", [("Riya", 500), ("Rahul", 300)])
cur.execute("UPDATE accounts SET balance = balance - 100")
cur.execute("UPDATE accounts SET balance = balance + 100 WHERE name = Rahul")
print(cur.execute("SELECT * FROM accounts ORDER BY name").fetchall())
''',
        "[('Rahul', 400), ('Riya', 400)]",
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
cur = conn.cursor()
cur.execute("CREATE TABLE accounts (name TEXT, balance INTEGER)")
cur.executemany("INSERT INTO accounts VALUES (?, ?)", [("Riya", 500), ("Rahul", 300)])
cur.execute("UPDATE accounts SET balance = balance - 100 WHERE name = 'Riya'")
cur.execute("UPDATE accounts SET balance = balance + 100 WHERE name = 'Rahul'")
print(cur.execute("SELECT * FROM accounts ORDER BY name").fetchall())
''',
        "no such column: Rahul means SQL read Rahul as a column name because the quotes were missing."),
      [("What happens to an UPDATE without WHERE?", ["Every row is changed", "Nothing", "Only the first row", "An error"], 0, "Always check."),
       ("What does <code>cur.rowcount</code> give after UPDATE?", ["How many rows were changed", "The table size", "The new value", "The last id"], 0, "0 if nothing matched."),
       ("What does <code>conn.rollback()</code> do?", ["Undoes changes since the last commit", "Deletes the database", "Saves changes", "Closes the cursor"], 0, "A safety net."),
       ("Can you roll back after commit()?", ["No, committed changes are saved", "Yes", "Only deletes", "Only in MySQL"], 0, "Commit is final."),
       ("What does <code>SET price = price + 10</code> do?", ["Adds 10 to each matching row's current price", "Sets price to 10", "Adds a column", "Nothing"], 0, "Uses the old value."),
       ("Which statement removes rows?", ["DELETE FROM", "DROP TABLE", "REMOVE ROW", "TRUNCATE COLUMN"], 0, "DROP removes the table."),
       ("What's a transaction?", ["A group of changes that succeed or fail together", "A single SELECT", "A table", "A backup file"], 0, "All or nothing."),
       ("Why update with placeholders like <code>WHERE item = ?</code>?", ["Values are quoted safely, even from user input", "It's shorter", "SQL needs it", "To sort rows"], 0, "No injection."),
       ("What does an UPDATE that matches no rows do?", ["Nothing; rowcount is 0", "Raises an error", "Inserts a row", "Deletes the table"], 0, "Check rowcount."),
       ("Why do bank transfers use transactions?", ["So money is never taken from one account without reaching the other", "To go faster", "To hide balances", "SQL requires it"], 0, "Atomic.")]),

    S("Aggregates and grouping",
      W("Summarise orders",
        "Aggregate functions turn many rows into one value: COUNT, SUM, AVG, MIN, MAX. GROUP BY gives one result per group, and HAVING filters the groups (WHERE filters rows before grouping).",
        ["Create <code>orders(id, customer, city, amount)</code> with six orders: Riya Hyderabad 1200 and 800, Rahul Pune 450 and 600, Asha Pune 2300, John Delhi 150",
         "Print <code>Orders: 6, total 5500, avg 916.7, min 150, max 2300</code> from one SELECT",
         "Print <code>Per city: [('Delhi', 1, 150), ('Hyderabad', 2, 2000), ('Pune', 3, 3350)]</code>",
         "Print <code>Big spenders: [('Asha', 2300), ('Riya', 2000), ('Rahul', 1050)]</code> with <code>HAVING spent &gt; 1000</code>",
         "Print <code>Distinct cities: 3</code>"],
        ["Orders: 6, total 5500, avg 916.7, min 150, max 2300", "Per city: [('Delhi', 1, 150), ('Hyderabad', 2, 2000), ('Pune', 3, 3350)]",
         "Big spenders: [('Asha', 2300), ('Riya', 2000), ('Rahul', 1050)]", "Distinct cities: 3"],
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
cur = conn.cursor()
cur.execute("CREATE TABLE orders (id INTEGER PRIMARY KEY, customer TEXT, city TEXT, amount INTEGER)")
cur.executemany("INSERT INTO orders (customer, city, amount) VALUES (?, ?, ?)", [
    ("Riya", "Hyderabad", 1200), ("Rahul", "Pune", 450), ("Riya", "Hyderabad", 800),
    ("Asha", "Pune", 2300), ("John", "Delhi", 150), ("Rahul", "Pune", 600)])

count, total, avg, low, high = cur.execute(
    "SELECT COUNT(*), SUM(amount), ROUND(AVG(amount), 1), MIN(amount), MAX(amount) FROM orders").fetchone()
print(f"Orders: {count}, total {total}, avg {avg}, min {low}, max {high}")
print("Per city:", cur.execute("SELECT city, COUNT(*), SUM(amount) FROM orders GROUP BY city ORDER BY city").fetchall())
print("Big spenders:", cur.execute(
    "SELECT customer, SUM(amount) AS spent FROM orders GROUP BY customer HAVING spent > 1000 ORDER BY spent DESC").fetchall())
print("Distinct cities:", cur.execute("SELECT COUNT(DISTINCT city) FROM orders").fetchone()[0])
''',
        "Let the database do the maths: one GROUP BY query beats loading every row into Python."),
      F("Fix the average marks",
        "Two mistakes. Fix them.",
        ["One average per student needs <code>GROUP BY student</code>.",
         "Filter groups with <code>HAVING</code>, after GROUP BY: <code>GROUP BY student HAVING AVG(score) &gt; 80</code>."],
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
cur = conn.cursor()
cur.execute("CREATE TABLE marks (student TEXT, subject TEXT, score INTEGER)")
cur.executemany("INSERT INTO marks VALUES (?, ?, ?)",
                [("Riya", "Python", 91), ("Riya", "SQL", 85), ("Rahul", "Python", 70), ("Rahul", "SQL", 64)])
print(cur.execute("SELECT student, AVG(score) FROM marks ORDER BY student").fetchall())
print("Above 80:", cur.execute("SELECT student FROM marks GROUP BY student WHERE AVG(score) > 80").fetchall())
''',
        "[('Rahul', 67.0), ('Riya', 88.0)]\nAbove 80: [('Riya',)]",
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
cur = conn.cursor()
cur.execute("CREATE TABLE marks (student TEXT, subject TEXT, score INTEGER)")
cur.executemany("INSERT INTO marks VALUES (?, ?, ?)",
                [("Riya", "Python", 91), ("Riya", "SQL", 85), ("Rahul", "Python", 70), ("Rahul", "SQL", 64)])
print(cur.execute("SELECT student, AVG(score) FROM marks GROUP BY student ORDER BY student").fetchall())
print("Above 80:", cur.execute("SELECT student FROM marks GROUP BY student HAVING AVG(score) > 80").fetchall())
''',
        "WHERE can't use aggregates like AVG(); that's HAVING's job."),
      [("What does <code>COUNT(*)</code> return?", ["The number of rows", "The sum of a column", "The first row", "The columns"], 0, "Rows counted."),
       ("What does <code>GROUP BY city</code> do?", ["Gives one result row per city", "Sorts by city", "Deletes duplicates", "Filters cities"], 0, "Then aggregate per group."),
       ("WHERE vs HAVING?", ["WHERE filters rows before grouping; HAVING filters groups after", "Same thing", "HAVING is faster", "WHERE is only for numbers"], 0, "Order of steps."),
       ("What does <code>AVG(amount)</code> return for 1200 and 800?", ["1000.0", "2000", "1000 (int)", "800"], 0, "AVG gives a float."),
       ("What does <code>COUNT(DISTINCT city)</code> count?", ["Different city values", "All rows", "Cities with one order", "Null cities"], 0, "Unique values."),
       ("What does <code>AS spent</code> do?", ["Names the result column so you can refer to it", "Creates a table", "Filters rows", "Converts types"], 0, "An alias."),
       ("Which function gives the smallest value?", ["MIN()", "LOW()", "SMALL()", "FIRST()"], 0, "MAX for largest."),
       ("What does <code>ROUND(916.666, 1)</code> give in SQL?", ["916.7", "917", "916.6", "916.67"], 0, "1 decimal place."),
       ("Why aggregate in SQL instead of Python?", ["The database only sends the answer, not every row", "Python can't add", "SQL is always required", "No difference"], 0, "Less data moved."),
       ("Can you SELECT a column that isn't grouped or aggregated?", ["Standard SQL says no; MySQL's strict mode rejects it", "Yes, always fine", "Only in WHERE", "Only numbers"], 0, "Group or aggregate it.")]),

    S("Joining tables",
      W("Combine related tables",
        "Good designs split data into tables and link them with ids: an enrolments table points at students and courses. JOIN brings matching rows back together; LEFT JOIN keeps rows with no match, filling NULL.",
        ["With <code>executescript</code>, create courses (PY Python, DB Databases, API FastAPI), students (1 Riya, 2 Rahul, 3 Asha) and enrolments (student_id, course_code, marks) with rows 1 PY 91, 1 DB 84, 2 PY 67",
         "JOIN the three tables and print each row sorted by name then title: <code>('Rahul', 'Python', 67)</code>, <code>('Riya', 'Databases', 84)</code>, <code>('Riya', 'Python', 91)</code>",
         "LEFT JOIN students to enrolments to print <code>Courses each: [('Asha', 0), ('Rahul', 1), ('Riya', 2)]</code>",
         "Print <code>Not enrolled: ['Asha']</code> (WHERE the joined id IS NULL)",
         "Print <code>Empty courses: ['FastAPI']</code>"],
        ["('Rahul', 'Python', 67)", "('Riya', 'Databases', 84)", "('Riya', 'Python', 91)", "Courses each: [('Asha', 0), ('Rahul', 1), ('Riya', 2)]", "Not enrolled: ['Asha']",
         "Empty courses: ['FastAPI']"],
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
cur = conn.cursor()
cur.executescript("""
CREATE TABLE courses (code TEXT PRIMARY KEY, title TEXT);
CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE enrolments (
    student_id INTEGER REFERENCES students(id),
    course_code TEXT REFERENCES courses(code),
    marks INTEGER
);
INSERT INTO courses VALUES ('PY', 'Python'), ('DB', 'Databases'), ('API', 'FastAPI');
INSERT INTO students VALUES (1, 'Riya'), (2, 'Rahul'), (3, 'Asha');
INSERT INTO enrolments VALUES (1, 'PY', 91), (1, 'DB', 84), (2, 'PY', 67);
""")
rows = cur.execute("""
SELECT s.name, c.title, e.marks
FROM enrolments e
JOIN students s ON s.id = e.student_id
JOIN courses c ON c.code = e.course_code
ORDER BY s.name, c.title""").fetchall()
for row in rows:
    print(row)
print("Courses each:", cur.execute("""
SELECT s.name, COUNT(e.course_code) FROM students s
LEFT JOIN enrolments e ON e.student_id = s.id
GROUP BY s.id ORDER BY s.name""").fetchall())
missing = cur.execute("SELECT s.name FROM students s LEFT JOIN enrolments e ON e.student_id = s.id WHERE e.student_id IS NULL").fetchall()
print("Not enrolled:", [r[0] for r in missing])
empty = cur.execute("SELECT c.title FROM courses c LEFT JOIN enrolments e ON e.course_code = c.code WHERE e.course_code IS NULL").fetchall()
print("Empty courses:", [r[0] for r in empty])
''',
        "COUNT(e.course_code) counts only non-NULL values, so students with no match get 0."),
      F("Fix the authors join",
        "Two mistakes. Fix them.",
        ["Join on the linking column: <code>authors.id = books.author_id</code>.",
         "<code>fetchone()</code> returns a tuple: take <code>[0]</code>."],
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
cur = conn.cursor()
cur.executescript("""
CREATE TABLE authors (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE books (title TEXT, author_id INTEGER);
INSERT INTO authors VALUES (1, 'Riya'), (2, 'Rahul');
INSERT INTO books VALUES ('Python Basics', 1), ('SQL Guide', 2), ('FastAPI Fast', 1);
""")
rows = cur.execute("""
SELECT books.title, authors.name
FROM books JOIN authors ON authors.id = books.title
ORDER BY books.title""").fetchall()
for title, name in rows:
    print(title, "by", name)
count = cur.execute("SELECT COUNT(*) FROM books JOIN authors ON authors.id = books.author_id WHERE name = 'Riya'").fetchone()
print("Riya wrote", count, "books")
''',
        "FastAPI Fast by Riya\nPython Basics by Riya\nSQL Guide by Rahul\nRiya wrote 2 books",
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
cur = conn.cursor()
cur.executescript("""
CREATE TABLE authors (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE books (title TEXT, author_id INTEGER);
INSERT INTO authors VALUES (1, 'Riya'), (2, 'Rahul');
INSERT INTO books VALUES ('Python Basics', 1), ('SQL Guide', 2), ('FastAPI Fast', 1);
""")
rows = cur.execute("""
SELECT books.title, authors.name
FROM books JOIN authors ON authors.id = books.author_id
ORDER BY books.title""").fetchall()
for title, name in rows:
    print(title, "by", name)
count = cur.execute("SELECT COUNT(*) FROM books JOIN authors ON authors.id = books.author_id WHERE name = 'Riya'").fetchone()[0]
print("Riya wrote", count, "books")
''',
        "A JOIN that returns nothing usually compares the wrong columns in ON."),
      [("Why split data into several tables?", ["Each fact is stored once, so it's never out of sync", "SQL limits columns", "It's faster to type", "No reason"], 0, "Normalisation."),
       ("What is a foreign key?", ["A column that points at another table's primary key", "A password", "A unique index", "A deleted key"], 0, "student_id → students.id."),
       ("What does an (inner) JOIN return?", ["Only rows that match in both tables", "All rows from both", "Only unmatched rows", "One table"], 0, "Matches only."),
       ("What does LEFT JOIN keep?", ["Every row from the left table, matched or not", "Only matches", "Only the right table", "Nothing"], 0, "NULL where no match."),
       ("How do you find rows with no match after a LEFT JOIN?", ["WHERE right_table.column IS NULL", "WHERE column = NULL", "WHERE NOT JOIN", "HAVING NULL"], 0, "= NULL never matches."),
       ("What do aliases like <code>students s</code> do?", ["Give tables short names for the query", "Rename the table forever", "Create views", "Filter rows"], 0, "s.name."),
       ("What does <code>executescript</code> run?", ["Several SQL statements separated by semicolons", "One statement with ?", "Python code", "A shell script"], 0, "Setup scripts."),
       ("Why does COUNT(e.course_code) give 0 for Asha?", ["COUNT(column) skips NULL values", "Asha is deleted", "LEFT JOIN removes her", "It gives 1"], 0, "COUNT(*) would give 1."),
       ("What does ON in a JOIN say?", ["Which columns must match", "Which rows to delete", "The sort order", "The table to create"], 0, "The link."),
       ("What does a many-to-many link between students and courses need?", ["A middle table like enrolments", "One big column", "Two databases", "Nothing"], 0, "A junction table.")]),
]
