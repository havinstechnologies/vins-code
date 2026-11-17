from .helpers import S, T, W, F
from .stubs import FASTAPI

DAY = 58  # REST CRUD APIs with FastAPI


def f(code):
    return FASTAPI + "\n" + code


START = f("app = FastAPI()\n\n# Write your routes below, then call them with TestClient(app)\n")

TOPIC = T(
    "REST CRUD APIs",
    "REST resources and HTTP methods, POST/GET/PUT/DELETE for create, read, update and delete, ids, 404s, input and output models, hiding private fields, an API backed by a SQL database",
    W("Build a todo API",
      "A REST API exposes resources (todos) at URLs and uses HTTP methods for CRUD: POST /todos creates, GET /todos and GET /todos/{id} read, PUT /todos/{id} replaces, DELETE /todos/{id} removes. One find() helper gives every route the same 404.",
      ["Keep <code>todos = {}</code> and <code>ids = itertools.count(1)</code>; write <code>TodoIn(BaseModel)</code> with title: str and done: bool = False",
       "Write <code>find(todo_id)</code> raising 404 <code>Todo N not found</code>, then the five routes: POST (201), GET list, GET one, PUT and DELETE (returns <code>{\"deleted\": id}</code>)",
       "Create two todos and print <code>Create: {'id': 1, 'title': 'Learn FastAPI', 'done': False}</code> and <code>Second create: 201</code>",
       "Print the list, then mark todo 1 done with PUT: <code>Update 1: {'id': 1, 'title': 'Learn FastAPI', 'done': True}</code>",
       "Delete todo 2 and print <code>Delete 2: {'deleted': 2}</code> and <code>Read 2: 404 {'detail': 'Todo 2 not found'}</code>",
       "Create Deploy and print <code>Next id: 3</code> (ids aren't reused) and the final list"],
      ["Create: {'id': 1, 'title': 'Learn FastAPI', 'done': False}", "Second create: 201",
       "List: [{'id': 1, 'title': 'Learn FastAPI', 'done': False}, {'id': 2, 'title': 'Build CRUD', 'done': False}]",
       "Update 1: {'id': 1, 'title': 'Learn FastAPI', 'done': True}", "Delete 2: {'deleted': 2}", "Read 2: 404 {'detail': 'Todo 2 not found'}", "Next id: 3",
       "Final: [{'id': 1, 'title': 'Learn FastAPI', 'done': True}, {'id': 3, 'title': 'Deploy', 'done': False}]"],
      f(r'''import itertools

app = FastAPI()
todos = {}
ids = itertools.count(1)


class TodoIn(BaseModel):
    title: str
    done: bool = False


def find(todo_id):
    if todo_id not in todos:
        raise HTTPException(status_code=404, detail=f"Todo {todo_id} not found")
    return todos[todo_id]


@app.post("/todos", status_code=201)
def create_todo(todo: TodoIn):
    todo_id = next(ids)
    todos[todo_id] = {"id": todo_id, **todo.model_dump()}
    return todos[todo_id]


@app.get("/todos")
def list_todos():
    return list(todos.values())


@app.get("/todos/{todo_id}")
def read_todo(todo_id: int):
    return find(todo_id)


@app.put("/todos/{todo_id}")
def update_todo(todo_id: int, todo: TodoIn):
    find(todo_id)
    todos[todo_id] = {"id": todo_id, **todo.model_dump()}
    return todos[todo_id]


@app.delete("/todos/{todo_id}")
def delete_todo(todo_id: int):
    find(todo_id)
    del todos[todo_id]
    return {"deleted": todo_id}


client = TestClient(app)
print("Create:", client.post("/todos", json={"title": "Learn FastAPI"}).json())
print("Second create:", client.post("/todos", json={"title": "Build CRUD"}).status_code)
print("List:", client.get("/todos").json())
print("Update 1:", client.put("/todos/1", json={"title": "Learn FastAPI", "done": True}).json())
print("Delete 2:", client.delete("/todos/2").json())
r = client.get("/todos/2")
print("Read 2:", r.status_code, r.json())
print("Next id:", client.post("/todos", json={"title": "Deploy"}).json()["id"])
print("Final:", client.get("/todos").json())
'''),
      "Never reuse ids after a delete: a client holding /todos/2 must not suddenly get someone else's todo.",
      starter=START),
    F("Fix the notes API",
      "This program has 3 mistakes. Fix them so it prints exactly the expected output.",
      ["Updating is a PUT route: <code>@app.put(\"/notes/{note_id}\")</code>.",
       "Store the text, not the whole model: <code>note.text</code>.",
       "Deleting a missing note must give 404: check <code>if note_id not in notes</code> first."],
      f(r'''app = FastAPI()
notes = {1: {"id": 1, "text": "hello"}}


class NoteIn(BaseModel):
    text: str


@app.post("/notes/{note_id}")
def update_note(note_id: int, note: NoteIn):
    if note_id not in notes:
        raise HTTPException(status_code=404, detail="Note not found")
    notes[note_id]["text"] = note
    return notes[note_id]


@app.delete("/notes/{note_id}")
def delete_note(note_id: int):
    notes.pop(note_id)
    return {"deleted": note_id}


client = TestClient(app)
print(client.put("/notes/1", json={"text": "hello world"}).json())
print(client.delete("/notes/1").json())
r = client.delete("/notes/1")
print(r.status_code, r.json())
'''),
      "{'id': 1, 'text': 'hello world'}\n{'deleted': 1}\n404 {'detail': 'Note not found'}",
      f(r'''app = FastAPI()
notes = {1: {"id": 1, "text": "hello"}}


class NoteIn(BaseModel):
    text: str


@app.put("/notes/{note_id}")
def update_note(note_id: int, note: NoteIn):
    if note_id not in notes:
        raise HTTPException(status_code=404, detail="Note not found")
    notes[note_id]["text"] = note.text
    return notes[note_id]


@app.delete("/notes/{note_id}")
def delete_note(note_id: int):
    if note_id not in notes:
        raise HTTPException(status_code=404, detail="Note not found")
    notes.pop(note_id)
    return {"deleted": note_id}


client = TestClient(app)
print(client.put("/notes/1", json={"text": "hello world"}).json())
print(client.delete("/notes/1").json())
r = client.delete("/notes/1")
print(r.status_code, r.json())
'''),
      "An unhandled KeyError in a route becomes a 500 error; check first and raise a 404.",
      mistakes=3),
)

QUIZ = [
    ("Which HTTP method creates a new resource?", ["POST", "GET", "PUT", "DELETE"], 0,
     "POST /todos."),
    ("Which HTTP method replaces an existing resource?", ["PUT", "POST", "GET", "HEAD"], 0,
     "PUT /todos/1."),
    ("What's a REST resource?", ["A thing the API manages, at a URL like /todos/1", "A Python module", "A database server", "A CSS file"], 0,
     "Nouns in URLs."),
    ("Why shouldn't an API return a user's password hash?", ["Responses should only include what clients need; secrets stay on the server", "JSON can't hold it", "It's too long", "It's fine to return"], 0,
     "Output models."),
    ("Which status should reading a deleted item return?", ["404", "200", "201", "409"], 0,
     "It's gone."),
]

SUBS = [
    S("Resources and methods",
      W("Map CRUD to HTTP",
        "REST names resources with nouns and lets the HTTP method say what to do: GET reads, POST creates, PUT replaces, DELETE removes. The same path /books/{id} can have several methods.",
        ["Start with <code>books = {1: {\"id\": 1, \"title\": \"Python Basics\"}}</code>",
         "Add GET /books, POST /books (201, title as a query parameter, id = highest + 1), GET /books/{book_id}, PUT /books/{book_id} (new title) and DELETE /books/{book_id}, with 404s",
         "Run these calls in order: create SQL Guide, read all, read 2, update 2 to <code>SQL Guide 2e</code>, delete 1, read all",
         "Print each as <code>Create -&gt; POST /books 201 {'id': 2, 'title': 'SQL Guide'}</code> (path without the query string)"],
        ["Create -> POST /books 201 {'id': 2, 'title': 'SQL Guide'}", "Read all -> GET /books 200 [{'id': 1, 'title': 'Python Basics'}, {'id': 2, 'title': 'SQL Guide'}]",
         "Read one -> GET /books/2 200 {'id': 2, 'title': 'SQL Guide'}", "Update -> PUT /books/2 200 {'id': 2, 'title': 'SQL Guide 2e'}", "Delete -> DELETE /books/1 200 {'deleted': 1}",
         "Read all -> GET /books 200 [{'id': 2, 'title': 'SQL Guide 2e'}]"],
        f(r'''app = FastAPI()
books = {1: {"id": 1, "title": "Python Basics"}}


def find(book_id):
    if book_id not in books:
        raise HTTPException(status_code=404, detail="Book not found")
    return books[book_id]


@app.get("/books")
def list_books():
    return list(books.values())


@app.post("/books", status_code=201)
def create_book(title: str):
    book_id = max(books, default=0) + 1
    books[book_id] = {"id": book_id, "title": title}
    return books[book_id]


@app.get("/books/{book_id}")
def read_book(book_id: int):
    return find(book_id)


@app.put("/books/{book_id}")
def replace_book(book_id: int, title: str):
    find(book_id)["title"] = title
    return books[book_id]


@app.delete("/books/{book_id}")
def delete_book(book_id: int):
    find(book_id)
    del books[book_id]
    return {"deleted": book_id}


client = TestClient(app)
calls = [("Create", "post", "/books?title=SQL%20Guide"), ("Read all", "get", "/books"), ("Read one", "get", "/books/2"),
         ("Update", "put", "/books/2?title=SQL%20Guide%202e"), ("Delete", "delete", "/books/1"), ("Read all", "get", "/books")]
for action, method, url in calls:
    r = getattr(client, method)(url)
    print(action, "->", method.upper(), url.split("?")[0], r.status_code, r.json())
'''),
        "URLs name things (/books/2); methods are the verbs. Avoid paths like /getBook or /deleteBook.",
        starter=START),
      F("Fix the items routes",
        "Two mistakes. Fix them.",
        ["Removing is a DELETE route: <code>@app.delete(\"/items/{name}\")</code>.",
         "The collection path is <code>/items</code>."],
        f(r'''app = FastAPI()
items = {"pen": 10, "ink": 4}


@app.get("/items/{name}")
def read(name: str):
    return {"name": name, "qty": items[name]}


@app.get("/items/{name}")
def remove(name: str):
    items.pop(name)
    return {"deleted": name}


@app.get("/item")
def list_items():
    return sorted(items)


client = TestClient(app)
print(client.get("/items/pen").json())
print(client.delete("/items/pen").json())
print(client.get("/items").json())
'''),
        "{'name': 'pen', 'qty': 10}\n{'deleted': 'pen'}\n['ink']",
        f(r'''app = FastAPI()
items = {"pen": 10, "ink": 4}


@app.get("/items/{name}")
def read(name: str):
    return {"name": name, "qty": items[name]}


@app.delete("/items/{name}")
def remove(name: str):
    items.pop(name)
    return {"deleted": name}


@app.get("/items")
def list_items():
    return sorted(items)


client = TestClient(app)
print(client.get("/items/pen").json())
print(client.delete("/items/pen").json())
print(client.get("/items").json())
'''),
        "Use plural nouns for collections: /items, with /items/{name} for one item."),
      [("Which method reads data without changing it?", ["GET", "POST", "PUT", "DELETE"], 0, "Safe."),
       ("Which URL style is RESTful for deleting book 2?", ["DELETE /books/2", "GET /deleteBook?id=2", "POST /books/delete/2", "GET /books/2/delete"], 0, "Method as verb."),
       ("Can one path have both GET and DELETE routes?", ["Yes", "No", "Only with POST", "Only in Flask"], 0, "/books/{id}."),
       ("What's the collection URL for books?", ["/books", "/book/all", "/getBooks", "/books/list/all"], 0, "Plural noun."),
       ("Which status does creating a book return here?", ["201", "200", "204", "302"], 0, "Created."),
       ("What does <code>max(books, default=0) + 1</code> give for an empty dict?", ["1", "0", "An error", "None"], 0, "default= avoids errors."),
       ("What does CRUD's U map to in REST?", ["PUT (or PATCH)", "POST", "GET", "DELETE"], 0, "Update."),
       ("Is GET supposed to change data?", ["No, GET should be safe to repeat", "Yes", "Only for admins", "Only with a body"], 0, "Read-only."),
       ("What does <code>url.split(\"?\")[0]</code> give for <code>/books?title=x</code>?", ["/books", "title=x", "/books?title", "x"], 0, "Path only."),
       ("What does an API return for a method a path doesn't support?", ["405 Method Not Allowed", "404", "200", "422"], 0, "Path exists.")]),

    S("Create and read",
      W("Add and fetch students",
        "POST takes a Pydantic model, checks business rules, gives the new record an id and returns it with 201. GET returns the list (optionally filtered) or one record by id, with 404 for unknown ids.",
        ["Write <code>StudentIn(BaseModel)</code>: name: str, course: str, marks: int = 0; keep a dict and an id counter",
         "POST /students (201) rejects marks outside 0-100 with 400 <code>marks must be 0-100</code> (before using an id), then stores and returns the student with its id",
         "GET /students filters by an optional <code>course</code>; GET /students/{student_id} returns one or 404",
         "Post Riya (Python 91), Rahul (SQL, no marks) and Asha (marks 120), printing status and JSON for each",
         "Print <code>Python: ['Riya']</code>, <code>Student 2: {...}</code> and <code>Student 3: 404</code>"],
        ["201 {'id': 1, 'name': 'Riya', 'course': 'Python', 'marks': 91}", "201 {'id': 2, 'name': 'Rahul', 'course': 'SQL', 'marks': 0}",
         "400 {'detail': 'marks must be 0-100'}", "Python: ['Riya']", "Student 2: {'id': 2, 'name': 'Rahul', 'course': 'SQL', 'marks': 0}", "Student 3: 404"],
        f(r'''import itertools

app = FastAPI()
students = {}
ids = itertools.count(1)


class StudentIn(BaseModel):
    name: str
    course: str
    marks: int = 0


@app.post("/students", status_code=201)
def create_student(student: StudentIn):
    if not 0 <= student.marks <= 100:
        raise HTTPException(status_code=400, detail="marks must be 0-100")
    student_id = next(ids)
    students[student_id] = {"id": student_id, **student.model_dump()}
    return students[student_id]


@app.get("/students")
def list_students(course: str = ""):
    return [s for s in students.values() if course in ("", s["course"])]


@app.get("/students/{student_id}")
def read_student(student_id: int):
    if student_id not in students:
        raise HTTPException(status_code=404, detail="Student not found")
    return students[student_id]


client = TestClient(app)
for body in [{"name": "Riya", "course": "Python", "marks": 91}, {"name": "Rahul", "course": "SQL"},
             {"name": "Asha", "course": "Python", "marks": 120}]:
    r = client.post("/students", json=body)
    print(r.status_code, r.json())
print("Python:", [s["name"] for s in client.get("/students?course=Python").json()])
print("Student 2:", client.get("/students/2").json())
print("Student 3:", client.get("/students/3").status_code)
'''),
        "Validate before taking an id, so rejected requests don't leave gaps in the numbering.",
        starter=START),
      F("Fix the posts API",
        "Two mistakes. Fix them.",
        ["Call the method to get a dict: <code>post.model_dump()</code>.",
         "Ids start at 1 but list positions start at 0: <code>posts[post_id - 1]</code>."],
        f(r'''app = FastAPI()
posts = []


class PostIn(BaseModel):
    title: str
    body: str


@app.post("/posts", status_code=201)
def create_post(post: PostIn):
    posts.append(post.model_dump)
    return {"id": len(posts)}


@app.get("/posts/{post_id}")
def read_post(post_id: int):
    return posts[post_id]


client = TestClient(app)
print(client.post("/posts", json={"title": "Hi", "body": "First post"}).json())
print(client.post("/posts", json={"title": "SQL", "body": "Joins"}).json())
print(client.get("/posts/1").json())
'''),
        "{'id': 1}\n{'id': 2}\n{'title': 'Hi', 'body': 'First post'}",
        f(r'''app = FastAPI()
posts = []


class PostIn(BaseModel):
    title: str
    body: str


@app.post("/posts", status_code=201)
def create_post(post: PostIn):
    posts.append(post.model_dump())
    return {"id": len(posts)}


@app.get("/posts/{post_id}")
def read_post(post_id: int):
    return posts[post_id - 1]


client = TestClient(app)
print(client.post("/posts", json={"title": "Hi", "body": "First post"}).json())
print(client.post("/posts", json={"title": "SQL", "body": "Joins"}).json())
print(client.get("/posts/1").json())
'''),
        "Storing a method instead of calling it is a common slip; the missing () shows up later, far from the cause."),
      [("What should POST return after creating?", ["The new resource with its id, and 201", "Nothing", "The whole database", "Only 200"], 0, "Client learns the id."),
       ("Who assigns the id: client or server?", ["The server", "The client", "The browser", "Pydantic"], 0, "Avoid clashes."),
       ("What does <code>{\"id\": 1, **data}</code> build?", ["A dict with id plus all of data's keys", "A list", "A tuple", "An error"], 0, "Dict unpacking."),
       ("Which status fits marks of 120?", ["400 (or 422 with a validator)", "201", "404", "500"], 0, "Bad input."),
       ("What does an empty course filter return here?", ["Every student", "No students", "An error", "Only Python"], 0, "\"\" means no filter."),
       ("What does <code>next(ids)</code> do?", ["Gets the next number from the counter", "Resets it", "Peeks without moving", "Deletes an id"], 0, "itertools.count."),
       ("Which status for GET of an id that doesn't exist?", ["404", "200 with null", "400", "201"], 0, "Not found."),
       ("Why return the created object instead of just \"ok\"?", ["The client gets the id and final values without another request", "It's required", "To slow it down", "No reason"], 0, "Saves a call."),
       ("Which is the default for a missing <code>marks</code> field here?", ["0", "None", "100", "An error"], 0, "marks: int = 0."),
       ("Where should list filters like course go?", ["Query parameters", "The request body of GET", "The status code", "Headers only"], 0, "?course=Python.")]),

    S("Update and delete",
      W("Replace, adjust and remove",
        "PUT replaces the whole resource with the body sent (fields left out get their defaults); a narrower route can change one value. DELETE removes and returns what went; repeated deletes give 404.",
        ["Start with products 1 (pen, 20, stock 100) and 2 (bag, 650, stock 5); write <code>ProductIn</code> with name, price: int, stock: int = 0 and a <code>find()</code> helper (404 <code>Product N not found</code>)",
         "PUT /products/{product_id} replaces the product; PUT /products/{product_id}/stock?change=N adds N, with 409 <code>not enough stock</code> if it would go below 0",
         "DELETE /products/{product_id} returns <code>{\"deleted\": name}</code>",
         "Print <code>Replace 1: {'id': 1, 'name': 'gel pen', 'price': 25, 'stock': 0}</code>, <code>Sell 3 bags: {'id': 2, 'stock': 2}</code> and <code>Sell 10 bags: 409 {...}</code>",
         "Print <code>Delete 2: {'deleted': 'bag'}</code>, <code>Delete 2 again: 404 {...}</code> and what's left"],
        ["Replace 1: {'id': 1, 'name': 'gel pen', 'price': 25, 'stock': 0}", "Sell 3 bags: {'id': 2, 'stock': 2}", "Sell 10 bags: 409 {'detail': 'not enough stock'}",
         "Delete 2: {'deleted': 'bag'}", "Delete 2 again: 404 {'detail': 'Product 2 not found'}", "Left: [{'id': 1, 'name': 'gel pen', 'price': 25, 'stock': 0}]"],
        f(r'''app = FastAPI()
products = {1: {"id": 1, "name": "pen", "price": 20, "stock": 100},
            2: {"id": 2, "name": "bag", "price": 650, "stock": 5}}


class ProductIn(BaseModel):
    name: str
    price: int
    stock: int = 0


def find(product_id):
    if product_id not in products:
        raise HTTPException(status_code=404, detail=f"Product {product_id} not found")
    return products[product_id]


@app.put("/products/{product_id}")
def replace_product(product_id: int, product: ProductIn):
    find(product_id)
    products[product_id] = {"id": product_id, **product.model_dump()}
    return products[product_id]


@app.put("/products/{product_id}/stock")
def change_stock(product_id: int, change: int):
    product = find(product_id)
    if product["stock"] + change < 0:
        raise HTTPException(status_code=409, detail="not enough stock")
    product["stock"] += change
    return {"id": product_id, "stock": product["stock"]}


@app.delete("/products/{product_id}")
def delete_product(product_id: int):
    find(product_id)
    return {"deleted": products.pop(product_id)["name"]}


client = TestClient(app)
print("Replace 1:", client.put("/products/1", json={"name": "gel pen", "price": 25}).json())
print("Sell 3 bags:", client.put("/products/2/stock?change=-3").json())
r = client.put("/products/2/stock?change=-10")
print("Sell 10 bags:", r.status_code, r.json())
print("Delete 2:", client.delete("/products/2").json())
r = client.delete("/products/2")
print("Delete 2 again:", r.status_code, r.json())
print("Left:", list(products.values()))
'''),
        "Notice PUT reset the pen's stock to 0: it replaces everything. Real FastAPI uses @app.patch for partial updates.",
        starter=START),
      F("Fix the user updates",
        "Two mistakes. Fix them.",
        ["Keep the id when replacing: <code>{\"id\": user_id, **user.model_dump()}</code>.",
         "Raise 404 when the user is <em>not</em> there: <code>if user_id not in users</code>."],
        f(r'''app = FastAPI()
users = {1: {"id": 1, "name": "Riya", "city": "Pune"}}


class UserIn(BaseModel):
    name: str
    city: str


@app.put("/users/{user_id}")
def update_user(user_id: int, user: UserIn):
    if user_id not in users:
        raise HTTPException(status_code=404, detail="User not found")
    users[user_id] = user.model_dump()
    return users[user_id]


@app.delete("/users/{user_id}")
def delete_user(user_id: int):
    if user_id in users:
        raise HTTPException(status_code=404, detail="User not found")
    del users[user_id]
    return {"deleted": user_id}


client = TestClient(app)
print(client.put("/users/1", json={"name": "Riya", "city": "Hyderabad"}).json())
print(client.delete("/users/1").json())
print(client.delete("/users/1").status_code)
'''),
        "{'id': 1, 'name': 'Riya', 'city': 'Hyderabad'}\n{'deleted': 1}\n404",
        f(r'''app = FastAPI()
users = {1: {"id": 1, "name": "Riya", "city": "Pune"}}


class UserIn(BaseModel):
    name: str
    city: str


@app.put("/users/{user_id}")
def update_user(user_id: int, user: UserIn):
    if user_id not in users:
        raise HTTPException(status_code=404, detail="User not found")
    users[user_id] = {"id": user_id, **user.model_dump()}
    return users[user_id]


@app.delete("/users/{user_id}")
def delete_user(user_id: int):
    if user_id not in users:
        raise HTTPException(status_code=404, detail="User not found")
    del users[user_id]
    return {"deleted": user_id}


client = TestClient(app)
print(client.put("/users/1", json={"name": "Riya", "city": "Hyderabad"}).json())
print(client.delete("/users/1").json())
print(client.delete("/users/1").status_code)
'''),
        "Test both paths of every check: the record that exists and the one that doesn't."),
      [("What does PUT do with fields you leave out?", ["They get their defaults (the whole resource is replaced)", "They keep old values", "An error always", "They're deleted from the model"], 0, "Full replace."),
       ("Which method is meant for partial updates?", ["PATCH", "PUT", "POST", "GET"], 0, "@app.patch."),
       ("What should a second DELETE of the same id return?", ["404", "200 again", "201", "500"], 0, "Already gone."),
       ("Which status fits selling more stock than exists?", ["409 Conflict (or 400)", "200", "404", "201"], 0, "State clash."),
       ("What does <code>products.pop(1)</code> return?", ["The removed value", "None", "The key", "The remaining dict"], 0, "Then use its name."),
       ("Why share one <code>find()</code> helper?", ["Every route gives the same 404 the same way", "It's faster", "FastAPI requires it", "To skip validation"], 0, "Consistency."),
       ("Is <code>/products/1/stock</code> matched by the <code>/products/{product_id}</code> route?", ["No, the extra /stock part doesn't fit", "Yes", "Only for GET", "Only with PUT"], 0, "Exact pattern."),
       ("Is DELETE expected to be idempotent?", ["Yes: the end state is the same however many times you call it", "No", "Only for admins", "Only with PATCH"], 0, "Same result."),
       ("How is a negative change sent in the query?", ["?change=-3", "?change=minus3", "?-change=3", "It can't be"], 0, "int(\"-3\")."),
       ("What should a successful delete return?", ["What was deleted or 204 No Content", "The whole database", "A 404", "Nothing and 500"], 0, "Confirm it.")]),

    S("Input and output models",
      W("Never send secrets back",
        "Use one model for what comes in and another for what goes out. Registration takes a password, but the response model has only id, name and email, so the stored hash can never leak in a response.",
        ["Write <code>UserIn</code> (name, email, password) and <code>UserOut</code> (id: int, name, email)",
         "POST /users (201): 400 <code>password too short</code> under 8 characters, 409 <code>email already registered</code> (compare lower-cased emails), store a SHA-256 <code>password_hash</code>, return a <code>UserOut</code>",
         "GET /users/{user_id} returns a <code>UserOut</code> or 404",
         "Register Riya (password codeinit123), a short password and <code>RIYA@codeinit.site</code>, printing status and JSON",
         "Print <code>Read 1: {'id': 1, 'name': 'Riya', 'email': 'riya@codeinit.site'}</code>, <code>Password in response: False</code> and <code>Stored hash length: 64</code>"],
        ["201 {'id': 1, 'name': 'Riya', 'email': 'riya@codeinit.site'}", "400 {'detail': 'password too short'}", "409 {'detail': 'email already registered'}",
         "Read 1: {'id': 1, 'name': 'Riya', 'email': 'riya@codeinit.site'}", "Password in response: False", "Stored hash length: 64"],
        f(r'''import hashlib

app = FastAPI()
users = {}


class UserIn(BaseModel):
    name: str
    email: str
    password: str


class UserOut(BaseModel):
    id: int
    name: str
    email: str


def public(stored):
    return UserOut(id=stored["id"], name=stored["name"], email=stored["email"])


@app.post("/users", status_code=201)
def register(user: UserIn):
    email = user.email.lower()
    if len(user.password) < 8:
        raise HTTPException(status_code=400, detail="password too short")
    if any(u["email"] == email for u in users.values()):
        raise HTTPException(status_code=409, detail="email already registered")
    user_id = len(users) + 1
    users[user_id] = {"id": user_id, "name": user.name, "email": email,
                      "password_hash": hashlib.sha256(user.password.encode()).hexdigest()}
    return public(users[user_id])


@app.get("/users/{user_id}")
def read_user(user_id: int):
    if user_id not in users:
        raise HTTPException(status_code=404, detail="User not found")
    return public(users[user_id])


client = TestClient(app)
for body in [{"name": "Riya", "email": "riya@codeinit.site", "password": "codeinit123"},
             {"name": "Rahul", "email": "rahul@codeinit.site", "password": "short"},
             {"name": "Copy", "email": "RIYA@codeinit.site", "password": "another123"}]:
    r = client.post("/users", json=body)
    print(r.status_code, r.json())
data = client.get("/users/1").json()
print("Read 1:", data)
print("Password in response:", any("password" in key for key in data))
print("Stored hash length:", len(users[1]["password_hash"]))
'''),
        "Real apps hash passwords with a slow algorithm like bcrypt; SHA-256 here only shows the idea. Real FastAPI can also filter output with response_model=UserOut.",
        starter=START),
      F("Fix the profile output",
        "Two mistakes. Fix them.",
        ["The output model needs the city too: add <code>city: str</code> to <code>ProfileOut</code>.",
         "Return the output model, not the stored dict: <code>ProfileOut(**profiles[pid])</code>."],
        f(r'''app = FastAPI()
profiles = {1: {"name": "Riya", "city": "Pune", "phone": "98480 00000"}}


class ProfileOut(BaseModel):
    name: str


@app.get("/profiles/{pid}")
def read_profile(pid: int):
    return profiles[pid]


client = TestClient(app)
data = client.get("/profiles/1").json()
print(data)
print("Phone hidden:", "phone" not in data)
'''),
        "{'name': 'Riya', 'city': 'Pune'}\nPhone hidden: True",
        f(r'''app = FastAPI()
profiles = {1: {"name": "Riya", "city": "Pune", "phone": "98480 00000"}}


class ProfileOut(BaseModel):
    name: str
    city: str


@app.get("/profiles/{pid}")
def read_profile(pid: int):
    return ProfileOut(**profiles[pid])


client = TestClient(app)
data = client.get("/profiles/1").json()
print(data)
print("Phone hidden:", "phone" not in data)
'''),
        "Returning the stored dict sends every field it has, including ones you add later."),
      [("Why use separate input and output models?", ["Inputs can have secrets like passwords that outputs must never include", "FastAPI needs two", "It's faster", "No reason"], 0, "Control what leaves."),
       ("Should an API store plain passwords?", ["No, store a slow hash like bcrypt", "Yes", "Only short ones", "Only in JSON"], 0, "Hash them."),
       ("Which status fits an email that's already registered?", ["409 Conflict", "201", "404", "200"], 0, "Duplicate."),
       ("What does <code>hashlib.sha256(b\"x\").hexdigest()</code> return?", ["A 64-character hex string", "The original text", "A number", "bytes"], 0, "256 bits in hex."),
       ("Why lower-case emails before comparing?", ["So RIYA@x and riya@x count as the same address", "Hashing needs it", "JSON needs it", "No reason"], 0, "Avoid duplicates."),
       ("What does an output model do to extra fields?", ["Leaves them out of the response", "Raises an error", "Adds them", "Encrypts them"], 0, "Only declared fields."),
       ("What does <code>ProfileOut(**data)</code> do with keys the model doesn't have?", ["Ignores them", "Adds them", "Raises an error", "Renames them"], 0, "Extra keys ignored by default."),
       ("Which FastAPI option filters responses through a model?", ["response_model=UserOut", "status_code=UserOut", "output=UserOut", "model=UserOut"], 0, "On the decorator."),
       ("Why check the password length on the server, not only in the browser?", ["Clients can skip browser checks and call the API directly", "Browsers can't count", "It's faster", "No reason"], 0, "Server is the gate."),
       ("Which fields does the register response include here?", ["id, name and email", "Everything stored", "Only the password", "Nothing"], 0, "UserOut.")]),

    S("An API backed by a database",
      W("Store API data in SQL",
        "Keep data in a database instead of a dict and it survives restarts. Routes turn HTTP into SQL: INSERT for POST, SELECT for GET, DELETE for DELETE, and database errors become clear HTTP errors (a duplicate key is a 409).",
        ["Connect to sqlite3 with dict rows and create <code>courses(code TEXT PRIMARY KEY, title TEXT NOT NULL, fee INTEGER)</code>",
         "POST /courses (201) inserts the upper-cased code and returns the stored row; an IntegrityError becomes 409 <code>PY already exists</code>",
         "GET /courses with <code>max_fee</code> (sorted by fee), GET /courses/{code} (404 <code>DB not found</code>) and DELETE /courses/{code} using rowcount",
         "Post py (Python, 4999), db (Databases, 3999) and PY again, printing status and JSON",
         "Print <code>Under 4500: [{'code': 'DB', 'title': 'Databases', 'fee': 3999}]</code>, <code>Delete db: {'deleted': 'DB'}</code>, <code>Read db: 404</code> and <code>Rows in table: 1</code>"],
        ["201 {'code': 'PY', 'title': 'Python', 'fee': 4999}", "201 {'code': 'DB', 'title': 'Databases', 'fee': 3999}", "409 {'detail': 'PY already exists'}",
         "Under 4500: [{'code': 'DB', 'title': 'Databases', 'fee': 3999}]", "Delete db: {'deleted': 'DB'}", "Read db: 404", "Rows in table: 1"],
        f(r'''import sqlite3

app = FastAPI()
db = sqlite3.connect(":memory:")
db.row_factory = sqlite3.Row
db.execute("CREATE TABLE courses (code TEXT PRIMARY KEY, title TEXT NOT NULL, fee INTEGER)")


class CourseIn(BaseModel):
    code: str
    title: str
    fee: int


@app.post("/courses", status_code=201)
def create_course(course: CourseIn):
    code = course.code.upper()
    try:
        with db:
            db.execute("INSERT INTO courses VALUES (?, ?, ?)", (code, course.title, course.fee))
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail=f"{code} already exists")
    return read_course(code)


@app.get("/courses")
def list_courses(max_fee: int = 100000):
    rows = db.execute("SELECT * FROM courses WHERE fee <= ? ORDER BY fee", (max_fee,))
    return [dict(r) for r in rows]


@app.get("/courses/{code}")
def read_course(code: str):
    row = db.execute("SELECT * FROM courses WHERE code = ?", (code.upper(),)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail=f"{code.upper()} not found")
    return dict(row)


@app.delete("/courses/{code}")
def delete_course(code: str):
    with db:
        deleted = db.execute("DELETE FROM courses WHERE code = ?", (code.upper(),)).rowcount
    if not deleted:
        raise HTTPException(status_code=404, detail=f"{code.upper()} not found")
    return {"deleted": code.upper()}


client = TestClient(app)
for body in [{"code": "py", "title": "Python", "fee": 4999}, {"code": "db", "title": "Databases", "fee": 3999},
             {"code": "PY", "title": "Copy", "fee": 1}]:
    r = client.post("/courses", json=body)
    print(r.status_code, r.json())
print("Under 4500:", client.get("/courses?max_fee=4500").json())
print("Delete db:", client.delete("/courses/db").json())
print("Read db:", client.get("/courses/db").status_code)
print("Rows in table:", db.execute("SELECT COUNT(*) FROM courses").fetchone()[0])
'''),
        "Let the database enforce uniqueness and translate its error; checking first in Python can race with another request.",
        starter=START),
      F("Fix the notes database API",
        "Two mistakes. Fix them.",
        ["SQL parameters are a tuple: <code>(note.text,)</code>.",
         "Return dicts so the JSON has field names: <code>[{\"id\": i, \"text\": t} for i, t in rows]</code>."],
        f(r'''import sqlite3

app = FastAPI()
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE notes (id INTEGER PRIMARY KEY, text TEXT)")


class NoteIn(BaseModel):
    text: str


@app.post("/notes", status_code=201)
def add_note(note: NoteIn):
    cur = db.execute("INSERT INTO notes (text) VALUES (?)", note.text)
    db.commit()
    return {"id": cur.lastrowid, "text": note.text}


@app.get("/notes")
def all_notes():
    rows = db.execute("SELECT id, text FROM notes").fetchall()
    return rows


client = TestClient(app)
print(client.post("/notes", json={"text": "buy milk"}).json())
print(client.get("/notes").json())
'''),
        "{'id': 1, 'text': 'buy milk'}\n[{'id': 1, 'text': 'buy milk'}]",
        f(r'''import sqlite3

app = FastAPI()
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE notes (id INTEGER PRIMARY KEY, text TEXT)")


class NoteIn(BaseModel):
    text: str


@app.post("/notes", status_code=201)
def add_note(note: NoteIn):
    cur = db.execute("INSERT INTO notes (text) VALUES (?)", (note.text,))
    db.commit()
    return {"id": cur.lastrowid, "text": note.text}


@app.get("/notes")
def all_notes():
    rows = db.execute("SELECT id, text FROM notes").fetchall()
    return [{"id": i, "text": t} for i, t in rows]


client = TestClient(app)
print(client.post("/notes", json={"text": "buy milk"}).json())
print(client.get("/notes").json())
'''),
        "Tuples become JSON arrays like [1, \"buy milk\"]; clients prefer named fields."),
      [("Why keep API data in a database instead of a dict?", ["It survives restarts and can be shared by many servers", "Dicts are banned", "It's always faster", "JSON needs it"], 0, "Persistence."),
       ("Which SQL statement does POST usually run?", ["INSERT", "SELECT", "DELETE", "DROP"], 0, "Create."),
       ("What should a duplicate-key IntegrityError become?", ["409 Conflict", "500", "200", "404"], 0, "Translate it."),
       ("Why upper-case codes before storing and querying?", ["So py and PY are the same course", "SQL needs upper case", "To sort", "No reason"], 0, "Normalise."),
       ("What does <code>rowcount</code> tell a DELETE route?", ["Whether a row was actually deleted", "The table size", "The new id", "Nothing"], 0, "0 means 404."),
       ("Why let the database enforce uniqueness?", ["Two requests at once can both pass a Python check; the UNIQUE rule can't be raced", "It's shorter", "Python can't compare", "No reason"], 0, "Race conditions."),
       ("Which row format is easiest to return as JSON?", ["dict(row) with sqlite3.Row", "Raw tuples", "Strings", "Cursors"], 0, "Named fields."),
       ("Can one route call another route's function?", ["Yes, they're plain Python functions", "No", "Only GET ones", "Only with TestClient"], 0, "read_course(code)."),
       ("What would you change to use MySQL instead?", ["The connection and placeholders (%s), not the routes' logic", "Every route", "FastAPI itself", "Nothing at all"], 0, "Same SQL ideas."),
       ("Which layer turns HTTP into SQL here?", ["The route functions", "Pydantic", "TestClient", "uvicorn"], 0, "Or a repository class.")]),
]
