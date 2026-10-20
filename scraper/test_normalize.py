"""Run: python -m scraper.test_normalize"""

from .geo import city_of, countries_in, places
from .normalize import fold, html_to_text, normalize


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
    assert n("Working Student Embedded")["employment_type"] == "internship"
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
    assert city_of("India, Telangana, Hyderabad", "microsoft") == "Hyderabad"
    assert city_of("Romania, Multiple Locations", "microsoft") is None
    assert city_of("USA - Sunnyvale, CA", "workday") == "Sunnyvale"
    assert city_of("Iași, IS, Romania", "smartrecruiters") == "Iasi"
    assert city_of("Bucuresti, Romania", "amazon") == "Bucharest"
    assert city_of("Remote", "greenhouse") is None and city_of("N/A", "greenhouse") is None
    assert places(["Iasi, Romania", "Berlin, Germany"], ["RO", "DE"], "amazon") == ["RO:Iasi", "DE:Berlin"]
    assert places(["San Jose"], ["US"], "workday") == ["US:San Jose"]  # one country: use it
    assert places(["San Jose", "Dublin"], ["US", "IE"], "workday") == ["IE:Dublin"]  # unsure country: skip


if __name__ == "__main__":
    for name, fn in list(globals().items()):
        if name.startswith("test_"):
            fn()
    print("ok")
