"""Whose network a request came from (S6). Copied from the school version.

Render's front door is Cloudflare, which writes the address that connected to it
into CF-Connecting-IP and replaces anything a caller sent there. It is the only
address a caller can't choose. X-Forwarded-For is never read: a caller can write
the front of it. Without a trusted address, everybody shares one count, so a
made-up header never earns a new allowance.
"""

import ipaddress

from fastapi import Request

from app.config import settings

UNKNOWN_NETWORK = "unknown"


def network_of(request: Request) -> str:
    given = request.headers.get("cf-connecting-ip")
    if not given and settings.development and request.client:
        given = request.client.host
    try:
        address = ipaddress.ip_address((given or "").strip())
    except ValueError:
        return UNKNOWN_NETWORK
    if isinstance(address, ipaddress.IPv6Address):
        if address.ipv4_mapped:
            return str(address.ipv4_mapped)
        # A home is given a whole /64 and can pick a new address in it each time.
        return str(ipaddress.IPv6Network((address, 64), strict=False))
    return str(address)
