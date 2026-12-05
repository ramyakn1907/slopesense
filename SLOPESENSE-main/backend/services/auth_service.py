"""
SlopeSense 2.0 Authentication & RBAC Service (Phase 8 / Security)
Implements HMAC-SHA256 signed JWT tokens using Python stdlib + env-driven secret.
Never trusts client-supplied role headers like X-Auth-Role.
"""

import os
import hmac
import json
import time
import base64
import hashlib
import secrets
from typing import Optional, Dict, Any, Callable
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

_EPHEMERAL_DEV_SECRET = secrets.token_hex(32)


def _get_jwt_secret() -> str:
    return os.getenv("SLOPESENSE_JWT_SECRET", "").strip() or _EPHEMERAL_DEV_SECRET


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(s: str) -> bytes:
    padding = "=" * (-len(s) % 4)
    return base64.urlsafe_b64decode(s + padding)


def hash_password(password: str, salt: Optional[str] = None) -> str:
    s = salt or secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), s.encode("utf-8"), 100_000)
    return f"{s}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    if "$" not in stored_hash:
        return False
    salt, expected = stored_hash.split("$", 1)
    candidate = hash_password(password, salt).split("$", 1)[1]
    return hmac.compare_digest(candidate, expected)


# Built-in demo/operational accounts configured via env or safe defaults for local dev
def _get_users_store() -> Dict[str, Dict[str, Any]]:
    officer_pw = os.getenv("SLOPESENSE_OFFICER_PASSWORD", "SlopeSenseOfficer@2026")
    engineer_pw = os.getenv("SLOPESENSE_ENGINEER_PASSWORD", "SlopeSenseEngineer@2026")
    admin_pw = os.getenv("SLOPESENSE_ADMIN_PASSWORD", "SlopeSenseAdmin@2026")
    return {
        "officer": {
            "username": "officer",
            "full_name": "National Disaster Officer",
            "role": "authorized_officer",
            "password": officer_pw,
        },
        "engineer": {
            "username": "engineer",
            "full_name": "Geotechnical Duty Engineer",
            "role": "duty_engineer",
            "password": engineer_pw,
        },
        "admin": {
            "username": "admin",
            "full_name": "SlopeSense System Administrator",
            "role": "admin",
            "password": admin_pw,
        },
    }


def authenticate_user(username: str, password: str) -> Optional[Dict[str, Any]]:
    users = _get_users_store()
    u = users.get(username.strip().lower())
    if not u:
        return None
    if not hmac.compare_digest(password, u["password"]):
        return None
    return {"username": u["username"], "full_name": u["full_name"], "role": u["role"]}


def create_access_token(payload: Dict[str, Any], expires_seconds: int = 3600 * 8) -> str:
    header = {"alg": "HS256", "typ": "JWT"}
    body = dict(payload)
    body["iat"] = int(time.time())
    body["exp"] = int(time.time()) + expires_seconds

    h_b64 = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    p_b64 = _b64url_encode(json.dumps(body, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{h_b64}.{p_b64}".encode("ascii")
    sig = hmac.new(_get_jwt_secret().encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{h_b64}.{p_b64}.{_b64url_encode(sig)}"


def decode_access_token(token: str) -> Dict[str, Any]:
    parts = token.split(".")
    if len(parts) != 3:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Malformed JWT token.")
    h_b64, p_b64, sig_b64 = parts
    signing_input = f"{h_b64}.{p_b64}".encode("ascii")
    expected_sig = hmac.new(_get_jwt_secret().encode("utf-8"), signing_input, hashlib.sha256).digest()
    try:
        actual_sig = _b64url_decode(sig_b64)
    except Exception:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token signature encoding.")
    if not hmac.compare_digest(expected_sig, actual_sig):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token signature.")

    try:
        payload = json.loads(_b64url_decode(p_b64).decode("utf-8"))
    except Exception:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token payload.")

    if payload.get("exp", 0) < int(time.time()):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token has expired.")
    return payload


bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> Dict[str, Any]:
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Provide a valid Bearer JWT token.",
        )
    return decode_access_token(credentials.credentials)


def require_role(*allowed_roles: str) -> Callable:
    def _checker(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
        role = user.get("role", "")
        if role not in allowed_roles and role != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Forbidden: role '{role}' lacks required permissions ({', '.join(allowed_roles)}).",
            )
        return user

    return _checker
