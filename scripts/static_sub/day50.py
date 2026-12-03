from .helpers import S, T, W, F

DAY = 50  # Working with CSV Files

TOPIC = T(
    "CSV Files",
    "csv module, csv.writer and writerow/writerows, csv.reader, DictReader and DictWriter, headers, updating records, quoting and delimiters",
    W("Analyse a student CSV",
      "CSV (Comma-Separated Values) stores a table as text: one row per line, values separated by commas. Python's csv module handles the details; open CSV files with newline=\"\" so line endings stay correct.",
      ["Write a header (name, age, course, marks) and Riya 20 Python 91, Rahul 22 SQL 78, Asha 21 Python 85 to <code>students.csv</code> with <code>writerows</code>",
       "Read it with <code>csv.DictReader</code> and print <code>Rows: 3</code> and <code>Columns: ['name', 'age', 'course', 'marks']</code>",
       "Print <code>Average: 84.7</code> (convert marks with <code>int</code>) and <code>Top: Riya 91</code>",
       "Print <code>Python students: ['Riya', 'Asha']</code>",
       "Write <code>summary.csv</code> with a DictWriter (course, count) for each course in sorted order, then print its lines: <code>['course,count', 'Python,2', 'SQL,1']</code>"],
      ["Rows: 3", "Columns: ['name', 'age', 'course', 'marks']", "Average: 84.7", "Top: Riya 91", "Python students: ['Riya', 'Asha']", "['course,count', 'Python,2', 'SQL,1']"],
      r'''import csv

rows = [["name", "age", "course", "marks"],
        ["Riya", 20, "Python", 91],
        ["Rahul", 22, "SQL", 78],
        ["Asha", 21, "Python", 85]]
with open("students.csv", "w", newline="") as f:
    csv.writer(f).writerows(rows)

with open("students.csv", newline="") as f:
    students = list(csv.DictReader(f))
print("Rows:", len(students))
print("Columns:", list(students[0]))
marks = [int(s["marks"]) for s in students]
print("Average:", round(sum(marks) / len(marks), 1))
top = max(students, key=lambda s: int(s["marks"]))
print("Top:", top["name"], top["marks"])
print("Python students:", [s["name"] for s in students if s["course"] == "Python"])

with open("summary.csv", "w", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=["course", "count"])
    writer.writeheader()
    for course in sorted({s["course"] for s in students}):
        writer.writerow({"course": course, "count": sum(s["course"] == course for s in students)})
with open("summary.csv") as f:
    print(f.read().splitlines())
''',
      "Every value read from a CSV is a string, so convert numbers before comparing or adding them."),
    F("Fix the price total",
      "This program has 3 mistakes. Fix them so it prints exactly the expected output.",
      ["One row is written with <code>writerow</code>; <code>writerows</code> expects a list of rows.",
       "Skip the header row with <code>next(reader)</code> before the loop.",
       "Prices are read as text: add <code>int(price)</code>."],
      r'''import csv

with open("prices.csv", "w", newline="") as f:
    writer = csv.writer(f)
    writer.writerow(["item", "price"])
    writer.writerow(["pen", 20])
    writer.writerows(["bag", 650])

total = 0
with open("prices.csv", newline="") as f:
    reader = csv.reader(f)
    for item, price in reader:
        total += price
print("Total:", total)
''',
      "Total: 670",
      r'''import csv

with open("prices.csv", "w", newline="") as f:
    writer = csv.writer(f)
    writer.writerow(["item", "price"])
    writer.writerow(["pen", 20])
    writer.writerow(["bag", 650])

total = 0
with open("prices.csv", newline="") as f:
    reader = csv.reader(f)
    next(reader)
    for item, price in reader:
        total += int(price)
print("Total:", total)
''',
      "The header row is data to csv.reader: skip it, or use DictReader, which uses it for the keys.",
      mistakes=3),
)

QUIZ = [
    ("What does CSV stand for?", ["Comma-Separated Values", "Computer Stored Values", "Column Sorted View", "Coded String Variables"], 0,
     "A plain-text table."),
    ("Why open CSV files with <code>newline=\"\"</code>?", ["So the csv module controls line endings and no blank rows appear", "To make the file empty", "To read faster", "It's required for JSON"], 0,
     "Recommended by the docs."),
    ("What type are values read by csv.reader?", ["Strings", "Numbers when they look like numbers", "Bytes", "Lists"], 0,
     "Convert them yourself."),
    ("What does csv.DictReader give for each row?", ["A dict keyed by the header names", "A list", "A tuple", "A string"], 0,
     "row[\"name\"]."),
    ("How does the csv module store a value that contains a comma?", ["It puts the value in double quotes", "It deletes the comma", "It raises an error", "It splits it into two columns"], 0,
     "\"12, MG Road\"."),
]

SUBS = [
    S("Writing CSV with csv.writer",
      W("Write a table",
        "csv.writer(f) wraps an open file. writerow() writes one list as one line; writerows() writes a list of lists. Numbers are turned into text for you.",
        ["Open <code>people.csv</code> with <code>\"w\"</code> and <code>newline=\"\"</code>",
         "Write the header <code>[\"id\", \"name\", \"city\"]</code> with <code>writerow</code>",
         "Write Riya Hyderabad, Rahul Pune and Asha Delhi (ids 1 to 3) with <code>writerows</code>",
         "Read the file back and print <code>Lines: 4</code>",
         "Print each line: <code>id,name,city</code>, <code>1,Riya,Hyderabad</code>, <code>2,Rahul,Pune</code>, <code>3,Asha,Delhi</code>"],
        ["Lines: 4", "id,name,city", "1,Riya,Hyderabad", "2,Rahul,Pune", "3,Asha,Delhi"],
        r'''import csv

header = ["id", "name", "city"]
people = [[1, "Riya", "Hyderabad"], [2, "Rahul", "Pune"], [3, "Asha", "Delhi"]]
with open("people.csv", "w", newline="") as f:
    writer = csv.writer(f)
    writer.writerow(header)
    writer.writerows(people)

with open("people.csv") as f:
    lines = f.read().splitlines()
print("Lines:", len(lines))
for line in lines:
    print(line)
''',
        "Without newline=\"\", some systems add an extra blank line after every row."),
      F("Fix the fruit writer",
        "Two mistakes. Fix them.",
        ["csv.writer needs the open file object <code>f</code>, not the file name.",
         "Several rows are written with <code>writerows</code>."],
        r'''import csv

rows = [["fruit", "qty"], ["apple", 5], ["mango", 12]]
with open("fruit.csv", "w", newline="") as f:
    writer = csv.writer("fruit.csv")
    writer.writerow(rows)

with open("fruit.csv") as f:
    print(f.read().strip())
''',
        "fruit,qty\napple,5\nmango,12",
        r'''import csv

rows = [["fruit", "qty"], ["apple", 5], ["mango", 12]]
with open("fruit.csv", "w", newline="") as f:
    writer = csv.writer(f)
    writer.writerows(rows)

with open("fruit.csv") as f:
    print(f.read().strip())
''',
        "argument 1 must have a \"write\" method means csv.writer got something that isn't an open file."),
      [("Which module reads and writes CSV files?", ["csv", "json", "os", "sqlite3"], 0, "import csv."),
       ("What does <code>writer.writerow([\"a\", 1])</code> write?", ["a,1 as one line", "Two lines", "['a', 1]", "a1"], 0, "One row."),
       ("What does <code>writerows</code> take?", ["A list of rows", "One row", "A dict", "A file name"], 0, "Each inner list is a line."),
       ("Do you need to turn numbers into strings before writing?", ["No, the writer does it", "Yes", "Only floats", "Only ints"], 0, "str() is applied."),
       ("What does <code>csv.writer</code> need as its argument?", ["An open file object", "A file name", "A list", "A dict"], 0, "Something with write()."),
       ("Which program can open a CSV file?", ["Excel, Google Sheets or any text editor", "Only Python", "Only browsers", "None"], 0, "It's plain text."),
       ("What does the first row of a CSV usually hold?", ["The column names (header)", "The total", "The file name", "Nothing"], 0, "A header."),
       ("Which mode starts a new CSV file?", ["\"w\"", "\"r\"", "\"x+\" only", "\"rb\""], 0, "Write."),
       ("What does <code>writer.writerow(rows)</code> do with a list of lists?", ["Writes one row of stringified lists", "Writes each row", "Raises an error", "Nothing"], 0, "Use writerows."),
       ("What's the default separator in csv.writer?", ["A comma", "A tab", "A semicolon", "A space"], 0, "delimiter=\",\".")]),

    S("Reading CSV with csv.reader",
      W("Read and calculate",
        "csv.reader(f) gives each line as a list of strings. Take the header with next(reader), then loop over the remaining rows, converting numbers before calculating.",
        ["Write month/units/price rows for Jan 120 50, Feb 90 55 and Mar 150 48 to <code>sales.csv</code>",
         "Read it with <code>csv.reader</code>, take the header with <code>next()</code> and print <code>Header: ['month', 'units', 'price']</code>",
         "Print <code>First row: ['Jan', '120', '50']</code> (note: all strings)",
         "Build revenue per month (units × price) and print <code>Revenue: {'Jan': 6000, 'Feb': 4950, 'Mar': 7200}</code>",
         "Print <code>Best month: Mar</code> and <code>Total units: 360</code>"],
        ["Header: ['month', 'units', 'price']", "First row: ['Jan', '120', '50']", "Revenue: {'Jan': 6000, 'Feb': 4950, 'Mar': 7200}", "Best month: Mar", "Total units: 360"],
        r'''import csv

with open("sales.csv", "w", newline="") as f:
    csv.writer(f).writerows([["month", "units", "price"], ["Jan", 120, 50], ["Feb", 90, 55], ["Mar", 150, 48]])

with open("sales.csv", newline="") as f:
    reader = csv.reader(f)
    header = next(reader)
    rows = [row for row in reader]
print("Header:", header)
print("First row:", rows[0])
revenue = {month: int(units) * int(price) for month, units, price in rows}
print("Revenue:", revenue)
print("Best month:", max(revenue, key=revenue.get))
print("Total units:", sum(int(r[1]) for r in rows))
''',
        "Read the rows while the file is open; once the with block ends, the reader can't continue."),
      F("Fix the temperature reader",
        "Two mistakes. Fix them.",
        ["csv.reader needs the open file object <code>f</code>.",
         "Temperatures are text: store <code>float(temp)</code> so they can be added."],
        r'''import csv

with open("temps.csv", "w", newline="") as f:
    csv.writer(f).writerows([["city", "temp"], ["Hyd", "31.5"], ["Pune", "28.0"]])

with open("temps.csv", newline="") as f:
    reader = csv.reader("temps.csv")
    next(reader)
    temps = {city: temp for city, temp in reader}
print("Hottest:", max(temps, key=temps.get))
print("Average:", sum(temps.values()) / len(temps))
''',
        "Hottest: Hyd\nAverage: 29.75",
        r'''import csv

with open("temps.csv", "w", newline="") as f:
    csv.writer(f).writerows([["city", "temp"], ["Hyd", "31.5"], ["Pune", "28.0"]])

with open("temps.csv", newline="") as f:
    reader = csv.reader(f)
    next(reader)
    temps = {city: float(temp) for city, temp in reader}
print("Hottest:", max(temps, key=temps.get))
print("Average:", sum(temps.values()) / len(temps))
''',
        "csv.reader(\"temps.csv\") reads the characters of the name itself, one per row."),
      [("What does each row from csv.reader look like?", ["A list of strings", "A dict", "A string", "A tuple of numbers"], 0, "['Jan', '120', '50']."),
       ("How do you skip the header row?", ["next(reader)", "reader.skip()", "reader[1:]", "del reader[0]"], 0, "Reads one row."),
       ("What does <code>int(\"120\") * int(\"50\")</code> give?", ["6000", "12050", "\"6000\"", "An error"], 0, "Convert first."),
       ("What does <code>\"120\" * 2</code> give?", ["\"120120\"", "240", "An error", "\"240\""], 0, "String repetition."),
       ("Can you loop over a reader twice?", ["No, it's used up; reopen or store the rows", "Yes", "Only with seek", "Only for small files"], 0, "Keep rows in a list."),
       ("What does <code>max(d, key=d.get)</code> return?", ["The key with the largest value", "The largest value", "The last key", "A tuple"], 0, "Best month."),
       ("Why might <code>\"9\" &gt; \"10\"</code> surprise you?", ["Strings compare character by character, so it's True", "It raises an error", "It's False", "It compares lengths"], 0, "Convert to numbers."),
       ("What does <code>sum(int(r[1]) for r in rows)</code> add?", ["The second column as numbers", "All columns", "The first column", "The row count"], 0, "Index 1."),
       ("When should you convert types: while reading or later?", ["As soon as possible after reading", "Never", "Only when printing", "Only for headers"], 0, "Then the rest of the code is simple."),
       ("Which also skips the header and gives dicts?", ["csv.DictReader", "csv.writer", "csv.Sniffer", "csv.field_size_limit"], 0, "Uses the header as keys.")]),

    S("DictWriter and DictReader",
      W("Use column names",
        "DictWriter writes dicts using a fieldnames list for the column order; call writeheader() first. DictReader reads each row as a dict keyed by the header, so code says row[\"title\"] instead of row[0].",
        ["Write three books (title, author, year) to <code>books.csv</code> with a <code>DictWriter</code>, <code>writeheader()</code> and <code>writerows</code>",
         "Read them back with <code>DictReader</code> and print <code>Fields: ['title', 'author', 'year']</code>",
         "Print the first row: <code>{'title': 'Python Basics', 'author': 'Riya', 'year': '2021'}</code>",
         "Print <code>Since 2020: ['Python Basics', 'FastAPI Fast']</code>",
         "Print <code>Authors: Asha, Rahul, Riya</code>"],
        ["Fields: ['title', 'author', 'year']", "First: {'title': 'Python Basics', 'author': 'Riya', 'year': '2021'}", "Since 2020: ['Python Basics', 'FastAPI Fast']",
         "Authors: Asha, Rahul, Riya"],
        r'''import csv

books = [
    {"title": "Python Basics", "author": "Riya", "year": 2021},
    {"title": "SQL Guide", "author": "Rahul", "year": 2019},
    {"title": "FastAPI Fast", "author": "Asha", "year": 2023},
]
with open("books.csv", "w", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=["title", "author", "year"])
    writer.writeheader()
    writer.writerows(books)

with open("books.csv", newline="") as f:
    reader = csv.DictReader(f)
    print("Fields:", reader.fieldnames)
    loaded = list(reader)
print("First:", loaded[0])
print("Since 2020:", [b["title"] for b in loaded if int(b["year"]) >= 2020])
print("Authors:", ", ".join(sorted(b["author"] for b in loaded)))
''',
        "Code that uses column names keeps working even if someone reorders the columns."),
      F("Fix the user list",
        "Two mistakes. Fix them.",
        ["Write the header row first with <code>writer.writeheader()</code>; DictReader needs it.",
         "Every key must be one of the fieldnames: <code>\"email\"</code>, not <code>\"mail\"</code>."],
        r'''import csv

with open("users.csv", "w", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=["name", "email"])
    writer.writerow({"name": "Riya", "email": "riya@vinscode.site"})
    writer.writerow({"name": "Rahul", "mail": "rahul@vinscode.site"})

with open("users.csv", newline="") as f:
    for row in csv.DictReader(f):
        print(row["name"], "->", row["email"])
''',
        "Riya -> riya@vinscode.site\nRahul -> rahul@vinscode.site",
        r'''import csv

with open("users.csv", "w", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=["name", "email"])
    writer.writeheader()
    writer.writerow({"name": "Riya", "email": "riya@vinscode.site"})
    writer.writerow({"name": "Rahul", "email": "rahul@vinscode.site"})

with open("users.csv", newline="") as f:
    for row in csv.DictReader(f):
        print(row["name"], "->", row["email"])
''',
        "Without a header, DictReader treats the first data row as the column names."),
      [("What does DictWriter need besides the file?", ["fieldnames: the column order", "A delimiter only", "A header row object", "Nothing"], 0, "fieldnames=[...]."),
       ("What does <code>writer.writeheader()</code> write?", ["The fieldnames as the first row", "Nothing", "A blank line", "The file name"], 0, "Call it once."),
       ("What does <code>reader.fieldnames</code> hold?", ["The header names", "The number of rows", "The first row's values", "None"], 0, "From the first line."),
       ("What happens if a dict has a key that isn't in fieldnames?", ["ValueError", "It's skipped", "A new column is added", "Nothing"], 0, "Use extrasaction=\"ignore\" to skip."),
       ("What does a missing key become with DictWriter?", ["An empty value (restval)", "An error", "None in the file", "0"], 0, "restval=\"\" by default."),
       ("Why is <code>row[\"year\"]</code> clearer than <code>row[2]</code>?", ["It says what the value is and survives column reordering", "It's faster", "It's shorter", "It's required"], 0, "Named access."),
       ("What type is <code>row[\"year\"]</code> from DictReader?", ["str", "int", "float", "date"], 0, "Convert it."),
       ("What does <code>list(csv.DictReader(f))</code> give?", ["A list of dicts, one per data row", "A dict of lists", "A string", "The header"], 0, "All rows at once."),
       ("Does DictReader include the header as a row?", ["No, it uses it for the keys", "Yes", "Only if asked", "Only for writers"], 0, "Data rows only."),
       ("What does <code>\", \".join(sorted(names))</code> give for Riya, Asha?", ["Asha, Riya", "Riya, Asha", "AshaRiya", "['Asha', 'Riya']"], 0, "Sorted, joined.")]),

    S("Updating CSV records",
      W("Update and delete rows",
        "You can't change one line in the middle of a CSV file. Instead, read all rows, change them in memory, and write the whole file back. load() and save() helpers keep that tidy.",
        ["Write ids 1 to 3 (Riya 88, Rahul 72, Asha 65) to <code>records.csv</code> with fields id, name, marks",
         "Write <code>load()</code> (DictReader into a list) and <code>save(rows)</code> (DictWriter with a header)",
         "Write <code>update_marks(student_id, marks)</code> that loads, changes the matching row, saves, and returns whether it found one",
         "Print <code>Update 2: True</code> (set Rahul to 80) and <code>Update 9: False</code>",
         "Remove Asha by saving every other row, then print <code>Now: [('Riya', '88'), ('Rahul', '80')]</code>"],
        ["Update 2: True", "Update 9: False", "Now: [('Riya', '88'), ('Rahul', '80')]"],
        r'''import csv

FIELDS = ["id", "name", "marks"]
with open("records.csv", "w", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=FIELDS)
    writer.writeheader()
    writer.writerows([{"id": 1, "name": "Riya", "marks": 88}, {"id": 2, "name": "Rahul", "marks": 72}, {"id": 3, "name": "Asha", "marks": 65}])


def load():
    with open("records.csv", newline="") as f:
        return list(csv.DictReader(f))


def save(rows):
    with open("records.csv", "w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=FIELDS)
        writer.writeheader()
        writer.writerows(rows)


def update_marks(student_id, marks):
    rows = load()
    found = False
    for row in rows:
        if row["id"] == str(student_id):
            row["marks"] = marks
            found = True
    save(rows)
    return found


print("Update 2:", update_marks(2, 80))
print("Update 9:", update_marks(9, 50))
save([r for r in load() if r["name"] != "Asha"])
print("Now:", [(r["name"], r["marks"]) for r in load()])
''',
        "Ids come back as strings, so compare with str(student_id) or convert row[\"id\"] to int."),
      F("Fix the stock update",
        "Two mistakes. Fix them.",
        ["The quantity is text: <code>str(int(row[1]) + 6)</code>.",
         "Write the updated rows over the file with <code>\"w\"</code>; <code>\"a\"</code> adds a second copy."],
        r'''import csv

with open("stock.csv", "w", newline="") as f:
    csv.writer(f).writerows([["item", "qty"], ["pen", "10"], ["ink", "4"]])

with open("stock.csv", newline="") as f:
    rows = list(csv.reader(f))

for row in rows[1:]:
    if row[0] == "ink":
        row[1] = row[1] + 6

with open("stock.csv", "a", newline="") as f:
    csv.writer(f).writerows(rows)

with open("stock.csv", newline="") as f:
    print(list(csv.reader(f)))
''',
        "[['item', 'qty'], ['pen', '10'], ['ink', '10']]",
        r'''import csv

with open("stock.csv", "w", newline="") as f:
    csv.writer(f).writerows([["item", "qty"], ["pen", "10"], ["ink", "4"]])

with open("stock.csv", newline="") as f:
    rows = list(csv.reader(f))

for row in rows[1:]:
    if row[0] == "ink":
        row[1] = str(int(row[1]) + 6)

with open("stock.csv", "w", newline="") as f:
    csv.writer(f).writerows(rows)

with open("stock.csv", newline="") as f:
    print(list(csv.reader(f)))
''',
        "can only concatenate str (not \"int\") to str means a CSV value was used as a number."),
      [("How do you change one row in a CSV file?", ["Read all rows, change it in memory, write everything back", "Edit the line in place", "Use seek", "Append the new row"], 0, "Rewrite the file."),
       ("Why does appending updated rows create duplicates?", ["The old rows are still in the file", "CSV doesn't allow updates", "Python bug", "It doesn't"], 0, "Use \"w\" to replace."),
       ("How do you delete a row?", ["Save every row except that one", "del file[2]", "csv.delete(row)", "Write a blank line"], 0, "Filter and save."),
       ("What does <code>update_marks</code> return for a missing id?", ["False", "True", "None", "An error"], 0, "found stays False."),
       ("What type is <code>row[\"id\"]</code> after loading?", ["str", "int", "float", "None"], 0, "Compare with str(id)."),
       ("Why put loading and saving in functions?", ["Every operation reuses them, so file details live in one place", "It's faster", "CSV requires it", "To hide errors"], 0, "Less repetition."),
       ("What's a risk of rewriting the whole file?", ["A crash halfway could lose data, so real apps write a temp file and rename it", "None", "It deletes Python", "It's slower than appending only"], 0, "Atomic writes."),
       ("When does a database beat a CSV file?", ["When you need fast updates, lookups and many users", "Never", "Only for small data", "Only for text"], 0, "SQL is coming up."),
       ("What does <code>[r for r in rows if r[\"name\"] != \"Asha\"]</code> keep?", ["Every row except Asha's", "Only Asha's row", "Nothing", "The header"], 0, "A filter."),
       ("What does <code>str(int(\"4\") + 6)</code> give?", ["\"10\"", "\"46\"", "10", "An error"], 0, "Convert, add, convert back.")]),

    S("Quoting and delimiters",
      W("Commas inside values",
        "If a value contains a comma or a quote, the csv module wraps it in double quotes and doubles any quotes inside, then undoes it when reading. Other files use a different delimiter, like ; or |.",
        ["Write rows with an address <code>12, MG Road, Pune</code> and a note <code>said \"hi\"</code> to <code>contacts.csv</code>",
         "Print the raw second line: <code>Riya,\"12, MG Road, Pune\",\"said \"\"hi\"\"\"</code>",
         "Read it back with csv.reader and print <code>Address back: 12, MG Road, Pune</code> and <code>Note back: said \"hi\"</code>",
         "Write the first two rows to <code>contacts_semicolon.csv</code> with <code>delimiter=\";\"</code> and print the raw second line",
         "Read the header with <code>delimiter=\";\"</code> and print <code>Columns: 3</code>"],
        ['Riya,"12, MG Road, Pune","said ""hi"""', "Address back: 12, MG Road, Pune", 'Note back: said "hi"', 'Riya;12, MG Road, Pune;"said ""hi"""', "Columns: 3"],
        r'''import csv

rows = [["name", "address", "note"],
        ["Riya", "12, MG Road, Pune", 'said "hi"'],
        ["Rahul", "5 Park St", ""]]
with open("contacts.csv", "w", newline="") as f:
    csv.writer(f).writerows(rows)
with open("contacts.csv") as f:
    print(f.read().splitlines()[1])
with open("contacts.csv", newline="") as f:
    back = list(csv.reader(f))
print("Address back:", back[1][1])
print("Note back:", back[1][2])

with open("contacts_semicolon.csv", "w", newline="") as f:
    csv.writer(f, delimiter=";").writerows(rows[:2])
with open("contacts_semicolon.csv") as f:
    print(f.read().splitlines()[1])
with open("contacts_semicolon.csv", newline="") as f:
    print("Columns:", len(next(csv.reader(f, delimiter=";"))))
''',
        "Never split CSV lines with line.split(\",\"): quoted commas break it. Let the csv module parse them."),
      F("Fix the pipe-separated reader",
        "Two mistakes. Fix them.",
        ["This file separates values with <code>|</code>: pass <code>delimiter=\"|\"</code> to the reader.",
         "Skip the header row: loop over <code>rows[1:]</code>."],
        r'''import csv

with open("items.csv", "w", newline="") as f:
    f.write("name|price\n")
    f.write("Desk, wooden|4500\n")
    f.write("Lamp|899\n")

with open("items.csv", newline="") as f:
    rows = list(csv.reader(f))
for name, price in rows:
    print(name, "costs", price)
''',
        "Desk, wooden costs 4500\nLamp costs 899",
        r'''import csv

with open("items.csv", "w", newline="") as f:
    f.write("name|price\n")
    f.write("Desk, wooden|4500\n")
    f.write("Lamp|899\n")

with open("items.csv", newline="") as f:
    rows = list(csv.reader(f, delimiter="|"))
for name, price in rows[1:]:
    print(name, "costs", price)
''',
        "If rows have the wrong number of columns, check which delimiter the file really uses."),
      [("How is a value with a comma stored in CSV?", ["Inside double quotes", "With the comma removed", "On its own line", "It can't be"], 0, "\"12, MG Road\"."),
       ("How is a double quote inside a value stored?", ["As two double quotes", "With a backslash", "Removed", "As a single quote"], 0, "\"said \"\"hi\"\"\"."),
       ("Why not use <code>line.split(\",\")</code> on CSV lines?", ["Quoted commas would split values wrongly", "It's slower", "It's a syntax error", "It removes newlines"], 0, "Use the csv module."),
       ("How do you read a semicolon-separated file?", ["csv.reader(f, delimiter=\";\")", "csv.reader(f, sep=\";\")", "f.split(\";\")", "csv.semicolon(f)"], 0, "delimiter."),
       ("What is a TSV file?", ["Tab-separated values", "Text-sorted values", "Typed string values", "A JSON file"], 0, "delimiter=\"\\t\"."),
       ("What does <code>quoting=csv.QUOTE_ALL</code> do?", ["Quotes every value", "Removes quotes", "Quotes only numbers", "Raises an error"], 0, "Default is QUOTE_MINIMAL."),
       ("Does csv.reader remove the quotes when reading?", ["Yes, you get the original value", "No", "Only the first", "Only with DictReader"], 0, "It parses them."),
       ("Why do some countries' CSV files use ; instead of ,?", ["They use , as the decimal point", "Commas are illegal", "It's faster", "No reason"], 0, "3,5 means 3.5."),
       ("What does an empty value look like in a CSV line?", ["Two delimiters together, like a,,c", "NULL", "None", "A space"], 0, "Read back as \"\"."),
       ("Which tool guesses a CSV file's delimiter?", ["csv.Sniffer", "csv.Guess", "json.detect", "os.sniff"], 0, "Sniffer().sniff(sample).")]),
]
