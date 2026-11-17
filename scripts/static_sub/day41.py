from .helpers import S, T, W, F, line

DAY = 41  # Classes and Objects (Sprint 3: OOP)

TOPIC = T(
    "Classes and Objects",
    "class, object, methods, attributes, class attributes, objects in lists and dicts, __str__ and __repr__",
    W("Model a library book",
      "A class is a blueprint; every object made from it keeps its own data. Methods are functions inside the class that work on that data through self.",
      ["Write <code>class Book</code> whose <code>__init__</code> takes <code>title</code>, <code>author</code> and <code>copies</code>",
       "Add <code>borrow()</code>: if copies are left, take one and return <code>True</code>, otherwise return <code>False</code>",
       "Add <code>__str__</code> returning <code>Title by Author (n left)</code>",
       "Create Python Basics / Asha Rao / 2 and Data Science / Ravi Kumar / 1, borrow Data Science twice and print <code>First borrow: True</code> and <code>Second borrow: False</code>",
       "Print both books: <code>Python Basics by Asha Rao (2 left)</code> and <code>Data Science by Ravi Kumar (0 left)</code>",
       "Put the books in a list and print <code>Total copies: 2</code> with <code>sum()</code>"],
      ["First borrow: True", "Second borrow: False", "Python Basics by Asha Rao (2 left)", "Data Science by Ravi Kumar (0 left)", "Total copies: 2"],
      r'''class Book:
    def __init__(self, title, author, copies):
        self.title = title
        self.author = author
        self.copies = copies

    def borrow(self):
        if self.copies > 0:
            self.copies -= 1
            return True
        return False

    def __str__(self):
        return f"{self.title} by {self.author} ({self.copies} left)"


python = Book("Python Basics", "Asha Rao", 2)
data = Book("Data Science", "Ravi Kumar", 1)
print("First borrow:", data.borrow())
print("Second borrow:", data.borrow())
print(python)
print(data)
books = [python, data]
print("Total copies:", sum(b.copies for b in books))
''',
      "print(obj) calls __str__ for you, so you never call it directly."),
    F("Fix the counter class",
      "This program has 3 mistakes. Fix them so it prints exactly the expected output.",
      ["Store the value on the object: <code>self.count = 0</code>.",
       "Every method needs <code>self</code> as its first parameter.",
       "Create an object by calling the class: <code>Counter()</code>."],
      r'''class Counter:
    def __init__(self):
        count = 0

    def add():
        self.count += 1

    def show(self):
        print("Count:", self.count)


c = Counter
c.add()
c.add()
c.show()
''',
      "Count: 2",
      r'''class Counter:
    def __init__(self):
        self.count = 0

    def add(self):
        self.count += 1

    def show(self):
        print("Count:", self.count)


c = Counter()
c.add()
c.add()
c.show()
''',
      "TypeError: add() takes 0 positional arguments but 1 was given means the method is missing self.",
      mistakes=3),
)

QUIZ = [
    ("What is a class?", ["A blueprint for creating objects", "A single object", "A built-in function", "A kind of loop"], 0,
     "Objects are made from the class."),
    ("What does <code>s1 = Student()</code> do?", ["Creates a new Student object", "Defines the class", "Copies the class", "Deletes s1"], 0,
     "Calling the class makes an instance."),
    ("What does <code>self</code> refer to inside a method?", ["The object the method was called on", "The class", "The module", "The last object created"], 0,
     "s1.show() passes s1 as self."),
    ("Which method does <code>print(obj)</code> use?", ["__str__", "__init__", "__print__", "__call__"], 0,
     "It falls back to __repr__."),
    ("Where should data shared by every object live?", ["In a class attribute", "In a local variable", "In a new global list", "In the method's parameters"], 0,
     "e.g. school = \"Code Init\" in the class body."),
]

SUBS = [
    S("Defining a class",
      W("Your first class",
        "The class keyword defines a blueprint. Calling the class creates an object, and methods are functions defined inside the class that receive the object as self.",
        ["Define <code>class Greeter</code> with a method <code>hello(self)</code> that prints <code>Hello from Greeter</code>",
         "Create two objects <code>g1</code> and <code>g2</code> and call <code>hello()</code> on both",
         "Print <code>Same class: True</code> by comparing <code>type(g1) is type(g2)</code>",
         "Print <code>Same object: False</code> with <code>g1 is g2</code>",
         "Print <code>Class name: Greeter</code> using <code>type(g1).__name__</code>"],
        [line("Hello from Greeter", "Prints Hello from Greeter twice", 2), "Same class: True", "Same object: False", "Class name: Greeter"],
        r'''class Greeter:
    def hello(self):
        print("Hello from Greeter")


g1 = Greeter()
g2 = Greeter()
g1.hello()
g2.hello()
print("Same class:", type(g1) is type(g2))
print("Same object:", g1 is g2)
print("Class name:", type(g1).__name__)
''',
        "Class names use CapWords (Greeter, StudentRecord); methods and variables use snake_case."),
      F("Fix the class",
        "Three mistakes. Fix them.",
        ["A class line ends with a colon: <code>class Lamp:</code>.",
         "The method needs <code>self</code> as its first parameter.",
         "Call the method with brackets: <code>lamp.switch_on()</code>."],
        r'''class Lamp
    def switch_on():
        print("Lamp is on")


lamp = Lamp()
lamp.switch_on
print("Done")
''',
        "Lamp is on\nDone",
        r'''class Lamp:
    def switch_on(self):
        print("Lamp is on")


lamp = Lamp()
lamp.switch_on()
print("Done")
''',
        "Without brackets, lamp.switch_on is just the method itself; nothing runs."),
      [("Which keyword defines a class?", ["class", "def", "object", "new"], 0, "class Name: starts the block."),
       ("How do you create an object of <code>Car</code>?", ["Car()", "new Car()", "Car.create()", "object Car"], 0, "Python has no new keyword."),
       ("What is an object?", ["One instance made from a class", "The class definition", "A module", "A function call"], 0, "Many objects can come from one class."),
       ("What is a method?", ["A function defined inside a class", "A variable in a class", "A module", "A loop"], 0, "It works on the object."),
       ("What is the first parameter of an instance method?", ["self", "this", "cls", "obj"], 0, "self by convention."),
       ("Which naming style do classes use?", ["CapWords, like StudentRecord", "snake_case", "ALL_CAPS", "lowercase only"], 0, "PEP 8."),
       ("What does <code>isinstance(g, Greeter)</code> check?", ["Whether g is a Greeter object", "Whether Greeter is a function", "Whether g is a class", "Whether g has a name"], 0, "Returns True or False."),
       ("What does <code>a is b</code> test for objects?", ["Whether they are the same object", "Whether they have equal values", "Whether they share a class", "Whether both are None"], 0, "Identity, not equality."),
       ("What does <code>pass</code> do in an empty class body?", ["Lets the class be empty without an error", "Ends the program", "Skips the class", "Creates an object"], 0, "class Empty: pass"),
       ("What does <code>type(obj).__name__</code> give?", ["The name of the object's class", "The variable name", "The module name", "The memory address"], 0, "e.g. 'Greeter'.")]),

    S("Objects and attributes",
      W("Give objects their own data",
        "Attributes are variables that belong to one object. Set them with obj.name = value, usually in __init__. Each object keeps its own copy, so changing one doesn't change another.",
        ["Write <code>class Phone</code> with <code>__init__(self, brand, battery)</code> that stores both",
         "Add <code>use(self, minutes)</code> that lowers battery by <code>minutes // 2</code>, never below 0",
         "Create Nova at 80 and Pixel at 50; call <code>use(30)</code> on Nova and <code>use(200)</code> on Pixel",
         "Print <code>Nova: 65</code> and <code>Pixel: 0</code>",
         "Print <code>Has brand: True</code> with <code>hasattr</code> and <code>Model: unknown</code> with <code>getattr(nova, \"model\", \"unknown\")</code>"],
        ["Nova: 65", "Pixel: 0", "Has brand: True", "Model: unknown"],
        r'''class Phone:
    def __init__(self, brand, battery):
        self.brand = brand
        self.battery = battery

    def use(self, minutes):
        self.battery = max(0, self.battery - minutes // 2)


nova = Phone("Nova", 80)
pixel = Phone("Pixel", 50)
nova.use(30)
pixel.use(200)
print(f"{nova.brand}: {nova.battery}")
print(f"{pixel.brand}: {pixel.battery}")
print("Has brand:", hasattr(nova, "brand"))
print("Model:", getattr(nova, "model", "unknown"))
''',
        "obj.__dict__ shows every attribute an object has, which helps when debugging."),
      F("Fix the attributes",
        "Three mistakes. Fix them.",
        ["Save the value on the object: <code>self.balance = balance</code>.",
         "Inside a method, read attributes through self: <code>self.balance</code>.",
         "Each wallet is its own object: create <code>w2</code> with <code>Wallet(50)</code>, not <code>w1</code>."],
        r'''class Wallet:
    def __init__(self, balance):
        balance = balance

    def spend(self, amount):
        self.balance = balance - amount


w1 = Wallet(100)
w2 = w1
w1.spend(30)
w2.balance = 50
print("Wallet 1:", w1.balance)
print("Wallet 2:", w2.balance)
''',
        "Wallet 1: 70\nWallet 2: 50",
        r'''class Wallet:
    def __init__(self, balance):
        self.balance = balance

    def spend(self, amount):
        self.balance = self.balance - amount


w1 = Wallet(100)
w2 = Wallet(50)
w1.spend(30)
w2.balance = 50
print("Wallet 1:", w1.balance)
print("Wallet 2:", w2.balance)
''',
        "w2 = w1 doesn't copy an object; both names point at the same one."),
      [("What is an attribute?", ["A variable that belongs to an object", "A function outside a class", "A module", "A keyword"], 0, "Read it with obj.name."),
       ("Where are attributes usually created?", ["In __init__ with self.name = value", "In import lines", "In print calls", "Outside the program"], 0, "So every object starts complete."),
       ("If <code>a</code> and <code>b</code> are two Phone objects, does changing <code>a.battery</code> change <code>b.battery</code>?", ["No, each object has its own attributes", "Yes, always", "Only with the same brand", "Only for numbers"], 0, "Instance attributes are separate."),
       ("What does <code>hasattr(obj, \"x\")</code> return?", ["True if obj has an attribute x", "The value of x", "The type of x", "None"], 0, "A safe check."),
       ("What does <code>getattr(obj, \"x\", 0)</code> return when x is missing?", ["0", "An error", "None", "\"x\""], 0, "The default."),
       ("What happens if you read an attribute that doesn't exist?", ["AttributeError", "It returns None", "It returns 0", "Nothing"], 0, "e.g. 'Phone' object has no attribute 'model'."),
       ("What does <code>obj.__dict__</code> show?", ["The object's attributes as a dict", "The class methods", "The module", "The memory address"], 0, "Great for debugging."),
       ("After <code>b = a</code> where a is an object, what is b?", ["Another name for the same object", "A copy", "A new empty object", "None"], 0, "Use copy.copy for a copy."),
       ("Which sets an attribute whose name is in a string?", ["setattr(obj, \"color\", \"red\")", "obj[\"color\"] = \"red\"", "set(obj, color)", "obj.set(\"color\")"], 0, "Pairs with getattr."),
       ("Can you add an attribute after creating an object?", ["Yes, with obj.new_name = value", "No, never", "Only in __init__", "Only for strings"], 0, "Possible, but __init__ is clearer.")]),

    S("Class attributes",
      W("Share data between objects",
        "A class attribute is defined in the class body, not on self. Every object shares it, so it's good for constants and counters. Change it through the class name.",
        ["Write <code>class Student</code> with class attributes <code>school = \"Code Init\"</code> and <code>count = 0</code>",
         "In <code>__init__(self, name)</code>, store the name and add 1 to <code>Student.count</code>",
         "Create Asha, Ravi and John, then print <code>Students: 3</code>",
         "Print <code>Asha studies at Code Init</code>, reading <code>school</code> through the object",
         "Set <code>Student.school = \"Code Init Academy\"</code> and print <code>Ravi studies at Code Init Academy</code>"],
        ["Students: 3", "Asha studies at Code Init", "Ravi studies at Code Init Academy"],
        r'''class Student:
    school = "Code Init"
    count = 0

    def __init__(self, name):
        self.name = name
        Student.count += 1


asha = Student("Asha")
ravi = Student("Ravi")
john = Student("John")
print("Students:", Student.count)
print(f"{asha.name} studies at {asha.school}")
Student.school = "Code Init Academy"
print(f"{ravi.name} studies at {ravi.school}")
''',
        "self.count += 1 would create a new attribute on that one object instead of changing the shared count."),
      F("Fix the shared counter",
        "Two mistakes. Fix them.",
        ["Update the shared counter through the class: <code>Ticket.sold += 1</code>.",
         "The price is a class attribute: use <code>Ticket.price</code>."],
        r'''class Ticket:
    price = 150
    sold = 0

    def __init__(self, seat):
        self.seat = seat
        self.sold += 1


tickets = [Ticket("A1"), Ticket("A2"), Ticket("B7")]
print("Sold:", Ticket.sold)
print("Takings:", Ticket.sold * price)
''',
        "Sold: 3\nTakings: 450",
        r'''class Ticket:
    price = 150
    sold = 0

    def __init__(self, seat):
        self.seat = seat
        Ticket.sold += 1


tickets = [Ticket("A1"), Ticket("A2"), Ticket("B7")]
print("Sold:", Ticket.sold)
print("Takings:", Ticket.sold * Ticket.price)
''',
        "Reading self.sold finds the class attribute, but assigning to self.sold makes a new one on the object."),
      [("Where is a class attribute defined?", ["In the class body, outside methods", "In __init__ on self", "In a global variable", "In a method's local variable"], 0, "e.g. school = \"Code Init\"."),
       ("Who shares a class attribute?", ["Every object of the class", "Only the first object", "No one", "Only subclasses"], 0, "One shared value."),
       ("How should you change a shared counter?", ["ClassName.count += 1", "self.count += 1", "count += 1", "global count"], 0, "self.count += 1 makes an instance attribute."),
       ("With <code>class A: x = 1</code> and <code>a = A()</code>, what is <code>a.x</code>?", ["1", "AttributeError", "None", "0"], 0, "Lookup falls back to the class."),
       ("After <code>a.x = 5</code>, what is <code>A.x</code>?", ["1", "5", "AttributeError", "None"], 0, "The object got its own x."),
       ("What's a good use for a class attribute?", ["A constant shared by all objects, like a tax rate", "Each student's name", "A loop counter", "A return value"], 0, "Same for every object."),
       ("Which line creates an instance attribute?", ["self.name = name", "school = \"Code Init\" in the class body", "count = 0 in the class body", "import name"], 0, "Set on self."),
       ("Can you read a class attribute without creating an object?", ["Yes, with ClassName.attr", "No", "Only in __init__", "Only with self"], 0, "e.g. Student.count."),
       ("Why is a list as a class attribute risky?", ["All objects share and change the same list", "Lists aren't allowed", "It slows the class", "It can't be printed"], 0, "Create per-object lists in __init__."),
       ("What does <code>vars(Student)</code> include?", ["The class attributes and methods", "Only instance attributes", "Nothing", "Every object created"], 0, "Like __dict__ for the class.")]),

    S("Objects in lists and dicts",
      W("Work with many objects",
        "Objects go into lists and dicts like any other value. Sort them with key=lambda, filter them with comprehensions and look them up by name in a dict.",
        ["Write <code>class Product</code> with <code>name</code>, <code>price</code> and <code>stock</code>",
         "Make a list: Pen 20 100, Bag 650 4, Lamp 349 0, Book 150 25",
         "Print <code>Cheapest first: ['Pen', 'Book', 'Lamp', 'Bag']</code> with <code>sorted(..., key=lambda p: p.price)</code>",
         "Print <code>In stock: ['Pen', 'Bag', 'Book']</code> with a comprehension",
         "Build a dict from name to product and print <code>Bag price: 650</code>",
         "Print <code>Stock value: 8350</code> (the sum of price × stock)"],
        ["Cheapest first: ['Pen', 'Book', 'Lamp', 'Bag']", "In stock: ['Pen', 'Bag', 'Book']", "Bag price: 650", "Stock value: 8350"],
        r'''class Product:
    def __init__(self, name, price, stock):
        self.name = name
        self.price = price
        self.stock = stock


products = [Product("Pen", 20, 100), Product("Bag", 650, 4), Product("Lamp", 349, 0), Product("Book", 150, 25)]
print("Cheapest first:", [p.name for p in sorted(products, key=lambda p: p.price)])
print("In stock:", [p.name for p in products if p.stock > 0])
by_name = {p.name: p for p in products}
print("Bag price:", by_name["Bag"].price)
print("Stock value:", sum(p.price * p.stock for p in products))
''',
        "max(products, key=lambda p: p.price) finds the most expensive object in one line."),
      F("Fix the object list",
        "Three mistakes. Fix them.",
        ["Sort by an attribute with <code>key=lambda s: s.marks</code>; Python can't compare the objects themselves.",
         "Highest first needs <code>reverse=True</code>.",
         "Collect the names, not the objects: <code>s.name for s in group</code>."],
        r'''class Student:
    def __init__(self, name, marks):
        self.name = name
        self.marks = marks


group = [Student("Asha", 91), Student("Ravi", 78), Student("John", 85)]
ranked = sorted(group)
print("Ranking:", [s.name for s in ranked])
passed = [s for s in group if s.marks >= 80]
print("Passed:", passed)
''',
        "Ranking: ['Asha', 'John', 'Ravi']\nPassed: ['Asha', 'John']",
        r'''class Student:
    def __init__(self, name, marks):
        self.name = name
        self.marks = marks


group = [Student("Asha", 91), Student("Ravi", 78), Student("John", 85)]
ranked = sorted(group, key=lambda s: s.marks, reverse=True)
print("Ranking:", [s.name for s in ranked])
passed = [s.name for s in group if s.marks >= 80]
print("Passed:", passed)
''',
        "A TypeError about comparing instances means Python doesn't know how to order your objects; give sorted a key."),
      [("How do you sort objects by their price?", ["sorted(items, key=lambda p: p.price)", "sorted(items)", "items.sort(price)", "sort(items.price)"], 0, "Tell sorted what to compare."),
       ("What does <code>[p.name for p in products]</code> make?", ["A list of the products' names", "A list of products", "A dict", "An error"], 0, "A comprehension over objects."),
       ("Why can <code>sorted(objects)</code> fail?", ["Python doesn't know how to compare your objects", "Lists can't hold objects", "sorted only takes strings", "It never fails"], 0, "Add a key or define __lt__."),
       ("How do you find the product with the highest price?", ["max(products, key=lambda p: p.price)", "max(products)", "products.max()", "max(p.price)"], 0, "Returns the object itself."),
       ("What does <code>{p.name: p for p in products}</code> build?", ["A dict from name to product", "A set", "A list of names", "A tuple"], 0, "Fast lookups by name."),
       ("What does printing a list of plain objects show?", ["Default representations like <__main__.Product object at 0x...>", "Their names", "Their attributes", "Nothing"], 0, "Add __repr__ to improve it."),
       ("Which keeps only products with stock?", ["[p for p in products if p.stock > 0]", "[p.stock for p in products]", "products.filter(stock)", "filter(products)"], 0, "A condition in the comprehension."),
       ("What does <code>sum(p.price * p.stock for p in products)</code> compute?", ["The total stock value", "The number of products", "The highest price", "An error"], 0, "A generator inside sum."),
       ("Does <code>sorted()</code> change the original list?", ["No, it returns a new list", "Yes", "Only for objects", "Only with key"], 0, "list.sort() sorts in place."),
       ("How do you count products over 100?", ["sum(1 for p in products if p.price > 100)", "len(products.price)", "count(products)", "products.count(price > 100)"], 0, "Or len() of a filtered list.")]),

    S("Printing objects with __str__ and __repr__",
      W("Make objects print nicely",
        "print(obj) calls __str__, which should read well for users. __repr__ is for developers: lists and the shell use it, and it should look like the code that makes the object.",
        ["Write <code>class Point</code> with <code>x</code> and <code>y</code>",
         "<code>__str__</code> returns <code>(x, y)</code>, e.g. <code>(3, 4)</code>",
         "<code>__repr__</code> returns <code>Point(x=3, y=4)</code>",
         "For <code>p = Point(3, 4)</code>, print <code>p</code> and then <code>repr(p)</code>",
         "Print a list of <code>Point(1, 2)</code> and <code>Point(5, 6)</code>: <code>[Point(x=1, y=2), Point(x=5, y=6)]</code>",
         "Print <code>Text: Point is (3, 4)</code> with an f-string"],
        ["(3, 4)", "Point(x=3, y=4)", "[Point(x=1, y=2), Point(x=5, y=6)]", "Text: Point is (3, 4)"],
        r'''class Point:
    def __init__(self, x, y):
        self.x = x
        self.y = y

    def __str__(self):
        return f"({self.x}, {self.y})"

    def __repr__(self):
        return f"Point(x={self.x}, y={self.y})"


p = Point(3, 4)
print(p)
print(repr(p))
print([Point(1, 2), Point(5, 6)])
print(f"Text: Point is {p}")
''',
        "If a class has only __repr__, print uses it too, which is why many classes define __repr__ first."),
      F("Fix the string methods",
        "Three mistakes. Fix them.",
        ["The method name has two underscores on each side: <code>__str__</code>.",
         "Read the attribute through self: <code>self.name</code>.",
         "<code>__repr__</code> must <code>return</code> the text, not print it."],
        r'''class Item:
    def __init__(self, name):
        self.name = name

    def _str_(self):
        return f"Item: {name}"

    def __repr__(self):
        print(f"Item({self.name!r})")


pen = Item("pen")
print(pen)
print([pen, Item("ink")])
''',
        "Item: pen\n[Item('pen'), Item('ink')]",
        r'''class Item:
    def __init__(self, name):
        self.name = name

    def __str__(self):
        return f"Item: {self.name}"

    def __repr__(self):
        return f"Item({self.name!r})"


pen = Item("pen")
print(pen)
print([pen, Item("ink")])
''',
        "TypeError: __repr__ returned non-string means the method printed instead of returning."),
      [("Which method does <code>print(obj)</code> call?", ["__str__", "__repr__ only", "__print__", "__init__"], 0, "It falls back to __repr__ if __str__ is missing."),
       ("Which method is used for items inside a printed list?", ["__repr__", "__str__", "__list__", "__init__"], 0, "Containers show the repr of their items."),
       ("What should <code>__str__</code> do?", ["Return a readable string", "Print the object", "Return None", "Change attributes"], 0, "Return, don't print."),
       ("What's a good <code>__repr__</code> for Point(3, 4)?", ["Point(x=3, y=4)", "a point", "3 4", "None"], 0, "It looks like the code that makes it."),
       ("What does <code>repr(\"hi\")</code> return?", ["'hi' with quotes", "hi without quotes", "None", "An error"], 0, "repr adds quotes to strings."),
       ("What does <code>{name!r}</code> do in an f-string?", ["Uses repr(name)", "Reverses name", "Rounds name", "Raises an error"], 0, "Adds quotes for strings."),
       ("What does a class with no __str__ or __repr__ print?", ["Something like <__main__.Item object at 0x...>", "Its attributes", "Nothing", "An error"], 0, "The default repr."),
       ("Does an f-string use __str__ or __repr__ by default?", ["__str__", "__repr__", "Neither", "Both"], 0, "{obj} is str(obj)."),
       ("What does <code>str(obj)</code> call?", ["obj.__str__()", "Always obj.__repr__()", "print(obj)", "obj.__init__()"], 0, "The same method print uses."),
       ("Who is __repr__ mainly for?", ["Developers debugging", "End users", "The database", "The operating system"], 0, "__str__ is for users.")]),
]
