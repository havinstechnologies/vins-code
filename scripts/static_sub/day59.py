from .helpers import S, T, W, F
from .stubs import FASTAPI

DAY = 59  # Full stack development: how the front end, API and database fit together


def f(code):
    return FASTAPI + "\n" + code


START = f("app = FastAPI()\n\n# Write your code below\n")

TOPIC = T(
    "Full Stack Development",
    "Front end, back end and database; HTTP requests and responses; JSON contracts; rendering HTML safely with html.escape; form data with urllib.parse; layering an app into UI, API, service and repository",
    W("Trace a full-stack request",
      "A full-stack app has a front end (the page people see), a back end (the API) and a database. In the browser the front end would use JavaScript's fetch(\"/api/courses\"); here a Python function plays the front end, calling the API with TestClient and turning the JSON into HTML.",
      ["Back end: a sqlite3 <code>courses</code> table with <code>Python &lt;Basics&gt;</code> (4999) and <code>FastAPI &amp; SQL</code> (5999), <code>GET /api/courses</code> and <code>POST /api/enquiries</code> (201) taking <code>Enquiry(name: str, course_id: int)</code>, 404 <code>Course not found</code> for unknown ids",
       "Front end: <code>course_list_html()</code> fetches the courses and returns one line of <code>&lt;ul&gt;&lt;li&gt;TITLE - Rs FEE&lt;/li&gt;...&lt;/ul&gt;</code>, escaping titles with <code>html.escape</code>",
       "Front end: <code>submit_form(text)</code> parses <code>name=Riya&amp;course_id=2</code> with <code>parse_qs</code>, posts it as JSON and returns <code>(status, json)</code>",
       "Print the course list HTML, then the results for Riya (course 2) and Rahul (course 9)",
       "Print <code>Missing course: 422</code> for a form with only a name, and <code>Saved enquiries: [{'name': 'Riya', 'course_id': 2}]</code>"],
      ["<ul><li>Python &lt;Basics&gt; - Rs 4999</li><li>FastAPI &amp; SQL - Rs 5999</li></ul>", "(201, {'message': 'Thanks Riya, we will call you about course 2'})",
       "(404, {'detail': 'Course not found'})", "Missing course: 422", "Saved enquiries: [{'name': 'Riya', 'course_id': 2}]"],
      f(r'''import html
import sqlite3
from urllib.parse import parse_qs

# ---- Back end: database + API ----
db = sqlite3.connect(":memory:")
db.row_factory = sqlite3.Row
db.execute("CREATE TABLE courses (id INTEGER PRIMARY KEY, title TEXT, fee INTEGER)")
db.executemany("INSERT INTO courses (title, fee) VALUES (?, ?)", [("Python <Basics>", 4999), ("FastAPI & SQL", 5999)])
app = FastAPI()
enquiries = []


class Enquiry(BaseModel):
    name: str
    course_id: int


@app.get("/api/courses")
def courses():
    return [dict(r) for r in db.execute("SELECT * FROM courses ORDER BY id")]


@app.post("/api/enquiries", status_code=201)
def enquire(enquiry: Enquiry):
    if db.execute("SELECT 1 FROM courses WHERE id = ?", (enquiry.course_id,)).fetchone() is None:
        raise HTTPException(status_code=404, detail="Course not found")
    enquiries.append(enquiry.model_dump())
    return {"message": f"Thanks {enquiry.name}, we will call you about course {enquiry.course_id}"}


# ---- Front end: JSON into HTML, form into a request ----
client = TestClient(app)


def course_list_html():
    items = [f"<li>{html.escape(c['title'])} - Rs {c['fee']}</li>" for c in client.get("/api/courses").json()]
    return "<ul>" + "".join(items) + "</ul>"


def submit_form(form_text):
    fields = {key: values[0] for key, values in parse_qs(form_text).items()}
    r = client.post("/api/enquiries", json=fields)
    return r.status_code, r.json()


print(course_list_html())
print(submit_form("name=Riya&course_id=2"))
print(submit_form("name=Rahul&course_id=9"))
print("Missing course:", submit_form("name=Asha")[0])
print("Saved enquiries:", enquiries)
'''),
      "Form values always arrive as text (\"2\"); the API's model turns course_id into an int.",
      starter=START),
    F("Fix the profile page",
      "This program has 3 mistakes. Fix them so it prints exactly the expected output.",
      ["The front end must call the path the back end serves: <code>/api/profile</code>.",
       "The JSON key is <code>\"skills\"</code>.",
       "Call the function: <code>page = render()</code>."],
      f(r'''app = FastAPI()


@app.get("/api/profile")
def profile():
    return {"name": "Riya", "skills": ["Python", "SQL"]}


client = TestClient(app)


def render():
    data = client.get("/api/profiles").json()
    skills = ", ".join(data["skill"])
    return f"<h1>{data['name']}</h1><p>{skills}</p>"


page = render
print(page)
'''),
      "<h1>Riya</h1><p>Python, SQL</p>",
      f(r'''app = FastAPI()


@app.get("/api/profile")
def profile():
    return {"name": "Riya", "skills": ["Python", "SQL"]}


client = TestClient(app)


def render():
    data = client.get("/api/profile").json()
    skills = ", ".join(data["skills"])
    return f"<h1>{data['name']}</h1><p>{skills}</p>"


page = render()
print(page)
'''),
      "Most full-stack bugs are a mismatch between what the front end asks for and what the back end sends.",
      mistakes=3),
)

QUIZ = [
    ("What does the front end do in a web app?", ["Shows the page and sends user actions to the back end", "Stores the database", "Runs SQL", "Hashes passwords"], 0,
     "HTML, CSS, JavaScript."),
    ("What does the back end do?", ["Handles API requests, rules and data storage", "Draws buttons", "Picks fonts", "Runs in the user's browser"], 0,
     "FastAPI, databases."),
    ("Which format do most front ends and APIs exchange?", ["JSON", "CSV", "Binary images", "Python pickle"], 0,
     "Text both sides understand."),
    ("Why escape user text before putting it in HTML?", ["So it can't inject scripts (XSS)", "To make it shorter", "To translate it", "JSON needs it"], 0,
     "html.escape."),
    ("Which JavaScript function calls an API from the browser?", ["fetch()", "print()", "open()", "requests.get()"], 0,
     "fetch(\"/api/courses\")."),
]

SUBS = [
    S("Requests and responses",
      W("Read a raw HTTP request",
        "Under the frameworks, HTTP is plain text: a request line (method, path, version), headers, a blank line and a body. A response has a status line, headers and a body. Parsing one by hand shows what FastAPI does for you.",
        ["Build a raw request: <code>POST /api/login?next=/dashboard HTTP/1.1</code>, Host and Content-Type headers (lines end with \\r\\n), a blank line and a JSON body with an email",
         "Write <code>parse_request(raw)</code> returning method, path, query (dict), headers (dict) and body",
         "Print <code>Method: POST</code>, <code>Path: /api/login</code>, <code>Query: {'next': '/dashboard'}</code> and <code>Content-Type: application/json</code>",
         "Print <code>Body email: riya@codeinit.site</code> using <code>json.loads</code>",
         "Write <code>build_response(status, reason, data)</code> and print its first line <code>HTTP/1.1 200 OK</code> and <code>Response length header: Content-Length: 19</code> for <code>{\"token\": \"abc123\"}</code>"],
        ["Method: POST", "Path: /api/login", "Query: {'next': '/dashboard'}", "Content-Type: application/json", "Body email: riya@codeinit.site", "HTTP/1.1 200 OK",
         "Response length header: Content-Length: 19"],
        r'''import json
from urllib.parse import parse_qs, urlsplit

body = json.dumps({"email": "riya@codeinit.site", "password": "secret123"})
raw = ("POST /api/login?next=/dashboard HTTP/1.1\r\n"
       "Host: codeinit.site\r\n"
       "Content-Type: application/json\r\n"
       f"Content-Length: {len(body)}\r\n"
       "\r\n" + body)


def parse_request(raw):
    head, body = raw.split("\r\n\r\n", 1)
    lines = head.split("\r\n")
    method, target, version = lines[0].split(" ")
    headers = dict(line.split(": ", 1) for line in lines[1:])
    url = urlsplit(target)
    query = {key: values[0] for key, values in parse_qs(url.query).items()}
    return {"method": method, "path": url.path, "query": query, "headers": headers, "body": body}


def build_response(status, reason, data):
    text = json.dumps(data)
    return f"HTTP/1.1 {status} {reason}\r\nContent-Type: application/json\r\nContent-Length: {len(text)}\r\n\r\n{text}"


request = parse_request(raw)
print("Method:", request["method"])
print("Path:", request["path"])
print("Query:", request["query"])
print("Content-Type:", request["headers"]["Content-Type"])
print("Body email:", json.loads(request["body"])["email"])
response = build_response(200, "OK", {"token": "abc123"})
print(response.split("\r\n")[0])
print("Response length header:", response.split("\r\n")[2])
''',
        "Open your browser's DevTools, Network tab, to see these same parts for every request a page makes."),
      F("Fix the status line reader",
        "Two mistakes. Fix them.",
        ["The reason can contain spaces: split at most twice with <code>line.split(\" \", 2)</code>.",
         "The status group is the first digit: <code>code // 100</code>."],
        r'''def status_text(code):
    groups = {2: "success", 3: "redirect", 4: "client error", 5: "server error"}
    return groups[code % 100]


line = "HTTP/1.1 404 Not Found"
version, code, reason = line.split(" ")
print(code, reason, "->", status_text(int(code)))
print(201, "->", status_text(201))
''',
        "404 Not Found -> client error\n201 -> success",
        r'''def status_text(code):
    groups = {2: "success", 3: "redirect", 4: "client error", 5: "server error"}
    return groups[code // 100]


line = "HTTP/1.1 404 Not Found"
version, code, reason = line.split(" ", 2)
print(code, reason, "->", status_text(int(code)))
print(201, "->", status_text(201))
''',
        "too many values to unpack means split() made more pieces than you have names for."),
      [("What's on the first line of an HTTP request?", ["Method, path and HTTP version", "The body", "The status code", "Cookies only"], 0, "POST /api/login HTTP/1.1."),
       ("What separates the headers from the body?", ["A blank line", "A comma", "A semicolon", "Nothing"], 0, "\\r\\n\\r\\n."),
       ("What does the Content-Type header say?", ["The format of the body, like application/json", "The page title", "The server's name", "The user's language"], 0, "How to read the body."),
       ("What's on the first line of a response?", ["Version, status code and reason", "The method", "The URL", "The JSON"], 0, "HTTP/1.1 200 OK."),
       ("What does <code>split(\" \", 2)</code> do?", ["Splits at most twice, keeping the rest together", "Splits into 2 characters", "Splits every 2 spaces", "Removes 2 spaces"], 0, "maxsplit."),
       ("Which status group means a client error?", ["4xx", "2xx", "3xx", "5xx"], 0, "Bad request, not found..."),
       ("What does HTTPS add to HTTP?", ["Encryption between browser and server", "Faster pages", "JSON support", "Databases"], 0, "TLS."),
       ("Where can you watch real requests in a browser?", ["DevTools, Network tab", "The address bar only", "View source", "Bookmarks"], 0, "Every request listed."),
       ("What does <code>urlsplit(\"/a?x=1\").query</code> give?", ["\"x=1\"", "\"/a\"", "{\"x\": \"1\"}", "\"?x=1\""], 0, "The query string."),
       ("Which header tells the server who's calling with a token?", ["Authorization", "Content-Length", "Host", "Accept-Language"], 0, "Bearer tokens.")]),

    S("JSON contracts",
      W("Agree on the shape of the data",
        "The front end and back end agree on a contract: which keys a response has and their types. Checking responses against it catches mismatches early, and the front end can handle errors from the status code.",
        ["Add <code>GET /api/orders/{order_id}</code> returning the order plus a computed <code>total</code>, or 404 <code>Order not found</code>",
         "Write <code>CONTRACT = {\"id\": int, \"customer\": str, \"items\": list, \"status\": str, \"total\": int}</code> and <code>check_contract(data)</code> listing missing keys, then wrong types, or <code>['ok']</code>",
         "Print <code>Contract: ['ok']</code> for order 1 and <code>Bad data: ['missing status', 'missing total', 'id should be int']</code>",
         "Write the front end <code>order_card(order_id)</code> and print <code>Order #1 for Riya: 1 item(s), Rs 40 (shipped)</code> and <code>Error: Order not found</code>"],
        ["Contract: ['ok']", "Bad data: ['missing status', 'missing total', 'id should be int']", "Order #1 for Riya: 1 item(s), Rs 40 (shipped)", "Error: Order not found"],
        f(r'''app = FastAPI()
orders = {1: {"id": 1, "customer": "Riya", "items": [{"name": "pen", "qty": 2, "price": 20}], "status": "shipped"}}


@app.get("/api/orders/{order_id}")
def get_order(order_id: int):
    if order_id not in orders:
        raise HTTPException(status_code=404, detail="Order not found")
    order = orders[order_id]
    return {**order, "total": sum(i["qty"] * i["price"] for i in order["items"])}


CONTRACT = {"id": int, "customer": str, "items": list, "status": str, "total": int}


def check_contract(data):
    problems = [f"missing {key}" for key in CONTRACT if key not in data]
    problems += [f"{key} should be {kind.__name__}" for key, kind in CONTRACT.items()
                 if key in data and not isinstance(data[key], kind)]
    return problems or ["ok"]


client = TestClient(app)


def order_card(order_id):
    r = client.get(f"/api/orders/{order_id}")
    if r.status_code != 200:
        return f"Error: {r.json()['detail']}"
    o = r.json()
    return f"Order #{o['id']} for {o['customer']}: {len(o['items'])} item(s), Rs {o['total']} ({o['status']})"


print("Contract:", check_contract(client.get("/api/orders/1").json()))
print("Bad data:", check_contract({"id": "1", "customer": "Riya", "items": []}))
print(order_card(1))
print(order_card(7))
'''),
        "FastAPI publishes its contract automatically at /openapi.json; front-end tools can generate code from it.",
        starter=START),
      F("Fix the weather widget",
        "Two mistakes. Fix them.",
        ["<code>json</code> is a method: <code>.json()</code>.",
         "The key is lower case: <code>data['city']</code>."],
        f(r'''app = FastAPI()


@app.get("/api/weather")
def weather(city: str):
    return {"city": city, "temp_c": 31.5, "rain": False}


client = TestClient(app)


def widget(city):
    data = client.get(f"/api/weather?city={city}").json
    rain = "Rain expected" if data["rain"] else "No rain"
    return f"{data['City']}: {data['temp_c']} C, {rain}"


print(widget("Pune"))
'''),
        "Pune: 31.5 C, No rain",
        f(r'''app = FastAPI()


@app.get("/api/weather")
def weather(city: str):
    return {"city": city, "temp_c": 31.5, "rain": False}


client = TestClient(app)


def widget(city):
    data = client.get(f"/api/weather?city={city}").json()
    rain = "Rain expected" if data["rain"] else "No rain"
    return f"{data['city']}: {data['temp_c']} C, {rain}"


print(widget("Pune"))
'''),
        "'method' object is not subscriptable means a method was used without calling it."),
      [("What's an API contract?", ["The agreed keys, types and status codes of requests and responses", "A legal document", "A database table", "A CSS file"], 0, "Both sides rely on it."),
       ("Why compute <code>total</code> on the back end?", ["Every client gets the same correct value", "Front ends can't add", "JSON needs it", "No reason"], 0, "One source of truth."),
       ("How should a front end react to a 404?", ["Show a friendly message from the error detail", "Crash", "Retry forever", "Ignore it"], 0, "Check status first."),
       ("What does <code>isinstance(\"1\", int)</code> return?", ["False", "True", "1", "An error"], 0, "A string isn't an int."),
       ("Where does FastAPI publish its contract?", ["/openapi.json (shown at /docs)", "/contract", "/api.txt", "Nowhere"], 0, "OpenAPI."),
       ("What happens if the back end renames a key the front end uses?", ["The front end breaks", "Nothing", "JSON fixes it", "The browser renames it"], 0, "Change contracts carefully."),
       ("How do APIs change without breaking old clients?", ["Versioning, like /api/v2/...", "Renaming keys silently", "Deleting old routes", "Using CSV"], 0, "Keep v1 working."),
       ("Which type is a JSON array in Python?", ["list", "tuple", "set", "dict"], 0, "items is a list."),
       ("What does <code>{**order, \"total\": 40}</code> do?", ["Copies order and adds total", "Replaces order", "Raises an error", "Deletes order"], 0, "Doesn't change the stored dict."),
       ("Which side should validate input?", ["The back end always; the front end too for quick feedback", "Only the front end", "Neither", "Only the database"], 0, "Never trust the client.")]),

    S("Rendering HTML safely",
      W("Escape everything users wrote",
        "Pages are often built from data: a template with placeholders filled in per request. Any text a user wrote must be escaped with html.escape, or a comment like <script> would run in every visitor's browser (an XSS attack).",
        ["Make <code>PAGE = Template(...)</code> with <code>$title</code>, <code>$items</code> and <code>$count</code> for an h1, a ul and a p",
         "Write <code>render(title, comments)</code> that escapes the title and every user and text into <code>&lt;li&gt;&lt;b&gt;USER&lt;/b&gt;: TEXT&lt;/li&gt;</code> lines",
         "Render the title <code>Comments on &lt;SQL&gt;</code> with comments from Riya, Rahul (a script tag) and <code>Asha &amp; Co</code> (quotes and &gt;), and print the page",
         "Print <code>Script tags left: 0</code> and <code>Unescaped would run: True</code>"],
        ["<h1>Comments on &lt;SQL&gt;</h1>", "<ul>", "<li><b>Riya</b>: Great lesson!</li>", "<li><b>Rahul</b>: &lt;script&gt;alert(&#x27;hi&#x27;)&lt;/script&gt;</li>",
         "<li><b>Asha &amp; Co</b>: 5 &gt; 3 &quot;always&quot;</li>", "</ul>", "<p>3 comments</p>", "Script tags left: 0", "Unescaped would run: True"],
        r'''import html
from string import Template

PAGE = Template("<h1>$title</h1>\n<ul>\n$items\n</ul>\n<p>$count comments</p>")

comments = [
    {"user": "Riya", "text": "Great lesson!"},
    {"user": "Rahul", "text": "<script>alert('hi')</script>"},
    {"user": "Asha & Co", "text": '5 > 3 "always"'},
]


def render(title, comments):
    items = "\n".join(f"<li><b>{html.escape(c['user'])}</b>: {html.escape(c['text'])}</li>" for c in comments)
    return PAGE.substitute(title=html.escape(title), items=items, count=len(comments))


page = render("Comments on <SQL>", comments)
print(page)
print("Script tags left:", page.count("<script>"))
print("Unescaped would run:", "<script>" in f"<li>{comments[1]['text']}</li>")
''',
        "Template engines like Jinja2 (used with FastAPI) escape automatically; with f-strings you must do it yourself."),
      F("Fix the profile card",
        "Two mistakes. Fix them.",
        ["Escape the name too: <code>name=html.escape(name)</code>.",
         "The template's placeholder is <code>$bio</code>, so pass <code>bio=</code>."],
        r'''import html
from string import Template

CARD = Template("<div class='card'><h2>$name</h2><p>$bio</p></div>")


def card(name, bio):
    return CARD.substitute(name=name, about=html.escape(bio))


print(card("Riya <admin>", "Loves <b>SQL</b> & APIs"))
print(card("Rahul", "Says hi"))
''',
        "<div class='card'><h2>Riya &lt;admin&gt;</h2><p>Loves &lt;b&gt;SQL&lt;/b&gt; &amp; APIs</p></div>\n<div class='card'><h2>Rahul</h2><p>Says hi</p></div>",
        r'''import html
from string import Template

CARD = Template("<div class='card'><h2>$name</h2><p>$bio</p></div>")


def card(name, bio):
    return CARD.substitute(name=html.escape(name), bio=html.escape(bio))


print(card("Riya <admin>", "Loves <b>SQL</b> & APIs"))
print(card("Rahul", "Says hi"))
''',
        "Template.substitute raises KeyError when a placeholder has no value."),
      [("What is XSS?", ["Injecting scripts into a page through unescaped user text", "A CSS framework", "A database error", "A fast server"], 0, "Cross-site scripting."),
       ("What does <code>html.escape</code> do to a &lt; sign?", ["Replaces it with a code the browser shows as text", "Deletes it", "Leaves it alone", "Raises an error"], 0, "Escaped text displays but never runs."),
       ("Which characters does html.escape change?", ["&, <, > and (by default) quotes", "Only spaces", "All letters", "Only numbers"], 0, "HTML specials."),
       ("Which text must be escaped?", ["Anything that came from users or outside data", "Only admin text", "Nothing", "Only numbers"], 0, "Assume it's hostile."),
       ("What does <code>Template(\"Hi $name\").substitute(name=\"Riya\")</code> give?", ["Hi Riya", "Hi $name", "An error", "Hi name"], 0, "Fills placeholders."),
       ("Do Jinja2 templates escape by default for .html files?", ["Yes, with autoescape on", "No, never", "Only numbers", "Only in Flask"], 0, "Safer default."),
       ("Is escaping the same as validating?", ["No: validation rejects bad input, escaping makes text safe to display", "Yes", "Escaping replaces validation", "Validation is enough"], 0, "Do both."),
       ("Where should escaping happen?", ["When text is put into HTML", "When saving to the database only", "Never", "In CSS"], 0, "At output time."),
       ("What would an unescaped <code>&lt;script&gt;</code> comment do?", ["Run in every visitor's browser", "Nothing", "Crash Python", "Delete the database"], 0, "Steal sessions, deface pages."),
       ("What does <code>page.count(\"&lt;script&gt;\")</code> check here?", ["That no raw script tag made it into the page", "The number of comments", "The page size", "Nothing"], 0, "Should be 0.")]),

    S("Handling form submissions",
      W("Read and validate a form",
        "An HTML form sends its fields URL-encoded: name=Riya+Sharma&email=riya%40codeinit.site. urllib.parse turns that into a dict and back. Validate every field on the server and return all the errors at once.",
        ["Write <code>parse_form(body)</code> using <code>parse_qs(body, keep_blank_values=True)</code>, keeping the first value of each field, stripped",
         "Write <code>validate(form)</code> returning a dict of errors: name required, email needs @, age must be digits between 16 and 60",
         "Encode Riya's form with <code>urlencode</code> (course <code>Python &amp; SQL</code>) and print <code>Encoded: ...</code>, the decoded dict and <code>Errors: none</code>",
         "Validate <code>name=&amp;email=asha-at-mail&amp;age=12</code> and print all three errors",
         "Print <code>Fields to fix: age, email, name</code>"],
        ["Encoded: name=Riya+Sharma&email=riya%40codeinit.site&age=20&course=Python+%26+SQL",
         "Decoded: {'name': 'Riya Sharma', 'email': 'riya@codeinit.site', 'age': '20', 'course': 'Python & SQL'}", "Errors: none",
         "Bad errors: {'name': 'Name is required', 'email': 'Enter a valid email', 'age': 'Age must be 16-60'}", "Fields to fix: age, email, name"],
        r'''from urllib.parse import parse_qs, urlencode


def parse_form(body):
    return {key: values[0].strip() for key, values in parse_qs(body, keep_blank_values=True).items()}


def validate(form):
    errors = {}
    if not form.get("name"):
        errors["name"] = "Name is required"
    if "@" not in form.get("email", ""):
        errors["email"] = "Enter a valid email"
    if not form.get("age", "").isdigit() or not 16 <= int(form["age"]) <= 60:
        errors["age"] = "Age must be 16-60"
    return errors


body = urlencode({"name": "Riya Sharma", "email": "riya@codeinit.site", "age": "20", "course": "Python & SQL"})
print("Encoded:", body)
form = parse_form(body)
print("Decoded:", form)
print("Errors:", validate(form) or "none")
bad = parse_form("name=&email=asha-at-mail&age=12")
print("Bad errors:", validate(bad))
print("Fields to fix:", ", ".join(sorted(validate(bad))))
''',
        "Return every error together so the user can fix the whole form in one go."),
      F("Fix the form reader",
        "Two mistakes. Fix them.",
        ["parse_qs gives a list per field: take <code>form[\"city\"][0]</code>.",
         "Keep every pin: print the whole list <code>form[\"pin\"]</code>."],
        r'''from urllib.parse import parse_qs

body = "city=New+Delhi&pin=110001&pin=110002"
form = parse_qs(body)
print("City:", form["city"])
print("Pins:", form["pin"][0])
''',
        "City: New Delhi\nPins: ['110001', '110002']",
        r'''from urllib.parse import parse_qs

body = "city=New+Delhi&pin=110001&pin=110002"
form = parse_qs(body)
print("City:", form["city"][0])
print("Pins:", form["pin"])
''',
        "A field can appear more than once (like checkboxes), which is why parse_qs uses lists."),
      [("How are form fields sent by default?", ["URL-encoded: name=value pairs joined by &", "As CSV", "As Python code", "As images"], 0, "application/x-www-form-urlencoded."),
       ("What does <code>%40</code> stand for?", ["@", "A space", "&", "#"], 0, "Percent-encoding."),
       ("What does <code>+</code> mean in a URL-encoded form?", ["A space", "Addition", "A plus sign always", "End of field"], 0, "Riya+Sharma."),
       ("What does <code>parse_qs(\"a=1&amp;a=2\")</code> return?", ["{'a': ['1', '2']}", "{'a': '2'}", "{'a': '1'}", "An error"], 0, "Lists of values."),
       ("Why use <code>keep_blank_values=True</code>?", ["So empty fields appear, and you can report them as required", "To delete blanks", "It's faster", "No reason"], 0, "name= stays."),
       ("Why validate on the server even if the page validates too?", ["Anyone can send requests without the page", "Browsers are slow", "Python is required", "No reason"], 0, "Never trust the client."),
       ("What does <code>urlencode({\"q\": \"a &amp; b\"})</code> do with &?", ["Encodes it as %26", "Keeps it", "Removes it", "Raises an error"], 0, "So it isn't a separator."),
       ("What type are form values?", ["Strings", "Numbers when they look like numbers", "Booleans", "Lists of ints"], 0, "Convert them."),
       ("What does <code>\"12\".isdigit()</code> return?", ["True", "False", "12", "An error"], 0, "All digits."),
       ("What's a good response to a form with errors?", ["Show the form again with each error next to its field", "A blank page", "500", "Delete the data"], 0, "Helpful UX.")]),

    S("Layers of a full-stack app",
      W("Follow one request through every layer",
        "Real apps split the work into layers: the UI collects input, the API speaks HTTP, the service applies the rules and the repository talks to the database. Logging each step shows exactly where a request stops.",
        ["Write <code>TaskRepo</code> (sqlite3: add, all) and <code>TaskService</code> (create: strip, reject titles under 3 characters with ValueError, capitalize, then save)",
         "Add <code>POST /api/tasks</code> (201) turning ValueError into a 400, and <code>GET /api/tasks</code>",
         "Write the UI function <code>ui_add(title)</code> returning <code>Saved task N</code> or <code>Error: ...</code>; every layer appends a step to a <code>log</code> list",
         "Add <code>\"  write tests \"</code> and print the result and <code>Flow: ui: submit form -&gt; api: POST /api/tasks -&gt; service: validate -&gt; repo: INSERT</code>",
         "Clear the log, add <code>no</code>, print the error and the shorter flow, then <code>Tasks: [{'id': 1, 'title': 'Write tests', 'done': False}]</code>"],
        ["Saved task 1", "Flow: ui: submit form -> api: POST /api/tasks -> service: validate -> repo: INSERT", "Error: title too short",
         "Flow: ui: submit form -> api: POST /api/tasks -> service: validate", "Tasks: [{'id': 1, 'title': 'Write tests', 'done': False}]"],
        f(r'''import sqlite3

log = []


class TaskRepo:
    def __init__(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute("CREATE TABLE tasks (id INTEGER PRIMARY KEY, title TEXT, done INTEGER DEFAULT 0)")

    def add(self, title):
        log.append("repo: INSERT")
        return self.db.execute("INSERT INTO tasks (title) VALUES (?)", (title,)).lastrowid

    def all(self):
        log.append("repo: SELECT")
        rows = self.db.execute("SELECT id, title, done FROM tasks ORDER BY id")
        return [{"id": i, "title": t, "done": bool(d)} for i, t, d in rows]


class TaskService:
    def __init__(self, repo):
        self.repo = repo

    def create(self, title):
        log.append("service: validate")
        title = title.strip()
        if len(title) < 3:
            raise ValueError("title too short")
        return self.repo.add(title.capitalize())


service = TaskService(TaskRepo())
app = FastAPI()


class TaskIn(BaseModel):
    title: str


@app.post("/api/tasks", status_code=201)
def create_task(task: TaskIn):
    log.append("api: POST /api/tasks")
    try:
        return {"id": service.create(task.title)}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/api/tasks")
def list_tasks():
    log.append("api: GET /api/tasks")
    return service.repo.all()


client = TestClient(app)


def ui_add(title):
    log.append("ui: submit form")
    r = client.post("/api/tasks", json={"title": title})
    return f"Saved task {r.json()['id']}" if r.status_code == 201 else f"Error: {r.json()['detail']}"


print(ui_add("  write tests "))
print("Flow:", " -> ".join(log))
log.clear()
print(ui_add("no"))
print("Flow:", " -> ".join(log))
print("Tasks:", client.get("/api/tasks").json())
'''),
        "Each layer only talks to the one below it, so you can swap the database or the UI without touching the rules.",
        starter=START),
      F("Fix the quote API",
        "Two mistakes. Fix them.",
        ["Create the service object with its prices: <code>service = PriceService(prices)</code>.",
         "The service raises <code>KeyError</code> for unknown items, so catch that."],
        f(r'''class PriceService:
    def __init__(self, prices):
        self.prices = prices

    def quote(self, item, qty):
        if item not in self.prices:
            raise KeyError(item)
        return self.prices[item] * qty


prices = {"pen": 20, "bag": 650}
service = PriceService
app = FastAPI()


@app.get("/api/quote")
def quote(item: str, qty: int = 1):
    try:
        return {"item": item, "total": service.quote(item, qty)}
    except ValueError:
        raise HTTPException(status_code=404, detail=f"No price for {item}")


client = TestClient(app)
print(client.get("/api/quote?item=bag&qty=2").json())
print(client.get("/api/quote?item=lamp").json())
print(client.get("/api/quote?item=pen&qty=three").status_code)
'''),
        "{'item': 'bag', 'total': 1300}\n{'detail': 'No price for lamp'}\n422",
        f(r'''class PriceService:
    def __init__(self, prices):
        self.prices = prices

    def quote(self, item, qty):
        if item not in self.prices:
            raise KeyError(item)
        return self.prices[item] * qty


prices = {"pen": 20, "bag": 650}
service = PriceService(prices)
app = FastAPI()


@app.get("/api/quote")
def quote(item: str, qty: int = 1):
    try:
        return {"item": item, "total": service.quote(item, qty)}
    except KeyError:
        raise HTTPException(status_code=404, detail=f"No price for {item}")


client = TestClient(app)
print(client.get("/api/quote?item=bag&qty=2").json())
print(client.get("/api/quote?item=lamp").json())
print(client.get("/api/quote?item=pen&qty=three").status_code)
'''),
        "The API layer translates service errors into HTTP codes; the service itself knows nothing about HTTP."),
      [("Which layer should know about HTTP status codes?", ["The API layer", "The repository", "The database", "The service"], 0, "Translate at the edge."),
       ("Which layer holds business rules like \"titles need 3 characters\"?", ["The service", "The UI only", "The database only", "TestClient"], 0, "Reusable rules."),
       ("Which layer runs SQL?", ["The repository", "The UI", "The API decorator", "Pydantic"], 0, "Data access."),
       ("Why split an app into layers?", ["Each part can change or be tested on its own", "It runs faster", "Python requires it", "To use more files"], 0, "Separation of concerns."),
       ("Where did the \"no\" task stop?", ["In the service's validation", "In the repository", "In the UI", "In the database"], 0, "The log shows it."),
       ("What does <code>bool(0)</code> give?", ["False", "True", "0", "None"], 0, "SQLite stores booleans as 0/1."),
       ("What does the front end do in this flow?", ["Collects input and shows the result", "Runs SQL", "Checks title length only", "Stores tasks"], 0, "ui_add."),
       ("What's a common name for UI + API + database together?", ["The stack (e.g. full stack)", "The heap", "The loop", "The cache"], 0, "Front to back."),
       ("Which layer would change if you moved from SQLite to MySQL?", ["Only the repository", "Every layer", "The UI", "The service rules"], 0, "Isolated."),
       ("Why log each step while debugging?", ["To see exactly where a request stops or fails", "To slow the app", "Logs are required by FastAPI", "No reason"], 0, "Tracing.")]),
]
