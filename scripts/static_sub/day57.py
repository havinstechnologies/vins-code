from .helpers import S, T, W, F
from .stubs import FASTAPI

DAY = 57  # FastAPI basics (real FastAPI names on an in-browser Mini FastAPI)


def f(code):
    return FASTAPI + "\n" + code


START = f("app = FastAPI()\n\n# Write your routes below, then call them with TestClient(app)\n")

TOPIC = T(
    "FastAPI Basics",
    "What an API is, FastAPI apps and route decorators, GET and POST, path and query parameters, Pydantic request models, HTTPException and status codes, testing with TestClient",
    W("Build your first API",
      "An API lets other programs (a web page, a phone app) ask your code for data over HTTP. FastAPI turns Python functions into endpoints with a decorator like @app.get(\"/courses\"). The browser can't run a web server, so the editor starts with a Mini FastAPI that has the real names, and TestClient calls your API without a server, exactly like FastAPI's own tests. On your computer: pip install fastapi uvicorn, use the real imports and run uvicorn main:app --reload.",
      ["Create <code>app = FastAPI()</code> and a <code>courses</code> dict with py (Python Basics, beginner, 4999) and api (FastAPI, advanced, 5999)",
       "Add <code>GET /</code> returning <code>{\"message\": \"Welcome to the Vins Code API\"}</code> and <code>GET /courses</code> returning course codes, filtered by an optional <code>level</code> query parameter",
       "Add <code>GET /courses/{code}</code> raising <code>HTTPException(status_code=404, detail=f\"Course {code} not found\")</code> for unknown codes",
       "Add <code>POST /courses</code> (status 201) taking a <code>Course(BaseModel)</code> with code, title, level (default beginner) and fee: int",
       "With <code>TestClient(app)</code>, print the home response, all codes, advanced codes, the py title and the 404 for java",
       "Post Databases with fee <code>\"3999\"</code> (a string FastAPI converts), print <code>201 {...}</code>, the new list, and <code>Missing title: 422</code>"],
      ["200 {'message': 'Welcome to the Vins Code API'}", "['py', 'api']", "['api']", "Python Basics", "404 {'detail': 'Course java not found'}",
       "201 {'code': 'db', 'title': 'Databases', 'level': 'beginner', 'fee': 3999}", "['py', 'api', 'db']", "Missing title: 422"],
      f(r'''app = FastAPI()

courses = {
    "py": {"code": "py", "title": "Python Basics", "level": "beginner", "fee": 4999},
    "api": {"code": "api", "title": "FastAPI", "level": "advanced", "fee": 5999},
}


class Course(BaseModel):
    code: str
    title: str
    level: str = "beginner"
    fee: int


@app.get("/")
def home():
    return {"message": "Welcome to the Vins Code API"}


@app.get("/courses")
def list_courses(level: str = "all"):
    return [c["code"] for c in courses.values() if level in ("all", c["level"])]


@app.get("/courses/{code}")
def get_course(code: str):
    if code not in courses:
        raise HTTPException(status_code=404, detail=f"Course {code} not found")
    return courses[code]


@app.post("/courses", status_code=201)
def add_course(course: Course):
    courses[course.code] = course.model_dump()
    return course


client = TestClient(app)
r = client.get("/")
print(r.status_code, r.json())
print(client.get("/courses").json())
print(client.get("/courses?level=advanced").json())
print(client.get("/courses/py").json()["title"])
r = client.get("/courses/java")
print(r.status_code, r.json())
r = client.post("/courses", json={"code": "db", "title": "Databases", "fee": "3999"})
print(r.status_code, r.json())
print(client.get("/courses").json())
print("Missing title:", client.post("/courses", json={"code": "x", "fee": 1}).status_code)
'''),
      "Run with uvicorn and open /docs: FastAPI builds an interactive page for every endpoint from your type hints.",
      starter=START),
    F("Fix the books API",
      "This program has 3 mistakes. Fix them so it prints exactly the expected output.",
      ["<code>/books</code> is a GET route: call <code>client.get</code>.",
       "Path values arrive as text; annotate <code>book_id: int</code> so FastAPI converts it.",
       "Errors are raised, not returned: <code>raise HTTPException(...)</code>."],
      f(r'''app = FastAPI()
books = {1: {"title": "Python Basics"}, 2: {"title": "SQL Guide"}}


@app.get("/books")
def all_books():
    return [b["title"] for b in books.values()]


@app.get("/books/{book_id}")
def get_book(book_id):
    if book_id not in books:
        return HTTPException(status_code=404, detail="Book not found")
    return books[book_id]


client = TestClient(app)
print(client.post("/books").json())
print(client.get("/books/2").json())
r = client.get("/books/9")
print(r.status_code, r.json())
'''),
      "['Python Basics', 'SQL Guide']\n{'title': 'SQL Guide'}\n404 {'detail': 'Book not found'}",
      f(r'''app = FastAPI()
books = {1: {"title": "Python Basics"}, 2: {"title": "SQL Guide"}}


@app.get("/books")
def all_books():
    return [b["title"] for b in books.values()]


@app.get("/books/{book_id}")
def get_book(book_id: int):
    if book_id not in books:
        raise HTTPException(status_code=404, detail="Book not found")
    return books[book_id]


client = TestClient(app)
print(client.get("/books").json())
print(client.get("/books/2").json())
r = client.get("/books/9")
print(r.status_code, r.json())
'''),
      "405 Method Not Allowed means the path exists but not for that HTTP method.",
      mistakes=3),
)

QUIZ = [
    ("What is an API?", ["A way for programs to ask another program for data or actions", "A database", "A Python loop", "A type of file"], 0,
     "Application Programming Interface."),
    ("Which decorator makes a GET endpoint in FastAPI?", ["@app.get(\"/path\")", "@get(\"/path\")", "@app.route.get", "def get():"], 0,
     "One decorator per route."),
    ("What does a 404 status code mean?", ["Not Found", "OK", "Created", "Server error"], 0,
     "The thing asked for isn't there."),
    ("What does FastAPI use to check request bodies?", ["Pydantic models (BaseModel)", "SQL", "Regular expressions only", "Nothing"], 0,
     "Type hints become validation."),
    ("Which server runs a FastAPI app on your computer?", ["uvicorn", "sqlite3", "pip", "MongoDB"], 0,
     "uvicorn main:app --reload."),
]

SUBS = [
    S("Your first endpoints",
      W("Say hello over HTTP",
        "An endpoint is a URL path plus an HTTP method. In FastAPI, a decorated function is the endpoint, and whatever it returns (a dict or a list) is sent back as JSON. TestClient lets you call it like a browser would.",
        ["Create <code>app = FastAPI()</code>",
         "Add <code>GET /</code> returning <code>{\"app\": \"Vins Code\", \"version\": \"1.0\"}</code>, <code>GET /health</code> returning <code>{\"status\": \"ok\"}</code> and <code>GET /team</code> returning a list of three names",
         "Make a <code>TestClient(app)</code> and call <code>/</code>, <code>/health</code>, <code>/team</code> and <code>/missing</code>",
         "Print each path, status code and JSON: <code>/ 200 {'app': 'Vins Code', 'version': '1.0'}</code> ... <code>/missing 404 {'detail': 'Not Found'}</code>"],
        ["/ 200 {'app': 'Vins Code', 'version': '1.0'}", "/health 200 {'status': 'ok'}", "/team 200 ['Riya', 'Rahul', 'Asha']", "/missing 404 {'detail': 'Not Found'}"],
        f(r'''app = FastAPI()


@app.get("/")
def home():
    return {"app": "Vins Code", "version": "1.0"}


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/team")
def team():
    return ["Riya", "Rahul", "Asha"]


client = TestClient(app)
for path in ["/", "/health", "/team", "/missing"]:
    r = client.get(path)
    print(path, r.status_code, r.json())
'''),
        "A /health endpoint is a common habit: monitoring tools call it to check the service is up.",
        starter=START),
      F("Fix the greeting API",
        "Two mistakes. Fix them.",
        ["The function must <code>return</code> the dict, or the response is null.",
         "The route is <code>/time</code>."],
        f(r'''app = FastAPI()


@app.get("/hello")
def hello():
    {"message": "Hello"}


@app.get("/time")
def time():
    return {"hour": 10}


client = TestClient(app)
print(client.get("/hello").json())
print(client.get("/times").json())
'''),
        "{'message': 'Hello'}\n{'hour': 10}",
        f(r'''app = FastAPI()


@app.get("/hello")
def hello():
    return {"message": "Hello"}


@app.get("/time")
def time():
    return {"hour": 10}


client = TestClient(app)
print(client.get("/hello").json())
print(client.get("/time").json())
'''),
        "A response of None (null) usually means a missing return."),
      [("What is an endpoint?", ["A URL path with an HTTP method, handled by a function", "A database table", "A Python file", "A loop"], 0, "GET /health."),
       ("What does FastAPI send when a route returns a dict?", ["JSON", "HTML", "A Python dict object", "Plain text only"], 0, "Converted for you."),
       ("What does <code>TestClient(app)</code> do?", ["Calls your API in tests without running a server", "Starts uvicorn", "Deploys the app", "Opens a browser"], 0, "Fast tests."),
       ("Which status code means OK?", ["200", "404", "500", "301"], 0, "Success."),
       ("What does <code>r.json()</code> give?", ["The response body parsed into Python data", "The status code", "The URL", "Headers"], 0, "Dict or list."),
       ("What happens for a path with no route?", ["404 Not Found", "200 with null", "500", "The app crashes"], 0, "Unknown path."),
       ("Which HTTP method reads data?", ["GET", "POST", "DELETE", "PUT"], 0, "Read-only."),
       ("Where does FastAPI show interactive docs?", ["/docs", "/help", "/api", "/swagger.json only"], 0, "Swagger UI."),
       ("Why have a <code>/health</code> endpoint?", ["So monitoring can check the service is running", "It's required by FastAPI", "To store users", "To speed up the app"], 0, "Uptime checks."),
       ("Which command runs <code>app</code> in <code>main.py</code>?", ["uvicorn main:app --reload", "python app", "fastapi start", "pip run main"], 0, "--reload restarts on save.")]),

    S("Path parameters",
      W("Read values from the URL",
        "Curly braces in a path capture part of the URL: /users/{user_id}. A type hint like user_id: int makes FastAPI convert it and reject bad input with 422. Fixed paths like /users/me must be declared before /users/{user_id}.",
        ["Add <code>GET /users/me</code> (declared first) returning <code>{\"name\": \"Riya\", \"me\": True}</code>",
         "Add <code>GET /users/{user_id}</code> with <code>user_id: int</code> returning <code>{\"id\": ..., \"name\": ...}</code> or a 404 <code>User not found</code>",
         "Add <code>GET /courses/{code}/lessons/{number}</code> returning the code in upper case, the lesson and <code>next</code> (number + 1)",
         "Print <code>User 2: {'id': 2, 'name': 'Rahul'}</code>, <code>Me: {'name': 'Riya', 'me': True}</code> and <code>User 9: 404 {'detail': 'User not found'}</code>",
         "Print <code>User abc: 422</code> and <code>Lesson: {'course': 'PY', 'lesson': 3, 'next': 4}</code>"],
        ["User 2: {'id': 2, 'name': 'Rahul'}", "Me: {'name': 'Riya', 'me': True}", "User 9: 404 {'detail': 'User not found'}", "User abc: 422",
         "Lesson: {'course': 'PY', 'lesson': 3, 'next': 4}"],
        f(r'''app = FastAPI()
users = {1: "Riya", 2: "Rahul", 3: "Asha"}


@app.get("/users/me")
def me():
    return {"name": "Riya", "me": True}


@app.get("/users/{user_id}")
def get_user(user_id: int):
    if user_id not in users:
        raise HTTPException(status_code=404, detail="User not found")
    return {"id": user_id, "name": users[user_id]}


@app.get("/courses/{code}/lessons/{number}")
def lesson(code: str, number: int):
    return {"course": code.upper(), "lesson": number, "next": number + 1}


client = TestClient(app)
print("User 2:", client.get("/users/2").json())
print("Me:", client.get("/users/me").json())
r = client.get("/users/9")
print("User 9:", r.status_code, r.json())
print("User abc:", client.get("/users/abc").status_code)
print("Lesson:", client.get("/courses/py/lessons/3").json())
'''),
        "Routes are checked in order, so /users/me after /users/{user_id} would try to turn \"me\" into an int."),
      F("Fix the price API",
        "Two mistakes. Fix them.",
        ["Capture the item from the URL: <code>\"/price/{item}\"</code>.",
         "Annotate <code>n: int</code>, or \"21\" * 2 makes \"2121\"."],
        f(r'''app = FastAPI()
prices = {"pen": 20, "bag": 650}


@app.get("/price/item")
def price(item: str):
    return {"item": item, "price": prices[item]}


@app.get("/double/{n}")
def double(n):
    return {"result": n * 2}


client = TestClient(app)
print(client.get("/price/bag").json())
print(client.get("/double/21").json())
'''),
        "{'item': 'bag', 'price': 650}\n{'result': 42}",
        f(r'''app = FastAPI()
prices = {"pen": 20, "bag": 650}


@app.get("/price/{item}")
def price(item: str):
    return {"item": item, "price": prices[item]}


@app.get("/double/{n}")
def double(n: int):
    return {"result": n * 2}


client = TestClient(app)
print(client.get("/price/bag").json())
print(client.get("/double/21").json())
'''),
        "Without a type hint, every path value is a str."),
      [("What does <code>{user_id}</code> in a path do?", ["Captures that part of the URL as a parameter", "Formats a string", "Makes a dict", "Nothing"], 0, "Path parameter."),
       ("What does <code>user_id: int</code> add?", ["Conversion to int and a 422 error for bad values", "Nothing", "A default value", "A database lookup"], 0, "Validation."),
       ("Which status code means the input was invalid?", ["422 Unprocessable Entity", "200", "404", "301"], 0, "Validation failed."),
       ("Why declare <code>/users/me</code> before <code>/users/{user_id}</code>?", ["Routes match in order, so the fixed path must come first", "Alphabetical order", "It doesn't matter", "FastAPI requires it alphabetically"], 0, "First match wins."),
       ("What type is a path parameter without a type hint?", ["str", "int", "None", "Any number"], 0, "Text from the URL."),
       ("Which is a good REST path for one student?", ["/students/42", "/getStudent?id=42 only", "/students/get/42/now", "/42"], 0, "Resource + id."),
       ("Can one path have two parameters?", ["Yes, like /courses/{code}/lessons/{number}", "No", "Only with POST", "Only strings"], 0, "Nested resources."),
       ("What should a missing resource return?", ["404 with a detail message", "200 with null", "500", "An empty page"], 0, "HTTPException(404)."),
       ("Is <code>/users/abc</code> a 404 or a 422 here?", ["422: the path matched but abc isn't an int", "404", "200", "500"], 0, "Validation."),
       ("What does <code>code.upper()</code> do to \"py\"?", ["Returns \"PY\"", "Returns \"Py\"", "Changes nothing", "Raises an error"], 0, "Normalise.")]),

    S("Query parameters",
      W("Filter and paginate",
        "Function parameters that aren't in the path become query parameters: /products?category=electronics&limit=2. A default makes them optional; without one they're required. skip and limit are the usual way to page through results.",
        ["Add <code>GET /products</code> with <code>category: str = \"all\"</code>, <code>max_price: int = 100000</code>, <code>skip: int = 0</code> and <code>limit: int = 10</code>, returning <code>{\"count\": ..., \"items\": [...]}</code> (count before paging)",
         "Add <code>GET /search</code> with a required <code>q: str</code> matching product names case-insensitively",
         "Print <code>All: {'count': 5, ...}</code>, <code>Electronics: {'count': 2, 'items': ['headphones', 'charger']}</code>",
         "Print <code>Under 700, 2 per page: {'count': 3, 'items': ['pen', 'notebook']}</code> and <code>Page 2: {'count': 5, 'items': ['headphones', 'charger']}</code>",
         "Print <code>Search ch: ['charger']</code> for <code>?q=CH</code> and <code>No q: 422</code>"],
        ["All: {'count': 5, 'items': ['pen', 'notebook', 'headphones', 'charger', 'bag']}", "Electronics: {'count': 2, 'items': ['headphones', 'charger']}",
         "Under 700, 2 per page: {'count': 3, 'items': ['pen', 'notebook']}", "Page 2: {'count': 5, 'items': ['headphones', 'charger']}", "Search ch: ['charger']", "No q: 422"],
        f(r'''app = FastAPI()
products = [
    {"name": "pen", "category": "stationery", "price": 20},
    {"name": "notebook", "category": "stationery", "price": 60},
    {"name": "headphones", "category": "electronics", "price": 1499},
    {"name": "charger", "category": "electronics", "price": 799},
    {"name": "bag", "category": "travel", "price": 650},
]


@app.get("/products")
def list_products(category: str = "all", max_price: int = 100000, skip: int = 0, limit: int = 10):
    found = [p["name"] for p in products if category in ("all", p["category"]) and p["price"] <= max_price]
    return {"count": len(found), "items": found[skip:skip + limit]}


@app.get("/search")
def search(q: str):
    return [p["name"] for p in products if q.lower() in p["name"]]


client = TestClient(app)
print("All:", client.get("/products").json())
print("Electronics:", client.get("/products?category=electronics").json())
print("Under 700, 2 per page:", client.get("/products?max_price=700&limit=2").json())
print("Page 2:", client.get("/products?skip=2&limit=2").json())
print("Search ch:", client.get("/search?q=CH").json())
print("No q:", client.get("/search").status_code)
'''),
        "Return the total count with each page so the front end knows how many pages there are."),
      F("Fix the scores filter",
        "Two mistakes. Fix them.",
        ["The query name must match the parameter: <code>?min_score=60</code>.",
         "Add <code>limit: int = 10</code> to the function's parameters."],
        f(r'''app = FastAPI()
scores = [45, 82, 67, 91, 30]


@app.get("/scores")
def get_scores(min_score: int = 0):
    passed = sorted((s for s in scores if s >= min_score), reverse=True)
    return passed[:limit]


client = TestClient(app)
print(client.get("/scores?min=60").json())
print(client.get("/scores?min_score=40&limit=2").json())
print(client.get("/scores?limit=1").json())
'''),
        "[91, 82, 67]\n[91, 82]\n[91]",
        f(r'''app = FastAPI()
scores = [45, 82, 67, 91, 30]


@app.get("/scores")
def get_scores(min_score: int = 0, limit: int = 10):
    passed = sorted((s for s in scores if s >= min_score), reverse=True)
    return passed[:limit]


client = TestClient(app)
print(client.get("/scores?min_score=60").json())
print(client.get("/scores?min_score=40&limit=2").json())
print(client.get("/scores?limit=1").json())
'''),
        "Unknown query names are ignored, so a typo silently falls back to the default."),
      [("Where do query parameters go in a URL?", ["After ?, as name=value pairs joined by &", "In the path", "In the body", "In headers only"], 0, "?a=1&b=2."),
       ("How does FastAPI know a parameter is a query parameter?", ["It's a function parameter that isn't in the path", "It starts with q_", "It's a BaseModel", "It has no type"], 0, "By elimination."),
       ("What makes a query parameter optional?", ["A default value", "A type hint", "Putting it first", "Using POST"], 0, "limit: int = 10."),
       ("What happens if a required query parameter is missing?", ["422", "It's None", "404", "200"], 0, "Validation."),
       ("What do skip and limit do?", ["Page through results", "Sort results", "Delete results", "Count users"], 0, "Pagination."),
       ("What does <code>found[2:4]</code> return?", ["The 3rd and 4th items", "Items 2 to 4 inclusive", "The first 4", "The last 2"], 0, "Slices end before 4."),
       ("Why lower-case the search text?", ["So CH and ch match the same names", "Python needs it", "To sort", "For speed"], 0, "Case-insensitive."),
       ("Which URL asks for electronics under 1000?", ["/products?category=electronics&max_price=1000", "/products/electronics/1000?", "/products?category=electronics?max_price=1000", "/products&category=electronics"], 0, "One ?, then &."),
       ("What's a sensible maximum for limit?", ["A cap like 100 so one request can't fetch everything", "No limit ever", "1", "Always 10 exactly"], 0, "Protect the server."),
       ("Path or query: which suits an optional filter?", ["Query parameter", "Path parameter", "Neither", "Headers only"], 0, "Paths identify; queries filter.")]),

    S("Request bodies with Pydantic",
      W("Accept JSON with a model",
        "POST requests send data in the body as JSON. Describe its shape with a Pydantic model (a BaseModel subclass with type hints) and FastAPI parses, converts and validates it: missing or wrong fields give 422 before your code runs.",
        ["Write <code>Signup(BaseModel)</code> with name: str, email: str, age: int and course: str = \"Python\"",
         "Add <code>POST /signup</code> (status 201) that rejects an email without @ with a 400 <code>invalid email</code>, stores <code>data.model_dump()</code> and returns an id and a welcome message",
         "Print <code>201 {'id': 1, 'welcome': 'Hi Riya, see you in Python!'}</code> and the FastAPI one for Rahul (age sent as \"22\")",
         "Print <code>Bad email: 400</code>, <code>Missing age: 422</code> and <code>Age not a number: 422</code>",
         "Print the stored signups"],
        ["201 {'id': 1, 'welcome': 'Hi Riya, see you in Python!'}", "201 {'id': 2, 'welcome': 'Hi Rahul, see you in FastAPI!'}", "Bad email: 400", "Missing age: 422",
         "Age not a number: 422",
         "Stored: [{'name': 'Riya', 'email': 'riya@vinscode.site', 'age': 20, 'course': 'Python'}, {'name': 'Rahul', 'email': 'rahul@vinscode.site', 'age': 22, 'course': 'FastAPI'}]"],
        f(r'''app = FastAPI()
signups = []


class Signup(BaseModel):
    name: str
    email: str
    age: int
    course: str = "Python"


@app.post("/signup", status_code=201)
def signup(data: Signup):
    if "@" not in data.email:
        raise HTTPException(status_code=400, detail="invalid email")
    signups.append(data.model_dump())
    return {"id": len(signups), "welcome": f"Hi {data.name}, see you in {data.course}!"}


client = TestClient(app)
r = client.post("/signup", json={"name": "Riya", "email": "riya@vinscode.site", "age": 20})
print(r.status_code, r.json())
r = client.post("/signup", json={"name": "Rahul", "email": "rahul@vinscode.site", "age": "22", "course": "FastAPI"})
print(r.status_code, r.json())
print("Bad email:", client.post("/signup", json={"name": "A", "email": "nope", "age": 21}).status_code)
print("Missing age:", client.post("/signup", json={"name": "B", "email": "b@x.in"}).status_code)
print("Age not a number:", client.post("/signup", json={"name": "C", "email": "c@x.in", "age": "old"}).status_code)
print("Stored:", signups)
'''),
        "Pydantic does the type checks; your code adds the business rules, like the @ in an email.",
        starter=START),
      F("Fix the cart endpoint",
        "Two mistakes. Fix them.",
        ["Model fields are attributes: <code>item.name</code>.",
         "Give qty a default so it's optional: <code>qty: int = 1</code>."],
        f(r'''app = FastAPI()


class Item(BaseModel):
    name: str
    price: float
    qty: int


@app.post("/cart")
def add_to_cart(item: Item):
    return {"name": item["name"], "total": item.price * item.qty}


client = TestClient(app)
print(client.post("/cart", json={"name": "pen", "price": 20, "qty": 3}).json())
print(client.post("/cart", json={"name": "bag", "price": 650.5}).json())
'''),
        "{'name': 'pen', 'total': 60.0}\n{'name': 'bag', 'total': 650.5}",
        f(r'''app = FastAPI()


class Item(BaseModel):
    name: str
    price: float
    qty: int = 1


@app.post("/cart")
def add_to_cart(item: Item):
    return {"name": item.name, "total": item.price * item.qty}


client = TestClient(app)
print(client.post("/cart", json={"name": "pen", "price": 20, "qty": 3}).json())
print(client.post("/cart", json={"name": "bag", "price": 650.5}).json())
'''),
        "'Item' object is not subscriptable: models use dot access, dicts use brackets."),
      [("Which class do request models inherit from?", ["pydantic.BaseModel", "dict", "FastAPI", "Exception"], 0, "Pydantic."),
       ("Where does a POST request carry its data?", ["In the body, usually as JSON", "In the path only", "In the status code", "Nowhere"], 0, "json=..."),
       ("What does Pydantic do with <code>\"22\"</code> for an int field?", ["Converts it to 22", "Rejects it always", "Keeps the string", "Sets 0"], 0, "Lax conversion."),
       ("What does Pydantic do with <code>\"old\"</code> for an int field?", ["Rejects it with 422", "Converts to 0", "Keeps it", "Crashes the server"], 0, "Can't convert."),
       ("How do you make a model field optional?", ["Give it a default value", "Put it last", "Use a lower-case name", "Remove its type"], 0, "course: str = \"Python\"."),
       ("What does <code>model_dump()</code> return?", ["A dict of the model's fields", "JSON text", "The class", "None"], 0, "Pydantic v2 name."),
       ("Who should check that an email contains @?", ["Your endpoint (or a Pydantic validator / EmailStr)", "Nobody", "The database only", "The browser only"], 0, "Business rules."),
       ("Which status code fits a successful create?", ["201 Created", "200 only", "204", "302"], 0, "status_code=201."),
       ("How does FastAPI know a parameter is the body?", ["Its type is a BaseModel subclass", "It's called body", "It's the last parameter", "It has a default"], 0, "By type."),
       ("Which status fits a business-rule failure like a bad email?", ["400 Bad Request", "200", "301", "503"], 0, "Client error.")]),

    S("Status codes and errors",
      W("Answer with the right code",
        "Status codes tell the client what happened: 200 OK, 201 Created, 400 Bad Request, 404 Not Found, 409 Conflict, 405 Method Not Allowed, 422 invalid input. Raise HTTPException with the right code and a clear detail message.",
        ["Keep a <code>rooms</code> dict: A1 free, A2 booked by Riya, A3 free",
         "Add <code>GET /rooms/{room}</code> (404 if unknown) returning <code>{\"room\", \"booked_by\"}</code>",
         "Add <code>POST /rooms/{room}/book</code> (201) with a <code>name</code> query parameter: 404 unknown room, 409 <code>Room A2 already booked</code>, 400 <code>Name is required</code> for a blank name",
         "Call: GET A1, book A1 for Rahul, A2 for Asha, B9 for Asha, A3 with name <code>%20</code>, and DELETE A1",
         "Print each as <code>GET /rooms/A1 -&gt; 200 {'room': 'A1', 'booked_by': None}</code> and so on"],
        ["GET /rooms/A1 -> 200 {'room': 'A1', 'booked_by': None}", "POST /rooms/A1/book?name=Rahul -> 201 {'room': 'A1', 'booked_by': 'Rahul'}",
         "POST /rooms/A2/book?name=Asha -> 409 {'detail': 'Room A2 already booked'}", "POST /rooms/B9/book?name=Asha -> 404 {'detail': 'Room B9 not found'}",
         "POST /rooms/A3/book?name=%20 -> 400 {'detail': 'Name is required'}", "DELETE /rooms/A1 -> 405 {'detail': 'Method Not Allowed'}"],
        f(r'''app = FastAPI()
rooms = {"A1": None, "A2": "Riya", "A3": None}


def find_room(room):
    if room not in rooms:
        raise HTTPException(status_code=404, detail=f"Room {room} not found")


@app.get("/rooms/{room}")
def get_room(room: str):
    find_room(room)
    return {"room": room, "booked_by": rooms[room]}


@app.post("/rooms/{room}/book", status_code=201)
def book(room: str, name: str):
    find_room(room)
    if rooms[room] is not None:
        raise HTTPException(status_code=409, detail=f"Room {room} already booked")
    if not name.strip():
        raise HTTPException(status_code=400, detail="Name is required")
    rooms[room] = name
    return {"room": room, "booked_by": name}


client = TestClient(app)
calls = [("get", "/rooms/A1"), ("post", "/rooms/A1/book?name=Rahul"), ("post", "/rooms/A2/book?name=Asha"),
         ("post", "/rooms/B9/book?name=Asha"), ("post", "/rooms/A3/book?name=%20"), ("delete", "/rooms/A1")]
for method, url in calls:
    r = getattr(client, method)(url)
    print(method.upper(), url, "->", r.status_code, r.json())
'''),
        "HTTPException can be raised from a helper like find_room(); FastAPI still turns it into the response.",
        starter=START),
      F("Fix the ticket codes",
        "Two mistakes. Fix them.",
        ["Creating a ticket should answer 201: <code>@app.post(\"/tickets\", status_code=201)</code>.",
         "A missing ticket is <code>status_code=404</code>, not 200."],
        f(r'''app = FastAPI()
tickets = {}


@app.post("/tickets")
def create(title: str):
    ticket_id = len(tickets) + 1
    tickets[ticket_id] = title
    return {"id": ticket_id, "title": title}


@app.get("/tickets/{ticket_id}")
def read(ticket_id: int):
    if ticket_id not in tickets:
        raise HTTPException(status_code=200, detail="Ticket not found")
    return {"id": ticket_id, "title": tickets[ticket_id]}


client = TestClient(app)
r = client.post("/tickets?title=Login%20broken")
print(r.status_code, r.json())
r = client.get("/tickets/5")
print(r.status_code, r.json())
'''),
        "201 {'id': 1, 'title': 'Login broken'}\n404 {'detail': 'Ticket not found'}",
        f(r'''app = FastAPI()
tickets = {}


@app.post("/tickets", status_code=201)
def create(title: str):
    ticket_id = len(tickets) + 1
    tickets[ticket_id] = title
    return {"id": ticket_id, "title": title}


@app.get("/tickets/{ticket_id}")
def read(ticket_id: int):
    if ticket_id not in tickets:
        raise HTTPException(status_code=404, detail="Ticket not found")
    return {"id": ticket_id, "title": tickets[ticket_id]}


client = TestClient(app)
r = client.post("/tickets?title=Login%20broken")
print(r.status_code, r.json())
r = client.get("/tickets/5")
print(r.status_code, r.json())
'''),
        "Clients decide what to do from the status code, so a 200 with an error message confuses them."),
      [("Which code means Created?", ["201", "200", "204", "400"], 0, "After POST."),
       ("Which code means Conflict, like a double booking?", ["409", "404", "401", "500"], 0, "State clash."),
       ("Which code means the client sent a bad request?", ["400", "200", "301", "503"], 0, "Client error."),
       ("Which codes are client errors?", ["4xx", "2xx", "3xx", "5xx"], 0, "5xx are server errors."),
       ("What does 405 mean?", ["The path exists but not for that method", "Not found", "Created", "Server down"], 0, "Method Not Allowed."),
       ("What does 500 mean?", ["The server crashed or failed unexpectedly", "Bad input", "Not found", "OK"], 0, "A bug to fix."),
       ("How do you send a 404 from FastAPI?", ["raise HTTPException(status_code=404, detail=...)", "return 404", "print(404)", "exit(404)"], 0, "Raise it."),
       ("What does <code>%20</code> in a URL stand for?", ["A space", "A percent sign", "Zero", "A slash"], 0, "URL encoding."),
       ("Which code fits a successful DELETE with no body?", ["204 No Content", "201", "404", "302"], 0, "Nothing to return."),
       ("Where does the detail message end up?", ["In the JSON response as {\"detail\": ...}", "In the server log only", "In the URL", "Nowhere"], 0, "For the client.")]),
]
