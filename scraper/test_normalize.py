"""Run: python -m scraper.test_normalize"""

from .geo import city_of, countries_in, places
from .normalize import fold, html_to_text, normalize
from .readers.workday import _split
from .salary import salary


def n(title, description="", **kw):
    return normalize({"title": title, "description": description, **kw})


def test_seniority():
    assert n("Software Engineering Intern 2027")["seniority"] == "intern"
    assert n("Sr. Software Engineer")["seniority"] == "senior"
    assert n("Software Engineer III")["seniority"] == "senior"
    assert n("Software Engineer II")["seniority"] == "mid"
    assert n("Software Engineer I")["seniority"] == "entry"
    assert n("Staff Engineer, Infra")["seniority"] == "staff"
    assert n("Engineering Manager, Payments")["seniority"] == "lead"
    assert n("Senior Product Manager")["seniority"] == "senior"  # product manager is a role, not a level
    assert n("Product Manager")["seniority"] is None
    assert n("Backend Developer", "3+ years of experience with Go")["seniority"] == "mid"
    assert n("Backend Developer")["seniority"] is None  # unknown beats a wrong guess


def test_role_family():
    assert n("Embedded Software Engineer")["role_family"] == "hardware"
    assert n("Security Software Engineer")["role_family"] == "security"
    assert n("Data Engineer")["role_family"] == "data"
    assert n("Software Engineer in Test")["role_family"] == "qa"
    assert n("Full Stack Developer")["role_family"] == "software"
    assert n("Account Executive")["role_family"] == "sales"


def test_text_fields():
    d = "<p>We work in a hybrid model, 3 days per week in the office.</p><ul><li>Bachelor's or Master's degree</li>" \
        "<li>5+ years of experience in C++</li><li>2 years of experience with Linux</li></ul>"
    j = n("C++ Developer", d)
    assert (j["work_mode"], j["office_days"], j["degree"], j["years_min"]) == ("hybrid", 3, "bachelor", 2)
    assert "description" not in j  # never stored
    assert "<" not in html_to_text(d) and "• 5+ years" in html_to_text(d)
    assert n("Cloud Engineer", "Experience with hybrid cloud and MS Office")["work_mode"] is None
    assert n("Cloud Engineer", "Experience with hybrid cloud and MS Office")["degree"] is None
    assert n("Engineer", work_mode="onsite", office_days=2)["work_mode"] == "hybrid"  # days beat labels
    assert n("Engineer", office_days=0)["work_mode"] == "remote"
    assert n("Working Student Embedded")["seniority"] == "intern"
    assert n("Account Executive, International")["seniority"] != "intern"  # "International" is not "intern"
    assert n("Fulfillment Intern", "Must be at least 18 years of age. Work experience a plus.")["years_min"] is None
    assert n("Dev", locations=["Bucharest, Bucharest, Romania"])["locations"] == ["Bucharest, Romania"]
    assert n("Account Executive", locations=["Poland - Remote"])["work_mode"] == "remote"


def test_skills():
    assert n("Backend Developer", "Python, Go and C++ on AWS; let's go home, no rust here")["skills"] == ["Python", "C++", "Go", "AWS"]
    assert n("Dev", "Java/Kotlin, Node.js, ASP.NET, machine learning; excellent communication")["skills"] == \
        ["Java", "Kotlin", "Node.js", ".NET", "Machine Learning"]
    assert n("Embedded Software Engineer")["skills"] == ["Embedded"]  # the title counts too


def test_fold():
    assert fold("Iași Brașov Ţară") == "iasi brasov tara"


def test_countries():
    assert countries_in("Bucharest, Romania") == ["RO"]
    assert countries_in("Dublin, IE; London, UK") == ["IE", "GB"]
    assert countries_in("Remote") == []


def test_places():
    assert city_of("USA - Sunnyvale, CA") == "Sunnyvale"
    assert city_of("Bucharest - Iuliu Maniu Boulevard") == "Bucharest"
    assert city_of("United Kingdom, Edinburgh, SC, Freer Building") == "Edinburgh"
    assert city_of("India - Hyderabad") == "Hyderabad" and city_of("Poland - Remote") is None
    assert city_of("(do not use) Mumbai Nirlon Know. Pk B7") is None
    assert city_of("US, Oregon, Hillsboro") == "Hillsboro" and city_of("India, Telangana, Hyderabad") == "Hyderabad"
    assert city_of("New York, NY, USA") == "New York"  # a city that shares a state's name still works when first
    assert city_of("Iași, IS, Romania") == "Iasi"
    assert city_of("Bucuresti, Romania") == "Bucharest" and city_of("Cluj - 21 Decembrie 1989 Boulevard") == "Cluj-Napoca"
    assert city_of("Headquarters eMAG Group") is None
    assert city_of("HYDERABAD, TELANGANA, India") == "Hyderabad" and city_of("BUCUREȘTI, ROMANIA") == "Bucharest"
    assert city_of("Remote") is None and city_of("N/A") is None and city_of("RO") is None
    assert places(["Iasi, Romania", "Berlin, Germany"], ["RO", "DE"]) == ["RO:Iasi", "DE:Berlin"]
    assert places(["Hyderabad, TS, IN", "Bucharest, B, RO"], ["IN", "RO"]) == ["IN:Hyderabad", "RO:Bucharest"]  # Eightfold
    assert places(["San Jose"], ["US"]) == ["US:San Jose"]  # one country: use it
    assert places(["San Jose", "Dublin"], ["US", "IE"]) == ["IE:Dublin"]  # unsure country: skip


def test_salary():
    assert salary("US: $307000 - $427000 (USD) + 30% bonus") == (307000, 427000, "USD", "year")
    assert salary("The U.S. pay range for this position is $148,100 - $282,100 annually.") == (148100, 282100, "USD", "year")
    assert salary("base pay ranges from $104,000/year in our lowest geographic market up to $185,000/year") == (104000, 185000, "USD", "year")
    assert salary("Expected annual base salary for this role is $65,500-71,500 plus bonus") == (65500, 71500, "USD", "year")
    assert salary("base salary range is $24.00 - $35.00/hr with overtime") == (24, 35, "USD", "hour")
    assert salary("The minimum salary is EUR 2.800,- gross/month") == (2800, None, "EUR", "month")
    assert salary("annual base salary range is $120,000 to $155,000 CAD.") == (120000, 155000, "CAD", "year")
    assert salary("Salariu: 8000 - 12000 RON brut lunar") == (8000, 12000, "RON", "month")
    assert salary("Salário: R$ 13.900 por mês") == (13900, None, "BRL", "month")
    assert salary("base salary $90,000 - $110,000", "CA") == (90000, 110000, "CAD", "year")  # "$" in Canada
    for not_pay in ["Amazon will invest $2.5 billion dollars", "an accident resulting in more than $5,000 in damages",
                    "a $100B market opportunity", "Pay: $10,000 sign-on bonus available",
                    "Salary range includes a sign-on bonus of $4,500 for this role"]:
        assert salary(not_pay) == (None, None, None, None), not_pay
    assert n("Engineer", "Salary: €55.000 per year", countries=["DE"])["salary_currency"] == "EUR"


def test_salary_romanian_range():
    # Libra Bank: "between X lei gross and Y lei gross"; lei amounts default to monthly
    assert salary("Salariul de incadrare este in intervalul de 7000 lei brut si 13000 lei brut", "RO") == (7000, 13000, "RON", "month")
    assert salary("Salariul brut: 15000 lei", "RO") == (15000, None, "RON", "month")


def test_workday_split():
    # NVIDIA-like: timeType has a group over the cap; jobFamilyGroup splits everything under it
    f = [{"facetParameter": "timeType", "values": [{"id": "a", "count": 2725}, {"id": "b", "count": 4}]},
         {"facetParameter": "jobFamilyGroup", "values": [{"id": "x", "count": 1732}, {"id": "y", "count": 997}]},
         {"facetParameter": "workerSubType", "values": [{"id": "z", "count": 900}]}]
    assert _split(f) == ("jobFamilyGroup", ["x", "y"])
    assert _split(f[:1]) is None


if __name__ == "__main__":
    for name, fn in list(globals().items()):
        if name.startswith("test_"):
            fn()
    print("ok")
