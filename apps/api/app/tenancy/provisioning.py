"""Builds a store for a signup, one recorded step at a time, so the signup screen shows real progress.

Steps already done are skipped on retry. The store is a row in the shared operational database, then the
owner account, business settings and a few sample products to practise with."""

from __future__ import annotations

import logging
import re
import secrets
import uuid
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.core import capabilities as capability_catalog
from app.core.config import Settings
from app.core.database import build_engine
from app.models.store import Store
from app.models.user import User
from app.services import availability, sample_data
from app.services.rbac_service import super_admin_role_id
from app.services.settings_service import load_settings
from app.services.taxonomy_service import ensure_taxonomy
from app.tenancy import cli, registry
from app.tenancy.context import TenantRef, use_tenant
from app.tenancy.models import SignupRequest, SignupSlugHold, Tenant

logger = logging.getLogger("ai_pos.provisioning")

# Tests swap this for metadata.create_all; the migration chain targets Postgres.
migrate: Callable[[str], None] = cli.upgrade_tenant


@dataclass
class Job:
    request_id: uuid.UUID
    settings: Settings
    slug: str
    store_name: str
    profile: str
    sub_type: str
    currency: str
    trn: str | None
    email: str
    full_name: str
    password_hash: str
    tenant_id: uuid.UUID | None
    owner_username: str | None
    country: str | None = None
    address: str | None = None

    @property
    def database(self) -> str:
        return f"qios_{self.slug.replace('-', '_')}"

    @property
    def url(self) -> str:
        """New stores are rows in the shared operational database, not a new database."""
        return self.settings.database_url


def _mark(settings: Settings, request_id: uuid.UUID, key: str, state: str, **fields: object) -> None:
    with registry.control_session(settings) as db:
        row = db.get(SignupRequest, request_id)
        if row is None:
            return
        row.steps = [{**step, "state": state} if step["key"] == key else step for step in (row.steps or [])]
        for name, value in fields.items():
            setattr(row, name, value)
        released = False
        if fields.get("status") == "FAILED" and row.slug:
            hold = db.get(SignupSlugHold, row.slug)
            if hold is not None and hold.signup_id == row.id:
                db.delete(hold)
                released = True
        db.commit()
        if released:
            availability.note_slug_released()


@contextmanager
def _tenant_session(job: Job) -> Iterator[Session]:
    engine = build_engine(job.url)
    ref = TenantRef(
        id=str(job.tenant_id), slug=job.slug, name=job.store_name, database_url=job.url, data_plane="shared"
    )
    try:
        with sessionmaker(bind=engine, expire_on_commit=False)() as db, use_tenant(ref):
            yield db
    finally:
        engine.dispose()


def step_database(job: Job) -> None:
    """Shared stores do not get a private database. The step remains so signup progress stays stable."""
    return None


def step_migrations(job: Job) -> None:
    migrate(job.url)


def step_register(job: Job) -> None:
    with registry.control_session(job.settings) as db:
        existing = db.scalar(select(Tenant).where(Tenant.slug == job.slug))
        if existing is None:
            existing = Tenant(
                slug=job.slug,
                name=job.store_name,
                status="active",
                profile=job.profile,
                data_plane="shared",
                database_url_encrypted=registry.encrypt_database_url(job.url, job.settings),
            )
            db.add(existing)
            db.flush()
            from app.console.billing import assign_free

            assign_free(db, existing)
            db.commit()
        job.tenant_id = existing.id
    registry.invalidate(job.slug)
    with registry.control_session(job.settings) as db:
        row = db.get(SignupRequest, job.request_id)
        if row is not None:
            row.tenant_id = job.tenant_id
            db.commit()


def _username(db: Session, email: str) -> str:
    stem = re.sub(r"[^a-z0-9._-]", "", email.split("@", 1)[0].lower())[:28] or "owner"
    candidate = stem
    for index in range(2, 100):
        if db.scalar(select(User.id).where(User.username == candidate)) is None:
            return candidate
        candidate = f"{stem}{index}"
    return f"owner{secrets.randbelow(10_000)}"


def step_owner(job: Job) -> None:
    with _tenant_session(job) as db:
        role_id = super_admin_role_id(db)
        owner = db.scalar(select(User).where(User.email == job.email, User.role_id == role_id))
        if owner is None:
            owner = User(
                username=_username(db, job.email),
                email=job.email,
                full_name=job.full_name,
                hashed_password=job.password_hash,
                hashed_pin=None,
                is_active=True,
                store_id=None,
                role_id=role_id,
                has_pos_access=False,
                has_portal_access=True,
                failed_login_attempts=0,
                token_version=0,
            )
            db.add(owner)
        db.commit()
        job.owner_username = owner.username
    _mark(job.settings, job.request_id, "owner", "running", owner_username=job.owner_username)


def step_settings(job: Job) -> None:
    with _tenant_session(job) as db:
        row = load_settings(db, lock=True)
        row.business_profile = job.profile
        modules = capability_catalog.SUB_TYPES.get(job.profile, {}).get(
            job.sub_type, capability_catalog.PROFILES[job.profile]
        )
        row.capabilities = [capability.value for capability in modules]
        row.currency = job.currency
        row.legal_name = job.store_name
        row.country = job.country
        row.trn = job.trn
        row.vat_registered = job.trn is not None
        row.onboarded_at = datetime.now(UTC)
        row.live_at = None
        store = db.scalar(select(Store).limit(1))
        # The code typed at signup is the sign-in store code. MAIN was only a placeholder.
        branch_code = job.slug.strip() or "MAIN"
        if store is None:
            db.add(
                Store(
                    code=branch_code,
                    name=job.store_name,
                    currency=job.currency,
                    address=job.address,
                    country=job.country,
                    is_warehouse=False,
                    is_active=True,
                )
            )
        else:
            if store.code == "MAIN" and branch_code != "MAIN":
                store.code = branch_code
            if job.country and not store.country:
                store.country = job.country
            if job.address and not store.address:
                store.address = job.address
        ensure_taxonomy(db, job.profile)
        db.commit()


def step_samples(job: Job) -> None:
    with _tenant_session(job) as db:
        sample_data.load(db, job.settings, profile=job.profile, sub_type=job.sub_type)


def step_ready(job: Job) -> None:
    _mark(
        job.settings,
        job.request_id,
        "ready",
        "done",
        status="READY",
        handoff_jti=secrets.token_hex(16),
        owner_username=job.owner_username,
    )


STEP_FUNCTIONS: dict[str, Callable[[Job], None]] = {
    "database": step_database,
    "migrations": step_migrations,
    "register": step_register,
    "owner": step_owner,
    "settings": step_settings,
    "samples": step_samples,
    "ready": step_ready,
}


def provision(request_id: uuid.UUID, settings: Settings) -> None:
    with registry.control_session(settings) as db:
        row = db.get(SignupRequest, request_id)
        if row is None or row.status != "PROVISIONING":
            return
        job = Job(
            request_id=row.id,
            settings=settings,
            slug=row.slug or "",
            store_name=row.store_name or "",
            profile=row.profile or capability_catalog.DEFAULT_PROFILE,
            sub_type=row.sub_type or "",
            currency=row.currency or "AED",
            trn=row.trn,
            country=row.country,
            address=row.address,
            email=row.email,
            full_name=row.full_name,
            password_hash=row.password_hash,
            tenant_id=row.tenant_id,
            owner_username=row.owner_username,
        )
        steps = [(step["key"], step["state"]) for step in (row.steps or [])]
    for key, state in steps:
        if state == "done" and key not in ("owner",):
            continue
        _mark(settings, request_id, key, "running")
        try:
            STEP_FUNCTIONS[key](job)
        except Exception as error:
            logger.exception("Provisioning %s failed at %s", job.slug, key)
            detail = str(error).strip() or type(error).__name__
            _mark(settings, request_id, key, "failed", status="FAILED", error=f"{key}: {detail}"[:500])
            return
        if key != "ready":
            _mark(settings, request_id, key, "done")
