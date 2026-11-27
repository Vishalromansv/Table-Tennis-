from dataclasses import dataclass
from typing import Optional

import httpx
import jwt
from fastapi import Depends, Header, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import Settings, get_settings

security = HTTPBearer(auto_error=False)


@dataclass
class AuthUser:
    user_id: Optional[str]
    email: Optional[str]
    is_admin: bool


def _is_admin_claims(payload: dict, settings: Settings) -> bool:
    app_meta = payload.get("app_metadata") or {}
    if isinstance(app_meta, dict) and app_meta.get("role") == "admin":
        return True
    email = (payload.get("email") or "").strip().lower()
    if email and email in settings.admin_email_set:
        return True
    return False


def _decode_supabase_jwt(token: str, settings: Settings) -> dict:
    # Prefer symmetric HS256 secret when configured
    if settings.supabase_jwt_secret:
        return jwt.decode(
            token,
            settings.supabase_jwt_secret,
            algorithms=["HS256"],
            options={"verify_aud": False},
        )

    # Fallback to Supabase JWKS endpoint if SUPABASE_URL is configured
    if settings.supabase_url:
        jwks_url = f"{settings.supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json"
        jwks_client = jwt.PyJWKClient(jwks_url)
        signing_key = jwks_client.get_signing_key_from_jwt(token)
        return jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256", "ES256"],
            options={"verify_aud": False},
        )

    raise HTTPException(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        detail="Server auth is not configured (missing SUPABASE_JWT_SECRET or SUPABASE_URL).",
    )


def get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
    x_dev_admin: Optional[str] = Header(default=None),
    settings: Settings = Depends(get_settings),
) -> Optional[AuthUser]:
    if settings.local_dev_auth_bypass and x_dev_admin == "true":
        return AuthUser(user_id="00000000-0000-0000-0000-000000000001", email="dev-admin@local", is_admin=True)

    if credentials is None or not credentials.credentials:
        return None

    try:
        payload = _decode_supabase_jwt(credentials.credentials, settings)
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid or expired authentication token: {exc}",
        ) from exc

    return AuthUser(
        user_id=payload.get("sub"),
        email=payload.get("email"),
        is_admin=_is_admin_claims(payload, settings),
    )


def require_admin(user: Optional[AuthUser] = Depends(get_optional_user)) -> AuthUser:
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin authentication required.",
        )
    if not user.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin privileges required. Regular players have read-only access.",
        )
    return user
