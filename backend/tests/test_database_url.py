import pytest

from app.core.config import Settings
from app.core.database import normalize_database_url


@pytest.mark.parametrize(
    ("url", "expected"),
    [
        (
            "postgres://user:password@host:5432/ecosort",
            "postgresql+psycopg://user:password@host:5432/ecosort",
        ),
        (
            "postgresql://user:password@host:5432/ecosort",
            "postgresql+psycopg://user:password@host:5432/ecosort",
        ),
        ("sqlite:///ecosort.db", "sqlite:///ecosort.db"),
    ],
)
def test_normalize_database_url(url: str, expected: str) -> None:
    assert normalize_database_url(url) == expected


@pytest.mark.parametrize(
    "url",
    [
        "postgres://user:password@host:5432/ecosort",
        "postgresql://user:password@host:5432/ecosort",
    ],
)
def test_postgres_urls_are_classified_as_postgresql(url: str) -> None:
    assert Settings(DATABASE_URL=url).database_backend == "postgresql"
