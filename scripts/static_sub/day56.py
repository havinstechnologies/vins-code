from .helpers import S, T, W, F
from .stubs import MONGO

DAY = 56  # Project: the same app on SQL and on MongoDB (SQL vs NoSQL in practice)


def m(code):
    return MONGO + "\n" + code


START = m("import sqlite3\n\n# Write your code below\n")

TOPIC = T(
    "Project: SQL and NoSQL Together",
    "One student app on two databases: schema design, embedding vs referencing, indexes, transactions and a shared interface so the rest of the code doesn't care which database it uses",
    W("Run one app on two databases",
      "Build two stores with the same methods, one on SQL (sqlite3, standing in for MySQL) and one on MongoDB, and run the same code against both. If the answers match, the rest of the app can switch databases without changing.",
      ["Write <code>SqlStudentStore</code> (sqlite3, dict rows) and <code>MongoStudentStore</code>, each with <code>add(name, course, marks)</code>, <code>by_course(course)</code>, <code>update_marks(name, marks)</code> and <code>count()</code>",
       "<code>by_course</code> returns <code>[{'name': ..., 'marks': ...}]</code>, best marks first; <code>update_marks</code> returns how many students matched",
       "Write <code>run_demo(store)</code>: add Riya (Python 91), Rahul (SQL 78), Asha (Python 95), set Riya to 97, and return <code>(count, by_course(\"Python\"))</code>",
       "Print <code>SQL: (3, [{'name': 'Riya', 'marks': 97}, {'name': 'Asha', 'marks': 95}])</code> and the same for <code>Mongo:</code>",
       "Print <code>Same results: True</code> and <code>Missing student: 0 0</code> (updating Zara in both)"],
      ["SQL: (3, [{'name': 'Riya', 'marks': 97}, {'name': 'Asha', 'marks': 95}])", "Mongo: (3, [{'name': 'Riya', 'marks': 97}, {'name': 'Asha', 'marks': 95}])",
       "Same results: True", "Missing student: 0 0"],
      m(r'''import sqlite3


class SqlStudentStore:
    def __init__(self):
        self.conn = sqlite3.connect(":memory:")
        self.conn.row_factory = sqlite3.Row
        self.conn.execute("CREATE TABLE students (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, course TEXT, marks INTEGER)")

    def add(self, name, course, marks):
        with self.conn:
            cur = self.conn.execute("INSERT INTO students (name, course, marks) VALUES (?, ?, ?)", (name, course, marks))
        return cur.lastrowid

    def by_course(self, course):
        rows = self.conn.execute("SELECT name, marks FROM students WHERE course = ? ORDER BY marks DESC", (course,))
        return [dict(r) for r in rows]

    def update_marks(self, name, marks):
        with self.conn:
            return self.conn.execute("UPDATE students SET marks = ? WHERE name = ?", (marks, name)).rowcount

    def count(self):
        return self.conn.execute("SELECT COUNT(*) FROM students").fetchone()[0]


class MongoStudentStore:
    def __init__(self):
        self.students = MongoClient()["school"]["students"]

    def add(self, name, course, marks):
        return self.students.insert_one({"name": name, "course": course, "marks": marks}).inserted_id

    def by_course(self, course):
        return list(self.students.find({"course": course}, {"_id": 0, "name": 1, "marks": 1}).sort("marks", -1))

    def update_marks(self, name, marks):
        return self.students.update_one({"name": name}, {"$set": {"marks": marks}}).matched_count

    def count(self):
        return self.students.count_documents({})


def run_demo(store):
    for name, course, marks in [("Riya", "Python", 91), ("Rahul", "SQL", 78), ("Asha", "Python", 95)]:
        store.add(name, course, marks)
    store.update_marks("Riya", 97)
    return store.count(), store.by_course("Python")


sql_store, mongo_store = SqlStudentStore(), MongoStudentStore()
sql_result = run_demo(sql_store)
mongo_result = run_demo(mongo_store)
print("SQL:", sql_result)
print("Mongo:", mongo_result)
print("Same results:", sql_result == mongo_result)
print("Missing student:", sql_store.update_marks("Zara", 50), mongo_store.update_marks("Zara", 50))
''',),
      "run_demo only calls the shared methods, so it works with any store that has them: duck typing from Day 46.",
      starter=START),
    F("Fix the two stores",
      "This program has 3 mistakes. Fix them so it prints exactly the expected output.",
      ["Highest marks first is <code>.sort(\"marks\", -1)</code>.",
       "A cursor can't be indexed: take the first document with <code>list(...)[0]</code> (or <code>next(iter(...))</code>).",
       "Create a MongoStore object: <code>MongoStore()</code>."],
      m(r'''class MemoryStore:
    def __init__(self):
        self.rows = []

    def add(self, name, marks):
        self.rows.append({"name": name, "marks": marks})

    def top(self):
        return max(self.rows, key=lambda r: r["marks"])["name"]


class MongoStore:
    def __init__(self):
        self.col = MongoClient()["school"]["students"]

    def add(self, name, marks):
        self.col.insert_one({"name": name, "marks": marks})

    def top(self):
        return self.col.find().sort("marks", 1).limit(1)["name"]


def report(store):
    for name, marks in [("Riya", 88), ("Rahul", 93)]:
        store.add(name, marks)
    return store.top()


for store in [MemoryStore(), MongoStore]:
    print(type(store).__name__, "top:", report(store))
'''),
      "MemoryStore top: Rahul\nMongoStore top: Rahul",
      m(r'''class MemoryStore:
    def __init__(self):
        self.rows = []

    def add(self, name, marks):
        self.rows.append({"name": name, "marks": marks})

    def top(self):
        return max(self.rows, key=lambda r: r["marks"])["name"]


class MongoStore:
    def __init__(self):
        self.col = MongoClient()["school"]["students"]

    def add(self, name, marks):
        self.col.insert_one({"name": name, "marks": marks})

    def top(self):
        return list(self.col.find().sort("marks", -1).limit(1))[0]["name"]


def report(store):
    for name, marks in [("Riya", 88), ("Rahul", 93)]:
        store.add(name, marks)
    return store.top()


for store in [MemoryStore(), MongoStore()]:
    print(type(store).__name__, "top:", report(store))
'''),
      "missing 1 required positional argument usually means a method was called on the class, not an object.",
      mistakes=3),
)

QUIZ = [
    ("Why give the SQL and MongoDB stores the same method names?", ["The rest of the app can use either without changes", "Python requires it", "It makes queries faster", "MongoDB needs SQL names"], 0,
     "One interface."),
    ("In SQL, where do a student's course marks usually go?", ["A separate enrolments table linked by id", "Inside the student row as a list", "In a CSV file", "In the course name"], 0,
     "Normalised."),
    ("In MongoDB, where might a student's course marks go?", ["Embedded in the student document", "Always a separate database", "In _id", "Nowhere"], 0,
     "Read together, store together."),
    ("What does an index make faster?", ["Finding rows by the indexed column", "Inserting rows", "Deleting tables", "Typing SQL"], 0,
     "Like a book's index."),
    ("What does a transaction guarantee?", ["Its changes all happen or none do", "It runs faster", "It never fails", "It skips constraints"], 0,
     "Atomicity."),
]

SUBS = [
    S("Designing tables and documents",
      W("Model the same data twice",
        "SQL design splits data into tables (students, courses, enrolments) and joins them back. Document design asks what you read together and stores it together: a student with their enrolments inside.",
        ["In sqlite3, create students, courses and enrolments with Riya (PY 91, DB 84) and Rahul (PY 67)",
         "JOIN them to print <code>SQL Riya: [('Databases', 84), ('Python', 91)]</code> (sorted by title)",
         "In MongoDB, insert Riya and Rahul with an <code>enrolments</code> list of {course, marks} inside each document",
         "Print <code>Mongo Riya: [('Databases', 84), ('Python', 91)]</code> (sorted tuples) and <code>Same answer: True</code>",
         "Print <code>SQL tables: 3 | Mongo collections: 1</code> and <code>Rahul courses: 1</code>"],
        ["SQL Riya: [('Databases', 84), ('Python', 91)]", "Mongo Riya: [('Databases', 84), ('Python', 91)]", "Same answer: True", "SQL tables: 3 | Mongo collections: 1",
         "Rahul courses: 1"],
        m(r'''import sqlite3

conn = sqlite3.connect(":memory:")
conn.executescript("""
CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE courses (code TEXT PRIMARY KEY, title TEXT);
CREATE TABLE enrolments (student_id INTEGER, course_code TEXT, marks INTEGER);
INSERT INTO students VALUES (1, 'Riya'), (2, 'Rahul');
INSERT INTO courses VALUES ('PY', 'Python'), ('DB', 'Databases');
INSERT INTO enrolments VALUES (1, 'PY', 91), (1, 'DB', 84), (2, 'PY', 67);
""")
sql_rows = conn.execute("""
SELECT c.title, e.marks FROM enrolments e
JOIN students s ON s.id = e.student_id
JOIN courses c ON c.code = e.course_code
WHERE s.name = 'Riya' ORDER BY c.title""").fetchall()
print("SQL Riya:", sql_rows)

students = MongoClient()["school"]["students"]
students.insert_many([
    {"name": "Riya", "enrolments": [{"course": "Python", "marks": 91}, {"course": "Databases", "marks": 84}]},
    {"name": "Rahul", "enrolments": [{"course": "Python", "marks": 67}]},
])
riya = students.find_one({"name": "Riya"})
mongo_rows = sorted((e["course"], e["marks"]) for e in riya["enrolments"])
print("Mongo Riya:", mongo_rows)
print("Same answer:", sql_rows == mongo_rows)
print("SQL tables:", 3, "| Mongo collections:", 1)
print("Rahul courses:", len(students.find_one({"name": "Rahul"})["enrolments"]))
'''),
        "Design SQL around the data's structure; design documents around how the app reads it.",
        starter=START),
      F("Fix the course documents",
        "Two mistakes. Fix them.",
        ["Store courses as a list so MongoDB can match one item: <code>[\"Python\", \"SQL\"]</code>.",
         "The field is called <code>\"courses\"</code>."],
        m(r'''students = MongoClient()["school"]["students"]
students.insert_one({"name": "Riya", "courses": "Python, SQL"})
students.insert_one({"name": "Rahul", "courses": ["SQL"]})
print("SQL students:", [s["name"] for s in students.find({"courses": "SQL"})])
print("Riya course count:", len(students.find_one({"name": "Riya"})["course"]))
'''),
        "SQL students: ['Riya', 'Rahul']\nRiya course count: 2",
        m(r'''students = MongoClient()["school"]["students"]
students.insert_one({"name": "Riya", "courses": ["Python", "SQL"]})
students.insert_one({"name": "Rahul", "courses": ["SQL"]})
print("SQL students:", [s["name"] for s in students.find({"courses": "SQL"})])
print("Riya course count:", len(students.find_one({"name": "Riya"})["courses"]))
'''),
        "A comma-separated string hides the items from queries; arrays keep them searchable."),
      [("What's normalisation in SQL design?", ["Storing each fact once and linking tables by ids", "Making all columns text", "Putting everything in one table", "Sorting rows"], 0, "No duplicates."),
       ("What's the main question for MongoDB document design?", ["What data does the app read together?", "How many tables are there?", "Which column is first?", "How long are names?"], 0, "Access patterns."),
       ("Why store courses as a list instead of \"Python, SQL\"?", ["Queries can match and count individual courses", "Strings are banned", "Lists are shorter", "No reason"], 0, "Searchable."),
       ("Which needs a JOIN to get a student's course titles?", ["The SQL design", "The embedded document design", "Both", "Neither"], 0, "Three tables."),
       ("What's a risk of embedding everything?", ["Documents can grow too big or duplicate shared data", "Queries stop working", "Ids disappear", "None"], 0, "16 MB document limit."),
       ("How many tables did the SQL design need here?", ["3", "1", "2", "5"], 0, "students, courses, enrolments."),
       ("What does <code>sorted()</code> do to a list of tuples?", ["Sorts by the first item, then the next", "Sorts by length", "Reverses it", "Nothing"], 0, "Tuple order."),
       ("Why compare the two answers in code?", ["To prove both designs return the same data", "Python requires it", "To speed up queries", "To delete duplicates"], 0, "A quick test."),
       ("Which design makes adding a new course title in one place easy?", ["SQL: change the courses row once", "Embedded: update every student", "Neither", "Both equally"], 0, "Single source."),
       ("Is one design always right?", ["No, it depends on how the data is used", "SQL always", "MongoDB always", "Whichever is newer"], 0, "Trade-offs.")]),

    S("Embedding vs referencing",
      W("Embed some data, reference the rest",
        "Embed data that belongs to one parent and is read with it (a post's comments). Reference data that's shared or changes on its own (the author): store the author's _id and look it up.",
        ["Insert a post \"Learning SQL\" with <code>author_id</code> 1 and two embedded comments; print <code>Embedded comments: 2</code>",
         "Insert authors with <code>_id</code> 1 (Riya, Hyderabad) and 2 (Rahul, Pune); look up the post's author and print <code>Written by: Riya</code>",
         "<code>$push</code> a comment from John and print <code>After push: ['Rahul', 'Asha', 'John']</code>",
         "Move Riya to Bengaluru in one place and print <code>Author city everywhere: Bengaluru</code>",
         "Add a second post by author 1 and print <code>Riya's posts: ['Learning SQL', 'FastAPI tips']</code>"],
        ["Embedded comments: 2", "Written by: Riya", "After push: ['Rahul', 'Asha', 'John']", "Author city everywhere: Bengaluru", "Riya's posts: ['Learning SQL', 'FastAPI tips']"],
        m(r'''db = MongoClient()["blog"]

posts = db["posts"]
posts.insert_one({"title": "Learning SQL", "author_id": 1,
                  "comments": [{"by": "Rahul", "text": "Nice"}, {"by": "Asha", "text": "Thanks"}]})
post = posts.find_one({"title": "Learning SQL"})
print("Embedded comments:", len(post["comments"]))

authors = db["authors"]
authors.insert_many([{"_id": 1, "name": "Riya", "city": "Hyderabad"}, {"_id": 2, "name": "Rahul", "city": "Pune"}])
author = authors.find_one({"_id": post["author_id"]})
print("Written by:", author["name"])

posts.update_one({"title": "Learning SQL"}, {"$push": {"comments": {"by": "John", "text": "Helpful"}}})
print("After push:", [c["by"] for c in posts.find_one({"title": "Learning SQL"})["comments"]])

authors.update_one({"_id": 1}, {"$set": {"city": "Bengaluru"}})
print("Author city everywhere:", authors.find_one({"_id": post["author_id"]})["city"])

posts.insert_one({"title": "FastAPI tips", "author_id": 1, "comments": []})
print("Riya's posts:", [p["title"] for p in posts.find({"author_id": 1})])
'''),
        "A reference is like a foreign key, but MongoDB won't check it: your code must look it up and keep it valid.",
        starter=START),
      F("Fix the customer lookup",
        "Two mistakes. Fix them.",
        ["Documents are identified by <code>\"_id\"</code>.",
         "Orders store the reference in <code>\"customer_id\"</code>."],
        m(r'''db = MongoClient()["shop"]
customers = db["customers"]
orders = db["orders"]
customers.insert_one({"_id": 7, "name": "Riya"})
orders.insert_many([{"customer_id": 7, "total": 690}, {"customer_id": 7, "total": 150}])

name = customers.find_one({"id": 7})["name"]
spent = sum(o["total"] for o in orders.find({"customer": 7}))
print(name, "spent", spent)
'''),
        "Riya spent 840",
        m(r'''db = MongoClient()["shop"]
customers = db["customers"]
orders = db["orders"]
customers.insert_one({"_id": 7, "name": "Riya"})
orders.insert_many([{"customer_id": 7, "total": 690}, {"customer_id": 7, "total": 150}])

name = customers.find_one({"_id": 7})["name"]
spent = sum(o["total"] for o in orders.find({"customer_id": 7}))
print(name, "spent", spent)
'''),
        "'NoneType' object is not subscriptable after find_one means the filter matched nothing."),
      [("When should you embed data in a document?", ["When it belongs to one parent and is read with it", "Always", "When it's shared by many documents", "Never"], 0, "Comments in a post."),
       ("When should you reference instead?", ["When the data is shared or changes on its own", "When it's tiny", "Never", "When it's a number"], 0, "Authors, products."),
       ("What does a reference store?", ["The other document's _id", "A copy of the whole document", "A SQL query", "A file path"], 0, "author_id."),
       ("Does MongoDB check that a referenced _id exists?", ["No, your code must", "Yes, like a foreign key", "Only for numbers", "Only with indexes"], 0, "No constraints."),
       ("Why update the author once instead of in every post?", ["The author is stored once, so one update fixes it everywhere", "Posts can't be updated", "It's faster to type", "MongoDB requires it"], 0, "Single source."),
       ("What does MongoDB's <code>$lookup</code> do?", ["Joins documents from another collection in a query", "Finds one document", "Creates an index", "Deletes references"], 0, "Aggregation join."),
       ("Can you set your own <code>_id</code>?", ["Yes, if it's unique", "No, never", "Only strings", "Only in SQL"], 0, "Here 1 and 2."),
       ("What happens if embedded comments grow to millions?", ["The document gets too big; move them to their own collection", "Nothing", "MongoDB splits it for you", "Python crashes"], 0, "Unbounded arrays."),
       ("What's the SQL version of referencing?", ["A foreign key column", "A VARCHAR", "An index only", "A view"], 0, "author_id."),
       ("Which is read faster for one post with its comments?", ["Embedded: one lookup", "Referenced: several lookups", "Both the same always", "Neither"], 0, "One document.")]),

    S("Indexes for fast lookups",
      W("Add an index and check the plan",
        "Without an index, the database scans every row to find a match. An index on a column works like a book's index, and EXPLAIN QUERY PLAN shows whether a query uses it. A UNIQUE index also blocks duplicates. (MongoDB: collection.create_index(\"email\", unique=True).)",
        ["Create <code>users(id, email, city)</code> and insert 3000 users <code>user1@vinscode.site</code> to <code>user3000@vinscode.site</code>",
         "Write <code>plan(sql)</code> joining the detail column of <code>EXPLAIN QUERY PLAN</code>; print <code>Before index: False</code> (\"idx_users_email\" in the plan)",
         "Create <code>idx_users_email</code> and print <code>After index: True</code> and <code>Found id: 2500</code>",
         "Create a UNIQUE index, insert a duplicate email and print <code>Unique index: UNIQUE constraint failed</code>",
         "Print <code>List scan steps: 2500 | dict lookup id: 2500</code> (the Python version of the same idea) and <code>Indexes: ['idx_unique_email', 'idx_users_email']</code>"],
        ["Before index: False", "After index: True", "Found id: 2500", "Unique index: UNIQUE constraint failed", "List scan steps: 2500 | dict lookup id: 2500",
         "Indexes: ['idx_unique_email', 'idx_users_email']"],
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT, city TEXT)")
cities = ["Pune", "Delhi", "Hyderabad"]
conn.executemany("INSERT INTO users (email, city) VALUES (?, ?)",
                 [(f"user{i}@vinscode.site", cities[i % 3]) for i in range(1, 3001)])


def plan(sql):
    return " ".join(row[-1] for row in conn.execute("EXPLAIN QUERY PLAN " + sql))


query = "SELECT id FROM users WHERE email = 'user2500@vinscode.site'"
print("Before index:", "idx_users_email" in plan(query))
conn.execute("CREATE INDEX idx_users_email ON users(email)")
print("After index:", "idx_users_email" in plan(query))
print("Found id:", conn.execute(query).fetchone()[0])

conn.execute("CREATE UNIQUE INDEX idx_unique_email ON users(email)")
try:
    conn.execute("INSERT INTO users (email, city) VALUES ('user1@vinscode.site', 'Pune')")
except sqlite3.IntegrityError as e:
    print("Unique index:", str(e).split(":")[0])

emails = [f"user{i}@vinscode.site" for i in range(1, 3001)]
steps = emails.index("user2500@vinscode.site") + 1
lookup = {email: i for i, email in enumerate(emails, start=1)}
print("List scan steps:", steps, "| dict lookup id:", lookup["user2500@vinscode.site"])
print("Indexes:", sorted(r[1] for r in conn.execute("PRAGMA index_list(users)")))
''',
        "Index the columns you search or join on; every extra index slows inserts a little."),
      F("Fix the product index",
        "Two mistakes. Fix them.",
        ["An index needs a name: <code>CREATE INDEX idx_products_sku ON products(sku)</code>.",
         "Parameters must be a tuple: <code>(\"P2\",)</code>."],
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE products (sku TEXT, name TEXT)")
conn.execute("CREATE INDEX ON products(sku)")
conn.executemany("INSERT INTO products VALUES (?, ?)", [("P1", "pen"), ("P2", "bag")])
row = conn.execute("SELECT name FROM products WHERE sku = ?", "P2").fetchone()
print("P2 is", row[0])
''',
        "P2 is bag",
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE products (sku TEXT, name TEXT)")
conn.execute("CREATE INDEX idx_products_sku ON products(sku)")
conn.executemany("INSERT INTO products VALUES (?, ?)", [("P1", "pen"), ("P2", "bag")])
row = conn.execute("SELECT name FROM products WHERE sku = ?", ("P2",)).fetchone()
print("P2 is", row[0])
''',
        "The string \"P2\" counts as two parameters, one per character."),
      [("What does an index speed up?", ["Searching and joining on that column", "Every insert", "Creating tables", "Backups"], 0, "Lookups."),
       ("What's the cost of an index?", ["Extra storage and slightly slower writes", "Nothing", "Slower reads", "Lost data"], 0, "Trade-off."),
       ("What does a full table scan mean?", ["Checking every row to find matches", "Using an index", "Reading one row", "Sorting"], 0, "Slow on big tables."),
       ("What does <code>EXPLAIN QUERY PLAN</code> show?", ["How SQLite will run the query, including index use", "The query's results", "The table schema", "Errors only"], 0, "Check before tuning."),
       ("What does a UNIQUE index do besides speed?", ["Rejects duplicate values", "Sorts the table", "Deletes duplicates", "Nothing"], 0, "Like UNIQUE."),
       ("Which Python structure works like an index?", ["A dict keyed by the lookup value", "A list", "A tuple", "A string"], 0, "Direct lookup."),
       ("Is the PRIMARY KEY indexed automatically?", ["Yes", "No", "Only in MongoDB", "Only for text"], 0, "Lookups by id are fast."),
       ("How do you index a field in pymongo?", ["collection.create_index(\"email\")", "CREATE INDEX in pymongo", "collection.index = \"email\"", "You can't"], 0, "Same idea."),
       ("Which columns are good index candidates?", ["Ones used in WHERE, JOIN and ORDER BY often", "Every column", "Columns never searched", "Only text"], 0, "Query-driven."),
       ("How many steps did the list scan take to find user 2500?", ["2500", "1", "3000", "12"], 0, "One per item checked.")]),

    S("Transactions and consistency",
      W("All or nothing",
        "A money transfer is two updates that must both happen or neither. In SQL, wrap them in a transaction: if any statement fails, roll back. MongoDB updates a single document atomically, so a filter plus $inc can check and change a balance in one step.",
        ["Create <code>accounts(name PRIMARY KEY, balance INTEGER CHECK (balance &gt;= 0))</code> with Riya 500 and Rahul 100",
         "Write <code>transfer(sender, receiver, amount)</code> that credits then debits inside <code>with conn:</code>, returning <code>done</code> or <code>failed, nothing changed</code> on IntegrityError",
         "Print <code>Riya -&gt; Rahul 200: done</code> and <code>After 1st: {'Rahul': 300, 'Riya': 300}</code>",
         "Print <code>Rahul -&gt; Riya 900: failed, nothing changed</code> and <code>After 2nd: {'Rahul': 300, 'Riya': 300}</code> (Riya's credit was rolled back)",
         "In MongoDB, pay 100 then 500 from Asha's 300 only if <code>balance $gte amount</code>; print <code>Big payment matched: 0</code> and <code>Asha: 200 ['paid 100']</code>"],
        ["Riya -> Rahul 200: done", "After 1st: {'Rahul': 300, 'Riya': 300}", "Rahul -> Riya 900: failed, nothing changed", "After 2nd: {'Rahul': 300, 'Riya': 300}",
         "Big payment matched: 0", "Asha: 200 ['paid 100']"],
        m(r'''import sqlite3

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE accounts (name TEXT PRIMARY KEY, balance INTEGER CHECK (balance >= 0))")
conn.executemany("INSERT INTO accounts VALUES (?, ?)", [("Riya", 500), ("Rahul", 100)])
conn.commit()


def transfer(sender, receiver, amount):
    try:
        with conn:
            conn.execute("UPDATE accounts SET balance = balance + ? WHERE name = ?", (amount, receiver))
            conn.execute("UPDATE accounts SET balance = balance - ? WHERE name = ?", (amount, sender))
        return "done"
    except sqlite3.IntegrityError:
        return "failed, nothing changed"


def balances():
    return dict(conn.execute("SELECT name, balance FROM accounts ORDER BY name"))


print("Riya -> Rahul 200:", transfer("Riya", "Rahul", 200))
print("After 1st:", balances())
print("Rahul -> Riya 900:", transfer("Rahul", "Riya", 900))
print("After 2nd:", balances())

wallets = MongoClient()["bank"]["wallets"]
wallets.insert_one({"name": "Asha", "balance": 300, "history": []})
for amount in [100, 500]:
    result = wallets.update_one({"name": "Asha", "balance": {"$gte": amount}},
                                {"$inc": {"balance": -amount}, "$push": {"history": f"paid {amount}"}})
print("Big payment matched:", result.matched_count)
asha = wallets.find_one({"name": "Asha"})
print("Asha:", asha["balance"], asha["history"])
'''),
        "ACID: Atomic (all or nothing), Consistent (rules hold), Isolated (no half-done reads), Durable (saved once committed).",
        starter=START),
      F("Fix the sale",
        "Two mistakes. Fix them.",
        ["Call the method: <code>conn.commit()</code>, or the first sale is never saved.",
         "When the stock update fails, undo the sale row with <code>conn.rollback()</code> in the except block."],
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE stock (item TEXT PRIMARY KEY, qty INTEGER CHECK (qty >= 0))")
conn.execute("CREATE TABLE sales (item TEXT, qty INTEGER)")
conn.execute("INSERT INTO stock VALUES ('pen', 3)")
conn.commit()


def sell(item, qty):
    try:
        conn.execute("INSERT INTO sales VALUES (?, ?)", (item, qty))
        conn.execute("UPDATE stock SET qty = qty - ? WHERE item = ?", (qty, item))
        conn.commit
        return "sold"
    except sqlite3.IntegrityError:
        return "not enough stock"


print(sell("pen", 2))
print(sell("pen", 5))
print("Sales rows:", conn.execute("SELECT COUNT(*) FROM sales").fetchone()[0])
print("Stock left:", conn.execute("SELECT qty FROM stock").fetchone()[0])
''',
        "sold\nnot enough stock\nSales rows: 1\nStock left: 1",
        r'''import sqlite3

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE stock (item TEXT PRIMARY KEY, qty INTEGER CHECK (qty >= 0))")
conn.execute("CREATE TABLE sales (item TEXT, qty INTEGER)")
conn.execute("INSERT INTO stock VALUES ('pen', 3)")
conn.commit()


def sell(item, qty):
    try:
        conn.execute("INSERT INTO sales VALUES (?, ?)", (item, qty))
        conn.execute("UPDATE stock SET qty = qty - ? WHERE item = ?", (qty, item))
        conn.commit()
        return "sold"
    except sqlite3.IntegrityError:
        conn.rollback()
        return "not enough stock"


print(sell("pen", 2))
print(sell("pen", 5))
print("Sales rows:", conn.execute("SELECT COUNT(*) FROM sales").fetchone()[0])
print("Stock left:", conn.execute("SELECT qty FROM stock").fetchone()[0])
''',
        "with conn: does both jobs for you: commit on success, rollback on error."),
      [("What does the A in ACID stand for?", ["Atomic: all or nothing", "Available", "Asynchronous", "Automatic"], 0, "Atomicity."),
       ("Why credit and debit in one transaction?", ["So money is never created or lost if one step fails", "It's faster", "SQL needs two statements", "To log it"], 0, "Consistency."),
       ("What undoes uncommitted changes?", ["conn.rollback()", "conn.commit()", "conn.close() then reopen", "DELETE"], 0, "Back to the last commit."),
       ("What caused the 900 transfer to fail?", ["The CHECK (balance >= 0) rule", "A syntax error", "A missing table", "A network error"], 0, "Rahul would go negative."),
       ("Is a single MongoDB update_one atomic?", ["Yes, for one document", "No", "Only with $set", "Only for strings"], 0, "One document at a time."),
       ("Why put <code>balance $gte amount</code> in the filter?", ["The check and the change happen together, so the balance can't go negative", "To sort", "It's required by $inc", "To find all wallets"], 0, "Conditional update."),
       ("Does MongoDB support multi-document transactions?", ["Yes, with sessions on replica sets", "No, never", "Only for reads", "Only in SQLite"], 0, "Since MongoDB 4.0."),
       ("What happens to uncommitted changes if the program crashes?", ["They're lost (rolled back)", "They're saved", "They're half saved", "Python saves them"], 0, "Not durable until commit."),
       ("What does <code>dict(conn.execute(\"SELECT name, balance ...\"))</code> build?", ["A dict from name to balance", "A list", "A tuple", "An error"], 0, "Pairs become a dict."),
       ("Which apps need transactions most?", ["Payments, bookings and stock", "Static web pages", "Screenshots", "Logs you never read"], 0, "Money and inventory.")]),

    S("One interface, two databases",
      W("Abstract the storage",
        "An abstract base class (Day 47) names the methods every store must have. SQL and MongoDB stores implement them, shared logic like summary() lives in the base class, and the planner works with any of them.",
        ["Write <code>TaskStore(ABC)</code> with abstract <code>add</code>, <code>done</code> and <code>open_tasks</code>, and a concrete <code>summary()</code> returning <code>CLASSNAME: N open -&gt; a, b</code>",
         "Write <code>SqlTaskStore</code> (sqlite3) and <code>MongoTaskStore</code> (MongoDB) implementing them; open tasks come back in the order added",
         "Write <code>plan_week(store)</code>: add learn OOP, write SQL, try MongoDB, build API; finish the first two; return the summary",
         "Print the summary for both: <code>SqlTaskStore: 2 open -&gt; try MongoDB, build API</code> and the Mongo one",
         "Print <code>TaskStore itself can't be created</code> when <code>TaskStore()</code> raises TypeError"],
        ["SqlTaskStore: 2 open -> try MongoDB, build API", "MongoTaskStore: 2 open -> try MongoDB, build API", "TaskStore itself can't be created"],
        m(r'''import sqlite3
from abc import ABC, abstractmethod


class TaskStore(ABC):
    @abstractmethod
    def add(self, title): ...

    @abstractmethod
    def done(self, title): ...

    @abstractmethod
    def open_tasks(self): ...

    def summary(self):
        tasks = self.open_tasks()
        return f"{type(self).__name__}: {len(tasks)} open -> {', '.join(tasks)}"


class SqlTaskStore(TaskStore):
    def __init__(self):
        self.conn = sqlite3.connect(":memory:")
        self.conn.execute("CREATE TABLE tasks (id INTEGER PRIMARY KEY, title TEXT, done INTEGER DEFAULT 0)")

    def add(self, title):
        self.conn.execute("INSERT INTO tasks (title) VALUES (?)", (title,))

    def done(self, title):
        self.conn.execute("UPDATE tasks SET done = 1 WHERE title = ?", (title,))

    def open_tasks(self):
        return [r[0] for r in self.conn.execute("SELECT title FROM tasks WHERE done = 0 ORDER BY id")]


class MongoTaskStore(TaskStore):
    def __init__(self):
        self.tasks = MongoClient()["app"]["tasks"]

    def add(self, title):
        self.tasks.insert_one({"title": title, "done": False})

    def done(self, title):
        self.tasks.update_one({"title": title}, {"$set": {"done": True}})

    def open_tasks(self):
        return [t["title"] for t in self.tasks.find({"done": False})]


def plan_week(store):
    for title in ["learn OOP", "write SQL", "try MongoDB", "build API"]:
        store.add(title)
    store.done("learn OOP")
    store.done("write SQL")
    return store.summary()


print(plan_week(SqlTaskStore()))
print(plan_week(MongoTaskStore()))
try:
    TaskStore()
except TypeError:
    print("TaskStore itself can't be created")
'''),
        "This is how real apps keep tests fast: the same code runs on an in-memory store in tests and on the real database in production.",
        starter=START),
      F("Fix the stores",
        "Two mistakes. Fix them.",
        ["ListStore must implement every abstract method: rename <code>size</code> to <code>count</code>.",
         "MongoDB stores documents (dicts): <code>insert_one({\"value\": item})</code>."],
        m(r'''from abc import ABC, abstractmethod


class Store(ABC):
    @abstractmethod
    def save(self, item): ...

    @abstractmethod
    def count(self): ...


class ListStore(Store):
    def __init__(self):
        self.items = []

    def save(self, item):
        self.items.append(item)

    def size(self):
        return len(self.items)


class MongoStore(Store):
    def __init__(self):
        self.col = MongoClient()["app"]["items"]

    def save(self, item):
        self.col.insert_one(item)

    def count(self):
        return self.col.count_documents({})


for store in [ListStore(), MongoStore()]:
    for item in ["pen", "bag"]:
        store.save(item)
    print(type(store).__name__, store.count())
'''),
        "ListStore 2\nMongoStore 2",
        m(r'''from abc import ABC, abstractmethod


class Store(ABC):
    @abstractmethod
    def save(self, item): ...

    @abstractmethod
    def count(self): ...


class ListStore(Store):
    def __init__(self):
        self.items = []

    def save(self, item):
        self.items.append(item)

    def count(self):
        return len(self.items)


class MongoStore(Store):
    def __init__(self):
        self.col = MongoClient()["app"]["items"]

    def save(self, item):
        self.col.insert_one({"value": item})

    def count(self):
        return self.col.count_documents({})


for store in [ListStore(), MongoStore()]:
    for item in ["pen", "bag"]:
        store.save(item)
    print(type(store).__name__, store.count())
'''),
        "Can't instantiate abstract class ... without an implementation for abstract method names the missing method."),
      [("What does an abstract base class define?", ["The methods every subclass must implement", "A database", "A table", "A JSON format"], 0, "A contract."),
       ("Can you create an object of an ABC with abstract methods?", ["No, TypeError", "Yes", "Only once", "Only in MongoDB"], 0, "Subclasses only."),
       ("Where should shared logic like <code>summary()</code> live?", ["In the base class", "Copied into every subclass", "In a global variable", "In SQL"], 0, "Write it once."),
       ("Why does <code>plan_week</code> work with both stores?", ["It only calls methods both stores implement", "It checks the type first", "It uses SQL for both", "It doesn't"], 0, "Polymorphism."),
       ("What does this design make easy?", ["Switching databases, and testing with a fake store", "Writing more SQL", "Avoiding classes", "Skipping tests"], 0, "Loose coupling."),
       ("What does <code>@abstractmethod</code> mark?", ["A method subclasses must override", "A static method", "A private method", "A property"], 0, "Required."),
       ("Which OOP idea is \"same method, different classes\"?", ["Polymorphism", "Encapsulation", "Inheritance only", "Recursion"], 0, "Day 46."),
       ("What's this pattern often called in big apps?", ["The repository pattern", "The singleton pattern", "Spaghetti code", "A loop"], 0, "Storage behind an interface."),
       ("Does the planner need to import sqlite3 or pymongo?", ["No, only the stores do", "Yes, both", "Only pymongo", "Only sqlite3"], 0, "Separation of concerns."),
       ("What does <code>...</code> mean as a method body?", ["An empty body, like pass", "An error", "Return everything", "Inherit the parent"], 0, "Ellipsis.")]),
]
