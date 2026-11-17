from .helpers import S, T, W, F

DAY = 46  # Polymorphism

TOPIC = T(
    "Polymorphism",
    "one interface with many implementations, duck typing, overriding, operator overloading, polymorphic functions, container special methods",
    W("Pay in different ways",
      "Polymorphism means one interface, many implementations. Every payment class has a pay(amount) method, so checkout() can take any of them without asking which kind it got.",
      ["Write <code>UPI(vpa)</code>, <code>Card(last4)</code> and <code>Wallet(balance)</code>; each <code>pay(amount)</code> returns <code>(message, fee)</code>",
       "UPI: <code>Paid 1500 via UPI (riya@okbank)</code>, fee 0. Card: <code>Paid 1500 by card ending 4242</code>, fee 2% rounded",
       "Wallet: <code>Wallet balance too low</code> (fee 0) when it can't pay, otherwise takes the money and returns <code>Paid 1500 from wallet, 500 left</code>",
       "Write <code>checkout(method, amount)</code> that prints the message and returns the fee",
       "Check out 1500 with UPI, Card, <code>Wallet(1000)</code> and <code>Wallet(2000)</code>, then print <code>Fees: [0, 30, 0, 0]</code>"],
      ["Paid 1500 via UPI (riya@okbank)", "Paid 1500 by card ending 4242", "Wallet balance too low", "Paid 1500 from wallet, 500 left", "Fees: [0, 30, 0, 0]"],
      r'''class UPI:
    def __init__(self, vpa):
        self.vpa = vpa

    def pay(self, amount):
        return f"Paid {amount} via UPI ({self.vpa})", 0


class Card:
    def __init__(self, last4):
        self.last4 = last4

    def pay(self, amount):
        return f"Paid {amount} by card ending {self.last4}", round(amount * 0.02)


class Wallet:
    def __init__(self, balance):
        self.balance = balance

    def pay(self, amount):
        if amount > self.balance:
            return "Wallet balance too low", 0
        self.balance -= amount
        return f"Paid {amount} from wallet, {self.balance} left", 0


def checkout(method, amount):
    message, fee = method.pay(amount)
    print(message)
    return fee


fees = [checkout(m, 1500) for m in [UPI("riya@okbank"), Card("4242"), Wallet(1000), Wallet(2000)]]
print("Fees:", fees)
''',
      "Adding a new payment type means writing one class; checkout() doesn't change at all."),
    F("Fix the shapes",
      "This program has 3 mistakes. Fix them so it prints exactly the expected output.",
      ["Circle must use the same method name as the others: <code>area</code>.",
       "Read the attribute through self: <code>self.height</code>.",
       "Compare the areas, not the methods: <code>key=lambda s: s.area()</code>."],
      r'''class Shape:
    def area(self):
        raise NotImplementedError


class Square(Shape):
    def __init__(self, side):
        self.side = side

    def area(self):
        return self.side ** 2


class Circle(Shape):
    def __init__(self, r):
        self.r = r

    def Area(self):
        return round(3.14 * self.r ** 2, 1)


class Triangle(Shape):
    def __init__(self, base, height):
        self.base = base
        self.height = height

    def area(self):
        return 0.5 * self.base * height


shapes = [Square(4), Circle(2), Triangle(6, 3)]
for s in shapes:
    print(type(s).__name__, s.area())
print("Biggest:", type(max(shapes, key=lambda s: s.area)).__name__)
''',
      "Square 16\nCircle 12.6\nTriangle 9.0\nBiggest: Square",
      r'''class Shape:
    def area(self):
        raise NotImplementedError


class Square(Shape):
    def __init__(self, side):
        self.side = side

    def area(self):
        return self.side ** 2


class Circle(Shape):
    def __init__(self, r):
        self.r = r

    def area(self):
        return round(3.14 * self.r ** 2, 1)


class Triangle(Shape):
    def __init__(self, base, height):
        self.base = base
        self.height = height

    def area(self):
        return 0.5 * self.base * self.height


shapes = [Square(4), Circle(2), Triangle(6, 3)]
for s in shapes:
    print(type(s).__name__, s.area())
print("Biggest:", type(max(shapes, key=lambda s: s.area())).__name__)
''',
      "NotImplementedError from Shape.area means a subclass didn't override the method, often because of a typo.",
      mistakes=3),
)

QUIZ = [
    ("What does polymorphism mean?", ["One interface, different implementations", "One class, one object", "Copying a class", "Hiding data"], 0,
     "Same method name, different behaviour."),
    ("What is duck typing?", ["Using any object that has the needed methods, whatever its class", "Checking the exact class first", "A kind of inheritance", "A Python module"], 0,
     "If it quacks like a duck..."),
    ("Which method makes <code>a + b</code> work for your objects?", ["__add__", "__plus__", "__sum__", "__and__"], 0,
     "Operator overloading."),
    ("Why is <code>len()</code> polymorphic?", ["It works on strings, lists, dicts and any object with __len__", "It only works on lists", "It changes the object", "It's a method"], 0,
     "Each type answers in its own way."),
    ("What does polymorphism save you from?", ["Long if/elif chains that check types", "Writing classes", "Using functions", "Testing"], 0,
     "Each object knows its own behaviour."),
]

SUBS = [
    S("Duck typing",
      W("If it can speak, let it speak",
        "Python doesn't care what class an object is, only whether it has the method you call. Unrelated classes can be used the same way if they share a method name. hasattr() checks first.",
        ["Write <code>Duck</code>, <code>Robot</code> and <code>Person(name)</code>, each with <code>speak()</code> returning <code>Quack</code>, <code>Beep boop</code> and <code>Hello, I'm Riya</code>; they share no parent",
         "Write an empty <code>Rock</code> class",
         "Write <code>make_it_speak(thing)</code>: call <code>speak()</code> if the object has it, otherwise return <code>A Rock can't speak</code> (using the class name)",
         "Print the result for a Duck, a Robot, Person(\"Riya\") and a Rock"],
        ["Quack", "Beep boop", "Hello, I'm Riya", "A Rock can't speak"],
        r'''class Duck:
    def speak(self):
        return "Quack"


class Robot:
    def speak(self):
        return "Beep boop"


class Person:
    def __init__(self, name):
        self.name = name

    def speak(self):
        return f"Hello, I'm {self.name}"


class Rock:
    pass


def make_it_speak(thing):
    if hasattr(thing, "speak"):
        return thing.speak()
    return f"A {type(thing).__name__} can't speak"


for thing in [Duck(), Robot(), Person("Riya"), Rock()]:
    print(make_it_speak(thing))
''',
        "Many Python tools work this way: anything with read() can be used like a file."),
      F("Fix the file readers",
        "Two mistakes. Fix them.",
        ["FakeFile's method needs <code>self</code>: <code>def read(self)</code>.",
         "Call the method: <code>source.read().split()</code>."],
        r'''class TextFile:
    def __init__(self, text):
        self.text = text

    def read(self):
        return self.text


class FakeFile:
    def read():
        return "fake data"


def word_count(source):
    return len(source.read.split())


print(word_count(TextFile("one two three")))
print(word_count(FakeFile()))
''',
        "3\n2",
        r'''class TextFile:
    def __init__(self, text):
        self.text = text

    def read(self):
        return self.text


class FakeFile:
    def read(self):
        return "fake data"


def word_count(source):
    return len(source.read().split())


print(word_count(TextFile("one two three")))
print(word_count(FakeFile()))
''',
        "word_count never checks the class: any object with read() works, which makes testing easy."),
      [("What does duck typing care about?", ["What an object can do", "What class it is", "Its memory address", "Its name"], 0, "Behaviour over type."),
       ("Do classes need a common parent to be used interchangeably?", ["No, matching method names is enough", "Yes, always", "Only with ABC", "Only for strings"], 0, "That's duck typing."),
       ("What does <code>hasattr(x, \"speak\")</code> check?", ["Whether x has something called speak", "Whether speak returns True", "Whether x is a Duck", "Whether speak is private"], 0, "Then you can call it."),
       ("What's the EAFP style?", ["Try the call and handle AttributeError if it fails", "Always check the type first", "Never handle errors", "Use globals"], 0, "Easier to ask forgiveness than permission."),
       ("Why are fake objects handy in tests?", ["They can stand in for real ones if they have the same methods", "They're faster to import", "Python requires them", "They avoid classes"], 0, "e.g. a FakeFile."),
       ("What error does calling a missing method raise?", ["AttributeError", "TypeError", "NameError", "KeyError"], 0, "No such attribute."),
       ("Which built-in works with any object that has <code>__len__</code>?", ["len()", "sum()", "print()", "abs()"], 0, "Duck typing in the language."),
       ("What does <code>len(\"one two three\".split())</code> give?", ["3", "13", "1", "2"], 0, "Three words."),
       ("Is <code>for x in obj</code> duck typed?", ["Yes, it works for any iterable", "No, only lists", "Only tuples", "Only dicts"], 0, "Anything with __iter__."),
       ("Which is less flexible than duck typing?", ["if type(x) == Duck:", "x.speak()", "hasattr(x, \"speak\")", "try: x.speak()"], 0, "It rejects other speakers.")]),

    S("Polymorphism with inheritance",
      W("Same call, different results",
        "Child classes override a method from the parent. A loop calls the same method on every object and each one runs its own version; shared code like payslip() lives once in the parent.",
        ["Write <code>Employee(name)</code> with <code>pay()</code> returning 0 and <code>payslip()</code> returning <code>Riya: 60000</code> (using <code>self.pay()</code>)",
         "<code>Salaried(name, monthly)</code>: pay is the monthly amount",
         "<code>Hourly(name, hours, rate)</code>: hours × rate, plus half the rate for every hour over 160 (integer maths)",
         "<code>Intern</code>: pay is 10000",
         "Print payslips for Riya (60000), Rahul (170 hours at 300) and Asha, then <code>Payroll: 122500</code>"],
        ["Riya: 60000", "Rahul: 52500", "Asha: 10000", "Payroll: 122500"],
        r'''class Employee:
    def __init__(self, name):
        self.name = name

    def pay(self):
        return 0

    def payslip(self):
        return f"{self.name}: {self.pay()}"


class Salaried(Employee):
    def __init__(self, name, monthly):
        super().__init__(name)
        self.monthly = monthly

    def pay(self):
        return self.monthly


class Hourly(Employee):
    def __init__(self, name, hours, rate):
        super().__init__(name)
        self.hours = hours
        self.rate = rate

    def pay(self):
        extra = max(0, self.hours - 160) * self.rate // 2
        return self.hours * self.rate + extra


class Intern(Employee):
    def pay(self):
        return 10000


staff = [Salaried("Riya", 60000), Hourly("Rahul", 170, 300), Intern("Asha")]
for person in staff:
    print(person.payslip())
print("Payroll:", sum(p.pay() for p in staff))
''',
        "payslip() is written once but prints different pay, because self.pay() runs the child's version."),
      F("Fix the animal sounds",
        "Two mistakes. Fix them.",
        ["Call the method so the child's version runs: <code>self.sound()</code>.",
         "<code>sound</code> must return the text, not print it."],
        r'''class Animal:
    def __init__(self, name):
        self.name = name

    def sound(self):
        return "..."

    def speak(self):
        return f"{self.name} says {self.sound}"


class Cow(Animal):
    def sound(self):
        return "Moo"


class Cat(Animal):
    def sound(self):
        print("Meow")


for a in [Cow("Gauri"), Cat("Tom"), Animal("Fish")]:
    print(a.speak())
''',
        "Gauri says Moo\nTom says Meow\nFish says ...",
        r'''class Animal:
    def __init__(self, name):
        self.name = name

    def sound(self):
        return "..."

    def speak(self):
        return f"{self.name} says {self.sound()}"


class Cow(Animal):
    def sound(self):
        return "Moo"


class Cat(Animal):
    def sound(self):
        return "Meow"


for a in [Cow("Gauri"), Cat("Tom"), Animal("Fish")]:
    print(a.speak())
''',
        "says None means the method printed instead of returning."),
      [("In the parent's <code>payslip()</code>, which <code>pay()</code> does <code>self.pay()</code> run?", ["The object's own class version", "Always the parent's", "The first child's", "None"], 0, "Late binding."),
       ("What's the benefit of a shared <code>payslip()</code> in the parent?", ["Written once, works for every kind of employee", "It's faster", "It hides pay", "It's required"], 0, "No repetition."),
       ("What does <code>max(0, hours - 160)</code> guard against?", ["Negative overtime", "Large numbers", "Strings", "Division by zero"], 0, "No overtime under 160 hours."),
       ("Which loop shows polymorphism?", ["for p in staff: print(p.payslip())", "for i in range(3): print(i)", "while True: pass", "if x: y"], 0, "Same call, different objects."),
       ("If Intern doesn't override <code>payslip</code>, what runs?", ["Employee's payslip", "An error", "Nothing", "Salaried's payslip"], 0, "Inherited."),
       ("What does printing a method without calling it show?", ["Something like bound method ...", "Its result", "None", "An error"], 0, "Add brackets."),
       ("What does a method with no return give back?", ["None", "0", "\"\"", "self"], 0, "Shows up as says None."),
       ("Why not use <code>if type(p) == Hourly:</code> in a payroll function?", ["Every new type would need another branch", "It's a syntax error", "type() is slow", "It's required"], 0, "Let objects decide."),
       ("Which principle says code should be open for extension but closed for modification?", ["Open/closed principle", "DRY", "KISS", "YAGNI"], 0, "Add classes, not if branches."),
       ("What does <code>sum(p.pay() for p in staff)</code> rely on?", ["Every object having pay()", "All objects being Salaried", "A list of numbers", "Sorting"], 0, "A common interface.")]),

    S("Operator overloading",
      W("Teach operators about your class",
        "Special methods let +, -, *, == and abs() work on your objects: a + b calls a.__add__(b). Return a new object instead of changing the old ones, just like numbers do.",
        ["Write <code>Vector(x, y)</code> with <code>__repr__</code> returning <code>Vector(2, 3)</code>",
         "Add <code>__add__</code>, <code>__sub__</code> and <code>__mul__</code> (by a number), each returning a new Vector",
         "Add <code>__eq__</code> and <code>__abs__</code> (the length, <code>(x² + y²) ** 0.5</code>)",
         "For a = (2, 3) and b = (1, 1), print <code>a + b = Vector(3, 4)</code>, <code>a - b = Vector(1, 2)</code> and <code>a * 3 = Vector(6, 9)</code>",
         "Print <code>Length: 5.0</code> for (3, 4), <code>Equal: True</code> for <code>a + b == Vector(3, 4)</code> and <code>Sum: Vector(3, 9)</code> with <code>sum([a, b, Vector(0, 5)], Vector(0, 0))</code>"],
        ["a + b = Vector(3, 4)", "a - b = Vector(1, 2)", "a * 3 = Vector(6, 9)", "Length: 5.0", "Equal: True", "Sum: Vector(3, 9)"],
        r'''class Vector:
    def __init__(self, x, y):
        self.x = x
        self.y = y

    def __add__(self, other):
        return Vector(self.x + other.x, self.y + other.y)

    def __sub__(self, other):
        return Vector(self.x - other.x, self.y - other.y)

    def __mul__(self, k):
        return Vector(self.x * k, self.y * k)

    def __eq__(self, other):
        return (self.x, self.y) == (other.x, other.y)

    def __abs__(self):
        return (self.x ** 2 + self.y ** 2) ** 0.5

    def __repr__(self):
        return f"Vector({self.x}, {self.y})"


a = Vector(2, 3)
b = Vector(1, 1)
print("a + b =", a + b)
print("a - b =", a - b)
print("a * 3 =", a * 3)
print("Length:", abs(Vector(3, 4)))
print("Equal:", a + b == Vector(3, 4))
print("Sum:", sum([a, b, Vector(0, 5)], Vector(0, 0)))
''',
        "sum() starts from 0 unless you give a start value, and 0 + Vector doesn't work, so pass Vector(0, 0)."),
      F("Fix the money maths",
        "Two mistakes. Fix them.",
        ["<code>__add__</code> must return a new <code>Money</code>, so the result can be added again and printed as money.",
         "Compare amounts on both sides: <code>self.amount &gt; other.amount</code>."],
        r'''class Money:
    def __init__(self, amount):
        self.amount = amount

    def __add__(self, other):
        return self.amount + other.amount

    def __gt__(self, other):
        return self.amount > other

    def __str__(self):
        return f"Rs {self.amount}"


total = Money(250) + Money(100)
print("Total:", total)
print("Bigger:", Money(500) > Money(300))
print("Trip:", Money(100) + Money(200) + Money(300))
''',
        "Total: Rs 350\nBigger: True\nTrip: Rs 600",
        r'''class Money:
    def __init__(self, amount):
        self.amount = amount

    def __add__(self, other):
        return Money(self.amount + other.amount)

    def __gt__(self, other):
        return self.amount > other.amount

    def __str__(self):
        return f"Rs {self.amount}"


total = Money(250) + Money(100)
print("Total:", total)
print("Bigger:", Money(500) > Money(300))
print("Trip:", Money(100) + Money(200) + Money(300))
''',
        "An operator that returns a plain number loses the class, so the next + fails."),
      [("What does <code>a + b</code> call?", ["a.__add__(b)", "b.__add__(a)", "add(a, b)", "a.plus(b)"], 0, "Operator overloading."),
       ("Which method handles <code>a * 3</code>?", ["__mul__", "__times__", "__pow__", "__star__"], 0, "Multiply."),
       ("Which method does <code>abs(v)</code> call?", ["__abs__", "__len__", "__size__", "__neg__"], 0, "Absolute value."),
       ("Should <code>__add__</code> change self?", ["No, return a new object", "Yes", "Only for lists", "Only if equal"], 0, "Like numbers."),
       ("Which method handles <code>a &gt; b</code>?", ["__gt__", "__lt__", "__ge__", "__cmp__"], 0, "Greater than."),
       ("What does <code>3 * v</code> need when v is a Vector?", ["__rmul__ on Vector", "__mul__ only", "Nothing", "__imul__"], 0, "Reflected operator."),
       ("Which method handles <code>a += b</code> in place?", ["__iadd__ (falls back to __add__)", "__add__ only", "__plus__", "__set__"], 0, "In-place add."),
       ("What does <code>(3**2 + 4**2) ** 0.5</code> give?", ["5.0", "7", "25", "12.5"], 0, "Pythagoras."),
       ("Why pass a start value to <code>sum()</code> for Vectors?", ["sum starts from 0, and 0 + Vector fails", "It's faster", "To sort them", "It's optional"], 0, "Start from Vector(0, 0)."),
       ("When is operator overloading a bad idea?", ["When the operator's meaning would surprise readers", "Always", "For numbers", "For equality"], 0, "Keep it natural.")]),

    S("Polymorphic functions",
      W("One function, many types",
        "Built-ins like len() and + already work on many types. Your own function can handle several types too, using isinstance() to pick the right behaviour. Check bool before int, because bool is a kind of int.",
        ["Write <code>describe(value)</code> returning <code>bool True</code>, <code>number 42</code>, <code>text of 6 letters</code>, <code>list of 3 items</code>, <code>tuple of 2 items</code>, <code>dict with keys ['a', 'b']</code> or <code>something else: NoneType</code>",
         "Print it for <code>42, 3.5, True, \"Python\", [1, 2, 3], (4, 5), {\"b\": 1, \"a\": 2}, None</code>",
         "Print <code>len works on: [3, 2, 1, 4]</code> for <code>\"abc\"</code>, <code>[1, 2]</code>, <code>{\"k\": 1}</code> and <code>(1, 2, 3, 4)</code>",
         "Print <code>+ works on: 5 abcd [1, 2]</code>"],
        ["number 42", "number 3.5", "bool True", "text of 6 letters", "list of 3 items", "tuple of 2 items", "dict with keys ['a', 'b']",
         "something else: NoneType", "len works on: [3, 2, 1, 4]", "+ works on: 5 abcd [1, 2]"],
        r'''def describe(value):
    if isinstance(value, bool):
        return f"bool {value}"
    if isinstance(value, (int, float)):
        return f"number {value}"
    if isinstance(value, str):
        return f"text of {len(value)} letters"
    if isinstance(value, (list, tuple)):
        return f"{type(value).__name__} of {len(value)} items"
    if isinstance(value, dict):
        return f"dict with keys {sorted(value)}"
    return f"something else: {type(value).__name__}"


for v in [42, 3.5, True, "Python", [1, 2, 3], (4, 5), {"b": 1, "a": 2}, None]:
    print(describe(v))
print("len works on:", [len(x) for x in ["abc", [1, 2], {"k": 1}, (1, 2, 3, 4)]])
print("+ works on:", 2 + 3, "ab" + "cd", [1] + [2])
''',
        "isinstance accepts a tuple of types: isinstance(v, (int, float))."),
      F("Fix the total length",
        "Two mistakes. Fix them.",
        ["A string counts as its length: <code>len(item)</code>.",
         "Other items count as their own length, <code>len(item)</code>, not the whole list's."],
        r'''def total_length(items):
    total = 0
    for item in items:
        if isinstance(item, int):
            total += item
        elif isinstance(item, str):
            total += item
        else:
            total += len(items)
    return total


print(total_length([3, "abcd", [1, 2]]))
print(total_length(["hi", 10, {"a": 1, "b": 2}]))
''',
        "9\n14",
        r'''def total_length(items):
    total = 0
    for item in items:
        if isinstance(item, int):
            total += item
        elif isinstance(item, str):
            total += len(item)
        else:
            total += len(item)
    return total


print(total_length([3, "abcd", [1, 2]]))
print(total_length(["hi", 10, {"a": 1, "b": 2}]))
''',
        "unsupported operand type(s) for +=: 'int' and 'str' means a string was added to a number."),
      [("Why check <code>bool</code> before <code>int</code>?", ["bool is a subclass of int", "bool is faster", "int can't be checked", "Order doesn't matter"], 0, "isinstance(True, int) is True."),
       ("What does <code>isinstance(3.5, (int, float))</code> return?", ["True", "False", "An error", "float"], 0, "A tuple means any of these."),
       ("What does <code>\"ab\" + \"cd\"</code> give?", ["abcd", "ab cd", "An error", "['ab', 'cd']"], 0, "+ joins strings."),
       ("What does <code>[1] + [2]</code> give?", ["[1, 2]", "[3]", "3", "An error"], 0, "+ joins lists."),
       ("What does <code>len({\"k\": 1, \"j\": 2})</code> give?", ["2", "4", "1", "An error"], 0, "Number of keys."),
       ("What does <code>sorted({\"b\": 1, \"a\": 2})</code> return?", ["['a', 'b']", "[1, 2]", "[('a', 2), ('b', 1)]", "An error"], 0, "Sorted keys."),
       ("What's <code>type(None).__name__</code>?", ["NoneType", "None", "null", "object"], 0, "None's class."),
       ("Is <code>+</code> polymorphic?", ["Yes, it adds numbers, joins strings and lists", "No", "Only for numbers", "Only for strings"], 0, "Same operator, many types."),
       ("What does <code>functools.singledispatch</code> do?", ["Picks a function version by the argument's type", "Runs a function once", "Caches results", "Sorts arguments"], 0, "Type-based polymorphism."),
       ("What does <code>len(5)</code> raise?", ["TypeError", "ValueError", "0", "5"], 0, "int has no length.")]),

    S("Special methods for containers",
      W("Make a class act like a list",
        "__len__ makes len() work, __getitem__ makes obj[i] and slicing work, __contains__ makes in work and __iter__ makes for loops work. Your class then fits everywhere a list would.",
        ["Write <code>Playlist(name, songs=None)</code> storing a copy of the songs list",
         "Add <code>__len__</code>, <code>__getitem__</code> and <code>__iter__</code> passing through to the list",
         "Add <code>__contains__</code> that ignores case, and <code>__add__</code> returning a new Playlist named <code>Road + Chill</code>",
         "For Road (Safar, Ilahi, Kun Faya Kun) print <code>Songs: 3</code>, <code>First: Safar | Last: Kun Faya Kun</code> and <code>Has 'ilahi': True</code>",
         "Print <code>Loop: SAFAR, ILAHI, KUN FAYA KUN</code>, then add Chill (Tum Se Hi) and print <code>Road + Chill 4</code> and <code>Slice: ['Ilahi', 'Kun Faya Kun']</code>"],
        ["Songs: 3", "First: Safar | Last: Kun Faya Kun", "Has 'ilahi': True", "Loop: SAFAR, ILAHI, KUN FAYA KUN", "Road + Chill 4", "Slice: ['Ilahi', 'Kun Faya Kun']"],
        r'''class Playlist:
    def __init__(self, name, songs=None):
        self.name = name
        self.songs = list(songs or [])

    def __len__(self):
        return len(self.songs)

    def __getitem__(self, index):
        return self.songs[index]

    def __contains__(self, song):
        return song.lower() in (s.lower() for s in self.songs)

    def __iter__(self):
        return iter(self.songs)

    def __add__(self, other):
        return Playlist(f"{self.name} + {other.name}", self.songs + other.songs)


road = Playlist("Road", ["Safar", "Ilahi", "Kun Faya Kun"])
chill = Playlist("Chill", ["Tum Se Hi"])
print("Songs:", len(road))
print("First:", road[0], "| Last:", road[-1])
print("Has 'ilahi':", "ilahi" in road)
print("Loop:", ", ".join(song.upper() for song in road))
mix = road + chill
print(mix.name, len(mix))
print("Slice:", road[1:])
''',
        "__getitem__ gets a slice object for road[1:], and passing it to the list handles slicing for free."),
      F("Fix the deck",
        "Two mistakes. Fix them.",
        ["len() looks for the special name <code>__len__</code>.",
         "<code>deck[0]</code> is the first card: return <code>self.cards[i]</code>."],
        r'''class Deck:
    def __init__(self):
        self.cards = [f"{rank}{suit}" for suit in "SH" for rank in "AK"]

    def len(self):
        return len(self.cards)

    def __getitem__(self, i):
        return self.cards[i + 1]


deck = Deck()
print("Cards:", len(deck))
print("Top:", deck[0])
print("Has KH:", "KH" in deck)
''',
        "Cards: 4\nTop: AS\nHas KH: True",
        r'''class Deck:
    def __init__(self):
        self.cards = [f"{rank}{suit}" for suit in "SH" for rank in "AK"]

    def __len__(self):
        return len(self.cards)

    def __getitem__(self, i):
        return self.cards[i]


deck = Deck()
print("Cards:", len(deck))
print("Top:", deck[0])
print("Has KH:", "KH" in deck)
''',
        "With only __getitem__, Python can still loop and use in: it asks for items 0, 1, 2 ... until IndexError."),
      [("Which method makes <code>len(obj)</code> work?", ["__len__", "__size__", "len", "__count__"], 0, "Special method."),
       ("Which method makes <code>obj[2]</code> work?", ["__getitem__", "__index__", "__get__", "__item__"], 0, "Indexing and slicing."),
       ("Which method makes <code>x in obj</code> work directly?", ["__contains__", "__in__", "__has__", "__find__"], 0, "Falls back to iterating."),
       ("Which method makes <code>for x in obj</code> work?", ["__iter__", "__loop__", "__next__ only", "__for__"], 0, "Return an iterator."),
       ("What does <code>iter(self.songs)</code> return?", ["An iterator over the list", "A copy of the list", "The length", "None"], 0, "Used by for loops."),
       ("What does <code>road[1:]</code> pass to __getitem__?", ["A slice object", "The number 1", "A list", "Nothing"], 0, "Lists accept slices."),
       ("Why store <code>list(songs or [])</code>?", ["A fresh list, even if the caller passes none or reuses theirs", "To sort it", "To freeze it", "It's required"], 0, "Avoid shared lists."),
       ("What does <code>[f\"{r}{s}\" for s in \"SH\" for r in \"AK\"]</code> produce first?", ["AS", "SA", "AH", "KS"], 0, "Outer loop is the suit."),
       ("Which special method makes <code>obj1 + obj2</code> work?", ["__add__", "__concat__", "__plus__", "__join__"], 0, "Operator overloading."),
       ("What does making a class act like a list buy you?", ["It works with len, in, for, slicing and many library functions", "Nothing", "Speed only", "Privacy"], 0, "Polymorphism with built-ins.")]),
]
