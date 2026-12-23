"""Curated educational sources and age-safe URL enforcement.

Faithful Python port of learning-engine's src/lib/curatedSources.ts so the AG2
agent enforces identical child-safety, domain-anchoring, and age-tier rules.
"""

from __future__ import annotations

import re
from urllib.parse import parse_qs, quote_plus, urlparse

from schemas import AcademicDomain, AgeProfile, ChannelType

DOMAIN_CONTEXT_HE: dict[AcademicDomain, str] = {
    "math": "מתמטיקה חשבון",
    "physics": "פיזיקה מדעים",
    "biology": "ביולוגיה טבע",
    "earth_space": "מדעי כדור הארץ אסטרונומיה",
    "history_geo": "היסטוריה גאוגרפיה",
    "cs_tech": "מדעי המחשב טכנולוגיה",
    "general": "למידה מדע",
}

DOMAIN_CONTEXT_EN: dict[AcademicDomain, str] = {
    "math": "mathematics",
    "physics": "physics science",
    "biology": "biology life science",
    "earth_space": "earth science astronomy",
    "history_geo": "history geography",
    "cs_tech": "computer science technology",
    "general": "science learning",
}

DOMAIN_KEYWORDS: dict[AcademicDomain, tuple[str, ...]] = {
    "math": (
        "מתמטיק", "חשבון", "שבר", "אחוז", "משווא", "שטח", "היקף", "משולש", "מעגל",
        "זווית", "כפל", "חילוק", "חיבור", "חיסור", "חזקה", "שורש", "פונקצי", "יחס",
        "ממוצע", "הסתברות", "גאומטרי", "אלגבר", "מספר", "תרגיל", "חישוב", "סדרה",
        "גרף", "נפח", "סטטיסטיק", "פיתגורס", "נעלם",
        "math", "algebra", "geometry", "fraction", "equation", "calculus", "probability", "ratio",
    ),
    "physics": (
        "פיזיק", "כוח", "אנרגי", "מהירות", "תאוצה", "חשמל", "מגנט", "אור", "קרינה",
        "חום", "טמפרטור", "לחץ", "גלים", "קול", "כבידה", "מטוטלת", "תנועה", "אוויר",
        "אלבדו", "אספלט", "מכני", "שעון", "אטום",
        "physics", "energy", "gravity", "electricity", "radiation", "albedo", "airflow", "ventilation", "thermal",
    ),
    "biology": (
        "ביולוג", "תא", "גוף", "לב", "דם", "צמח", "פוטוסינתז", "בעלי חיים", "אבולוצי",
        "גנטיק", "דנא", "חיידק", "נגיף", "נשימה", "מוח", "אקולוג",
        "biology", "cell", "photosynthesis", "ecosystem", "genetics", "evolution",
    ),
    "earth_space": (
        "כדור הארץ", "שמש", "ירח", "כוכב", "חלל", "גלקסי", "אקלים", "מזג אוויר", "עננים",
        "גשם", "אוקיינוס", "הר געש", "רעידת אדמה", "גרמי שמיים", "שעה", "אזורי זמן",
        "עיר", "ערים", "התחממות",
        "astronomy", "climate", "solar", "planet", "urban heat", "weather",
    ),
    "history_geo": (
        "היסטורי", "גאוגרפי", "מדבר", "מלחמ", "מדינה", "אימפרי", "עתיק", "מצרים",
        "יוון", "רומא", "ישראל", "סיני", "נגב", "נווד", "ארכיאולוג", "מפה", "יבשת", "נהר",
        "history", "geography", "ancient", "desert", "civilization",
    ),
    "cs_tech": (
        "מחשב", "תכנות", "קוד", "אלגוריתם", "בינה מלאכותית", "אינטרנט", "רשת", "רובוט",
        "תוכנה", "נתונים", "הצפנה",
        "algorithm", "programming", "computer", "software", "network",
    ),
}

CURATED_READ_SITES_HE: dict[AgeProfile, dict[AcademicDomain, list[str]]] = {
    "elementary": {
        "math": ["he.khanacademy.org", "ofek.cet.ac.il", "10fingers.co.il", "galim.org.il"],
        "physics": ["davidson.weizmann.ac.il", "eureka.org.il", "galim.org.il", "ofek.cet.ac.il"],
        "biology": ["davidson.weizmann.ac.il", "eureka.org.il", "galim.org.il", "teva.org.il"],
        "earth_space": ["davidson.weizmann.ac.il", "eureka.org.il", "space.gov.il", "galim.org.il"],
        "history_geo": ["eureka.org.il", "galim.org.il", "ofek.cet.ac.il", "kids.gov.il"],
        "cs_tech": ["eureka.org.il", "davidson.weizmann.ac.il", "galim.org.il"],
        "general": ["davidson.weizmann.ac.il", "eureka.org.il", "galim.org.il", "ofek.cet.ac.il"],
    },
    "teen": {
        "math": ["he.khanacademy.org", "campus.gov.il", "melumad.co.il", "he.wikipedia.org"],
        "physics": ["davidson.weizmann.ac.il", "he.khanacademy.org", "he.wikipedia.org"],
        "biology": ["davidson.weizmann.ac.il", "he.khanacademy.org", "he.wikipedia.org"],
        "earth_space": ["davidson.weizmann.ac.il", "space.gov.il", "he.wikipedia.org"],
        "history_geo": ["lib.cet.ac.il", "he.wikipedia.org", "campus.gov.il"],
        "cs_tech": ["campus.gov.il", "he.khanacademy.org", "he.wikipedia.org"],
        "general": ["davidson.weizmann.ac.il", "lib.cet.ac.il", "he.wikipedia.org"],
    },
    "adult": {
        "math": ["he.wikipedia.org", "en.wikipedia.org", "mathworld.wolfram.com"],
        "physics": ["he.wikipedia.org", "en.wikipedia.org", "ocw.mit.edu"],
        "biology": ["he.wikipedia.org", "en.wikipedia.org", "nature.com"],
        "earth_space": ["he.wikipedia.org", "en.wikipedia.org", "nasa.gov"],
        "history_geo": ["he.wikipedia.org", "britannica.com", "jstor.org"],
        "cs_tech": ["en.wikipedia.org", "he.wikipedia.org", "ocw.mit.edu"],
        "general": ["he.wikipedia.org", "en.wikipedia.org", "britannica.com"],
    },
}

CURATED_READ_SITES_EN: dict[AgeProfile, dict[AcademicDomain, list[str]]] = {
    "elementary": {
        "math": ["khanacademy.org", "mathsisfun.com", "kids.britannica.com"],
        "physics": ["kids.britannica.com", "sciencekids.co.nz", "climatekids.nasa.gov"],
        "biology": ["kids.nationalgeographic.com", "kids.britannica.com", "sciencekids.co.nz"],
        "earth_space": ["climatekids.nasa.gov", "spaceplace.nasa.gov", "kids.britannica.com"],
        "history_geo": ["kids.britannica.com", "kids.nationalgeographic.com", "dkfindout.com"],
        "cs_tech": ["kids.britannica.com", "code.org", "sciencekids.co.nz"],
        "general": ["kids.britannica.com", "kids.nationalgeographic.com", "climatekids.nasa.gov"],
    },
    "teen": {
        "math": ["khanacademy.org", "mathsisfun.com", "brilliant.org", "en.wikipedia.org"],
        "physics": ["khanacademy.org", "physicsclassroom.com", "britannica.com", "en.wikipedia.org"],
        "biology": ["khanacademy.org", "britannica.com", "nationalgeographic.org", "en.wikipedia.org"],
        "earth_space": ["climate.nasa.gov", "nationalgeographic.org", "britannica.com", "en.wikipedia.org"],
        "history_geo": ["britannica.com", "khanacademy.org", "worldhistory.org", "en.wikipedia.org"],
        "cs_tech": ["khanacademy.org", "developer.mozilla.org", "en.wikipedia.org"],
        "general": ["khanacademy.org", "britannica.com", "en.wikipedia.org"],
    },
    "adult": {
        "math": ["en.wikipedia.org", "mathworld.wolfram.com", "ocw.mit.edu"],
        "physics": ["en.wikipedia.org", "ocw.mit.edu", "britannica.com"],
        "biology": ["en.wikipedia.org", "nature.com", "ncbi.nlm.nih.gov"],
        "earth_space": ["en.wikipedia.org", "nasa.gov", "noaa.gov"],
        "history_geo": ["en.wikipedia.org", "britannica.com", "plato.stanford.edu"],
        "cs_tech": ["en.wikipedia.org", "ocw.mit.edu", "arxiv.org"],
        "general": ["en.wikipedia.org", "britannica.com", "ocw.mit.edu"],
    },
}

CURATED_DOMAINS_SUMMARY: dict[AgeProfile, dict[str, list[str]]] = {
    "elementary": {
        "read": [
            "davidson.weizmann.ac.il", "eureka.org.il", "galim.org.il", "ofek.cet.ac.il",
            "kids.britannica.com", "climatekids.nasa.gov", "kids.nationalgeographic.com",
        ],
        "video": ["YouTube (כאן חינוכית / מכון דוידסון / SciShow Kids / Crash Course Kids, negative-filtered)"],
        "practice": ["10fingers.co.il", "matific.com", "mathplayground.com", "pbskids.org", "phet.colorado.edu"],
    },
    "teen": {
        "read": ["he.khanacademy.org", "khanacademy.org", "davidson.weizmann.ac.il", "britannica.com", "wikipedia.org"],
        "video": ["YouTube (TED-Ed / CrashCourse / Veritasium / Khan Academy / מכון דוידסון)"],
        "practice": ["phet.colorado.edu", "geogebra.org", "desmos.com"],
    },
    "adult": {
        "read": ["en.wikipedia.org", "he.wikipedia.org", "britannica.com", "ocw.mit.edu"],
        "video": ["YouTube (Academic Lectures / Seminars)"],
        "practice": ["scholar.google.com"],
    },
}


def detect_academic_domain(text: str) -> AcademicDomain:
    lower = (text or "").lower()
    if re.search(r"\d+\s*([+\-*/=^%×÷]|\b(?:cm|km|kg)\b)", lower):
        return "math"

    best_domain: AcademicDomain = "general"
    best_score = 0
    for domain, keywords in DOMAIN_KEYWORDS.items():
        score = sum(1 for kw in keywords if kw in lower)
        if score > best_score:
            best_score = score
            best_domain = domain
    return best_domain


def _is_he(language: str) -> bool:
    return language.strip().lower().startswith("he")


def build_curated_read_channel(
    concept_title: str,
    age_profile: AgeProfile,
    domain: AcademicDomain,
    language: str = "en",
    custom_desc: str | None = None,
) -> dict:
    title_clean = concept_title.strip()
    if _is_he(language):
        sites = CURATED_READ_SITES_HE[age_profile][domain]
        site_filter = " OR ".join(f"site:{s}" for s in sites)
        if age_profile == "elementary":
            q = f"{title_clean} {DOMAIN_CONTEXT_HE[domain]} לילדים ({site_filter})"
            return {
                "type": "read",
                "title": "קריאה לילדים (דוידסון / אאוריקה)",
                "url": f"https://www.google.com/search?safe=active&q={quote_plus(q)}",
                "desc": custom_desc or f"הסבר מותאם ליסודי על {title_clean}",
            }
        if age_profile == "teen":
            q = f"{title_clean} {DOMAIN_CONTEXT_HE[domain]} ({site_filter})"
            return {
                "type": "read",
                "title": "קריאה לימודית (דוידסון / מטח / ויקיפדיה)",
                "url": f"https://www.google.com/search?safe=active&q={quote_plus(q)}",
                "desc": custom_desc or f"מקורות לימוד מסוננים על {title_clean}",
            }
        ctx = DOMAIN_CONTEXT_HE[domain].split(" ")[0] if domain != "general" else ""
        wiki_q = f"{title_clean} {ctx}".strip()
        return {
            "type": "read",
            "title": "קריאה מעמיקה (ויקיפדיה / אנציקלופדיה)",
            "url": f"https://he.wikipedia.org/w/index.php?search={quote_plus(wiki_q)}",
            "desc": custom_desc or f"ערך מעמיק והגדרות בסיס של {title_clean}",
        }

    sites = CURATED_READ_SITES_EN[age_profile][domain]
    site_filter = " OR ".join(f"site:{s}" for s in sites)
    if age_profile == "elementary":
        q = f"{title_clean} {DOMAIN_CONTEXT_EN[domain]} for kids ({site_filter})"
        return {
            "type": "read",
            "title": "Read for Kids (Britannica / NASA Kids)",
            "url": f"https://www.google.com/search?safe=active&q={quote_plus(q)}",
            "desc": custom_desc or f"Kid-friendly explanation of {title_clean}",
        }
    if age_profile == "teen":
        q = f"{title_clean} {DOMAIN_CONTEXT_EN[domain]} ({site_filter})"
        return {
            "type": "read",
            "title": "Study Reading (Khan Academy / Britannica)",
            "url": f"https://www.google.com/search?safe=active&q={quote_plus(q)}",
            "desc": custom_desc or f"School-level study sources on {title_clean}",
        }
    ctx = DOMAIN_CONTEXT_EN[domain].split(" ")[0] if domain != "general" else ""
    wiki_q = f"{title_clean} {ctx}".strip()
    return {
        "type": "read",
        "title": "In-Depth Reading (Wikipedia / Reference)",
        "url": f"https://en.wikipedia.org/w/index.php?search={quote_plus(wiki_q)}",
        "desc": custom_desc or f"Encyclopedic reference on {title_clean}",
    }


def build_curated_video_channel(
    concept_title: str,
    age_profile: AgeProfile,
    domain: AcademicDomain,
    language: str = "en",
    custom_desc: str | None = None,
) -> dict:
    title_clean = concept_title.strip()
    if _is_he(language):
        neg = "-מערכון -חדשות -פוליטיקה -ראיון -פודקאסט -קומדיה"
        if age_profile == "elementary":
            hint = '"אקדמיית קהאן" OR "כאן חינוכית" OR "לילדים"' if domain == "math" else '"כאן חינוכית" OR "מכון דוידסון" OR "לילדים"'
            q = f"{title_clean} {DOMAIN_CONTEXT_HE[domain]} הסבר לילדים {hint} {neg}"
            return {
                "type": "video",
                "title": "וידאו לילדים (חינוכית / דוידסון)",
                "url": f"https://www.youtube.com/results?search_query={quote_plus(q)}",
                "desc": custom_desc or f"סרטון לימודי מסונן לילדים על {title_clean}",
            }
        if age_profile == "teen":
            hint = '"אקדמיית קהאן" OR "שיעור" OR "בגרות"' if domain == "math" else '"מכון דוידסון" OR "קמפוס IL" OR "הסבר מדעי"'
            q = f"{title_clean} {DOMAIN_CONTEXT_HE[domain]} {hint} {neg}"
            return {
                "type": "video",
                "title": "וידאו לימודי (שיעור מותאם גיל)",
                "url": f"https://www.youtube.com/results?search_query={quote_plus(q)}",
                "desc": custom_desc or f"סרטון הסבר לרמת חטיבה/תיכון על {title_clean}",
            }
        q = f"{title_clean} {DOMAIN_CONTEXT_HE[domain]} הרצאה אקדמית OR lecture"
        return {
            "type": "video",
            "title": "וידאו והרצאה (רמה אקדמית)",
            "url": f"https://www.youtube.com/results?search_query={quote_plus(q)}",
            "desc": custom_desc or f"הרצאות וניתוח מעמיק על {title_clean}",
        }

    neg = "-prank -comedy -skit -politics -news -podcast"
    if age_profile == "elementary":
        hint = '"Khan Academy Kids" OR "Math Antics" OR "for kids"' if domain == "math" else '"SciShow Kids" OR "Crash Course Kids" OR "for kids"'
        q = f"{title_clean} {DOMAIN_CONTEXT_EN[domain]} explained {hint} {neg}"
        return {
            "type": "video",
            "title": "Kids Video (SciShow / Crash Course Kids)",
            "url": f"https://www.youtube.com/results?search_query={quote_plus(q)}",
            "desc": custom_desc or f"Age-filtered educational video on {title_clean}",
        }
    if age_profile == "teen":
        hint = '"Khan Academy" OR "3Blue1Brown"' if domain == "math" else '"TED-Ed" OR "CrashCourse" OR "Veritasium" OR "Khan Academy"'
        q = f"{title_clean} {DOMAIN_CONTEXT_EN[domain]} lesson {hint} {neg}"
        return {
            "type": "video",
            "title": "Educational Video (TED-Ed / Khan Academy)",
            "url": f"https://www.youtube.com/results?search_query={quote_plus(q)}",
            "desc": custom_desc or f"Visual lesson on {title_clean}",
        }
    q = f"{title_clean} {DOMAIN_CONTEXT_EN[domain]} university lecture OR seminar"
    return {
        "type": "video",
        "title": "Academic Lecture (YouTube)",
        "url": f"https://www.youtube.com/results?search_query={quote_plus(q)}",
        "desc": custom_desc or f"University-level lectures on {title_clean}",
    }


def build_curated_practice_channel(
    concept_title: str,
    age_profile: AgeProfile,
    domain: AcademicDomain,
    language: str = "en",
    custom_desc: str | None = None,
) -> dict:
    title_clean = concept_title.strip()
    if _is_he(language):
        if age_profile == "elementary":
            if domain == "math":
                q = f"{title_clean} משחק חשבון לילדים (site:10fingers.co.il OR site:matific.com OR site:phet.colorado.edu)"
            else:
                q = f"{title_clean} {DOMAIN_CONTEXT_HE[domain]} משחק ניסוי לילדים (site:davidson.weizmann.ac.il OR site:galim.org.il OR site:phet.colorado.edu)"
            return {
                "type": "practice",
                "title": "משחק (התנסות)",
                "url": f"https://www.google.com/search?safe=active&q={quote_plus(q)}",
                "desc": custom_desc or f"פעילות גילוי ומשחק ליסודי על {title_clean}",
            }
        if age_profile == "teen":
            if domain == "math":
                q = f"{title_clean} מתמטיקה אינטראקטיבי (site:geogebra.org OR site:desmos.com OR site:phet.colorado.edu)"
                return {
                    "type": "practice",
                    "title": "סימולציה (GeoGebra / PhET)",
                    "url": f"https://www.google.com/search?safe=active&q={quote_plus(q)}",
                    "desc": custom_desc or f"הדמיה ותרגול אינטראקטיבי על {title_clean}",
                }
            if domain in ("physics", "biology", "earth_space"):
                return {
                    "type": "practice",
                    "title": "סימולציה (PhET אינטראקטיבי)",
                    "url": f"https://phet.colorado.edu/he/search?q={quote_plus(title_clean)}",
                    "desc": custom_desc or f"מעבדה וירטואלית וסימולציה של {title_clean}",
                }
            q = f"{title_clean} {DOMAIN_CONTEXT_HE[domain]} סימולציה פעילות אינטראקטיבית"
            return {
                "type": "practice",
                "title": "סימולציה (התנסות)",
                "url": f"https://www.google.com/search?safe=active&q={quote_plus(q)}",
                "desc": custom_desc or f"הדמיה והתנסות על {title_clean}",
            }
        ctx = DOMAIN_CONTEXT_HE[domain].split(" ")[0] if domain != "general" else ""
        q = f"{title_clean} {ctx}".strip()
        return {
            "type": "practice",
            "title": "מחקר אקדמי (Google Scholar)",
            "url": f"https://scholar.google.com/scholar?q={quote_plus(q)}",
            "desc": custom_desc or f"מאמרים ומקורות מחקר על {title_clean}",
        }

    if age_profile == "elementary":
        if domain == "math":
            q = f"{title_clean} math game kids (site:mathplayground.com OR site:phet.colorado.edu OR site:pbskids.org)"
        else:
            q = f"{title_clean} {DOMAIN_CONTEXT_EN[domain]} interactive game kids (site:pbskids.org OR site:climatekids.nasa.gov OR site:phet.colorado.edu)"
        return {
            "type": "practice",
            "title": "Game (Interactive Discovery)",
            "url": f"https://www.google.com/search?safe=active&q={quote_plus(q)}",
            "desc": custom_desc or f"Hands-on kids discovery game on {title_clean}",
        }
    if age_profile == "teen":
        if domain == "math":
            q = f"{title_clean} interactive math (site:geogebra.org OR site:desmos.com OR site:phet.colorado.edu)"
            return {
                "type": "practice",
                "title": "Simulation (GeoGebra / Desmos)",
                "url": f"https://www.google.com/search?safe=active&q={quote_plus(q)}",
                "desc": custom_desc or f"Interactive math model for {title_clean}",
            }
        if domain in ("physics", "biology", "earth_space"):
            return {
                "type": "practice",
                "title": "Simulation (PhET Interactive Lab)",
                "url": f"https://phet.colorado.edu/en/search?q={quote_plus(title_clean)}",
                "desc": custom_desc or f"Virtual lab simulation for {title_clean}",
            }
        q = f"{title_clean} {DOMAIN_CONTEXT_EN[domain]} interactive simulation lab"
        return {
            "type": "practice",
            "title": "Simulation (Interactive Lab)",
            "url": f"https://www.google.com/search?safe=active&q={quote_plus(q)}",
            "desc": custom_desc or f"Interactive model for {title_clean}",
        }
    ctx = DOMAIN_CONTEXT_EN[domain].split(" ")[0] if domain != "general" else ""
    q = f"{title_clean} {ctx}".strip()
    return {
        "type": "practice",
        "title": "Academic Research (Google Scholar)",
        "url": f"https://scholar.google.com/scholar?q={quote_plus(q)}",
        "desc": custom_desc or f"Peer-reviewed papers on {title_clean}",
    }


def enforce_age_safe_url(
    raw_url: str | None,
    channel_type: ChannelType,
    concept_title: str,
    age_profile: AgeProfile,
    domain: AcademicDomain,
    language: str = "en",
) -> str:
    """Validate URL safety and fall back to curated allowlisted links when needed."""
    if channel_type == "read":
        fallback = build_curated_read_channel(concept_title, age_profile, domain, language)["url"]
    elif channel_type == "video":
        fallback = build_curated_video_channel(concept_title, age_profile, domain, language)["url"]
    else:
        fallback = build_curated_practice_channel(concept_title, age_profile, domain, language)["url"]

    if not raw_url or not isinstance(raw_url, str):
        return fallback

    parsed = urlparse(raw_url.strip())
    if parsed.scheme not in ("https", "http") or not parsed.netloc:
        return fallback

    host = parsed.netloc.lower()
    if age_profile == "elementary":
        if "wikipedia.org" in host or "scholar.google" in host:
            return fallback
        if "youtube.com" in host:
            q = parse_qs(parsed.query).get("search_query", [""])[0]
            if not re.search(r"ילדים|חינוכית|דוידסון|בריינפופ|יסודי|kids|elementary|scishow|pbs kids", q, re.I):
                return fallback

    if age_profile == "teen" and "youtube.com" in host:
        q = parse_qs(parsed.query).get("search_query", [""])[0]
        if len(q.strip().split()) < 2:
            return fallback

    return parsed.geturl()
