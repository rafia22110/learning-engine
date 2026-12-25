import type { AgeProfile, ChannelType } from '../types/research';

export type AcademicDomain =
  | 'math'
  | 'physics'
  | 'biology'
  | 'earth_space'
  | 'history_geo'
  | 'cs_tech'
  | 'general';

export interface CuratedChannelSpec {
  title: string;
  url: string;
  desc: string;
  sourceLabel: string;
}

const DOMAIN_CONTEXT_HE: Record<AcademicDomain, string> = {
  math: 'מתמטיקה חשבון',
  physics: 'פיזיקה מדעים',
  biology: 'ביולוגיה טבע',
  earth_space: 'מדעי כדור הארץ אסטרונומיה',
  history_geo: 'היסטוריה גאוגרפיה',
  cs_tech: 'מדעי המחשב טכנולוגיה',
  general: 'למידה מדע',
};

const DOMAIN_CONTEXT_EN: Record<AcademicDomain, string> = {
  math: 'mathematics',
  physics: 'physics science',
  biology: 'biology life science',
  earth_space: 'earth science astronomy',
  history_geo: 'history geography',
  cs_tech: 'computer science technology',
  general: 'science learning',
};

const DOMAIN_KEYWORDS: Record<Exclude<AcademicDomain, 'general'>, string[]> = {
  math: [
    'מתמטיק',
    'חשבון',
    'שבר',
    'אחוז',
    'משווא',
    'שטח',
    'היקף',
    'משולש',
    'מעגל',
    'זווית',
    'כפל',
    'חילוק',
    'חיבור',
    'חיסור',
    'חזקה',
    'שורש',
    'פונקצי',
    'יחס',
    'ממוצע',
    'הסתברות',
    'גאומטרי',
    'אלגבר',
    'מספר',
    'תרגיל',
    'חישוב',
    'סדרה',
    'גרף',
    'נפח',
    'סטטיסטיק',
    'פיתגורס',
    'נעלם',
    'math',
    'algebra',
    'geometry',
    'fraction',
    'equation',
    'calculus',
    'probability',
    'ratio',
  ],
  physics: [
    'פיזיק',
    'כוח',
    'אנרגי',
    'מהירות',
    'תאוצה',
    'חשמל',
    'מגנט',
    'אור',
    'קרינה',
    'חום',
    'טמפרטור',
    'לחץ',
    'גלים',
    'קול',
    'כבידה',
    'מטוטלת',
    'תנועה',
    'אוויר',
    'אלבדו',
    'אספלט',
    'מכני',
    'שעון',
    'אטום',
    'physics',
    'energy',
    'gravity',
    'electricity',
    'radiation',
    'albedo',
    'airflow',
    'ventilation',
    'thermal',
  ],
  biology: [
    'ביולוג',
    'תא',
    'גוף',
    'לב',
    'דם',
    'צמח',
    'פוטוסינתז',
    'בעלי חיים',
    'אבולוצי',
    'גנטיק',
    'דנא',
    'חיידק',
    'נגיף',
    'נשימה',
    'מוח',
    'אקולוג',
    'biology',
    'cell',
    'photosynthesis',
    'ecosystem',
    'genetics',
    'evolution',
  ],
  earth_space: [
    'כדור הארץ',
    'שמש',
    'ירח',
    'כוכב',
    'חלל',
    'גלקסי',
    'אקלים',
    'מזג אוויר',
    'עננים',
    'גשם',
    'אוקיינוס',
    'הר געש',
    'רעידת אדמה',
    'גרמי שמיים',
    'שעה',
    'אזורי זמן',
    'עיר',
    'ערים',
    'התחממות',
    'astronomy',
    'climate',
    'solar',
    'planet',
    'urban heat',
    'weather',
  ],
  history_geo: [
    'היסטורי',
    'גאוגרפי',
    'מדבר',
    'מלחמ',
    'מדינה',
    'אימפרי',
    'עתיק',
    'מצרים',
    'יוון',
    'רומא',
    'ישראל',
    'סיני',
    'נגב',
    'נווד',
    'ארכיאולוג',
    'מפה',
    'יבשת',
    'נהר',
    'history',
    'geography',
    'ancient',
    'desert',
    'civilization',
  ],
  cs_tech: [
    'מחשב',
    'תכנות',
    'קוד',
    'אלגוריתם',
    'בינה מלאכותית',
    'אינטרנט',
    'רשת',
    'רובוט',
    'תוכנה',
    'נתונים',
    'הצפנה',
    'algorithm',
    'programming',
    'computer',
    'software',
    'network',
  ],
};

export function detectAcademicDomain(text: string): AcademicDomain {
  const lower = text.toLowerCase();
  if (/\d+\s*([+\-*/=^%×÷]|\b(?:cm|km|kg)\b)/i.test(lower)) {
    return 'math';
  }

  let bestDomain: AcademicDomain = 'general';
  let bestScore = 0;

  (Object.keys(DOMAIN_KEYWORDS) as Exclude<AcademicDomain, 'general'>[]).forEach((domain) => {
    const score = DOMAIN_KEYWORDS[domain].reduce(
      (acc, kw) => (lower.includes(kw) ? acc + 1 : acc),
      0
    );
    if (score > bestScore) {
      bestScore = score;
      bestDomain = domain;
    }
  });

  return bestDomain;
}

const CURATED_READ_SITES_HE: Record<AgeProfile, Record<AcademicDomain, string[]>> = {
  elementary: {
    math: ['he.khanacademy.org', 'ofek.cet.ac.il', '10fingers.co.il', 'galim.org.il'],
    physics: ['davidson.weizmann.ac.il', 'eureka.org.il', 'galim.org.il', 'ofek.cet.ac.il'],
    biology: ['davidson.weizmann.ac.il', 'eureka.org.il', 'galim.org.il', 'teva.org.il'],
    earth_space: ['davidson.weizmann.ac.il', 'eureka.org.il', 'space.gov.il', 'galim.org.il'],
    history_geo: ['eureka.org.il', 'galim.org.il', 'ofek.cet.ac.il', 'kids.gov.il'],
    cs_tech: ['eureka.org.il', 'davidson.weizmann.ac.il', 'galim.org.il'],
    general: ['davidson.weizmann.ac.il', 'eureka.org.il', 'galim.org.il', 'ofek.cet.ac.il'],
  },
  teen: {
    math: ['he.khanacademy.org', 'campus.gov.il', 'melumad.co.il', 'he.wikipedia.org'],
    physics: ['davidson.weizmann.ac.il', 'he.khanacademy.org', 'he.wikipedia.org'],
    biology: ['davidson.weizmann.ac.il', 'he.khanacademy.org', 'he.wikipedia.org'],
    earth_space: ['davidson.weizmann.ac.il', 'space.gov.il', 'he.wikipedia.org'],
    history_geo: ['lib.cet.ac.il', 'he.wikipedia.org', 'campus.gov.il'],
    cs_tech: ['campus.gov.il', 'he.khanacademy.org', 'he.wikipedia.org'],
    general: ['davidson.weizmann.ac.il', 'lib.cet.ac.il', 'he.wikipedia.org'],
  },
  adult: {
    math: ['he.wikipedia.org', 'en.wikipedia.org', 'mathworld.wolfram.com'],
    physics: ['he.wikipedia.org', 'en.wikipedia.org', 'ocw.mit.edu'],
    biology: ['he.wikipedia.org', 'en.wikipedia.org', 'nature.com'],
    earth_space: ['he.wikipedia.org', 'en.wikipedia.org', 'nasa.gov'],
    history_geo: ['he.wikipedia.org', 'britannica.com', 'jstor.org'],
    cs_tech: ['en.wikipedia.org', 'he.wikipedia.org', 'ocw.mit.edu'],
    general: ['he.wikipedia.org', 'en.wikipedia.org', 'britannica.com'],
  },
};

const CURATED_READ_SITES_EN: Record<AgeProfile, Record<AcademicDomain, string[]>> = {
  elementary: {
    math: ['khanacademy.org', 'mathsisfun.com', 'kids.britannica.com'],
    physics: ['kids.britannica.com', 'sciencekids.co.nz', 'climatekids.nasa.gov'],
    biology: ['kids.nationalgeographic.com', 'kids.britannica.com', 'sciencekids.co.nz'],
    earth_space: ['climatekids.nasa.gov', 'spaceplace.nasa.gov', 'kids.britannica.com'],
    history_geo: ['kids.britannica.com', 'kids.nationalgeographic.com', 'dkfindout.com'],
    cs_tech: ['kids.britannica.com', 'code.org', 'sciencekids.co.nz'],
    general: ['kids.britannica.com', 'kids.nationalgeographic.com', 'climatekids.nasa.gov'],
  },
  teen: {
    math: ['khanacademy.org', 'mathsisfun.com', 'brilliant.org', 'en.wikipedia.org'],
    physics: ['khanacademy.org', 'physicsclassroom.com', 'britannica.com', 'en.wikipedia.org'],
    biology: ['khanacademy.org', 'britannica.com', 'nationalgeographic.org', 'en.wikipedia.org'],
    earth_space: ['climate.nasa.gov', 'nationalgeographic.org', 'britannica.com', 'en.wikipedia.org'],
    history_geo: ['britannica.com', 'khanacademy.org', 'worldhistory.org', 'en.wikipedia.org'],
    cs_tech: ['khanacademy.org', 'developer.mozilla.org', 'en.wikipedia.org'],
    general: ['khanacademy.org', 'britannica.com', 'en.wikipedia.org'],
  },
  adult: {
    math: ['en.wikipedia.org', 'mathworld.wolfram.com', 'ocw.mit.edu'],
    physics: ['en.wikipedia.org', 'ocw.mit.edu', 'britannica.com'],
    biology: ['en.wikipedia.org', 'nature.com', 'ncbi.nlm.nih.gov'],
    earth_space: ['en.wikipedia.org', 'nasa.gov', 'noaa.gov'],
    history_geo: ['en.wikipedia.org', 'britannica.com', 'plato.stanford.edu'],
    cs_tech: ['en.wikipedia.org', 'ocw.mit.edu', 'arxiv.org'],
    general: ['en.wikipedia.org', 'britannica.com', 'ocw.mit.edu'],
  },
};

function isHebrewLang(language: string): boolean {
  return language === 'he';
}

export function buildCuratedReadChannel(
  conceptTitle: string,
  ageProfile: AgeProfile,
  domain: AcademicDomain,
  language = 'en',
  customDesc?: string
): CuratedChannelSpec {
  if (isHebrewLang(language)) {
    const sites = CURATED_READ_SITES_HE[ageProfile][domain];
    const siteFilter = sites.map((s) => `site:${s}`).join(' OR ');

    if (ageProfile === 'elementary') {
      const q = `${conceptTitle.trim()} ${DOMAIN_CONTEXT_HE[domain]} לילדים (${siteFilter})`;
      return {
        title: 'קריאה לילדים (דוידסון / אאוריקה)',
        url: `https://www.google.com/search?safe=active&q=${encodeURIComponent(q)}`,
        desc: customDesc || `הסבר מותאם ליסודי על ${conceptTitle}`,
        sourceLabel: 'מאגר קריאה מותאם ליסודי',
      };
    }

    if (ageProfile === 'teen') {
      const q = `${conceptTitle.trim()} ${DOMAIN_CONTEXT_HE[domain]} (${siteFilter})`;
      return {
        title:
          domain === 'math'
            ? 'קריאה לימודית (אקדמיית קהאן / קמפוס)'
            : 'קריאה לימודית (דוידסון / מטח / ויקיפדיה)',
        url: `https://www.google.com/search?safe=active&q=${encodeURIComponent(q)}`,
        desc: customDesc || `מקורות לימוד מסוננים על ${conceptTitle}`,
        sourceLabel: 'מאגר קריאה לחטיבה ותיכון',
      };
    }

    const wikiQ = `${conceptTitle.trim()} ${domain !== 'general' ? DOMAIN_CONTEXT_HE[domain].split(' ')[0] : ''}`.trim();
    return {
      title: 'קריאה מעמיקה (ויקיפדיה / אנציקלופדיה)',
      url: `https://he.wikipedia.org/w/index.php?search=${encodeURIComponent(wikiQ)}`,
      desc: customDesc || `ערך מעמיק והגדרות בסיס של ${conceptTitle}`,
      sourceLabel: 'ויקיפדיה ומקורות עיון',
    };
  }

  // English (default) & international languages
  const sites = CURATED_READ_SITES_EN[ageProfile][domain];
  const siteFilter = sites.map((s) => `site:${s}`).join(' OR ');

  if (ageProfile === 'elementary') {
    const q = `${conceptTitle.trim()} ${DOMAIN_CONTEXT_EN[domain]} for kids (${siteFilter})`;
    return {
      title: 'Read for Kids (Britannica / NASA Kids)',
      url: `https://www.google.com/search?safe=active&q=${encodeURIComponent(q)}`,
      desc: customDesc || `Kid-friendly explanation of ${conceptTitle}`,
      sourceLabel: 'Elementary Curated Reading',
    };
  }

  if (ageProfile === 'teen') {
    const q = `${conceptTitle.trim()} ${DOMAIN_CONTEXT_EN[domain]} (${siteFilter})`;
    return {
      title: 'Study Reading (Khan Academy / Britannica)',
      url: `https://www.google.com/search?safe=active&q=${encodeURIComponent(q)}`,
      desc: customDesc || `School-level study sources on ${conceptTitle}`,
      sourceLabel: 'Middle & High School Reading',
    };
  }

  const wikiQ = `${conceptTitle.trim()} ${domain !== 'general' ? DOMAIN_CONTEXT_EN[domain].split(' ')[0] : ''}`.trim();
  return {
    title: 'In-Depth Reading (Wikipedia / Reference)',
    url: `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(wikiQ)}`,
    desc: customDesc || `Encyclopedic reference on ${conceptTitle}`,
    sourceLabel: 'Wikipedia & Academic Reference',
  };
}

export function buildCuratedVideoChannel(
  conceptTitle: string,
  ageProfile: AgeProfile,
  domain: AcademicDomain,
  language = 'en',
  customDesc?: string
): CuratedChannelSpec {
  if (isHebrewLang(language)) {
    const negativeFilters = '-מערכון -חדשות -פוליטיקה -ראיון -פודקאסט -קומדיה';
    if (ageProfile === 'elementary') {
      const channelHint =
        domain === 'math'
          ? '"אקדמיית קהאן" OR "כאן חינוכית" OR "לילדים"'
          : '"כאן חינוכית" OR "מכון דוידסון" OR "בריינפופ" OR "לילדים"';
      const q = `${conceptTitle.trim()} ${DOMAIN_CONTEXT_HE[domain]} הסבר לילדים ${channelHint} ${negativeFilters}`;
      return {
        title: 'וידאו לילדים (חינוכית / דוידסון)',
        url: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
        desc: customDesc || `סרטון לימודי מסונן לילדים על ${conceptTitle}`,
        sourceLabel: 'יוטיוב לימודי מסונן ליסודי',
      };
    }

    if (ageProfile === 'teen') {
      const channelHint =
        domain === 'math'
          ? '"אקדמיית קהאן" OR "שיעור" OR "בגרות" OR "חטיבה"'
          : '"מכון דוידסון" OR "קמפוס IL" OR "הסבר מדעי"';
      const q = `${conceptTitle.trim()} ${DOMAIN_CONTEXT_HE[domain]} ${channelHint} ${negativeFilters}`;
      return {
        title: 'וידאו לימודי (שיעור מותאם גיל)',
        url: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
        desc: customDesc || `סרטון הסבר לרמת חטיבה/תיכון על ${conceptTitle}`,
        sourceLabel: 'יוטיוב לימודי מסונן לחטיבה/תיכון',
      };
    }

    const q = `${conceptTitle.trim()} ${DOMAIN_CONTEXT_HE[domain]} הרצאה אקדמית OR lecture`;
    return {
      title: 'וידאו והרצאה (רמה אקדמית)',
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
      desc: customDesc || `הרצאות וניתוח מעמיק על ${conceptTitle}`,
      sourceLabel: 'הרצאות וידאו אקדמיות',
    };
  }

  // English (default) & international languages
  const negativeFilters = '-prank -comedy -skit -politics -news -podcast';
  if (ageProfile === 'elementary') {
    const channelHint =
      domain === 'math'
        ? '"Khan Academy Kids" OR "Numberblocks" OR "Math Antics" OR "for kids"'
        : '"SciShow Kids" OR "Crash Course Kids" OR "PBS Kids" OR "for kids"';
    const q = `${conceptTitle.trim()} ${DOMAIN_CONTEXT_EN[domain]} explained ${channelHint} ${negativeFilters}`;
    return {
      title: 'Kids Video (SciShow / Crash Course Kids)',
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
      desc: customDesc || `Age-filtered educational video on ${conceptTitle}`,
      sourceLabel: 'Kid-Safe Educational YouTube',
    };
  }

  if (ageProfile === 'teen') {
    const channelHint =
      domain === 'math'
        ? '"Khan Academy" OR "3Blue1Brown" OR "Organic Chemistry Tutor"'
        : '"TED-Ed" OR "CrashCourse" OR "Veritasium" OR "Khan Academy"';
    const q = `${conceptTitle.trim()} ${DOMAIN_CONTEXT_EN[domain]} lesson ${channelHint} ${negativeFilters}`;
    return {
      title: 'Educational Video (TED-Ed / Khan Academy)',
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
      desc: customDesc || `Visual lesson for middle & high school on ${conceptTitle}`,
      sourceLabel: 'Curated School YouTube',
    };
  }

  const q = `${conceptTitle.trim()} ${DOMAIN_CONTEXT_EN[domain]} university lecture OR seminar`;
  return {
    title: 'Academic Lecture (YouTube)',
    url: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
    desc: customDesc || `University-level lectures on ${conceptTitle}`,
    sourceLabel: 'Academic Video Lectures',
  };
}

export function buildCuratedPracticeChannel(
  conceptTitle: string,
  ageProfile: AgeProfile,
  domain: AcademicDomain,
  language = 'en',
  customDesc?: string
): CuratedChannelSpec {
  if (isHebrewLang(language)) {
    if (ageProfile === 'elementary') {
      if (domain === 'math') {
        const q = `${conceptTitle.trim()} משחק חשבון לילדים (site:10fingers.co.il OR site:matific.com OR site:phet.colorado.edu OR site:ofek.cet.ac.il)`;
        return {
          title: 'משחק (התנסות חשבונית)',
          url: `https://www.google.com/search?safe=active&q=${encodeURIComponent(q)}`,
          desc: customDesc || `משחק ותרגול חווייתי על ${conceptTitle}`,
          sourceLabel: 'מאגר משחקי חשבון ליסודי',
        };
      }
      const q = `${conceptTitle.trim()} ${DOMAIN_CONTEXT_HE[domain]} משחק ניסוי לילדים (site:davidson.weizmann.ac.il OR site:galim.org.il OR site:phet.colorado.edu OR site:eureka.org.il)`;
      return {
        title: 'משחק (התנסות)',
        url: `https://www.google.com/search?safe=active&q=${encodeURIComponent(q)}`,
        desc: customDesc || `פעילות גילוי ומשחק ליסודי על ${conceptTitle}`,
        sourceLabel: 'מאגר משחקים וניסויים ליסודי',
      };
    }

    if (ageProfile === 'teen') {
      if (domain === 'math') {
        const q = `${conceptTitle.trim()} מתמטיקה אינטראקטיבי (site:geogebra.org OR site:desmos.com OR site:phet.colorado.edu OR site:he.khanacademy.org)`;
        return {
          title: 'סימולציה (GeoGebra / PhET)',
          url: `https://www.google.com/search?safe=active&q=${encodeURIComponent(q)}`,
          desc: customDesc || `הדמיה ותרגול אינטראקטיבי על ${conceptTitle}`,
          sourceLabel: 'מאגר סימולציות מתמטיקה',
        };
      }
      if (domain === 'physics' || domain === 'biology' || domain === 'earth_space') {
        return {
          title: 'סימולציה (PhET אינטראקטיבי)',
          url: `https://phet.colorado.edu/he/search?q=${encodeURIComponent(conceptTitle.trim())}`,
          desc: customDesc || `מעבדה וירטואלית וסימולציה של ${conceptTitle}`,
          sourceLabel: 'PhET — סימולציות מדעיות',
        };
      }
      const q = `${conceptTitle.trim()} ${DOMAIN_CONTEXT_HE[domain]} סימולציה פעילות אינטראקטיבית`;
      return {
        title: 'סימולציה (התנסות)',
        url: `https://www.google.com/search?safe=active&q=${encodeURIComponent(q)}`,
        desc: customDesc || `הדמיה והתנסות על ${conceptTitle}`,
        sourceLabel: 'חיפוש סימולציות מותאם גיל',
      };
    }

    const q = `${conceptTitle.trim()} ${domain !== 'general' ? DOMAIN_CONTEXT_HE[domain].split(' ')[0] : ''}`.trim();
    return {
      title: 'מחקר אקדמי (Google Scholar)',
      url: `https://scholar.google.com/scholar?q=${encodeURIComponent(q)}`,
      desc: customDesc || `מאמרים ומקורות מחקר על ${conceptTitle}`,
      sourceLabel: 'Google Scholar',
    };
  }

  // English (default) & international languages
  if (ageProfile === 'elementary') {
    if (domain === 'math') {
      const q = `${conceptTitle.trim()} math game kids (site:mathplayground.com OR site:phet.colorado.edu OR site:toytheater.com OR site:pbskids.org)`;
      return {
        title: 'Game (Hands-On Math)',
        url: `https://www.google.com/search?safe=active&q=${encodeURIComponent(q)}`,
        desc: customDesc || `Interactive elementary math game on ${conceptTitle}`,
        sourceLabel: 'Elementary Math Games',
      };
    }
    const q = `${conceptTitle.trim()} ${DOMAIN_CONTEXT_EN[domain]} interactive game kids (site:pbskids.org OR site:climatekids.nasa.gov OR site:phet.colorado.edu OR site:sciencekids.co.nz)`;
    return {
      title: 'Game (Interactive Discovery)',
      url: `https://www.google.com/search?safe=active&q=${encodeURIComponent(q)}`,
      desc: customDesc || `Hands-on kids discovery game on ${conceptTitle}`,
      sourceLabel: 'Elementary Discovery Games',
    };
  }

  if (ageProfile === 'teen') {
    if (domain === 'math') {
      const q = `${conceptTitle.trim()} interactive math (site:geogebra.org OR site:desmos.com OR site:phet.colorado.edu)`;
      return {
        title: 'Simulation (GeoGebra / Desmos)',
        url: `https://www.google.com/search?safe=active&q=${encodeURIComponent(q)}`,
        desc: customDesc || `Interactive math model for ${conceptTitle}`,
        sourceLabel: 'GeoGebra & Desmos',
      };
    }
    if (domain === 'physics' || domain === 'biology' || domain === 'earth_space') {
      return {
        title: 'Simulation (PhET Interactive Lab)',
        url: `https://phet.colorado.edu/en/search?q=${encodeURIComponent(conceptTitle.trim())}`,
        desc: customDesc || `Virtual lab simulation for ${conceptTitle}`,
        sourceLabel: 'PhET Interactive Simulations',
      };
    }
    const q = `${conceptTitle.trim()} ${DOMAIN_CONTEXT_EN[domain]} interactive simulation lab`;
    return {
      title: 'Simulation (Interactive Lab)',
      url: `https://www.google.com/search?safe=active&q=${encodeURIComponent(q)}`,
      desc: customDesc || `Interactive model & sandbox for ${conceptTitle}`,
      sourceLabel: 'Interactive Simulations',
    };
  }

  const q = `${conceptTitle.trim()} ${domain !== 'general' ? DOMAIN_CONTEXT_EN[domain].split(' ')[0] : ''}`.trim();
  return {
    title: 'Academic Research (Google Scholar)',
    url: `https://scholar.google.com/scholar?q=${encodeURIComponent(q)}`,
    desc: customDesc || `Peer-reviewed papers & citations on ${conceptTitle}`,
    sourceLabel: 'Google Scholar',
  };
}

export function enforceAgeSafeUrl(
  rawUrl: unknown,
  channelType: ChannelType,
  conceptTitle: string,
  ageProfile: AgeProfile,
  domain: AcademicDomain,
  language = 'en'
): string {
  const fallbackSpec =
    channelType === 'read'
      ? buildCuratedReadChannel(conceptTitle, ageProfile, domain, language)
      : channelType === 'video'
        ? buildCuratedVideoChannel(conceptTitle, ageProfile, domain, language)
        : buildCuratedPracticeChannel(conceptTitle, ageProfile, domain, language);

  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return fallbackSpec.url;
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return fallbackSpec.url;
    }
  } catch {
    return fallbackSpec.url;
  }

  const host = parsed.hostname.toLowerCase();

  // Deterministic 404-proof Harness: only allow verified search/query endpoints on trusted
  // search/educational hosts; reject hallucinated deep-page slugs that cause HTTP 404s.
  const isVerifiedSearchUrl =
    (host.includes('google.com') && (parsed.pathname.startsWith('/search') || parsed.pathname.startsWith('/scholar')) && Boolean(parsed.searchParams.get('q'))) ||
    (host.includes('youtube.com') && parsed.pathname.startsWith('/results') && Boolean(parsed.searchParams.get('search_query'))) ||
    (host.includes('wikipedia.org') && parsed.pathname.includes('index.php') && Boolean(parsed.searchParams.get('search'))) ||
    (host.includes('phet.colorado.edu') && parsed.pathname.includes('/search') && Boolean(parsed.searchParams.get('q')));

  if (!isVerifiedSearchUrl) {
    return fallbackSpec.url;
  }

  if (ageProfile === 'elementary') {
    if (host.includes('wikipedia.org') || host.includes('scholar.google')) {
      return fallbackSpec.url;
    }
    if (host.includes('youtube.com')) {
      const q = parsed.searchParams.get('search_query') || '';
      const hasKidContext =
        /ילדים|חינוכית|דוידסון|בריינפופ|יסודי|kids|elementary|scishow kids|pbs kids/i.test(q);
      if (!hasKidContext) {
        return fallbackSpec.url;
      }
    }
  }

  if (ageProfile === 'teen' && host.includes('youtube.com')) {
    const q = parsed.searchParams.get('search_query') || '';
    if (q.trim().split(/\s+/).length < 2) {
      return fallbackSpec.url;
    }
  }

  return parsed.toString();
}
