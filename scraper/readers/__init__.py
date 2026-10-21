"""One module per hiring platform. Each has list_jobs(company) and, if the list lacks
descriptions, detail(company, job) - called only for jobs we have not stored yet.
A reader can set DETAIL_WORKERS (default 4) if the site blocks parallel requests."""

from . import amazon, ashby, eightfold, google, greenhouse, smartrecruiters, workday

ALL = {m.__name__.rsplit(".", 1)[-1]: m for m in (amazon, ashby, eightfold, google, greenhouse, smartrecruiters, workday)}
