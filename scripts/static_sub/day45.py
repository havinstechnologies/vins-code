from .helpers import S, T, W, F

DAY = 45  # Encapsulation (data hiding)

TOPIC = T(
    "Encapsulation",
    "public, protected (_x) and private (__x) attributes, name mangling, getters and setters, @property, read-only and computed attributes",
    W("Protect a bank balance",
      "Encapsulation keeps an object's data behind its methods, so every change goes through your rules. Here the balance is private and can only change through deposit and withdraw.",
      ["Write <code>BankAccount(owner, pin, balance=0)</code> storing <code>self._pin</code> (protected) and <code>self.__balance</code> (private)",
       "Add a read-only <code>@property balance</code>",
       "<code>deposit(amount)</code> raises <code>ValueError(\"amount must be positive\")</code> for amounts ≤ 0",
       "<code>withdraw(amount, pin)</code> returns <code>\"wrong pin\"</code>, <code>\"insufficient funds\"</code> or <code>\"ok\"</code>",
       "For Riya (pin 1234, 1000): deposit 500, print <code>Balance: 1500</code>, try 200 with pin 1111, 5000 and 200 with the right pin, then print <code>Balance: 1300</code>",
       "Print <code>Can't set balance directly</code> when <code>acc.balance = 999999</code> fails, <code>Error: amount must be positive</code> for a deposit of -5, and <code>Hidden name: True</code> if <code>\"_BankAccount__balance\"</code> is in <code>acc.__dict__</code>"],
      ["Balance: 1500", "Withdraw with 1111: wrong pin", "Withdraw 5000: insufficient funds", "Withdraw 200: ok", "Balance: 1300",
       "Can't set balance directly", "Error: amount must be positive", "Hidden name: True"],
      r'''class BankAccount:
    def __init__(self, owner, pin, balance=0):
        self.owner = owner
        self._pin = pin
        self.__balance = balance

    @property
    def balance(self):
        return self.__balance

    def deposit(self, amount):
        if amount <= 0:
            raise ValueError("amount must be positive")
        self.__balance += amount

    def withdraw(self, amount, pin):
        if pin != self._pin:
            return "wrong pin"
        if amount > self.__balance:
            return "insufficient funds"
        self.__balance -= amount
        return "ok"


acc = BankAccount("Riya", 1234, 1000)
acc.deposit(500)
print("Balance:", acc.balance)
print("Withdraw with 1111:", acc.withdraw(200, 1111))
print("Withdraw 5000:", acc.withdraw(5000, 1234))
print("Withdraw 200:", acc.withdraw(200, 1234))
print("Balance:", acc.balance)
try:
    acc.balance = 999999
except AttributeError:
    print("Can't set balance directly")
try:
    acc.deposit(-5)
except ValueError as e:
    print("Error:", e)
print("Hidden name:", "_BankAccount__balance" in acc.__dict__)
''',
      "A property with no setter is read-only: assigning to it raises AttributeError."),
    F("Fix the thermostat",
      "This program has 3 mistakes. Fix them so it prints exactly the expected output.",
      ["Raise only when the value is outside the range: <code>if not 10 &lt;= value &lt;= 30:</code>.",
       "Store the value in the private attribute <code>self._target</code>; assigning <code>self.target</code> calls the setter again forever.",
       "A property is read without brackets: <code>t.target</code>."],
      r'''class Thermostat:
    def __init__(self, target):
        self.target = target

    @property
    def target(self):
        return self._target

    @target.setter
    def target(self, value):
        if 10 <= value <= 30:
            raise ValueError("out of range")
        self.target = value


t = Thermostat(22)
t.target = 25
print("Target:", t.target)
try:
    t.target = 50
except ValueError as e:
    print("Error:", e)
print("Still:", t.target())
''',
      "Target: 25\nError: out of range\nStill: 25",
      r'''class Thermostat:
    def __init__(self, target):
        self.target = target

    @property
    def target(self):
        return self._target

    @target.setter
    def target(self, value):
        if not 10 <= value <= 30:
            raise ValueError("out of range")
        self._target = value


t = Thermostat(22)
t.target = 25
print("Target:", t.target)
try:
    t.target = 50
except ValueError as e:
    print("Error:", e)
print("Still:", t.target)
''',
      "RecursionError inside a setter means it assigns to its own property instead of the underscore attribute.",
      mistakes=3),
)

QUIZ = [
    ("What is encapsulation?", ["Keeping data inside a class and controlling access through methods", "Copying classes", "Inheriting from two classes", "Deleting attributes"], 0,
     "Data hiding."),
    ("What does one underscore, like <code>_salary</code>, signal?", ["Protected: for internal use, by convention", "Truly private", "A constant", "A syntax error"], 0,
     "Python doesn't enforce it."),
    ("What does Python do with <code>self.__balance</code> in class Account?", ["Renames it to _Account__balance", "Encrypts it", "Deletes it", "Makes it a constant"], 0,
     "Name mangling."),
    ("What does <code>@property</code> let you do?", ["Read a method's result like an attribute", "Make a class private", "Speed up methods", "Create a static method"], 0,
     "obj.area instead of obj.area()."),
    ("What happens when you assign to a property with no setter?", ["AttributeError", "The value changes", "It's silently ignored", "A new attribute is made"], 0,
     "Read-only."),
]

SUBS = [
    S("Public, protected and private",
      W("Choose who can touch the data",
        "Python has no access keywords. A plain name is public, one underscore (_salary) means protected (please don't use it outside the class), and two underscores (__ssn) hide the name with name mangling.",
        ["Write <code>Employee(name, salary, ssn)</code> storing <code>name</code>, <code>_salary</code> and <code>__ssn</code>",
         "<code>masked_ssn()</code> returns <code>XXX-XX-</code> plus the last 4 characters",
         "<code>raise_salary(percent)</code> adds the raise (integer maths) and returns the new salary",
         "For Riya, 50000, \"123-45-6789\" print <code>Name: Riya</code>, <code>New salary: 55000</code> and <code>SSN: XXX-XX-6789</code>",
         "Print <code>Public names: ['name']</code> from <code>vars(e)</code>, then print <code>No direct access to __ssn</code> when reading <code>e.__ssn</code> fails"],
        ["Name: Riya", "New salary: 55000", "SSN: XXX-XX-6789", "Public names: ['name']", "No direct access to __ssn"],
        r'''class Employee:
    def __init__(self, name, salary, ssn):
        self.name = name
        self._salary = salary
        self.__ssn = ssn

    def masked_ssn(self):
        return "XXX-XX-" + self.__ssn[-4:]

    def raise_salary(self, percent):
        self._salary += self._salary * percent // 100
        return self._salary


e = Employee("Riya", 50000, "123-45-6789")
print("Name:", e.name)
print("New salary:", e.raise_salary(10))
print("SSN:", e.masked_ssn())
print("Public names:", [k for k in vars(e) if not k.startswith("_")])
try:
    print(e.__ssn)
except AttributeError:
    print("No direct access to __ssn")
''',
        "Private data is still reachable as e._Employee__ssn; the underscores are a strong hint, not a lock."),
      F("Fix the private marks",
        "Two mistakes. Fix them.",
        ["Read the private attribute through self: <code>self.__marks</code>.",
         "Update the same private attribute: <code>self.__marks = marks</code>, not a new public one."],
        r'''class Student:
    def __init__(self, name, marks):
        self.name = name
        self.__marks = marks

    def get_marks(self):
        return __marks

    def update(self, marks):
        if 0 <= marks <= 100:
            self.marks = marks


s = Student("Rahul", 70)
s.update(85)
print(s.name, s.get_marks())
print("Direct:", s.__marks if hasattr(s, "__marks") else "hidden")
''',
        "Rahul 85\nDirect: hidden",
        r'''class Student:
    def __init__(self, name, marks):
        self.name = name
        self.__marks = marks

    def get_marks(self):
        return self.__marks

    def update(self, marks):
        if 0 <= marks <= 100:
            self.__marks = marks


s = Student("Rahul", 70)
s.update(85)
print(s.name, s.get_marks())
print("Direct:", s.__marks if hasattr(s, "__marks") else "hidden")
''',
        "self.marks = ... quietly makes a second, public attribute; the private one keeps its old value."),
      [("Which name is public?", ["name", "_name", "__name", "None of them"], 0, "No underscore."),
       ("Does Python stop code outside a class from reading <code>_salary</code>?", ["No, it's only a convention", "Yes", "Only in modules", "Only for numbers"], 0, "Protected by agreement."),
       ("What error do you get reading <code>obj.__ssn</code> from outside?", ["AttributeError", "PrivateError", "KeyError", "None, it works"], 0, "The stored name is different."),
       ("Why hide data inside a class?", ["So changes go through methods that check the rules", "To save memory", "To make it faster", "Python requires it"], 0, "Controlled access."),
       ("What does <code>\"123-45-6789\"[-4:]</code> give?", ["6789", "123-", "-678", "45-6"], 0, "The last four characters."),
       ("What does <code>vars(obj)</code> return?", ["A dict of the object's attributes", "A list of methods", "The class", "None"], 0, "Same as obj.__dict__."),
       ("Which name triggers name mangling?", ["__token (two leading underscores)", "_token", "token_", "__token__"], 0, "Dunder names like __init__ are not mangled."),
       ("Is <code>__init__</code> mangled?", ["No, names ending in two underscores aren't", "Yes", "Only in subclasses", "Only once"], 0, "Special methods keep their names."),
       ("Which access level suits an internal helper method?", ["Protected: _helper", "Public: helper", "Global", "Static only"], 0, "Signals not for outside use."),
       ("What's the main benefit of encapsulation?", ["You can change the inside without breaking callers", "Shorter code", "Faster programs", "No need for tests"], 0, "A stable outside view.")]),

    S("Name mangling",
      W("See how private names are stored",
        "Inside class Base, self.__secret is stored as _Base__secret; inside class Child it becomes _Child__secret. That stops a subclass from overwriting its parent's private data by accident.",
        ["Write <code>Base</code> whose <code>__init__</code> sets <code>self.__secret = \"base\"</code> and <code>self._shared = \"shared\"</code>, with <code>base_secret()</code> returning <code>self.__secret</code>",
         "Write <code>Child(Base)</code> that calls <code>super().__init__()</code>, sets its own <code>self.__secret = \"child\"</code> and has <code>child_secret()</code>",
         "Print <code>Base sees: base</code> and <code>Child sees: child</code>",
         "Print <code>Stored as: ['_Base__secret', '_Child__secret']</code> (sorted attribute names containing secret)",
         "Print <code>Mangled read: base</code> with <code>c._Base__secret</code> and <code>Protected: shared</code>"],
        ["Base sees: base", "Child sees: child", "Stored as: ['_Base__secret', '_Child__secret']", "Mangled read: base", "Protected: shared"],
        r'''class Base:
    def __init__(self):
        self.__secret = "base"
        self._shared = "shared"

    def base_secret(self):
        return self.__secret


class Child(Base):
    def __init__(self):
        super().__init__()
        self.__secret = "child"

    def child_secret(self):
        return self.__secret


c = Child()
print("Base sees:", c.base_secret())
print("Child sees:", c.child_secret())
print("Stored as:", sorted(k for k in vars(c) if "secret" in k))
print("Mangled read:", c._Base__secret)
print("Protected:", c._shared)
''',
        "Two classes, two different stored names, so neither overwrites the other's secret."),
      F("Fix the loud counter",
        "One mistake. Fix it.",
        ["LoudCounter can't see Counter's <code>__count</code> (it's stored as <code>_Counter__count</code>). Use a protected name, <code>_count</code>, in both classes."],
        r'''class Counter:
    def __init__(self):
        self.__count = 0

    def increment(self):
        self.__count += 1


class LoudCounter(Counter):
    def increment(self):
        super().increment()
        print("Count is now", self.__count)


c = LoudCounter()
c.increment()
c.increment()
''',
        "Count is now 1\nCount is now 2",
        r'''class Counter:
    def __init__(self):
        self._count = 0

    def increment(self):
        self._count += 1


class LoudCounter(Counter):
    def increment(self):
        super().increment()
        print("Count is now", self._count)


c = LoudCounter()
c.increment()
c.increment()
''',
        "AttributeError: 'LoudCounter' object has no attribute '_LoudCounter__count' is name mangling at work.",
        mistakes=1),
      [("Inside <code>class Shop</code>, how is <code>self.__total</code> stored?", ["_Shop__total", "__total", "Shop.total", "_total"], 0, "_ClassName + name."),
       ("Why does Python mangle double-underscore names?", ["So subclasses don't clash with them by accident", "To encrypt them", "To speed them up", "To make them constants"], 0, "Avoids name clashes."),
       ("Can a subclass read its parent's <code>__x</code> as <code>self.__x</code>?", ["No, it looks for its own mangled name", "Yes", "Only in __init__", "Only with super()"], 0, "Use _x to share."),
       ("Which name should a parent use for data its subclasses need?", ["_x (protected)", "__x (private)", "x__", "__x__"], 0, "Shared by convention."),
       ("Is name mangling real security?", ["No, the data can still be reached", "Yes, fully hidden", "Yes, encrypted", "Only for strings"], 0, "obj._Class__x works."),
       ("What does <code>sorted(k for k in vars(c) if \"secret\" in k)</code> return?", ["The attribute names containing secret, sorted", "The values", "A dict", "A set"], 0, "Names are the keys."),
       ("Is <code>__name__</code> (underscores on both sides) mangled?", ["No", "Yes", "Only in classes", "Only in modules"], 0, "Special names are left alone."),
       ("What does <code>hasattr(obj, \"__x\")</code> return for a mangled attribute?", ["False", "True", "An error", "None"], 0, "The stored name differs."),
       ("Does mangling happen outside a class body?", ["No, only inside class definitions", "Yes, everywhere", "Only in functions", "Only in modules"], 0, "It's done when the class is compiled."),
       ("Which one-liner reads Base's private secret from outside?", ["c._Base__secret", "c.__secret", "c.secret", "Base.secret"], 0, "Possible, but avoid it.")]),

    S("Getters and setters",
      W("Guard data with methods",
        "A getter returns a private value; a setter checks a new value before storing it. The constructor can call the setter too, so the same rule applies from the start.",
        ["Write <code>Product(name, price)</code> that stores <code>_name</code> and sets the price through <code>set_price</code>",
         "<code>set_price</code> raises <code>ValueError(\"price can't be negative\")</code> for negative prices and stores <code>round(price, 2)</code>",
         "<code>get_price()</code> returns the price; <code>get_name()</code> returns the name in title case",
         "For <code>Product(\"steel bottle\", 349.999)</code> print <code>Steel Bottle 350.0</code>, then set 299 and print <code>New price: 299</code>",
         "Try -10, print <code>Error: price can't be negative</code> and then <code>Unchanged: 299</code>"],
        ["Steel Bottle 350.0", "New price: 299", "Error: price can't be negative", "Unchanged: 299"],
        r'''class Product:
    def __init__(self, name, price):
        self._name = name
        self._price = 0
        self.set_price(price)

    def get_price(self):
        return self._price

    def set_price(self, price):
        if price < 0:
            raise ValueError("price can't be negative")
        self._price = round(price, 2)

    def get_name(self):
        return self._name.title()


p = Product("steel bottle", 349.999)
print(p.get_name(), p.get_price())
p.set_price(299)
print("New price:", p.get_price())
try:
    p.set_price(-10)
except ValueError as e:
    print("Error:", e)
print("Unchanged:", p.get_price())
''',
        "Raising before storing means a bad value never replaces the good one."),
      F("Fix the temperature setter",
        "Two mistakes. Fix them.",
        ["Call the setter: <code>t.set_celsius(100)</code>; assigning replaces the method.",
         "After reporting a bad value, <code>return</code> so it isn't stored."],
        r'''class Temperature:
    def __init__(self):
        self._celsius = 0

    def get_celsius(self):
        return self._celsius

    def set_celsius(self, value):
        if value < -273.15:
            print("too cold")
        self._celsius = value

    def get_fahrenheit(self):
        return self._celsius * 9 / 5 + 32


t = Temperature()
t.set_celsius = 100
print(t.get_celsius(), t.get_fahrenheit())
t.set_celsius(-500)
print(t.get_celsius())
''',
        "100 212.0\ntoo cold\n100",
        r'''class Temperature:
    def __init__(self):
        self._celsius = 0

    def get_celsius(self):
        return self._celsius

    def set_celsius(self, value):
        if value < -273.15:
            print("too cold")
            return
        self._celsius = value

    def get_fahrenheit(self):
        return self._celsius * 9 / 5 + 32


t = Temperature()
t.set_celsius(100)
print(t.get_celsius(), t.get_fahrenheit())
t.set_celsius(-500)
print(t.get_celsius())
''',
        "obj.method = value replaces the method on that object; call it with brackets instead."),
      [("What does a getter do?", ["Returns a (usually private) value", "Deletes a value", "Changes a value", "Creates a class"], 0, "get_price()."),
       ("What does a setter usually do before storing?", ["Checks the new value", "Prints it", "Deletes the old object", "Nothing"], 0, "Validation."),
       ("Why call the setter from <code>__init__</code>?", ["So the starting value is checked too", "It's required", "It's faster", "To print it"], 0, "One rule, used everywhere."),
       ("What does <code>round(349.999, 2)</code> give?", ["350.0", "349.99", "349.999", "350"], 0, "Rounded to 2 places."),
       ("What does <code>t.set_celsius = 100</code> do?", ["Replaces the method with the number 100 on t", "Calls the setter", "Raises an error", "Nothing"], 0, "Then t.set_celsius(...) fails."),
       ("What's the Pythonic alternative to get_x/set_x methods?", ["@property with a setter", "Global variables", "Static methods", "Public attributes only"], 0, "Same rules, attribute syntax."),
       ("Which should a setter raise for a bad value?", ["ValueError", "SyntaxError", "ImportError", "StopIteration"], 0, "Right type, bad value."),
       ("What does <code>\"steel bottle\".title()</code> return?", ["Steel Bottle", "STEEL BOTTLE", "Steel bottle", "steel Bottle"], 0, "Each word capitalised."),
       ("If set_price raises, is the old price kept?", ["Yes, the assignment never runs", "No, it becomes 0", "No, it becomes None", "It's deleted"], 0, "Raise before storing."),
       ("Why not let callers write <code>p._price = -10</code>?", ["It skips the validation", "It's a syntax error", "It's faster", "Python forbids it"], 0, "The underscore says hands off.")]),

    S("Properties with @property",
      W("Validate with a property",
        "@property turns a method into something you read like an attribute; @x.setter runs when you assign to it. Callers write r.width = 10 and your check still runs, even inside __init__.",
        ["Write <code>Rectangle(width, height)</code> whose <code>width</code> is a property stored in <code>_width</code>",
         "The width setter raises <code>ValueError(\"width must be positive\")</code> for values ≤ 0",
         "Add a read-only <code>area</code> property",
         "Print <code>Area: 20</code> for 4×5, set width to 10 and print <code>New area: 50</code>",
         "Print <code>Error: width must be positive</code> when setting 0 and <code>Constructor error: width must be positive</code> for <code>Rectangle(-1, 2)</code>"],
        ["Area: 20", "New area: 50", "Error: width must be positive", "Constructor error: width must be positive"],
        r'''class Rectangle:
    def __init__(self, width, height):
        self.width = width
        self.height = height

    @property
    def width(self):
        return self._width

    @width.setter
    def width(self, value):
        if value <= 0:
            raise ValueError("width must be positive")
        self._width = value

    @property
    def area(self):
        return self.width * self.height


r = Rectangle(4, 5)
print("Area:", r.area)
r.width = 10
print("New area:", r.area)
try:
    r.width = 0
except ValueError as e:
    print("Error:", e)
try:
    Rectangle(-1, 2)
except ValueError as e:
    print("Constructor error:", e)
''',
        "self.width = width in __init__ goes through the setter, so even new objects are checked."),
      F("Fix the user properties",
        "Two mistakes. Fix them.",
        ["Read a property without brackets: <code>u.full_name</code>.",
         "Make <code>email</code> a property with <code>@property</code> so it reads like an attribute."],
        r'''class User:
    def __init__(self, first, last):
        self.first = first
        self.last = last

    @property
    def full_name(self):
        return f"{self.first} {self.last}"

    @full_name.setter
    def full_name(self, value):
        self.first, self.last = value.split(" ")

    def email(self):
        return f"{self.first}.{self.last}@vinscode.site".lower()


u = User("Riya", "Sharma")
print(u.full_name())
u.full_name = "Asha Rao"
print(u.first)
print(u.email)
''',
        "Riya Sharma\nAsha\nasha.rao@vinscode.site",
        r'''class User:
    def __init__(self, first, last):
        self.first = first
        self.last = last

    @property
    def full_name(self):
        return f"{self.first} {self.last}"

    @full_name.setter
    def full_name(self, value):
        self.first, self.last = value.split(" ")

    @property
    def email(self):
        return f"{self.first}.{self.last}@vinscode.site".lower()


u = User("Riya", "Sharma")
print(u.full_name)
u.full_name = "Asha Rao"
print(u.first)
print(u.email)
''',
        "TypeError: 'str' object is not callable means a property was called with brackets."),
      [("How do you read a property called area?", ["obj.area", "obj.area()", "obj.get_area", "area(obj)"], 0, "No brackets."),
       ("Which decorator adds a setter for property <code>width</code>?", ["@width.setter", "@setter", "@property.setter", "@width.set"], 0, "Named after the property."),
       ("Where should a property store its value?", ["In an underscore attribute like _width", "In the property's own name", "In a global", "Nowhere"], 0, "Same name means endless recursion."),
       ("Does <code>self.width = width</code> in __init__ use the setter?", ["Yes", "No", "Only once", "Only for numbers"], 0, "Validation from the start."),
       ("What's a computed property?", ["One whose value is calculated, like area", "A stored constant", "A class attribute", "A static method"], 0, "Always up to date."),
       ("What does assigning to a property with no setter raise?", ["AttributeError", "ValueError", "TypeError", "Nothing"], 0, "It's read-only."),
       ("Why use properties instead of get_/set_ methods?", ["Callers use plain attribute syntax but rules still run", "They're required", "They're faster to type only", "They hide the class"], 0, "Pythonic."),
       ("What does <code>\"Asha Rao\".split(\" \")</code> return?", ["['Asha', 'Rao']", "('Asha', 'Rao')", "Asha", "An error"], 0, "A list of parts."),
       ("Can you start with a public attribute and switch to a property later?", ["Yes, callers don't need to change", "No", "Only before release", "Only with inheritance"], 0, "Same syntax outside."),
       ("Which also makes a property deletable?", ["@x.deleter", "@x.remove", "del property", "@delete"], 0, "Rarely needed.")]),

    S("Read-only and computed attributes",
      W("Expose data safely",
        "A property without a setter is read-only. Computed properties (diameter, area) are worked out from the stored data every time, so they can never get out of date.",
        ["Write <code>Circle(radius)</code> with <code>PI = 3.14</code>, storing <code>_radius</code>",
         "Add read-only properties <code>radius</code>, <code>diameter</code> and <code>area</code> (rounded to 2 places)",
         "Add <code>grow(by)</code> that increases the radius",
         "For radius 3 print <code>Diameter: 6</code> and <code>Area: 28.26</code>; after <code>grow(2)</code> print <code>After grow: 5 10 78.5</code>",
         "Print <code>radius is read-only</code> when <code>c.radius = 100</code> raises AttributeError"],
        ["Diameter: 6", "Area: 28.26", "After grow: 5 10 78.5", "radius is read-only"],
        r'''class Circle:
    PI = 3.14

    def __init__(self, radius):
        self._radius = radius

    @property
    def radius(self):
        return self._radius

    @property
    def diameter(self):
        return self._radius * 2

    @property
    def area(self):
        return round(Circle.PI * self._radius ** 2, 2)

    def grow(self, by):
        self._radius += by


c = Circle(3)
print("Diameter:", c.diameter)
print("Area:", c.area)
c.grow(2)
print("After grow:", c.radius, c.diameter, c.area)
try:
    c.radius = 100
except AttributeError:
    print("radius is read-only")
''',
        "Store as little as possible and compute the rest; then nothing can disagree."),
      F("Fix the order totals",
        "Two mistakes. Fix them.",
        ["<code>subtotal</code> is a property: use <code>self.subtotal</code> without brackets.",
         "<code>total</code> is computed and read-only; delete the line that assigns to it."],
        r'''class Order:
    TAX = 0.18

    def __init__(self, items):
        self._items = items

    @property
    def subtotal(self):
        return sum(self._items.values())

    @property
    def tax(self):
        return round(self.subtotal() * Order.TAX)

    @property
    def total(self):
        return self.subtotal + self.tax


o = Order({"pen": 100, "bag": 900})
print("Subtotal:", o.subtotal)
print("Tax:", o.tax)
o.total = 2000
print("Total:", o.total)
''',
        "Subtotal: 1000\nTax: 180\nTotal: 1180",
        r'''class Order:
    TAX = 0.18

    def __init__(self, items):
        self._items = items

    @property
    def subtotal(self):
        return sum(self._items.values())

    @property
    def tax(self):
        return round(self.subtotal * Order.TAX)

    @property
    def total(self):
        return self.subtotal + self.tax


o = Order({"pen": 100, "bag": 900})
print("Subtotal:", o.subtotal)
print("Tax:", o.tax)
print("Total:", o.total)
''',
        "TypeError: 'int' object is not callable means a property was called like a method."),
      [("How do you make an attribute read-only?", ["A @property with no setter", "Name it in capitals", "Put it in __init__", "Use a global"], 0, "Assignment then fails."),
       ("What's the benefit of a computed property like diameter?", ["It's always consistent with the stored data", "It uses less CPU", "It's private", "It's cached forever"], 0, "Never stale."),
       ("What does <code>3 ** 2</code> give?", ["9", "6", "5", "1"], 0, "Power."),
       ("Can methods inside the class still change <code>_radius</code>?", ["Yes, e.g. grow()", "No", "Only __init__", "Only with super()"], 0, "Read-only from outside."),
       ("Which error does <code>c.radius = 100</code> raise?", ["AttributeError", "ValueError", "TypeError", "KeyError"], 0, "No setter."),
       ("Why might you cache an expensive computed property?", ["To avoid recalculating it every time", "To make it writable", "To hide it", "It's required"], 0, "functools.cached_property."),
       ("What does <code>sum(d.values())</code> add?", ["The dict's values", "The keys", "The pairs", "Nothing"], 0, "values() gives the numbers."),
       ("Is <code>Circle.PI</code> a property?", ["No, a class attribute", "Yes", "A method", "A module"], 0, "Shared constant."),
       ("What's printed for <code>print(o.total)</code> if total is a property?", ["Its computed value", "bound method", "None", "An error"], 0, "Properties run automatically."),
       ("Which statement about encapsulation is true?", ["Callers use the object's methods and properties, not its internals", "All data must be public", "Private data can never be read", "Properties slow everything down"], 0, "A clear outside view.")]),
]
