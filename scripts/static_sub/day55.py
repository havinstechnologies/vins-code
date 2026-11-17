from .helpers import S, T, W, F
from .stubs import MONGO

DAY = 55  # NoSQL with MongoDB (pymongo names on an in-browser Mini MongoDB)


def m(code):
    return MONGO + "\n" + code


START = m('client = MongoClient("mongodb://localhost:27017/")\n# Write your code below\n')

TOPIC = T(
    "NoSQL with MongoDB",
    "Documents and collections, pymongo's MongoClient, insert_one/insert_many, find/find_one with filters and projections, update_one with $set/$inc/$push, delete_one/delete_many, SQL vs NoSQL",
    W("Store students in MongoDB",
      "MongoDB stores JSON-like documents in collections instead of rows in tables, and documents in one collection can have different fields. The browser can't reach a MongoDB server, so the editor starts with a Mini MongoDB that has pymongo's method names: on your computer, run pip install pymongo, replace it with from pymongo import MongoClient, and the same code runs. (Here _id is 1, 2, 3; real MongoDB makes ObjectIds.)",
      ["Get <code>client[\"school\"][\"students\"]</code> and insert Riya (age 20, skills Python and SQL, marks {python: 91}) with <code>insert_one</code>",
       "Insert Rahul (22, skills Go) and Asha (21, skills Python and FastAPI, city Pune) with <code>insert_many</code>; print <code>Inserted ids: [2, 3]</code> and <code>Count: 3</code>",
       "Print <code>Find Riya: {'name': 'Riya', 'age': 20}</code> using a projection that hides _id",
       "Print <code>Python people: ['Riya', 'Asha']</code> (matching inside an array) and <code>Older than 20: ['Rahul', 'Asha']</code> (<code>$gt</code>, sorted by age, oldest first)",
       "Give Rahul city Hyderabad (<code>$set</code>) and the skill Python (<code>$push</code>); print <code>Rahul: {'city': 'Hyderabad', 'skills': ['Go', 'Python']}</code>",
       "Delete Asha and print <code>Deleted: 1</code> and <code>Left: ['Riya', 'Rahul']</code>"],
      ["Inserted ids: [2, 3]", "Count: 3", "Find Riya: {'name': 'Riya', 'age': 20}", "Python people: ['Riya', 'Asha']", "Older than 20: ['Rahul', 'Asha']",
       "Rahul: {'city': 'Hyderabad', 'skills': ['Go', 'Python']}", "Deleted: 1", "Left: ['Riya', 'Rahul']"],
      m(r'''client = MongoClient("mongodb://localhost:27017/")
students = client["school"]["students"]

students.insert_one({"name": "Riya", "age": 20, "skills": ["Python", "SQL"], "marks": {"python": 91}})
result = students.insert_many([
    {"name": "Rahul", "age": 22, "skills": ["Go"]},
    {"name": "Asha", "age": 21, "skills": ["Python", "FastAPI"], "city": "Pune"},
])
print("Inserted ids:", result.inserted_ids)
print("Count:", students.count_documents({}))
print("Find Riya:", students.find_one({"name": "Riya"}, {"_id": 0, "name": 1, "age": 1}))
print("Python people:", [s["name"] for s in students.find({"skills": "Python"})])
print("Older than 20:", [s["name"] for s in students.find({"age": {"$gt": 20}}).sort("age", -1)])
students.update_one({"name": "Rahul"}, {"$set": {"city": "Hyderabad"}, "$push": {"skills": "Python"}})
print("Rahul:", students.find_one({"name": "Rahul"}, {"_id": 0, "city": 1, "skills": 1}))
print("Deleted:", students.delete_one({"name": "Asha"}).deleted_count)
print("Left:", [s["name"] for s in students.find()])
'''),
      "A filter like {\"skills\": \"Python\"} matches documents whose skills array contains Python.",
      starter=START),
    F("Fix the product updates",
      "This program has 3 mistakes. Fix them so it prints exactly the expected output.",
      ["Updates need an operator: <code>{\"$set\": {\"price\": 25}}</code>.",
       "Query operators start with $: <code>{\"$lt\": 100}</code>.",
       "Documents are dicts: <code>[\"stock\"]</code>, not <code>.stock</code>."],
      m(r'''client = MongoClient()
products = client["shop"]["products"]
products.insert_many([{"name": "pen", "price": 20, "stock": 100}, {"name": "bag", "price": 650, "stock": 5}])

products.update_one({"name": "pen"}, {"price": 25})
cheap = products.find({"price": {"lt": 100}})
print("Cheap:", [p["name"] for p in cheap])
print("Bag stock:", products.find_one({"name": "bag"}).stock)
print("Pen price:", products.find_one({"name": "pen"})["price"])
'''),
      "Cheap: ['pen']\nBag stock: 5\nPen price: 25",
      m(r'''client = MongoClient()
products = client["shop"]["products"]
products.insert_many([{"name": "pen", "price": 20, "stock": 100}, {"name": "bag", "price": 650, "stock": 5}])

products.update_one({"name": "pen"}, {"$set": {"price": 25}})
cheap = products.find({"price": {"$lt": 100}})
print("Cheap:", [p["name"] for p in cheap])
print("Bag stock:", products.find_one({"name": "bag"})["stock"])
print("Pen price:", products.find_one({"name": "pen"})["price"])
'''),
      "Real pymongo refuses an update without $ operators: update only works with $ operators.",
      mistakes=3),
)

QUIZ = [
    ("What does MongoDB store?", ["JSON-like documents in collections", "Rows in fixed tables", "Only key-value strings", "Spreadsheets"], 0,
     "BSON documents."),
    ("What is a collection in MongoDB?", ["A group of documents, like a table", "A database server", "One field", "A query"], 0,
     "students, orders..."),
    ("Which update operator changes a field's value?", ["$set", "$push", "$gt", "$or"], 0,
     "{\"$set\": {\"city\": \"Pune\"}}."),
    ("Which Python library talks to MongoDB?", ["pymongo", "sqlite3", "mysql-connector", "csv"], 0,
     "from pymongo import MongoClient."),
    ("What does every MongoDB document get automatically?", ["A unique _id", "A created date", "A table name", "An index on every field"], 0,
     "An ObjectId by default."),
]

SUBS = [
    S("Documents and collections",
      W("Insert flexible documents",
        "A document is a dict: it can nest dicts and lists, and documents in the same collection don't need the same fields. insert_one returns the new _id; insert_many returns a list of them.",
        ["Get <code>client[\"codeinit\"][\"users\"]</code> and insert Riya with an email, an address dict (city, pin) and a skills list; print <code>First id: 1</code>",
         "Insert Rahul (name and email) and Asha (name, phone, empty skills) with <code>insert_many</code>; print <code>More ids: [2, 3]</code> and <code>Total: 3</code>",
         "Find Riya and print <code>City: Hyderabad</code> and <code>Skills: Python, SQL</code>",
         "Print <code>Fields per doc: [5, 3, 4]</code> (each document's number of keys, _id included)",
         "Print <code>Has email: 2</code> using <code>{\"email\": {\"$exists\": True}}</code>"],
        ["First id: 1", "More ids: [2, 3]", "Total: 3", "City: Hyderabad", "Skills: Python, SQL", "Fields per doc: [5, 3, 4]", "Has email: 2"],
        m(r'''client = MongoClient("mongodb://localhost:27017/")
users = client["codeinit"]["users"]

first = users.insert_one({"name": "Riya", "email": "riya@codeinit.site",
                          "address": {"city": "Hyderabad", "pin": "500081"}, "skills": ["Python", "SQL"]})
print("First id:", first.inserted_id)
more = users.insert_many([{"name": "Rahul", "email": "rahul@codeinit.site"},
                          {"name": "Asha", "phone": "98480 00000", "skills": []}])
print("More ids:", more.inserted_ids)
print("Total:", users.count_documents({}))
riya = users.find_one({"name": "Riya"})
print("City:", riya["address"]["city"])
print("Skills:", ", ".join(riya["skills"]))
print("Fields per doc:", [len(u) for u in users.find()])
print("Has email:", users.count_documents({"email": {"$exists": True}}))
'''),
        "Databases and collections are created the first time you insert into them; there's no CREATE TABLE.",
        starter=START),
      F("Fix the notes insert",
        "Two mistakes. Fix them.",
        ["insert_one's result has <code>inserted_id</code> (singular).",
         "insert_many takes one list of documents: <code>insert_many([{...}, {...}])</code>."],
        m(r'''client = MongoClient()
notes = client["app"]["notes"]
result = notes.insert_one({"text": "learn MongoDB", "tags": ["db"]})
print("Id:", result.inserted_ids)
notes.insert_many({"text": "build API"}, {"text": "deploy"})
print("Notes:", notes.count_documents({}))
'''),
        "Id: 1\nNotes: 3",
        m(r'''client = MongoClient()
notes = client["app"]["notes"]
result = notes.insert_one({"text": "learn MongoDB", "tags": ["db"]})
print("Id:", result.inserted_id)
notes.insert_many([{"text": "build API"}, {"text": "deploy"}])
print("Notes:", notes.count_documents({}))
'''),
        "insert_one gives inserted_id, insert_many gives inserted_ids."),
      [("What is a MongoDB document most like in Python?", ["A dict", "A tuple", "A set", "A string"], 0, "Keys and values."),
       ("Can two documents in one collection have different fields?", ["Yes, the schema is flexible", "No, never", "Only with ALTER", "Only numbers"], 0, "Schema-less by default."),
       ("When is a MongoDB collection created?", ["On the first insert", "With CREATE TABLE", "When the server starts", "Never automatically"], 0, "Lazily."),
       ("What does <code>insert_many</code> return?", ["A result with inserted_ids", "The documents", "A count only", "None"], 0, "A list of ids."),
       ("How do you reach a nested value like the city?", ["doc[\"address\"][\"city\"]", "doc.address.city", "doc[\"address.city\"]", "doc(city)"], 0, "Plain dict access."),
       ("What does <code>count_documents({})</code> count?", ["Every document in the collection", "Collections", "Fields", "Databases"], 0, "Empty filter matches all."),
       ("What does <code>{\"$exists\": True}</code> match?", ["Documents that have the field", "Documents where it's True", "Every document", "Nothing"], 0, "Field present."),
       ("Which URI connects to a local MongoDB?", ["mongodb://localhost:27017/", "http://localhost:3306/", "sqlite:///db", "mysql://localhost"], 0, "Port 27017."),
       ("What's BSON?", ["The binary form of JSON that MongoDB stores", "A Python module", "A query language", "A backup format"], 0, "Adds dates, ObjectIds..."),
       ("Why embed the address inside the user document?", ["It's always read with the user, so one lookup gets both", "MongoDB forbids other collections", "It's required", "To save ids"], 0, "Embed what you read together.")]),

    S("Finding documents",
      W("Filter, sort and limit",
        "find(filter) returns a cursor of matching documents; find_one returns the first match or None. Operators like $lt, $in and $or build richer filters, dotted keys reach nested fields, and .sort() and .limit() order and cap the results.",
        ["Insert five products (pen, notebook, headphones, charger, bag) with category, price, stock, and a <code>seller.city</code> of Pune for the bag",
         "Print <code>Electronics: ['headphones', 'charger']</code> and <code>Under 700: ['pen', 'notebook', 'bag']</code> (sorted by price)",
         "Print <code>Top 2 price: [('headphones', 1499), ('charger', 799)]</code> with <code>.sort(\"price\", -1).limit(2)</code>",
         "Print <code>Stationery or travel: 3</code> (<code>$in</code>) and <code>Out of stock: {'name': 'notebook'}</code> (projection)",
         "Print <code>Cheap or empty: ['pen', 'notebook']</code> (<code>$or</code>), <code>From Pune: ['bag']</code> (<code>\"seller.city\"</code>) and <code>Laptop: None</code>"],
        ["Electronics: ['headphones', 'charger']", "Under 700: ['pen', 'notebook', 'bag']", "Top 2 price: [('headphones', 1499), ('charger', 799)]", "Stationery or travel: 3",
         "Out of stock: {'name': 'notebook'}", "Cheap or empty: ['pen', 'notebook']", "From Pune: ['bag']", "Laptop: None"],
        m(r'''client = MongoClient()
products = client["shop"]["products"]
products.insert_many([
    {"name": "pen", "category": "stationery", "price": 20, "stock": 500},
    {"name": "notebook", "category": "stationery", "price": 60, "stock": 0},
    {"name": "headphones", "category": "electronics", "price": 1499, "stock": 25},
    {"name": "charger", "category": "electronics", "price": 799, "stock": 40},
    {"name": "bag", "category": "travel", "price": 650, "stock": 12, "seller": {"city": "Pune"}},
])
print("Electronics:", [p["name"] for p in products.find({"category": "electronics"})])
print("Under 700:", [p["name"] for p in products.find({"price": {"$lt": 700}}).sort("price")])
print("Top 2 price:", [(p["name"], p["price"]) for p in products.find().sort("price", -1).limit(2)])
print("Stationery or travel:", products.count_documents({"category": {"$in": ["stationery", "travel"]}}))
print("Out of stock:", products.find_one({"stock": 0}, {"_id": 0, "name": 1}))
print("Cheap or empty:", [p["name"] for p in products.find({"$or": [{"price": {"$lt": 50}}, {"stock": 0}]})])
print("From Pune:", [p["name"] for p in products.find({"seller.city": "Pune"})])
print("Laptop:", products.find_one({"name": "laptop"}))
'''),
        "Several conditions in one filter dict must all match (AND); use $or when any one is enough.",
        starter=START),
      F("Fix the book search",
        "Two mistakes. Fix them.",
        ["Newest first is direction <code>-1</code> (pymongo.DESCENDING).",
         "One document is <code>find_one</code>; <code>find</code> returns a cursor."],
        m(r'''client = MongoClient()
books = client["library"]["books"]
books.insert_many([{"title": "Python", "year": 2021}, {"title": "SQL", "year": 2019}, {"title": "FastAPI", "year": 2023}])
recent = books.find({"year": {"$gte": 2020}}).sort("year", "desc")
print("Recent:", [b["title"] for b in recent])
first = books.find({"title": "SQL"})
print("SQL year:", first["year"])
'''),
        "Recent: ['FastAPI', 'Python']\nSQL year: 2019",
        m(r'''client = MongoClient()
books = client["library"]["books"]
books.insert_many([{"title": "Python", "year": 2021}, {"title": "SQL", "year": 2019}, {"title": "FastAPI", "year": 2023}])
recent = books.find({"year": {"$gte": 2020}}).sort("year", -1)
print("Recent:", [b["title"] for b in recent])
first = books.find_one({"title": "SQL"})
print("SQL year:", first["year"])
'''),
        "'Cursor' object is not subscriptable means you used find() where you wanted find_one()."),
      [("What does <code>find()</code> return?", ["A cursor you can loop over", "A list always", "One document", "A count"], 0, "Lazy results."),
       ("What does <code>find_one()</code> return with no match?", ["None", "An empty dict", "An error", "A cursor"], 0, "Check for None."),
       ("Which filter means price less than 700?", ["{\"price\": {\"$lt\": 700}}", "{\"price\": \"< 700\"}", "{\"price\" < 700}", "{\"$lt\": 700}"], 0, "Operator dict."),
       ("What does <code>.sort(\"price\", -1)</code> do?", ["Sorts highest price first", "Sorts lowest first", "Removes prices", "Limits to 1"], 0, "-1 is descending."),
       ("What does <code>{\"category\": {\"$in\": [\"a\", \"b\"]}}</code> match?", ["Category a or b", "Both at once", "Neither", "Arrays only"], 0, "Any of the list."),
       ("How do you match a nested field?", ["A dotted key: {\"seller.city\": \"Pune\"}", "{\"seller\": \"Pune\"}", "{seller.city: Pune}", "You can't"], 0, "Dot notation."),
       ("What does the projection <code>{\"_id\": 0, \"name\": 1}</code> return?", ["Only the name field", "Everything but name", "Only _id", "Nothing"], 0, "Pick fields."),
       ("Which operator means not equal?", ["$ne", "$not", "$neq", "!="], 0, "{\"status\": {\"$ne\": \"done\"}}."),
       ("What does <code>.limit(2)</code> do?", ["Returns at most 2 documents", "Skips 2", "Returns the 2nd", "Sorts by 2 fields"], 0, "Cap results."),
       ("What's the SQL equivalent of a filter dict?", ["The WHERE clause", "ORDER BY", "JOIN", "CREATE TABLE"], 0, "Conditions.")]),

    S("Updating documents",
      W("Change documents with operators",
        "update_one changes the first match and update_many changes every match. Operators say what to do: $set a value, $inc a number, $push to or $pull from an array, $unset a field. The result's matched_count says how many matched.",
        ["Insert Riya (88, courses Python, Hyderabad), Rahul (72, courses SQL and Go, Pune) and Asha (65, no courses, Pune, temp True)",
         "Set Riya's city to Bengaluru and print <code>Matched: 1</code>",
         "For Asha, <code>$inc</code> marks by 10, <code>$push</code> FastAPI and <code>$unset</code> temp in one update; <code>$pull</code> Go from Rahul",
         "Add 5 marks to everyone in Pune with update_many and print <code>Pune updated: 2</code>, then <code>Nobody: 0</code> for a missing student",
         "Print every document without _id"],
        ["Matched: 1", "Pune updated: 2", "Nobody: 0", "{'name': 'Riya', 'marks': 88, 'courses': ['Python'], 'city': 'Bengaluru'}",
         "{'name': 'Rahul', 'marks': 77, 'courses': ['SQL'], 'city': 'Pune'}", "{'name': 'Asha', 'marks': 80, 'courses': ['FastAPI'], 'city': 'Pune'}"],
        m(r'''client = MongoClient()
students = client["school"]["students"]
students.insert_many([
    {"name": "Riya", "marks": 88, "courses": ["Python"], "city": "Hyderabad"},
    {"name": "Rahul", "marks": 72, "courses": ["SQL", "Go"], "city": "Pune"},
    {"name": "Asha", "marks": 65, "courses": [], "city": "Pune", "temp": True},
])
result = students.update_one({"name": "Riya"}, {"$set": {"city": "Bengaluru"}})
print("Matched:", result.matched_count)
students.update_one({"name": "Asha"}, {"$inc": {"marks": 10}, "$push": {"courses": "FastAPI"}, "$unset": {"temp": ""}})
students.update_one({"name": "Rahul"}, {"$pull": {"courses": "Go"}})
many = students.update_many({"city": "Pune"}, {"$inc": {"marks": 5}})
print("Pune updated:", many.modified_count)
print("Nobody:", students.update_one({"name": "Zara"}, {"$set": {"marks": 99}}).matched_count)
for s in students.find({}, {"_id": 0}):
    print(s)
'''),
        "$inc changes a number in the database itself, so two apps adding at once don't overwrite each other.",
        starter=START),
      F("Fix the cart updates",
        "Two mistakes. Fix them.",
        ["Add to an array with <code>$push</code>; <code>$set</code> replaces the whole list with a string.",
         "Take 20 off the total with <code>{\"$inc\": {\"total\": -20}}</code>; <code>$set</code> would make it -20."],
        m(r'''client = MongoClient()
carts = client["shop"]["carts"]
carts.insert_one({"user": "Riya", "items": ["pen"], "total": 20})
carts.update_one({"user": "Riya"}, {"$set": {"items": "bag"}, "$inc": {"total": 650}})
carts.update_one({"user": "Riya"}, {"$pull": {"items": "pen"}, "$set": {"total": -20}})
cart = carts.find_one({"user": "Riya"})
print("Items:", cart["items"])
print("Total:", cart["total"])
'''),
        "Items: ['bag']\nTotal: 650",
        m(r'''client = MongoClient()
carts = client["shop"]["carts"]
carts.insert_one({"user": "Riya", "items": ["pen"], "total": 20})
carts.update_one({"user": "Riya"}, {"$push": {"items": "bag"}, "$inc": {"total": 650}})
carts.update_one({"user": "Riya"}, {"$pull": {"items": "pen"}, "$inc": {"total": -20}})
cart = carts.find_one({"user": "Riya"})
print("Items:", cart["items"])
print("Total:", cart["total"])
'''),
        "Pick the operator by what should happen: replace ($set), add a number ($inc), add to a list ($push)."),
      [("What's the difference between update_one and update_many?", ["update_one changes the first match; update_many changes all matches", "No difference", "update_many is faster", "update_one creates documents"], 0, "Scope."),
       ("Which operator adds 1 to a counter?", ["$inc", "$set", "$push", "$add"], 0, "{\"$inc\": {\"views\": 1}}."),
       ("Which operator appends to an array?", ["$push", "$set", "$inc", "$append"], 0, "$pull removes."),
       ("What does <code>$unset</code> do?", ["Removes the field from the document", "Sets it to 0", "Deletes the document", "Hides it in find"], 0, "Field gone."),
       ("What does <code>matched_count</code> = 0 mean?", ["No document matched the filter", "The update failed with an error", "Everything was updated", "The collection is empty"], 0, "Check it."),
       ("Can one update use several operators?", ["Yes, e.g. $set and $inc together", "No", "Only two", "Only with update_many"], 0, "One update dict."),
       ("What does <code>$pull</code> do?", ["Removes matching values from an array", "Removes the document", "Reads a value", "Moves a field"], 0, "Array removal."),
       ("What does <code>upsert=True</code> do in pymongo?", ["Inserts a document if nothing matches", "Updates everything", "Deletes duplicates", "Sorts results"], 0, "Update or insert."),
       ("What's the SQL equivalent of $set?", ["UPDATE ... SET", "INSERT", "ALTER TABLE", "SELECT"], 0, "Change values."),
       ("Why is $inc safer than read, add, then $set?", ["The database does it in one step, so concurrent changes aren't lost", "It's shorter only", "$set can't store numbers", "No difference"], 0, "Atomic.")]),

    S("Deleting documents",
      W("Remove documents carefully",
        "delete_one removes the first match and delete_many removes all matches; deleted_count says how many went. An empty filter {} matches everything, so be careful. Many apps soft-delete instead: mark a document deleted and filter it out.",
        ["Insert five sessions (user, device, active): riya phone True, riya laptop False, rahul phone False, asha tablet True, rahul laptop True",
         "Delete one of riya's sessions and print <code>Delete one riya: 1</code> and <code>Left for riya: ['laptop']</code>",
         "Delete every inactive session and print <code>Inactive removed: 2</code>, then <code>Missing user: 0</code>",
         "Soft-delete asha with <code>$set</code> deleted True and print <code>Visible: ['rahul']</code> using <code>$ne</code>",
         "Print <code>Remaining: 2</code>, then delete everything and print <code>Wipe: 2 -&gt; 0</code>"],
        ["Delete one riya: 1", "Left for riya: ['laptop']", "Inactive removed: 2", "Missing user: 0", "Visible: ['rahul']", "Remaining: 2", "Wipe: 2 -> 0"],
        m(r'''client = MongoClient()
sessions = client["app"]["sessions"]
sessions.insert_many([
    {"user": "riya", "device": "phone", "active": True},
    {"user": "riya", "device": "laptop", "active": False},
    {"user": "rahul", "device": "phone", "active": False},
    {"user": "asha", "device": "tablet", "active": True},
    {"user": "rahul", "device": "laptop", "active": True},
])
print("Delete one riya:", sessions.delete_one({"user": "riya"}).deleted_count)
print("Left for riya:", [s["device"] for s in sessions.find({"user": "riya"})])
print("Inactive removed:", sessions.delete_many({"active": False}).deleted_count)
print("Missing user:", sessions.delete_one({"user": "zara"}).deleted_count)
sessions.update_one({"user": "asha"}, {"$set": {"deleted": True}})
print("Visible:", [s["user"] for s in sessions.find({"deleted": {"$ne": True}})])
print("Remaining:", sessions.count_documents({}))
print("Wipe:", sessions.delete_many({}).deleted_count, "->", sessions.count_documents({}))
'''),
        "Run the same filter with find() first to see exactly what a delete will remove.",
        starter=START),
      F("Fix the log cleanup",
        "Two mistakes. Fix them.",
        ["Every info log should go: <code>delete_many</code>.",
         "The result's field is <code>deleted_count</code>."],
        m(r'''client = MongoClient()
logs = client["app"]["logs"]
logs.insert_many([{"level": "info"}, {"level": "error"}, {"level": "info"}, {"level": "debug"}])
removed = logs.delete_one({"level": "info"})
print("Removed:", removed.deleted)
print("Left:", [log["level"] for log in logs.find()])
'''),
        "Removed: 2\nLeft: ['error', 'debug']",
        m(r'''client = MongoClient()
logs = client["app"]["logs"]
logs.insert_many([{"level": "info"}, {"level": "error"}, {"level": "info"}, {"level": "debug"}])
removed = logs.delete_many({"level": "info"})
print("Removed:", removed.deleted_count)
print("Left:", [log["level"] for log in logs.find()])
'''),
        "delete_one stops after the first match even when more documents match."),
      [("What does <code>delete_one(filter)</code> remove?", ["The first matching document", "All matches", "The collection", "Nothing"], 0, "One."),
       ("What does <code>delete_many({})</code> do?", ["Deletes every document in the collection", "Deletes nothing", "Raises an error", "Deletes the database"], 0, "Careful."),
       ("What does <code>deleted_count</code> tell you?", ["How many documents were removed", "How many are left", "The ids", "The filter"], 0, "0 if none matched."),
       ("What's a soft delete?", ["Marking a document as deleted instead of removing it", "Deleting slowly", "Deleting a field", "A backup"], 0, "Can be undone."),
       ("Why might apps prefer soft deletes?", ["Data can be restored and audited", "They free space", "They're required", "They're faster to query"], 0, "Undo and history."),
       ("Which filter hides soft-deleted documents?", ["{\"deleted\": {\"$ne\": True}}", "{\"deleted\": True}", "{}", "{\"$deleted\": False}"], 0, "Not equal to True."),
       ("Does <code>$ne: True</code> match documents without the field?", ["Yes", "No", "Only with $exists", "Only arrays"], 0, "Missing isn't True."),
       ("Which removes the whole collection, not just documents?", ["collection.drop()", "delete_many({})", "delete_one({})", "remove_field"], 0, "Gone with its indexes."),
       ("What's the SQL equivalent of delete_many(filter)?", ["DELETE FROM table WHERE ...", "DROP TABLE", "TRUNCATE COLUMN", "SELECT"], 0, "Same idea."),
       ("What's a safe habit before a big delete?", ["Count or find with the same filter first", "Delete twice", "Skip the filter", "Restart the server"], 0, "Check first.")]),

    S("SQL vs NoSQL",
      W("Store one order both ways",
        "SQL splits an order into tables (orders and order_items) joined by an id, with a fixed schema. MongoDB keeps the whole order in one document. Both answer the same question; they differ in schema, joins and how they scale.",
        ["Store a Riya order (city Hyderabad; items pen 2 x 20 and bag 1 x 650) in sqlite3 as an orders row plus order_items rows; print <code>SQL tables: 2 rows: 3</code>",
         "Print <code>SQL total: ('Riya', 690)</code> using a JOIN and SUM(qty * price)",
         "Insert the same order as one MongoDB document and print <code>Mongo collections: 1 documents: 1</code> and <code>Mongo total: ('Riya', 690)</code>",
         "Insert a Rahul order with a new coupon field into MongoDB and print <code>Mongo new field: Rahul</code>",
         "Insert a coupon into the SQL orders table and print <code>SQL needs ALTER TABLE: table orders has no column named coupon</code>"],
        ["SQL tables: 2 rows: 3", "SQL total: ('Riya', 690)", "Mongo collections: 1 documents: 1", "Mongo total: ('Riya', 690)", "Mongo new field: Rahul",
         "SQL needs ALTER TABLE: table orders has no column named coupon"],
        m(r'''import sqlite3

order = {"customer": "Riya", "city": "Hyderabad",
         "items": [{"name": "pen", "qty": 2, "price": 20}, {"name": "bag", "qty": 1, "price": 650}]}

# SQL: an orders table and an order_items table, linked by order_id
conn = sqlite3.connect(":memory:")
conn.executescript("""
CREATE TABLE orders (id INTEGER PRIMARY KEY, customer TEXT, city TEXT);
CREATE TABLE order_items (order_id INTEGER, name TEXT, qty INTEGER, price INTEGER);
""")
order_id = conn.execute("INSERT INTO orders (customer, city) VALUES (?, ?)", (order["customer"], order["city"])).lastrowid
conn.executemany("INSERT INTO order_items VALUES (?, ?, ?, ?)", [(order_id, i["name"], i["qty"], i["price"]) for i in order["items"]])
print("SQL tables:", 2, "rows:", 1 + len(order["items"]))
print("SQL total:", conn.execute("""
SELECT o.customer, SUM(i.qty * i.price) FROM orders o
JOIN order_items i ON i.order_id = o.id GROUP BY o.id""").fetchone())

# NoSQL: one document with the items inside it
orders = MongoClient()["shop"]["orders"]
orders.insert_one(order)
doc = orders.find_one({"customer": "Riya"})
print("Mongo collections:", 1, "documents:", orders.count_documents({}))
print("Mongo total:", (doc["customer"], sum(i["qty"] * i["price"] for i in doc["items"])))

orders.insert_one({"customer": "Rahul", "items": [], "coupon": "NEW10"})
print("Mongo new field:", orders.find_one({"coupon": "NEW10"})["customer"])
try:
    conn.execute("INSERT INTO orders (customer, coupon) VALUES ('Rahul', 'NEW10')")
except sqlite3.OperationalError as e:
    print("SQL needs ALTER TABLE:", e)
'''),
        "Choose SQL for strict structure, joins and transactions (banks, school records); NoSQL for flexible, fast-changing or huge data (catalogues, logs, feeds).",
        starter=START),
      F("Fix the database chooser",
        "Two mistakes. Fix them.",
        ["Either need is enough for SQL: use <code>or</code>.",
         "Flexible fields or huge scale point to <code>\"NoSQL\"</code>."],
        r'''apps = {
    "bank": {"needs_joins": True, "strict_schema": True, "flexible_fields": False, "huge_scale": False},
    "product catalogue": {"needs_joins": False, "strict_schema": False, "flexible_fields": True, "huge_scale": False},
    "school marks": {"needs_joins": True, "strict_schema": False, "flexible_fields": False, "huge_scale": False},
    "todo list": {"needs_joins": False, "strict_schema": False, "flexible_fields": False, "huge_scale": False},
}


def choose(app):
    if app["needs_joins"] and app["strict_schema"]:
        return "SQL"
    if app["flexible_fields"] or app["huge_scale"]:
        return "SQL"
    return "either"


for name, app in apps.items():
    print(f"{name}: {choose(app)}")
''',
        "bank: SQL\nproduct catalogue: NoSQL\nschool marks: SQL\ntodo list: either",
        r'''apps = {
    "bank": {"needs_joins": True, "strict_schema": True, "flexible_fields": False, "huge_scale": False},
    "product catalogue": {"needs_joins": False, "strict_schema": False, "flexible_fields": True, "huge_scale": False},
    "school marks": {"needs_joins": True, "strict_schema": False, "flexible_fields": False, "huge_scale": False},
    "todo list": {"needs_joins": False, "strict_schema": False, "flexible_fields": False, "huge_scale": False},
}


def choose(app):
    if app["needs_joins"] or app["strict_schema"]:
        return "SQL"
    if app["flexible_fields"] or app["huge_scale"]:
        return "NoSQL"
    return "either"


for name, app in apps.items():
    print(f"{name}: {choose(app)}")
''',
        "Many real systems use both: SQL for orders and payments, NoSQL for logs, sessions or a product catalogue."),
      [("How does SQL store data?", ["Rows in tables with a fixed schema", "Documents in collections", "Files only", "Key-value pairs only"], 0, "Columns defined up front."),
       ("How does MongoDB store an order with items?", ["Often as one document with the items embedded", "Always in two collections", "As CSV", "As rows"], 0, "Embedding."),
       ("Which is better at JOINs across many tables?", ["SQL", "MongoDB", "Neither can join", "Both equal always"], 0, "Relational strength."),
       ("Adding a new field in SQL usually needs what?", ["ALTER TABLE (a migration)", "Nothing", "A new database", "A restart"], 0, "Schema change."),
       ("Adding a new field in MongoDB needs what?", ["Just insert documents that have it", "ALTER COLLECTION", "A migration always", "A new server"], 0, "Flexible schema."),
       ("Which fits a bank's money transfers best?", ["SQL with transactions", "A JSON file", "NoSQL with no schema", "CSV"], 0, "ACID."),
       ("Which fits a product catalogue where items have different attributes?", ["NoSQL documents", "One SQL table with 200 columns", "A TXT file", "Neither"], 0, "Varying fields."),
       ("How does NoSQL usually scale for huge data?", ["Horizontally, across many servers (sharding)", "Only with a bigger server", "It can't", "By using CSV"], 0, "Scale out."),
       ("What's the SQL word for a MongoDB document?", ["Row", "Table", "Column", "Index"], 0, "Collection is the table."),
       ("Name a popular SQL database and a NoSQL one.", ["MySQL and MongoDB", "MongoDB and Redis only", "MySQL and PostgreSQL", "Excel and Word"], 0, "Relational vs document.")]),
]
