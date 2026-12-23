"""Collaborate Asciidoc v5 — local SQLite staging reference.

This package is a proof-of-behavior fixture. The live app uses the Postgres
room store and `web/dev-guild/lib/rooms/` authorization, scanner, and storage.
"""

from .staging import (
    GRANTABLE_ROLES,
    MAX_PAGE_LIMIT,
    VALID_ROLES,
    AuthorizationError,
    BlobStorage,
    ClamScanner,
    InMemoryBlobStorage,
    IntegrityError,
    MalwareRejectedError,
    MalwareScanner,
    PrivateS3,
    ScanResult,
    StagingWorkspace,
    sha256_hex,
)

__all__ = [
    "GRANTABLE_ROLES",
    "MAX_PAGE_LIMIT",
    "VALID_ROLES",
    "AuthorizationError",
    "BlobStorage",
    "ClamScanner",
    "InMemoryBlobStorage",
    "IntegrityError",
    "MalwareRejectedError",
    "MalwareScanner",
    "PrivateS3",
    "ScanResult",
    "StagingWorkspace",
    "sha256_hex",
]
